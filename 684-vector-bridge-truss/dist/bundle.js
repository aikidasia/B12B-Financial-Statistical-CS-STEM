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

  // src/levels.ts
  var MATERIAL_SPEC = {
    road: {
      costPerMeter: 120,
      maxLength: 5.5,
      EA: 48e4,
      // kN axial stiffness
      tensionCapacity: 640,
      // kN
      compressionCapacity: 600,
      // kN
      weightPerMeter: 5
      // kN/m dead load
    },
    strut: {
      costPerMeter: 65,
      maxLength: 6.5,
      EA: 36e4,
      // kN axial stiffness
      tensionCapacity: 560,
      // kN
      compressionCapacity: 510,
      // kN (further reduced by slenderness buckling for long struts)
      weightPerMeter: 2.5
      // kN/m dead load
    }
  };
  function buildWarrenTruss(span, bays, height, inverted = false) {
    const members = [];
    const dx = span / bays;
    const dir = inverted ? -1 : 1;
    for (let i = 0; i < bays; i++) {
      members.push({ x1: i * dx, y1: 0, x2: (i + 1) * dx, y2: 0, type: "road" });
    }
    for (let i = 0; i < bays; i++) {
      const cx = (i + 0.5) * dx;
      const cy = dir * height;
      members.push({ x1: i * dx, y1: 0, x2: cx, y2: cy, type: "strut" });
      members.push({ x1: (i + 1) * dx, y1: 0, x2: cx, y2: cy, type: "strut" });
      if (i > 0) {
        members.push({ x1: (i - 0.5) * dx, y1: cy, x2: cx, y2: cy, type: "strut" });
      }
    }
    return members;
  }
  var LEVELS = [
    {
      id: 1,
      code: "SPAN 01",
      name: "NARROW CREEK",
      subtitle: "Triangulate a 12m Warren truss to carry a 14t survey pickup.",
      spanMeters: 12,
      waterY: -6.5,
      budget: 4200,
      truck: {
        name: "Utility Pickup",
        spriteKey: "truck_light",
        massTons: 14,
        widthMeters: 3.4,
        heightMeters: 1.7,
        axleOffsets: [-1.05, 1.05],
        axleWeights: [0.48, 0.52],
        speedMps: 3.8
      },
      anchors: [
        { x: 0, y: 0, label: "A1" },
        { x: 12, y: 0, label: "A2" }
      ],
      ghostGuide: buildWarrenTruss(12, 3, 3, false)
    },
    {
      id: 2,
      code: "SPAN 02",
      name: "TIMBER RAVINE",
      subtitle: "Longer 16m gorge with a 24t stone dump truck. Deepen your truss!",
      spanMeters: 16,
      waterY: -7.5,
      budget: 6200,
      truck: {
        name: "Stone Dump Truck",
        spriteKey: "truck_medium",
        massTons: 24,
        widthMeters: 4.1,
        heightMeters: 2.05,
        axleOffsets: [-1.35, -0.45, 1.25],
        axleWeights: [0.34, 0.34, 0.32],
        speedMps: 3.5
      },
      anchors: [
        { x: 0, y: 0, label: "A1" },
        { x: 0, y: -3, label: "B1" },
        { x: 16, y: 0, label: "A2" },
        { x: 16, y: -3, label: "B2" }
      ],
      ghostGuide: [
        ...buildWarrenTruss(16, 4, 3, false),
        { x1: 0, y1: -3, x2: 4, y2: 0, type: "strut" },
        { x1: 16, y1: -3, x2: 12, y2: 0, type: "strut" }
      ]
    },
    {
      id: 3,
      code: "SPAN 03",
      name: "TWIN-PIER GORGE",
      subtitle: "Use the central rock pier anchor to channel compression loads downward.",
      spanMeters: 20,
      waterY: -8,
      budget: 7400,
      pierX: 10,
      pierTopY: -4,
      truck: {
        name: "Heavy Dump Truck",
        spriteKey: "truck_medium",
        massTons: 34,
        widthMeters: 4.2,
        heightMeters: 2.1,
        axleOffsets: [-1.4, -0.45, 1.3],
        axleWeights: [0.35, 0.35, 0.3],
        speedMps: 3.4
      },
      anchors: [
        { x: 0, y: 0, label: "A1" },
        { x: 10, y: -4, label: "P1" },
        { x: 20, y: 0, label: "A2" }
      ],
      ghostGuide: [
        // Road deck (5 bays of 4m)
        { x1: 0, y1: 0, x2: 4, y2: 0, type: "road" },
        { x1: 4, y1: 0, x2: 8, y2: 0, type: "road" },
        { x1: 8, y1: 0, x2: 12, y2: 0, type: "road" },
        { x1: 12, y1: 0, x2: 16, y2: 0, type: "road" },
        { x1: 16, y1: 0, x2: 20, y2: 0, type: "road" },
        // Pier V-struts
        { x1: 10, y1: -4, x2: 8, y2: 0, type: "strut" },
        { x1: 10, y1: -4, x2: 12, y2: 0, type: "strut" },
        { x1: 10, y1: -4, x2: 4, y2: 0, type: "strut" },
        { x1: 10, y1: -4, x2: 16, y2: 0, type: "strut" },
        // Top truss over outer bays
        { x1: 0, y1: 0, x2: 4, y2: 3, type: "strut" },
        { x1: 4, y1: 0, x2: 4, y2: 3, type: "strut" },
        { x1: 4, y1: 3, x2: 8, y2: 0, type: "strut" },
        { x1: 12, y1: 0, x2: 16, y2: 3, type: "strut" },
        { x1: 16, y1: 0, x2: 16, y2: 3, type: "strut" },
        { x1: 16, y1: 3, x2: 20, y2: 0, type: "strut" },
        { x1: 4, y1: 3, x2: 10, y2: 3, type: "strut" },
        { x1: 10, y1: 3, x2: 16, y2: 3, type: "strut" },
        { x1: 8, y1: 0, x2: 10, y2: 3, type: "strut" },
        { x1: 12, y1: 0, x2: 10, y2: 3, type: "strut" }
      ]
    },
    {
      id: 4,
      code: "SPAN 04",
      name: "DEEP RIVER CANYON",
      subtitle: "20m sheer canyon with a 42t steel-girder freight flatbed.",
      spanMeters: 20,
      waterY: -9,
      budget: 10500,
      truck: {
        name: "Girder Flatbed",
        spriteKey: "truck_heavy",
        massTons: 42,
        widthMeters: 4.8,
        heightMeters: 2.35,
        axleOffsets: [-1.75, -0.75, 1.55],
        axleWeights: [0.36, 0.36, 0.28],
        speedMps: 3.2
      },
      anchors: [
        { x: 0, y: 0, label: "A1" },
        { x: 0, y: -4, label: "B1" },
        { x: 20, y: 0, label: "A2" },
        { x: 20, y: -4, label: "B2" }
      ],
      ghostGuide: [
        ...buildWarrenTruss(20, 5, 4, false),
        { x1: 0, y1: -4, x2: 4, y2: 0, type: "strut" },
        { x1: 20, y1: -4, x2: 16, y2: 0, type: "strut" },
        { x1: 0, y1: -4, x2: 6, y2: -3, type: "strut" },
        { x1: 6, y1: -3, x2: 4, y2: 0, type: "strut" },
        { x1: 6, y1: -3, x2: 8, y2: 0, type: "strut" },
        { x1: 20, y1: -4, x2: 14, y2: -3, type: "strut" },
        { x1: 14, y1: -3, x2: 16, y2: 0, type: "strut" },
        { x1: 14, y1: -3, x2: 12, y2: 0, type: "strut" },
        { x1: 6, y1: -3, x2: 10, y2: -3, type: "strut" },
        { x1: 10, y1: -3, x2: 14, y2: -3, type: "strut" },
        { x1: 10, y1: -3, x2: 8, y2: 0, type: "strut" },
        { x1: 10, y1: -3, x2: 12, y2: 0, type: "strut" }
      ]
    },
    {
      id: 5,
      code: "SPAN 05",
      name: "HEAVY FREIGHT SPAN",
      subtitle: "24m master span rated for a 48t heavy-haul freight semi.",
      spanMeters: 24,
      waterY: -9.5,
      budget: 13200,
      truck: {
        name: "Heavy Freight Semi",
        spriteKey: "truck_heavy",
        massTons: 48,
        widthMeters: 5,
        heightMeters: 2.45,
        axleOffsets: [-1.85, -0.8, 1.65],
        axleWeights: [0.36, 0.36, 0.28],
        speedMps: 3.1
      },
      anchors: [
        { x: 0, y: 0, label: "A1" },
        { x: 0, y: -4, label: "B1" },
        { x: 24, y: 0, label: "A2" },
        { x: 24, y: -4, label: "B2" }
      ],
      ghostGuide: [
        ...buildWarrenTruss(24, 6, 4, false),
        { x1: 0, y1: -4, x2: 4, y2: 0, type: "strut" },
        { x1: 24, y1: -4, x2: 20, y2: 0, type: "strut" },
        { x1: 0, y1: -4, x2: 6, y2: -3, type: "strut" },
        { x1: 6, y1: -3, x2: 4, y2: 0, type: "strut" },
        { x1: 6, y1: -3, x2: 8, y2: 0, type: "strut" },
        { x1: 24, y1: -4, x2: 18, y2: -3, type: "strut" },
        { x1: 18, y1: -3, x2: 20, y2: 0, type: "strut" },
        { x1: 18, y1: -3, x2: 16, y2: 0, type: "strut" },
        { x1: 6, y1: -3, x2: 12, y2: -3, type: "strut" },
        { x1: 12, y1: -3, x2: 18, y2: -3, type: "strut" },
        { x1: 12, y1: -3, x2: 8, y2: 0, type: "strut" },
        { x1: 12, y1: -3, x2: 12, y2: 0, type: "strut" },
        { x1: 12, y1: -3, x2: 16, y2: 0, type: "strut" }
      ]
    }
  ];

  // src/solver.ts
  function solveTruss(nodes, members, externalLoads = [], includeDeadLoad = true) {
    const n = nodes.length;
    const dof = n * 2;
    const nodeIndex = /* @__PURE__ */ new Map();
    nodes.forEach((nd, i) => nodeIndex.set(nd.id, i));
    const K = new Float64Array(dof * dof);
    const F = new Float64Array(dof);
    for (const load of externalLoads) {
      const idx = nodeIndex.get(load.nodeId);
      if (idx === void 0) continue;
      F[idx * 2] += load.fx;
      F[idx * 2 + 1] += load.fy;
    }
    const activeMembers = members.filter((m) => !m.broken);
    for (const m of activeMembers) {
      const ia = nodeIndex.get(m.a);
      const ib = nodeIndex.get(m.b);
      if (ia === void 0 || ib === void 0) continue;
      const na = nodes[ia];
      const nb = nodes[ib];
      const dx = nb.x - na.x;
      const dy = nb.y - na.y;
      const L = Math.hypot(dx, dy);
      if (L < 1e-5) continue;
      const c = dx / L;
      const s = dy / L;
      const spec = MATERIAL_SPEC[m.type];
      const k = spec.EA / L;
      const cc = c * c * k;
      const cs = c * s * k;
      const ss = s * s * k;
      const d = [ia * 2, ia * 2 + 1, ib * 2, ib * 2 + 1];
      const ke = [
        cc,
        cs,
        -cc,
        -cs,
        cs,
        ss,
        -cs,
        -ss,
        -cc,
        -cs,
        cc,
        cs,
        -cs,
        -ss,
        cs,
        ss
      ];
      for (let r = 0; r < 4; r++) {
        const rowOff = d[r] * dof;
        for (let col = 0; col < 4; col++) {
          K[rowOff + d[col]] += ke[r * 4 + col];
        }
      }
      if (includeDeadLoad) {
        const halfWeight = 0.5 * spec.weightPerMeter * L;
        F[ia * 2 + 1] -= halfWeight;
        F[ib * 2 + 1] -= halfWeight;
      }
    }
    const Korig = new Float64Array(K);
    const Forig = new Float64Array(F);
    const freeDofs = [];
    for (let i = 0; i < n; i++) {
      if (!nodes[i].anchor) {
        freeDofs.push(i * 2, i * 2 + 1);
        K[i * 2 * dof + i * 2] += 1.5;
        K[(i * 2 + 1) * dof + (i * 2 + 1)] += 1.5;
      }
    }
    const u = new Float64Array(dof);
    const nf = freeDofs.length;
    if (nf > 0) {
      const A = new Float64Array(nf * nf);
      const b = new Float64Array(nf);
      for (let r = 0; r < nf; r++) {
        const gr = freeDofs[r];
        b[r] = F[gr];
        const grOff = gr * dof;
        const rOff = r * nf;
        for (let c = 0; c < nf; c++) {
          A[rOff + c] = K[grOff + freeDofs[c]];
        }
      }
      const x = solveLinearSystem(A, b, nf);
      for (let r = 0; r < nf; r++) {
        const val = x[r];
        u[freeDofs[r]] = Number.isFinite(val) ? Math.max(-5, Math.min(5, val)) : 0;
      }
    }
    const displacements = /* @__PURE__ */ new Map();
    for (let i = 0; i < n; i++) {
      displacements.set(nodes[i].id, {
        ux: u[i * 2],
        uy: u[i * 2 + 1]
      });
    }
    const reactions = /* @__PURE__ */ new Map();
    for (let i = 0; i < n; i++) {
      if (!nodes[i].anchor) continue;
      let rx = -Forig[i * 2];
      let ry = -Forig[i * 2 + 1];
      const r0 = i * 2 * dof;
      const r1 = (i * 2 + 1) * dof;
      for (let c = 0; c < dof; c++) {
        rx += Korig[r0 + c] * u[c];
        ry += Korig[r1 + c] * u[c];
      }
      reactions.set(nodes[i].id, { rx, ry });
    }
    const memberForces = /* @__PURE__ */ new Map();
    let maxStressRatio = 0;
    let mostStressedMemberId = null;
    for (const m of activeMembers) {
      const ia = nodeIndex.get(m.a);
      const ib = nodeIndex.get(m.b);
      if (ia === void 0 || ib === void 0) continue;
      const na = nodes[ia];
      const nb = nodes[ib];
      const dx = nb.x - na.x;
      const dy = nb.y - na.y;
      const L = Math.hypot(dx, dy);
      if (L < 1e-5) continue;
      const c = dx / L;
      const s = dy / L;
      const spec = MATERIAL_SPEC[m.type];
      const dux = u[ib * 2] - u[ia * 2];
      const duy = u[ib * 2 + 1] - u[ia * 2 + 1];
      const elongation = dux * c + duy * s;
      const axialForce = spec.EA / L * elongation;
      const slendernessFactor = Math.max(0.45, Math.min(1, 4.2 / Math.max(2.5, L)));
      const capacity = axialForce >= 0 ? spec.tensionCapacity : spec.compressionCapacity * slendernessFactor;
      const maxDefl = Math.max(
        Math.hypot(u[ia * 2], u[ia * 2 + 1]),
        Math.hypot(u[ib * 2], u[ib * 2 + 1])
      );
      const mechanismPenalty = maxDefl > 0.45 ? (maxDefl - 0.45) * 2.2 : 0;
      const stressRatio = Math.abs(axialForce) / capacity + mechanismPenalty;
      memberForces.set(m.id, {
        memberId: m.id,
        axialForce,
        stressRatio,
        capacity,
        angleRad: Math.atan2(dy, dx),
        length: L
      });
      if (stressRatio > maxStressRatio) {
        maxStressRatio = stressRatio;
        mostStressedMemberId = m.id;
      }
    }
    const jointInfo = /* @__PURE__ */ new Map();
    for (let i = 0; i < n; i++) {
      const nd = nodes[i];
      const components = [];
      let sumFx = Forig[i * 2];
      let sumFy = Forig[i * 2 + 1];
      const react = reactions.get(nd.id) ?? { rx: 0, ry: 0 };
      sumFx += react.rx;
      sumFy += react.ry;
      for (const m of activeMembers) {
        if (m.a !== nd.id && m.b !== nd.id) continue;
        const mf = memberForces.get(m.id);
        if (!mf) continue;
        const otherId = m.a === nd.id ? m.b : m.a;
        const otherIdx = nodeIndex.get(otherId);
        if (otherIdx === void 0) continue;
        const other = nodes[otherIdx];
        const dx = other.x - nd.x;
        const dy = other.y - nd.y;
        const L = Math.hypot(dx, dy);
        if (L < 1e-5) continue;
        const cosTheta = dx / L;
        const sinTheta = dy / L;
        let angleDeg = Math.atan2(dy, dx) * 180 / Math.PI;
        if (angleDeg < 0) angleDeg += 360;
        const fx = mf.axialForce * cosTheta;
        const fy = mf.axialForce * sinTheta;
        sumFx += fx;
        sumFy += fy;
        components.push({
          memberId: m.id,
          otherNodeId: otherId,
          angleDeg,
          cosTheta,
          sinTheta,
          axialForce: mf.axialForce,
          fx,
          fy,
          stressRatio: mf.stressRatio
        });
      }
      jointInfo.set(nd.id, {
        nodeId: nd.id,
        isAnchor: nd.anchor,
        components,
        extFx: Forig[i * 2],
        extFy: Forig[i * 2 + 1],
        reactFx: react.rx,
        reactFy: react.ry,
        sumFx,
        sumFy
      });
    }
    return {
      displacements,
      memberForces,
      jointInfo,
      maxStressRatio,
      mostStressedMemberId,
      reactions
    };
  }
  function solveLinearSystem(A, b, n) {
    const x = new Float64Array(n);
    for (let col = 0; col < n; col++) {
      let pivotRow = col;
      let maxVal = Math.abs(A[col * n + col]);
      for (let r = col + 1; r < n; r++) {
        const v = Math.abs(A[r * n + col]);
        if (v > maxVal) {
          maxVal = v;
          pivotRow = r;
        }
      }
      if (maxVal < 1e-12) continue;
      if (pivotRow !== col) {
        for (let k = col; k < n; k++) {
          const tmp = A[col * n + k];
          A[col * n + k] = A[pivotRow * n + k];
          A[pivotRow * n + k] = tmp;
        }
        const tb = b[col];
        b[col] = b[pivotRow];
        b[pivotRow] = tb;
      }
      const pivot = A[col * n + col];
      for (let r = col + 1; r < n; r++) {
        const factor = A[r * n + col] / pivot;
        if (Math.abs(factor) < 1e-15) continue;
        A[r * n + col] = 0;
        const rOff = r * n;
        const cOff = col * n;
        for (let k = col + 1; k < n; k++) {
          A[rOff + k] -= factor * A[cOff + k];
        }
        b[r] -= factor * b[col];
      }
    }
    for (let r = n - 1; r >= 0; r--) {
      let sum = b[r];
      const rOff = r * n;
      for (let k = r + 1; k < n; k++) {
        sum -= A[rOff + k] * x[k];
      }
      const diag = A[rOff + r];
      x[r] = Math.abs(diag) > 1e-12 ? sum / diag : 0;
    }
    return x;
  }
  function computeBridgeCost(nodes, members) {
    const nodeMap = /* @__PURE__ */ new Map();
    nodes.forEach((n) => nodeMap.set(n.id, n));
    let total = 0;
    for (const m of members) {
      const a = nodeMap.get(m.a);
      const b = nodeMap.get(m.b);
      if (!a || !b) continue;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      total += len * MATERIAL_SPEC[m.type].costPerMeter;
    }
    return Math.round(total);
  }

  // src/collapse.ts
  var CollapseSimulation = class {
    nodes = [];
    nodeMap = /* @__PURE__ */ new Map();
    links = [];
    debris = [];
    sparks = [];
    splashes = [];
    elapsed = 0;
    timeScale = 0.24;
    // Dramatic slow-motion on initial snap!
    shakeIntensity = 0;
    focusX = 0;
    focusY = 0;
    failureReason = "";
    init(origNodes, origMembers, solution, snappedMemberId, truck, reason) {
      this.elapsed = 0;
      this.timeScale = 0.24;
      this.shakeIntensity = 0.55;
      this.failureReason = reason;
      this.nodes = [];
      this.nodeMap.clear();
      this.links = [];
      this.debris = [];
      this.sparks = [];
      this.splashes = [];
      for (const nd of origNodes) {
        const disp = solution?.displacements.get(nd.id);
        const scaleVis = 2.6;
        const cn = {
          id: nd.id,
          x: nd.x + (disp ? disp.ux * scaleVis : 0),
          y: nd.y + (disp ? disp.uy * scaleVis : 0),
          vx: 0,
          vy: nd.anchor ? 0 : -0.6,
          anchor: nd.anchor,
          splashed: false
        };
        this.nodes.push(cn);
        this.nodeMap.set(nd.id, cn);
      }
      this.focusX = truck.x;
      this.focusY = truck.y;
      for (const m of origMembers) {
        const na = this.nodeMap.get(m.a);
        const nb = this.nodeMap.get(m.b);
        if (!na || !nb) continue;
        const mf = solution?.memberForces.get(m.id);
        const stressRatio = mf?.stressRatio ?? 0;
        const isTension = (mf?.axialForce ?? 0) >= 0;
        if (m.id === snappedMemberId) {
          this.spawnSnappedBeamDebris(na, nb, m.type, stressRatio, isTension);
          const mx = (na.x + nb.x) * 0.5;
          const my = (na.y + nb.y) * 0.5;
          this.focusX = (mx + truck.x) * 0.5;
          this.focusY = (my + truck.y) * 0.5;
          this.spawnSparks(mx, my, 28, isTension ? "#4ce4ff" : "#ff6b52");
          if (!na.anchor) {
            na.vy -= 1.8;
            na.vx -= (nb.x - na.x) * 0.35;
          }
          if (!nb.anchor) {
            nb.vy -= 1.8;
            nb.vx += (nb.x - na.x) * 0.35;
          }
        } else {
          this.links.push({
            a: m.a,
            b: m.b,
            restLen: Math.hypot(nb.x - na.x, nb.y - na.y),
            type: m.type,
            broken: false,
            stressRatio: Math.min(1, stressRatio),
            isTension
          });
        }
      }
      truck.falling = true;
      truck.vy = -1.2;
      truck.omega = (Math.random() > 0.5 ? 1 : -1) * 0.75 - 0.35;
    }
    step(rawDt, truck, waterY, spanMeters) {
      const events = { beamSnapped: false, splashed: false };
      this.elapsed += rawDt;
      const ramp = Math.min(1, this.elapsed / 2.4);
      this.timeScale = 0.24 + ramp * 0.44;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - rawDt * 0.75);
      const dt = Math.min(0.033, rawDt * this.timeScale);
      const gravity = -13.5;
      for (const nd of this.nodes) {
        if (nd.anchor) continue;
        nd.vy += gravity * dt;
        nd.x += nd.vx * dt;
        nd.y += nd.vy * dt;
        if (nd.y < waterY) {
          nd.vx *= 0.92;
          nd.vy *= 0.88;
          if (!nd.splashed) {
            nd.splashed = true;
            this.spawnSplash(nd.x, waterY, 10);
            events.splashed = true;
          }
        }
      }
      const subIters = 5;
      for (let it = 0; it < subIters; it++) {
        for (const link of this.links) {
          if (link.broken) continue;
          const na = this.nodeMap.get(link.a);
          const nb = this.nodeMap.get(link.b);
          if (!na || !nb) continue;
          const dx = nb.x - na.x;
          const dy = nb.y - na.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 1e-5) continue;
          const diff = (dist - link.restLen) / dist;
          const strain = Math.abs(dist - link.restLen) / Math.max(0.5, link.restLen);
          if (it === 0 && strain > 0.12 && this.elapsed > 0.14) {
            link.broken = true;
            this.spawnSnappedBeamDebris(na, nb, link.type, 1.1, dist > link.restLen);
            this.spawnSparks((na.x + nb.x) * 0.5, (na.y + nb.y) * 0.5, 14, "#ffbe3d");
            events.beamSnapped = true;
            this.shakeIntensity = Math.min(0.45, this.shakeIntensity + 0.18);
            continue;
          }
          const nx = dx * diff * 0.5;
          const ny = dy * diff * 0.5;
          if (!na.anchor && !nb.anchor) {
            na.x += nx;
            na.y += ny;
            nb.x -= nx;
            nb.y -= ny;
          } else if (!na.anchor) {
            na.x += nx * 2;
            na.y += ny * 2;
          } else if (!nb.anchor) {
            nb.x -= nx * 2;
            nb.y -= ny * 2;
          }
        }
      }
      truck.vy += gravity * dt;
      truck.x += truck.vx * dt;
      truck.y += truck.vy * dt;
      truck.angle += truck.omega * dt;
      if (truck.y < -0.3) {
        if (truck.x < 1.2) {
          truck.x = 1.2;
          truck.vx = Math.abs(truck.vx) * 0.4;
          truck.omega -= 0.4;
        } else if (truck.x > spanMeters - 1.2) {
          truck.x = spanMeters - 1.2;
          truck.vx = -Math.abs(truck.vx) * 0.4;
          truck.omega += 0.4;
        }
      }
      if (truck.y < waterY + 0.4) {
        truck.vx *= 0.91;
        truck.vy *= 0.85;
        truck.omega *= 0.92;
        if (!truck.splashed) {
          truck.splashed = true;
          this.spawnSplash(truck.x, waterY, 26);
          events.splashed = true;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.35);
        }
      }
      this.focusX += (truck.x - this.focusX) * Math.min(1, rawDt * 4.5);
      this.focusY += (Math.max(waterY + 1.5, truck.y) - this.focusY) * Math.min(1, rawDt * 4.5);
      for (const d of this.debris) {
        d.vy += gravity * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.angle += d.omega * dt;
        if (d.y < waterY) {
          d.vx *= 0.9;
          d.vy *= 0.86;
          d.omega *= 0.9;
          if (!d.splashed) {
            d.splashed = true;
            this.spawnSplash(d.x, waterY, 8);
            events.splashed = true;
          }
        }
      }
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const p = this.sparks[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.sparks.splice(i, 1);
          continue;
        }
        p.vy += gravity * 0.55 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = this.splashes.length - 1; i >= 0; i--) {
        const s = this.splashes[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.splashes.splice(i, 1);
          continue;
        }
        s.vy += gravity * 0.75 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      }
      return events;
    }
    spawnSnappedBeamDebris(na, nb, type, stressRatio, isTension) {
      const dx = nb.x - na.x;
      const dy = nb.y - na.y;
      const len = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const halfLen = len * 0.48;
      const q1x = na.x + dx * 0.25;
      const q1y = na.y + dy * 0.25;
      const q2x = na.x + dx * 0.75;
      const q2y = na.y + dy * 0.75;
      this.debris.push(
        {
          x: q1x,
          y: q1y,
          vx: -dx * 0.45 + (Math.random() - 0.5) * 1.4,
          vy: 1.5 + Math.random() * 1.6,
          angle,
          omega: -2.8 - Math.random() * 2.5,
          length: halfLen,
          type,
          stressRatio,
          isTension,
          splashed: false
        },
        {
          x: q2x,
          y: q2y,
          vx: dx * 0.45 + (Math.random() - 0.5) * 1.4,
          vy: 1.5 + Math.random() * 1.6,
          angle,
          omega: 2.8 + Math.random() * 2.5,
          length: halfLen,
          type,
          stressRatio,
          isTension,
          splashed: false
        }
      );
    }
    spawnSparks(x, y, count, color) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 2.5 + Math.random() * 7.5;
        const maxLife = 0.35 + Math.random() * 0.55;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd + 1.8,
          life: maxLife,
          maxLife,
          color: i % 3 === 0 ? "#ffffff" : color,
          size: 1.8 + Math.random() * 2.4
        });
      }
    }
    spawnSplash(x, y, count) {
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 5.2;
        const up = 2.5 + Math.random() * 5.8;
        const maxLife = 0.55 + Math.random() * 0.65;
        this.splashes.push({
          x: x + (Math.random() - 0.5) * 0.9,
          y: y + 0.15,
          vx: spread,
          vy: up,
          life: maxLife,
          maxLife,
          radius: 2.2 + Math.random() * 4
        });
      }
    }
  };

  // src/renderer.ts
  var CadRenderer = class {
    canvas;
    ctx;
    bgImage = null;
    truckSprites = /* @__PURE__ */ new Map();
    cam = {
      scale: 42,
      originX: 160,
      originY: 360,
      width: 1280,
      height: 720
    };
    // Smooth slow-mo camera zoom state
    zoomFactor = 1;
    panOffsetX = 0;
    panOffsetY = 0;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not acquire 2D canvas context");
      this.ctx = ctx;
    }
    async loadAssets() {
      const loadImg = (src) => new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });
      const [bg, light, med, heavy] = await Promise.all([
        loadImg("assets/backgrounds/gorge_bg.png"),
        loadImg("assets/sprites/truck_light.png"),
        loadImg("assets/sprites/truck_medium.png"),
        loadImg("assets/sprites/truck_heavy.png")
      ]);
      this.bgImage = bg;
      if (light) this.truckSprites.set("truck_light", light);
      if (med) this.truckSprites.set("truck_medium", med);
      if (heavy) this.truckSprites.set("truck_heavy", heavy);
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.max(1, Math.floor(w * dpr));
      this.canvas.height = Math.max(1, Math.floor(h * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cam.width = w;
      this.cam.height = h;
    }
    updateCamera(state, dt) {
      const w = this.cam.width;
      const h = this.cam.height;
      const span = state.level.spanMeters;
      const desiredWorldW = span + 8.5;
      const desiredWorldH = Math.abs(state.level.waterY) + 9.5;
      const baseScale = Math.min(w / desiredWorldW, (h - 110) / desiredWorldH);
      const clampedBaseScale = Math.max(18, Math.min(64, baseScale));
      let targetZoom = 1;
      let targetPanX = 0;
      let targetPanY = 0;
      if (state.mode === "collapse") {
        targetZoom = 1.28;
        const midSpan = span * 0.5;
        targetPanX = (midSpan - state.collapse.focusX) * clampedBaseScale * 0.55;
        targetPanY = (state.collapse.focusY - -1) * clampedBaseScale * 0.45;
      }
      const lerp = Math.min(1, dt * 4.5);
      this.zoomFactor += (targetZoom - this.zoomFactor) * lerp;
      this.panOffsetX += (targetPanX - this.panOffsetX) * lerp;
      this.panOffsetY += (targetPanY - this.panOffsetY) * lerp;
      const scale = clampedBaseScale * this.zoomFactor;
      const shakeX = state.mode === "collapse" ? (Math.random() - 0.5) * state.collapse.shakeIntensity * 22 : 0;
      const shakeY = state.mode === "collapse" ? (Math.random() - 0.5) * state.collapse.shakeIntensity * 22 : 0;
      this.cam.scale = scale;
      this.cam.originX = w * 0.5 - span * 0.5 * scale + this.panOffsetX + shakeX;
      this.cam.originY = h * 0.52 + this.panOffsetY + shakeY;
    }
    worldToScreen(wx, wy) {
      return {
        x: this.cam.originX + wx * this.cam.scale,
        y: this.cam.originY - wy * this.cam.scale
      };
    }
    screenToWorld(sx, sy) {
      return {
        x: (sx - this.cam.originX) / this.cam.scale,
        y: (this.cam.originY - sy) / this.cam.scale
      };
    }
    render(state) {
      const ctx = this.ctx;
      const { width, height } = this.cam;
      ctx.clearRect(0, 0, width, height);
      this.drawBackdrop(ctx, width, height);
      this.drawBlueprintGrid(ctx, state);
      this.drawCanyonAndRiver(ctx, state);
      if (state.showGuide && state.mode === "build") {
        this.drawGhostGuide(ctx, state);
      }
      if (state.mode === "collapse") {
        this.drawCollapseState(ctx, state);
      } else {
        this.drawIntactBridge(ctx, state);
      }
      if (state.mode === "build" && state.dragPreview) {
        this.drawDragPreview(ctx, state.dragPreview);
      }
      this.drawTruck(ctx, state);
      if (state.mode !== "collapse" && state.solution) {
        this.drawForceVectors(ctx, state);
      }
      if (state.mode === "collapse") {
        this.drawCollapseParticles(ctx, state);
        this.drawSlowMoVignette(ctx, width, height, state.collapse.timeScale);
      }
    }
    drawBackdrop(ctx, w, h) {
      if (this.bgImage && this.bgImage.complete && this.bgImage.naturalWidth > 0) {
        const imgAspect = this.bgImage.naturalWidth / this.bgImage.naturalHeight;
        const viewAspect = w / h;
        let drawW = w;
        let drawH = h;
        let dx = 0;
        let dy = 0;
        if (viewAspect > imgAspect) {
          drawH = w / imgAspect;
          dy = (h - drawH) * 0.45;
        } else {
          drawW = h * imgAspect;
          dx = (w - drawW) * 0.5;
        }
        ctx.globalAlpha = 0.78;
        ctx.drawImage(this.bgImage, dx, dy, drawW, drawH);
        ctx.globalAlpha = 1;
      }
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "rgba(8, 20, 34, 0.56)");
      grad.addColorStop(0.55, "rgba(11, 27, 45, 0.34)");
      grad.addColorStop(1, "rgba(6, 15, 26, 0.68)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
    drawBlueprintGrid(ctx, state) {
      const { width, height, scale } = this.cam;
      const minW = this.screenToWorld(0, height);
      const maxW = this.screenToWorld(width, 0);
      const startX = Math.floor(minW.x);
      const endX = Math.ceil(maxW.x);
      const startY = Math.floor(minW.y);
      const endY = Math.ceil(maxW.y);
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(72, 160, 235, 0.09)";
      ctx.beginPath();
      for (let x = startX; x <= endX; x++) {
        if (x % 2 === 0) continue;
        const sx = this.worldToScreen(x, 0).x;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
      }
      for (let y = startY; y <= endY; y++) {
        if (y % 2 === 0) continue;
        const sy = this.worldToScreen(0, y).y;
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(72, 160, 235, 0.18)";
      ctx.beginPath();
      for (let x = startX; x <= endX; x++) {
        if (x % 2 !== 0) continue;
        const sx = this.worldToScreen(x, 0).x;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
      }
      for (let y = startY; y <= endY; y++) {
        if (y % 2 !== 0) continue;
        const sy = this.worldToScreen(0, y).y;
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
      }
      ctx.stroke();
      const leftDeck = this.worldToScreen(0, 0);
      const rightDeck = this.worldToScreen(state.level.spanMeters, 0);
      ctx.strokeStyle = "rgba(41, 211, 255, 0.34)";
      ctx.setLineDash([7, 7]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(leftDeck.x, leftDeck.y);
      ctx.lineTo(rightDeck.x, rightDeck.y);
      ctx.stroke();
      ctx.setLineDash([]);
      if (scale >= 22) {
        const dimY = this.worldToScreen(0, -1.2).y;
        ctx.strokeStyle = "rgba(143, 178, 212, 0.35)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(leftDeck.x + 6, dimY);
        ctx.lineTo(rightDeck.x - 6, dimY);
        ctx.stroke();
        ctx.font = '700 11px "Space Mono", monospace';
        ctx.fillStyle = "rgba(166, 208, 244, 0.65)";
        ctx.textAlign = "center";
        ctx.fillText(
          `SPAN ${state.level.spanMeters.toFixed(1)}m`,
          (leftDeck.x + rightDeck.x) * 0.5,
          dimY - 5
        );
      }
      ctx.restore();
    }
    drawCanyonAndRiver(ctx, state) {
      const { width, height } = this.cam;
      const span = state.level.spanMeters;
      const waterScreenY = this.worldToScreen(0, state.level.waterY).y;
      const leftEdge = this.worldToScreen(0, 0);
      const rightEdge = this.worldToScreen(span, 0);
      const waterGrad = ctx.createLinearGradient(0, waterScreenY, 0, height);
      waterGrad.addColorStop(0, "rgba(16, 98, 152, 0.72)");
      waterGrad.addColorStop(0.35, "rgba(10, 62, 108, 0.88)");
      waterGrad.addColorStop(1, "rgba(5, 26, 48, 0.96)");
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, waterScreenY, width, Math.max(0, height - waterScreenY));
      ctx.save();
      ctx.strokeStyle = "rgba(110, 224, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let sx = 0; sx <= width; sx += 18) {
        const wave = Math.sin(sx * 0.03 + state.time * 2.6) * 2.5;
        if (sx === 0) ctx.moveTo(sx, waterScreenY + wave);
        else ctx.lineTo(sx, waterScreenY + wave);
      }
      ctx.stroke();
      ctx.restore();
      ctx.save();
      const cliffGrad = ctx.createLinearGradient(0, leftEdge.y, 0, height);
      cliffGrad.addColorStop(0, "#1e3044");
      cliffGrad.addColorStop(0.4, "#142232");
      cliffGrad.addColorStop(1, "#0b141f");
      ctx.fillStyle = cliffGrad;
      ctx.beginPath();
      ctx.moveTo(0, leftEdge.y);
      ctx.lineTo(leftEdge.x, leftEdge.y);
      ctx.lineTo(leftEdge.x + 8, leftEdge.y + 42);
      ctx.lineTo(leftEdge.x - 10, leftEdge.y + 115);
      ctx.lineTo(leftEdge.x + 26, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(width, rightEdge.y);
      ctx.lineTo(rightEdge.x, rightEdge.y);
      ctx.lineTo(rightEdge.x - 8, rightEdge.y + 42);
      ctx.lineTo(rightEdge.x + 10, rightEdge.y + 115);
      ctx.lineTo(rightEdge.x - 26, height);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(98, 172, 232, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, leftEdge.y);
      ctx.lineTo(leftEdge.x, leftEdge.y);
      ctx.lineTo(leftEdge.x + 8, leftEdge.y + 42);
      ctx.lineTo(leftEdge.x - 10, leftEdge.y + 115);
      ctx.lineTo(leftEdge.x + 26, height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(width, rightEdge.y);
      ctx.lineTo(rightEdge.x, rightEdge.y);
      ctx.lineTo(rightEdge.x - 8, rightEdge.y + 42);
      ctx.lineTo(rightEdge.x + 10, rightEdge.y + 115);
      ctx.lineTo(rightEdge.x - 26, height);
      ctx.stroke();
      ctx.fillStyle = "#33465a";
      ctx.fillRect(0, leftEdge.y - 6, leftEdge.x, 8);
      ctx.fillRect(rightEdge.x, rightEdge.y - 6, width - rightEdge.x, 8);
      ctx.strokeStyle = "#ffbe3d";
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(0, leftEdge.y - 2);
      ctx.lineTo(leftEdge.x - 4, leftEdge.y - 2);
      ctx.moveTo(rightEdge.x + 4, rightEdge.y - 2);
      ctx.lineTo(width, rightEdge.y - 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const flagPos = this.worldToScreen(span + 2.2, 0);
      ctx.strokeStyle = "#2ee59d";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(flagPos.x, flagPos.y - 4);
      ctx.lineTo(flagPos.x, flagPos.y - 48);
      ctx.stroke();
      ctx.fillStyle = "#2ee59d";
      ctx.beginPath();
      ctx.moveTo(flagPos.x, flagPos.y - 48);
      ctx.lineTo(flagPos.x + 24, flagPos.y - 38);
      ctx.lineTo(flagPos.x, flagPos.y - 28);
      ctx.closePath();
      ctx.fill();
      if (state.level.pierX !== void 0 && state.level.pierTopY !== void 0) {
        const pierTop = this.worldToScreen(state.level.pierX, state.level.pierTopY);
        const pw = this.cam.scale * 0.72;
        ctx.fillStyle = "#1b2e42";
        ctx.beginPath();
        ctx.moveTo(pierTop.x - pw, pierTop.y);
        ctx.lineTo(pierTop.x + pw, pierTop.y);
        ctx.lineTo(pierTop.x + pw * 1.65, height);
        ctx.lineTo(pierTop.x - pw * 1.65, height);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(98, 172, 232, 0.55)";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#536c84";
        ctx.fillRect(pierTop.x - pw - 4, pierTop.y - 5, (pw + 4) * 2, 10);
      }
      ctx.restore();
    }
    drawGhostGuide(ctx, state) {
      ctx.save();
      for (const gm of state.level.ghostGuide) {
        const p1 = this.worldToScreen(gm.x1, gm.y1);
        const p2 = this.worldToScreen(gm.x2, gm.y2);
        ctx.strokeStyle = gm.type === "road" ? "rgba(255, 190, 61, 0.28)" : "rgba(41, 211, 255, 0.26)";
        ctx.lineWidth = gm.type === "road" ? 5 : 2.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }
    drawIntactBridge(ctx, state) {
      const nodeMap = /* @__PURE__ */ new Map();
      const deflScale = state.mode === "sim" ? 2.6 : 0.8;
      for (const nd of state.nodes) {
        const disp = state.solution?.displacements.get(nd.id);
        const wx = nd.x + (disp ? disp.ux * deflScale : 0);
        const wy = nd.y + (disp ? disp.uy * deflScale : 0);
        const sp = this.worldToScreen(wx, wy);
        nodeMap.set(nd.id, { x: sp.x, y: sp.y, node: nd });
      }
      const ordered = [...state.members].sort(
        (a, b) => a.type === b.type ? 0 : a.type === "strut" ? -1 : 1
      );
      for (const m of ordered) {
        const a = nodeMap.get(m.a);
        const b = nodeMap.get(m.b);
        if (!a || !b) continue;
        const mf = state.solution?.memberForces.get(m.id);
        const ratio = mf ? mf.stressRatio : 0;
        const isTension = mf ? mf.axialForce >= 0 : true;
        const isHovered = state.hoveredMemberId === m.id;
        this.drawBeamSegment(
          ctx,
          a.x,
          a.y,
          b.x,
          b.y,
          m.type,
          ratio,
          isTension,
          isHovered && state.tool === "erase",
          state.time
        );
        if (mf && (state.mode === "sim" || state.showVectors) && ratio > 0.12) {
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          const pct = Math.min(999, Math.round(ratio * 100));
          if (state.showVectors || ratio > 0.48) {
            ctx.save();
            ctx.font = '700 10px "Space Mono", monospace';
            const txt = `${pct}%`;
            const tw = ctx.measureText(txt).width + 8;
            ctx.fillStyle = "rgba(7, 16, 26, 0.82)";
            ctx.fillRect(mx - tw * 0.5, my - 8, tw, 15);
            ctx.fillStyle = ratio > 0.85 ? "#ffffff" : isTension ? "#5ee0ff" : "#ff707d";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(txt, mx, my);
            ctx.restore();
          }
        }
      }
      for (const nd of state.nodes) {
        const p = nodeMap.get(nd.id);
        if (!p) continue;
        const isHovered = state.hoveredNodeId === nd.id;
        const isSelected = state.selectedNodeId === nd.id;
        this.drawJointNode(ctx, p.x, p.y, nd, isHovered, isSelected);
      }
    }
    drawBeamSegment(ctx, x1, y1, x2, y2, type, stressRatio, isTension, eraseHighlight, time) {
      const color = eraseHighlight ? "#ff3b5c" : getStressColor(stressRatio, isTension, type);
      ctx.save();
      ctx.lineCap = "round";
      if (!eraseHighlight && stressRatio > 0.55) {
        const pulse = stressRatio > 0.85 ? 0.7 + 0.3 * Math.sin(time * 24) : 0.6;
        ctx.strokeStyle = isTension ? `rgba(0, 229, 255, ${0.42 * pulse})` : `rgba(255, 35, 65, ${0.52 * pulse})`;
        ctx.lineWidth = (type === "road" ? 14 : 11) + Math.min(8, stressRatio * 5);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.strokeStyle = "#09131e";
      ctx.lineWidth = type === "road" ? 11 : 8;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = type === "road" ? 7 : 4.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      if (type === "road") {
        ctx.strokeStyle = "rgba(235, 245, 255, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - 2.5);
        ctx.lineTo(x2, y2 - 2.5);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawJointNode(ctx, x, y, node, isHovered, isSelected) {
      ctx.save();
      const r = node.anchor ? 7.5 : 5.5;
      if (isHovered || isSelected) {
        ctx.strokeStyle = isSelected ? "#2ee59d" : "#29d3ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, r + 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (node.anchor) {
        ctx.fillStyle = "#ffbe3d";
        ctx.strokeStyle = "#09131e";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#0b1622";
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        if (node.label) {
          ctx.font = '700 10px "Space Mono", monospace';
          ctx.fillStyle = "#ffbe3d";
          ctx.textAlign = "center";
          ctx.fillText(node.label, x, y + 18);
        }
      } else {
        ctx.fillStyle = "#eaf4ff";
        ctx.strokeStyle = "#0b1622";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#29d3ff";
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    drawDragPreview(ctx, preview) {
      const p1 = this.worldToScreen(preview.fromNode.x, preview.fromNode.y);
      const p2 = this.worldToScreen(preview.toX, preview.toY);
      ctx.save();
      ctx.strokeStyle = preview.valid ? "#2ee59d" : "#ff4757";
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = preview.valid ? "#2ee59d" : "#ff4757";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p2.x, p2.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      const mx = (p1.x + p2.x) * 0.5;
      const my = (p1.y + p2.y) * 0.5 - 16;
      const label = preview.valid ? `${preview.length.toFixed(1)}m | \u03B8=${Math.round(preview.angleDeg)}\xB0 | $${preview.cost}` : preview.reason || "INVALID";
      ctx.font = '700 11px "Space Mono", monospace';
      const tw = ctx.measureText(label).width + 14;
      ctx.fillStyle = "rgba(8, 18, 30, 0.92)";
      ctx.strokeStyle = preview.valid ? "#2ee59d" : "#ff4757";
      ctx.lineWidth = 1;
      ctx.fillRect(mx - tw * 0.5, my - 10, tw, 20);
      ctx.strokeRect(mx - tw * 0.5, my - 10, tw, 20);
      ctx.fillStyle = preview.valid ? "#eaf4ff" : "#ff8a95";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, mx, my);
      ctx.restore();
    }
    drawTruck(ctx, state) {
      const truck = state.truck;
      const spec = state.level.truck;
      const pos = this.worldToScreen(truck.x, truck.y);
      const wPx = spec.widthMeters * this.cam.scale;
      const hPx = spec.heightMeters * this.cam.scale;
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(-truck.angle);
      const sprite = this.truckSprites.get(spec.spriteKey);
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        ctx.drawImage(sprite, -wPx * 0.5, -hPx + 3, wPx, hPx);
      } else {
        ctx.fillStyle = "#ffbe3d";
        ctx.fillRect(-wPx * 0.45, -hPx * 0.85, wPx * 0.9, hPx * 0.65);
      }
      if (state.mode === "sim") {
        const kN = Math.round(spec.massTons * 9.81);
        ctx.strokeStyle = "#ffbe3d";
        ctx.fillStyle = "#ffbe3d";
        ctx.lineWidth = 2;
        const topY = -hPx - 24;
        ctx.beginPath();
        ctx.moveTo(0, topY);
        ctx.lineTo(0, -hPx - 4);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-5, -hPx - 10);
        ctx.lineTo(5, -hPx - 10);
        ctx.lineTo(0, -hPx - 3);
        ctx.closePath();
        ctx.fill();
        ctx.font = '700 10px "Space Mono", monospace';
        ctx.textAlign = "center";
        ctx.fillText(`${kN} kN`, 0, topY - 6);
      }
      ctx.restore();
    }
    drawForceVectors(ctx, state) {
      const sol = state.solution;
      if (!sol) return;
      const targetNodeId = state.hoveredNodeId ?? state.selectedNodeId;
      const nodeIdsToShow = [];
      if (targetNodeId !== null) {
        nodeIdsToShow.push(targetNodeId);
      } else if (state.showVectors) {
        for (const nd of state.nodes) {
          nodeIdsToShow.push(nd.id);
        }
      }
      if (nodeIdsToShow.length === 0) return;
      const deflScale = state.mode === "sim" ? 2.6 : 0.8;
      ctx.save();
      for (const nid of nodeIdsToShow) {
        const nd = state.nodes.find((n) => n.id === nid);
        const jInfo = sol.jointInfo.get(nid);
        if (!nd || !jInfo) continue;
        const disp = sol.displacements.get(nid);
        const sp = this.worldToScreen(
          nd.x + (disp ? disp.ux * deflScale : 0),
          nd.y + (disp ? disp.uy * deflScale : 0)
        );
        for (const comp of jInfo.components) {
          const mag = Math.abs(comp.axialForce);
          if (mag < 2) continue;
          const isTension = comp.axialForce >= 0;
          const arrowLen = Math.min(56, 16 + mag * 0.14);
          const dirX = isTension ? comp.cosTheta : -comp.cosTheta;
          const dirY = isTension ? -comp.sinTheta : comp.sinTheta;
          const ex = sp.x + dirX * arrowLen;
          const ey = sp.y + dirY * arrowLen;
          ctx.strokeStyle = isTension ? "#29e3ff" : "#ff4d62";
          ctx.fillStyle = isTension ? "#29e3ff" : "#ff4d62";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          const a = Math.atan2(ey - sp.y, ex - sp.x);
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.lineTo(ex - Math.cos(a - 0.42) * 8, ey - Math.sin(a - 0.42) * 8);
          ctx.lineTo(ex - Math.cos(a + 0.42) * 8, ey - Math.sin(a + 0.42) * 8);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
    drawCollapseState(ctx, state) {
      const col = state.collapse;
      for (const link of col.links) {
        if (link.broken) continue;
        const na = col.nodeMap.get(link.a);
        const nb = col.nodeMap.get(link.b);
        if (!na || !nb) continue;
        const p1 = this.worldToScreen(na.x, na.y);
        const p2 = this.worldToScreen(nb.x, nb.y);
        this.drawBeamSegment(
          ctx,
          p1.x,
          p1.y,
          p2.x,
          p2.y,
          link.type,
          link.stressRatio,
          link.isTension,
          false,
          state.time
        );
      }
      for (const d of col.debris) {
        const half = d.length * 0.5;
        const dx = Math.cos(d.angle) * half;
        const dy = Math.sin(d.angle) * half;
        const p1 = this.worldToScreen(d.x - dx, d.y - dy);
        const p2 = this.worldToScreen(d.x + dx, d.y + dy);
        this.drawBeamSegment(
          ctx,
          p1.x,
          p1.y,
          p2.x,
          p2.y,
          d.type,
          d.stressRatio,
          d.isTension,
          false,
          state.time
        );
      }
      for (const cn of col.nodes) {
        const p = this.worldToScreen(cn.x, cn.y);
        this.drawJointNode(
          ctx,
          p.x,
          p.y,
          { id: cn.id, x: cn.x, y: cn.y, anchor: cn.anchor },
          false,
          false
        );
      }
    }
    drawCollapseParticles(ctx, state) {
      const col = state.collapse;
      ctx.save();
      for (const sp of col.sparks) {
        const p = this.worldToScreen(sp.x, sp.y);
        const alpha = Math.max(0, sp.life / sp.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const spl of col.splashes) {
        const p = this.worldToScreen(spl.x, spl.y);
        const alpha = Math.max(0, spl.life / spl.maxLife) * 0.85;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#9ceeff";
        ctx.beginPath();
        ctx.arc(p.x, p.y, spl.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    drawSlowMoVignette(ctx, w, h, timeScale) {
      ctx.save();
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.3, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      grad.addColorStop(0, "rgba(0, 0, 0, 0)");
      grad.addColorStop(1, "rgba(255, 24, 48, 0.24)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.font = '700 13px "Chakra Petch", sans-serif';
      ctx.fillStyle = "#ff6b7a";
      ctx.textAlign = "center";
      ctx.fillText(`\u25CF SLOW-MO COLLAPSE TRACKING (${timeScale.toFixed(2)}x)`, w * 0.5, h - 78);
      ctx.restore();
    }
  };
  function getStressColor(ratio, isTension, type) {
    const r = Math.max(0, Math.min(1.15, ratio));
    if (r < 0.04) {
      return type === "road" ? "#6a7f96" : "#85a6c7";
    }
    const t = Math.min(1, r);
    if (isTension) {
      const red = Math.round(110 * (1 - t) + 12 * t);
      const green = Math.round(158 * (1 - t) + 218 * t);
      const blue = Math.round(196 * (1 - t) + 255 * t);
      return `rgb(${red}, ${green}, ${blue})`;
    } else {
      const red = Math.round(138 * (1 - t) + 255 * t);
      const green = Math.round(130 * (1 - t) + 42 * t);
      const blue = Math.round(138 * (1 - t) + 64 * t);
      return `rgb(${red}, ${green}, ${blue})`;
    }
  }
  function getMemberMaxLength(type) {
    return MATERIAL_SPEC[type].maxLength;
  }

  // src/game.ts
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    unlockedLevel: 0,
    currentLevelIndex: 0,
    levels: {}
  };
  var SAVE_KEY = "vector_bridge_truss_save_v1";
  var VectorBridgeGame = class {
    canvas;
    renderer;
    audio;
    collapse = new CollapseSimulation();
    screen = "title";
    mode = "build";
    tool = "road";
    levelIndex = 0;
    nodes = [];
    members = [];
    nextNodeId = 1;
    nextMemberId = 1;
    history = [];
    solution = null;
    peakStressRun = 0;
    currentCost = 0;
    totalScore = 0;
    showVectors = false;
    showGuide = true;
    hoveredNodeId = null;
    hoveredMemberId = null;
    selectedNodeId = null;
    dragPreview = null;
    isDragging = false;
    dragStartScreen = { x: 0, y: 0 };
    truck = {
      x: -2.5,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      omega: 0,
      wheelSpin: 0,
      falling: false,
      splashed: false
    };
    saveData = structuredClone(DEFAULT_SAVE);
    paused = false;
    time = 0;
    lastFrameMs = 0;
    rafId = 0;
    collapseBannerShown = false;
    creakCooldown = 0;
    toastTimer = 0;
    audioUnlocked = false;
    isCoarsePointer = false;
    // UI Element refs
    uiLayer;
    titleOverlay;
    resultOverlay;
    resultCard;
    levelsOverlay;
    jointInspector;
    statusToast;
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new CadRenderer(canvas);
      this.audio = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.72,
        muteStorageKey: "vbt_muted",
        defaultSfxMinGapMs: 45
      });
      this.isCoarsePointer = window.matchMedia?.("(pointer: coarse)").matches ?? false;
    }
    get currentLevel() {
      return LEVELS[this.levelIndex] ?? LEVELS[0];
    }
    async init() {
      this.cacheDom();
      this.bindUiEvents();
      this.bindCanvasEvents();
      this.bindKeyboardEvents();
      this.renderer.resize();
      window.addEventListener("resize", () => this.renderer.resize());
      const [, , loadedSave] = await Promise.all([
        this.renderer.loadAssets(),
        this.audio.load({
          bgm: "assets/audio/bgm_drafting.mp3",
          node_snap: "assets/audio/node_snap.wav",
          strut_place: "assets/audio/strut_place.wav",
          erase: "assets/audio/erase.wav",
          ui_click: "assets/audio/ui_click.wav",
          stress_creak: "assets/audio/stress_creak.wav",
          beam_snap: "assets/audio/beam_snap.wav",
          splash: "assets/audio/splash.wav",
          level_clear: "assets/audio/level_clear.wav"
        }),
        loadState(SAVE_KEY, DEFAULT_SAVE)
      ]);
      this.hydrateSave(loadedSave);
      registerAutoSave(
        () => ({ [SAVE_KEY]: this.saveData }),
        { intervalMs: 12e3 }
      );
      this.levelIndex = 0;
      this.setupTitleDemo();
      this.updateMuteButton();
      this.exposeWindowGame();
      this.lastFrameMs = performance.now();
      this.rafId = requestAnimationFrame((now) => this.loop(now));
    }
    hydrateSave(raw) {
      if (!raw || typeof raw !== "object") {
        this.saveData = structuredClone(DEFAULT_SAVE);
        return;
      }
      const unlocked = Number.isFinite(raw.unlockedLevel) ? Math.max(0, Math.min(LEVELS.length - 1, raw.unlockedLevel)) : 0;
      const cur = Number.isFinite(raw.currentLevelIndex) ? Math.max(0, Math.min(unlocked, raw.currentLevelIndex)) : 0;
      this.saveData = {
        schemaVersion: 1,
        unlockedLevel: unlocked,
        currentLevelIndex: cur,
        levels: raw.levels && typeof raw.levels === "object" ? { ...raw.levels } : {}
      };
      this.recomputeTotalScore();
    }
    recomputeTotalScore() {
      let score = 0;
      for (const lvl of LEVELS) {
        const prog = this.saveData.levels[lvl.id];
        if (prog?.cleared) {
          score += 1e3 + prog.stars * 500 + Math.max(0, lvl.budget - prog.bestCost);
        }
      }
      this.totalScore = score;
    }
    cacheDom() {
      this.uiLayer = document.getElementById("ui-layer");
      this.titleOverlay = document.getElementById("title-overlay");
      this.resultOverlay = document.getElementById("result-overlay");
      this.resultCard = document.getElementById("result-card");
      this.levelsOverlay = document.getElementById("levels-overlay");
      this.jointInspector = document.getElementById("joint-inspector");
      this.statusToast = document.getElementById("status-toast");
      const hintEl = document.getElementById("hud-hint-short");
      if (hintEl && this.isCoarsePointer) {
        hintEl.textContent = "TAP OR DRAG NODES";
      }
    }
    unlockAudioOnce() {
      if (this.audioUnlocked) return;
      this.audioUnlocked = true;
      this.audio.unlock();
      this.audio.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
    }
    bindUiEvents() {
      document.getElementById("btn-start").addEventListener("click", () => {
        this.unlockAudioOnce();
        this.audio.playSfx("ui_click");
        this.startGame();
      });
      document.getElementById("tool-road").addEventListener("click", () => {
        this.unlockAudioOnce();
        this.audio.playSfx("ui_click");
        this.setTool("road");
      });
      document.getElementById("tool-strut").addEventListener("click", () => {
        this.unlockAudioOnce();
        this.audio.playSfx("ui_click");
        this.setTool("strut");
      });
      document.getElementById("tool-erase").addEventListener("click", () => {
        this.unlockAudioOnce();
        this.audio.playSfx("ui_click");
        this.setTool("erase");
      });
      document.getElementById("btn-undo").addEventListener("click", () => {
        this.unlockAudioOnce();
        this.undo();
      });
      document.getElementById("btn-clear").addEventListener("click", () => {
        this.unlockAudioOnce();
        this.audio.playSfx("erase");
        this.clearBridge();
      });
      document.getElementById("btn-run").addEventListener("click", () => {
        this.unlockAudioOnce();
        this.audio.playSfx("ui_click");
        if (this.mode === "build") {
          this.runTest();
        } else {
          this.stopTest();
        }
      });
      document.getElementById("btn-vectors").addEventListener("click", () => {
        this.unlockAudioOnce();
        this.audio.playSfx("ui_click");
        this.showVectors = !this.showVectors;
        document.getElementById("btn-vectors").classList.toggle("active", this.showVectors);
        this.showToast(this.showVectors ? "FORCE VECTORS & \u03A3F ENABLED" : "FORCE VECTORS HIDDEN");
      });
      document.getElementById("btn-guide").addEventListener("click", () => {
        this.unlockAudioOnce();
        this.audio.playSfx("ui_click");
        this.showGuide = !this.showGuide;
        document.getElementById("btn-guide").classList.toggle("active", this.showGuide);
        this.showToast(this.showGuide ? "TRUSS BLUEPRINT GUIDE ON" : "BLUEPRINT GUIDE OFF");
      });
      document.getElementById("btn-mute").addEventListener("click", () => {
        this.unlockAudioOnce();
        this.audio.toggleMute();
        this.updateMuteButton();
      });
      document.getElementById("btn-levels").addEventListener("click", () => {
        this.unlockAudioOnce();
        this.audio.playSfx("ui_click");
        this.openLevelsModal();
      });
      document.getElementById("btn-levels-close").addEventListener("click", () => {
        this.audio.playSfx("ui_click");
        this.levelsOverlay.classList.add("hud-hidden");
      });
      document.getElementById("btn-res-edit").addEventListener("click", () => {
        this.audio.playSfx("ui_click");
        this.stopTest();
      });
      document.getElementById("btn-res-next").addEventListener("click", () => {
        this.audio.playSfx("ui_click");
        if (this.levelIndex + 1 < LEVELS.length) {
          this.loadLevel(this.levelIndex + 1);
        } else {
          this.openLevelsModal();
        }
      });
    }
    bindKeyboardEvents() {
      window.addEventListener("keydown", (e) => {
        if (this.screen === "title") {
          if (e.code === "Space" || e.code === "Enter") {
            e.preventDefault();
            this.unlockAudioOnce();
            this.startGame();
          }
          return;
        }
        if (e.code === "Digit1") this.setTool("road");
        else if (e.code === "Digit2") this.setTool("strut");
        else if (e.code === "Digit3" || e.code === "KeyE") this.setTool("erase");
        else if (e.code === "KeyZ") this.undo();
        else if (e.code === "KeyV") {
          this.showVectors = !this.showVectors;
          document.getElementById("btn-vectors").classList.toggle("active", this.showVectors);
        } else if (e.code === "KeyG") {
          this.showGuide = !this.showGuide;
          document.getElementById("btn-guide").classList.toggle("active", this.showGuide);
        } else if (e.code === "Space") {
          e.preventDefault();
          if (this.mode === "build") this.runTest();
          else this.stopTest();
        } else if (e.code === "Escape") {
          this.selectedNodeId = null;
          this.dragPreview = null;
          this.levelsOverlay.classList.add("hud-hidden");
        }
      });
    }
    bindCanvasEvents() {
      this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
      this.canvas.addEventListener("pointerdown", (e) => {
        this.unlockAudioOnce();
        if (this.screen !== "playing") return;
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        if (this.mode === "sim") {
          const hitNode2 = this.findNodeAtScreen(sx, sy, 26);
          this.selectedNodeId = hitNode2 ? hitNode2.id : null;
          this.updateJointInspector();
          return;
        }
        if (this.mode !== "build") return;
        if (e.button === 2 || this.tool === "erase") {
          this.handleEraseAt(sx, sy);
          return;
        }
        this.canvas.setPointerCapture(e.pointerId);
        const hitNode = this.findNodeAtScreen(sx, sy, this.isCoarsePointer ? 32 : 24);
        if (hitNode) {
          if (this.selectedNodeId !== null && this.selectedNodeId !== hitNode.id) {
            const fromNode = this.nodes.find((n) => n.id === this.selectedNodeId);
            if (fromNode && this.tryPlaceMember(fromNode, hitNode.x, hitNode.y)) {
              this.selectedNodeId = hitNode.id;
              return;
            }
          }
          this.selectedNodeId = hitNode.id;
          this.isDragging = true;
          this.dragStartScreen = { x: sx, y: sy };
          this.updateDragPreview(hitNode, sx, sy);
        } else if (this.selectedNodeId !== null) {
          const fromNode = this.nodes.find((n) => n.id === this.selectedNodeId);
          if (fromNode) {
            const snapped = this.snapWorldPoint(sx, sy);
            if (this.tryPlaceMember(fromNode, snapped.x, snapped.y)) {
              const newNode = this.findNodeAtWorld(snapped.x, snapped.y, 0.2);
              this.selectedNodeId = newNode ? newNode.id : null;
              return;
            }
          }
          this.selectedNodeId = null;
        }
      });
      this.canvas.addEventListener("pointermove", (e) => {
        if (this.screen !== "playing") return;
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        if (this.isDragging && this.selectedNodeId !== null && this.mode === "build") {
          const fromNode = this.nodes.find((n) => n.id === this.selectedNodeId);
          if (fromNode) {
            this.updateDragPreview(fromNode, sx, sy);
          }
          return;
        }
        const hitNode = this.findNodeAtScreen(sx, sy, 22);
        this.hoveredNodeId = hitNode ? hitNode.id : null;
        if (!hitNode && this.tool === "erase" && this.mode === "build") {
          const hitMem = this.findMemberAtScreen(sx, sy, 14);
          this.hoveredMemberId = hitMem ? hitMem.id : null;
        } else {
          this.hoveredMemberId = null;
        }
        this.updateJointInspector();
      });
      this.canvas.addEventListener("pointerup", (e) => {
        if (!this.isDragging) return;
        this.isDragging = false;
        if (this.canvas.hasPointerCapture(e.pointerId)) {
          this.canvas.releasePointerCapture(e.pointerId);
        }
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const moved = Math.hypot(sx - this.dragStartScreen.x, sy - this.dragStartScreen.y);
        if (moved > 14 && this.dragPreview && this.dragPreview.valid) {
          const fromNode = this.dragPreview.fromNode;
          const tx = this.dragPreview.toX;
          const ty = this.dragPreview.toY;
          if (this.tryPlaceMember(fromNode, tx, ty)) {
            const endNode = this.findNodeAtWorld(tx, ty, 0.2);
            this.selectedNodeId = endNode ? endNode.id : null;
          }
        }
        this.dragPreview = null;
      });
    }
    setupTitleDemo() {
      this.screen = "title";
      this.mode = "sim";
      this.levelIndex = 0;
      this.buildFromGhost(this.currentLevel.ghostGuide);
      this.resetTruckToStart();
    }
    startGame() {
      this.screen = "playing";
      this.titleOverlay.classList.add("hud-hidden");
      this.uiLayer.classList.remove("hud-hidden");
      const targetLevel = Math.min(this.saveData.currentLevelIndex, this.saveData.unlockedLevel);
      this.loadLevel(targetLevel);
    }
    loadLevel(index) {
      this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
      this.saveData.currentLevelIndex = this.levelIndex;
      this.mode = "build";
      this.resultOverlay.classList.add("hud-hidden");
      this.levelsOverlay.classList.add("hud-hidden");
      this.selectedNodeId = null;
      this.hoveredNodeId = null;
      this.dragPreview = null;
      this.history = [];
      this.peakStressRun = 0;
      this.showGuide = this.levelIndex === 0;
      document.getElementById("btn-guide").classList.toggle("active", this.showGuide);
      this.resetBridgeToAnchors();
      this.resetTruckToStart();
      this.setTool("road");
      this.solveBuildStatic();
      this.syncHud();
      this.showToast(`${this.currentLevel.code}: ${this.currentLevel.subtitle}`);
    }
    resetBridgeToAnchors() {
      this.nodes = [];
      this.members = [];
      this.nextNodeId = 1;
      this.nextMemberId = 1;
      for (const a of this.currentLevel.anchors) {
        this.nodes.push({
          id: this.nextNodeId++,
          x: a.x,
          y: a.y,
          anchor: true,
          label: a.label
        });
      }
      this.currentCost = 0;
    }
    loadGhostBridge() {
      this.pushHistory();
      this.buildFromGhost(this.currentLevel.ghostGuide);
      this.solveBuildStatic();
      this.syncHud();
    }
    buildFromGhost(ghost) {
      this.resetBridgeToAnchors();
      const getOrCreateNode = (x, y) => {
        const existing = this.nodes.find((n) => Math.hypot(n.x - x, n.y - y) < 0.15);
        if (existing) return existing;
        const nd = { id: this.nextNodeId++, x, y, anchor: false };
        this.nodes.push(nd);
        return nd;
      };
      for (const gm of ghost) {
        const a = getOrCreateNode(gm.x1, gm.y1);
        const b = getOrCreateNode(gm.x2, gm.y2);
        if (a.id === b.id) continue;
        const dup = this.members.some(
          (m) => m.a === a.id && m.b === b.id || m.a === b.id && m.b === a.id
        );
        if (!dup) {
          this.members.push({ id: this.nextMemberId++, a: a.id, b: b.id, type: gm.type });
        }
      }
      this.currentCost = computeBridgeCost(this.nodes, this.members);
    }
    resetTruckToStart() {
      const spec = this.currentLevel.truck;
      this.truck = {
        x: -spec.widthMeters * 0.65 - 0.6,
        y: 0,
        vx: spec.speedMps,
        vy: 0,
        angle: 0,
        omega: 0,
        wheelSpin: 0,
        falling: false,
        splashed: false
      };
    }
    setTool(tool) {
      this.tool = tool;
      this.selectedNodeId = null;
      this.dragPreview = null;
      document.getElementById("tool-road").classList.toggle("active", tool === "road");
      document.getElementById("tool-strut").classList.toggle("active", tool === "strut");
      document.getElementById("tool-erase").classList.toggle("danger-active", tool === "erase");
    }
    pushHistory() {
      this.history.push({
        nodes: this.nodes.map((n) => ({ ...n })),
        members: this.members.map((m) => ({ ...m })),
        nextNodeId: this.nextNodeId,
        nextMemberId: this.nextMemberId
      });
      if (this.history.length > 40) this.history.shift();
    }
    undo() {
      if (this.mode !== "build" || this.history.length === 0) return;
      const prev = this.history.pop();
      this.nodes = prev.nodes;
      this.members = prev.members;
      this.nextNodeId = prev.nextNodeId;
      this.nextMemberId = prev.nextMemberId;
      this.selectedNodeId = null;
      this.audio.playSfx("erase");
      this.currentCost = computeBridgeCost(this.nodes, this.members);
      this.solveBuildStatic();
      this.syncHud();
    }
    clearBridge() {
      if (this.mode !== "build") return;
      if (this.members.length === 0) return;
      this.pushHistory();
      this.resetBridgeToAnchors();
      this.selectedNodeId = null;
      this.solveBuildStatic();
      this.syncHud();
    }
    snapWorldPoint(sx, sy) {
      const existing = this.findNodeAtScreen(sx, sy, 22);
      if (existing) return { x: existing.x, y: existing.y };
      const w = this.renderer.screenToWorld(sx, sy);
      const rx = Math.round(w.x);
      const ry = Math.round(w.y);
      const span = this.currentLevel.spanMeters;
      return {
        x: Math.max(0, Math.min(span, rx)),
        y: Math.max(Math.ceil(this.currentLevel.waterY + 1), Math.min(7, ry))
      };
    }
    updateDragPreview(fromNode, sx, sy) {
      const target = this.snapWorldPoint(sx, sy);
      const dx = target.x - fromNode.x;
      const dy = target.y - fromNode.y;
      const len = Math.hypot(dx, dy);
      const mType = this.tool === "road" ? "road" : "strut";
      const maxLen = getMemberMaxLength(mType);
      const cost = Math.round(len * MATERIAL_SPEC[mType].costPerMeter);
      let angleDeg = Math.atan2(dy, dx) * 180 / Math.PI;
      if (angleDeg < 0) angleDeg += 360;
      let valid = true;
      let reason;
      if (len < 0.4) {
        valid = false;
        reason = "TOO SHORT";
      } else if (len > maxLen + 0.05) {
        valid = false;
        reason = `MAX ${maxLen.toFixed(1)}m`;
      } else if (this.currentCost + cost > this.currentLevel.budget) {
        valid = false;
        reason = "OVER BUDGET";
      } else {
        const endNode = this.findNodeAtWorld(target.x, target.y, 0.15);
        if (endNode) {
          const dup = this.members.some(
            (m) => m.a === fromNode.id && m.b === endNode.id || m.a === endNode.id && m.b === fromNode.id
          );
          if (dup) {
            valid = false;
            reason = "EXISTS";
          }
        }
      }
      this.dragPreview = {
        fromNode,
        toX: target.x,
        toY: target.y,
        valid,
        reason,
        length: len,
        cost,
        angleDeg
      };
    }
    tryPlaceMember(fromNode, tx, ty) {
      const dx = tx - fromNode.x;
      const dy = ty - fromNode.y;
      const len = Math.hypot(dx, dy);
      const mType = this.tool === "road" ? "road" : "strut";
      const maxLen = getMemberMaxLength(mType);
      const cost = Math.round(len * MATERIAL_SPEC[mType].costPerMeter);
      if (len < 0.4) return false;
      if (len > maxLen + 0.05) {
        this.showToast(`MEMBER TOO LONG (MAX ${maxLen.toFixed(1)}m)`);
        return false;
      }
      if (this.currentCost + cost > this.currentLevel.budget) {
        this.showToast("EXCEEDS MATERIAL BUDGET!");
        return false;
      }
      let endNode = this.findNodeAtWorld(tx, ty, 0.18);
      if (endNode) {
        const dup = this.members.some(
          (m) => m.a === fromNode.id && m.b === endNode.id || m.a === endNode.id && m.b === fromNode.id
        );
        if (dup) return false;
      }
      this.pushHistory();
      if (!endNode) {
        endNode = { id: this.nextNodeId++, x: tx, y: ty, anchor: false };
        this.nodes.push(endNode);
        this.audio.playSfx("node_snap", { jitter: 0.05 });
      }
      this.members.push({
        id: this.nextMemberId++,
        a: fromNode.id,
        b: endNode.id,
        type: mType
      });
      this.audio.playSfx("strut_place", { jitter: 0.06 });
      this.currentCost = computeBridgeCost(this.nodes, this.members);
      this.solveBuildStatic();
      this.syncHud();
      return true;
    }
    handleEraseAt(sx, sy) {
      const hitMem = this.findMemberAtScreen(sx, sy, 16);
      if (hitMem) {
        this.pushHistory();
        this.members = this.members.filter((m) => m.id !== hitMem.id);
        this.pruneOrphanNodes();
        this.audio.playSfx("erase");
        this.currentCost = computeBridgeCost(this.nodes, this.members);
        this.solveBuildStatic();
        this.syncHud();
        return;
      }
      const hitNode = this.findNodeAtScreen(sx, sy, 22);
      if (hitNode && !hitNode.anchor) {
        this.pushHistory();
        this.members = this.members.filter((m) => m.a !== hitNode.id && m.b !== hitNode.id);
        this.nodes = this.nodes.filter((n) => n.id !== hitNode.id);
        this.pruneOrphanNodes();
        this.audio.playSfx("erase");
        this.currentCost = computeBridgeCost(this.nodes, this.members);
        this.solveBuildStatic();
        this.syncHud();
      }
    }
    pruneOrphanNodes() {
      const used = /* @__PURE__ */ new Set();
      for (const m of this.members) {
        used.add(m.a);
        used.add(m.b);
      }
      this.nodes = this.nodes.filter((n) => n.anchor || used.has(n.id));
    }
    findNodeAtScreen(sx, sy, radiusPx) {
      let best = null;
      let bestDist = radiusPx;
      for (const nd of this.nodes) {
        const sp = this.renderer.worldToScreen(nd.x, nd.y);
        const d = Math.hypot(sp.x - sx, sp.y - sy);
        if (d < bestDist) {
          bestDist = d;
          best = nd;
        }
      }
      return best;
    }
    findNodeAtWorld(wx, wy, tol) {
      for (const nd of this.nodes) {
        if (Math.hypot(nd.x - wx, nd.y - wy) <= tol) return nd;
      }
      return null;
    }
    findMemberAtScreen(sx, sy, tolPx) {
      let best = null;
      let bestDist = tolPx;
      for (const m of this.members) {
        const na = this.nodes.find((n) => n.id === m.a);
        const nb = this.nodes.find((n) => n.id === m.b);
        if (!na || !nb) continue;
        const p1 = this.renderer.worldToScreen(na.x, na.y);
        const p2 = this.renderer.worldToScreen(nb.x, nb.y);
        const d = distToSegment(sx, sy, p1.x, p1.y, p2.x, p2.y);
        if (d < bestDist) {
          bestDist = d;
          best = m;
        }
      }
      return best;
    }
    solveBuildStatic() {
      if (this.members.length === 0) {
        this.solution = null;
        return;
      }
      this.solution = solveTruss(this.nodes, this.members, [], true);
    }
    runTest() {
      if (this.mode !== "build") return;
      const roadCount = this.members.filter((m) => m.type === "road").length;
      if (roadCount === 0) {
        this.showToast("PLACE ROAD DECK BEAMS ACROSS THE GORGE FIRST");
        return;
      }
      this.mode = "sim";
      this.selectedNodeId = null;
      this.dragPreview = null;
      this.peakStressRun = 0;
      this.collapseBannerShown = false;
      this.resultOverlay.classList.add("hud-hidden");
      this.resetTruckToStart();
      document.getElementById("build-tools").classList.add("hud-hidden");
      const runBtn = document.getElementById("btn-run");
      runBtn.textContent = "\u25A0 EDIT";
      runBtn.classList.remove("primary-run");
      runBtn.classList.add("primary-stop");
      this.syncHud();
    }
    stopTest() {
      this.mode = "build";
      this.resultOverlay.classList.add("hud-hidden");
      this.resetTruckToStart();
      this.solveBuildStatic();
      document.getElementById("build-tools").classList.remove("hud-hidden");
      const runBtn = document.getElementById("btn-run");
      runBtn.textContent = "\u25B6 RUN TEST";
      runBtn.classList.remove("primary-stop");
      runBtn.classList.add("primary-run");
      this.syncHud();
    }
    loop(now) {
      const rawDt = Math.min(0.05, Math.max(1e-3, (now - this.lastFrameMs) / 1e3));
      this.lastFrameMs = now;
      if (!this.paused) {
        this.stepSimulation(rawDt);
      }
      this.renderFrame(rawDt);
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
    stepSimulation(dt) {
      this.time += dt;
      if (this.creakCooldown > 0) this.creakCooldown -= dt;
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) {
          this.statusToast.classList.add("hud-hidden");
        }
      }
      if (this.screen === "title") {
        this.stepTitleDemo(dt);
        return;
      }
      if (this.mode === "sim") {
        this.stepActiveSim(dt);
      } else if (this.mode === "collapse") {
        const ev = this.collapse.step(
          dt,
          this.truck,
          this.currentLevel.waterY,
          this.currentLevel.spanMeters
        );
        if (ev.beamSnapped) this.audio.playSfx("beam_snap", { jitter: 0.1 });
        if (ev.splashed) this.audio.playSfx("splash", { jitter: 0.08 });
        if (!this.collapseBannerShown && this.collapse.elapsed > 2.2) {
          this.collapseBannerShown = true;
          this.showResultOverlay(false, this.collapse.failureReason);
        }
      }
    }
    stepTitleDemo(dt) {
      const spec = this.currentLevel.truck;
      const span = this.currentLevel.spanMeters;
      this.truck.x += spec.speedMps * 0.85 * dt;
      if (this.truck.x > span + 4.5) {
        this.resetTruckToStart();
      }
      const { loads, surfaceY, slopeRad } = this.computeTruckLoadsAndDeckContact();
      this.solution = solveTruss(this.nodes, this.members, loads, true);
      this.truck.y = surfaceY;
      this.truck.angle = slopeRad;
    }
    stepActiveSim(dt) {
      const spec = this.currentLevel.truck;
      const span = this.currentLevel.spanMeters;
      this.truck.x += spec.speedMps * dt;
      this.truck.vx = spec.speedMps;
      const { loads, surfaceY, slopeRad, missingDeck } = this.computeTruckLoadsAndDeckContact();
      this.solution = solveTruss(this.nodes, this.members, loads, true);
      if (this.solution) {
        this.peakStressRun = Math.max(this.peakStressRun, this.solution.maxStressRatio);
      }
      this.truck.y = surfaceY;
      this.truck.angle = slopeRad;
      if (this.solution && this.solution.maxStressRatio > 0.78 && this.creakCooldown <= 0) {
        this.audio.playSfx("stress_creak", { volume: 0.55, jitter: 0.08 });
        this.creakCooldown = 0.65;
      }
      if (missingDeck) {
        this.triggerCollapse(null, "ROAD DECK GAP \u2014 UNSUPPORTED AXLE FELL INTO GORGE");
        return;
      }
      if (this.solution && this.solution.maxStressRatio >= 1) {
        const failId = this.solution.mostStressedMemberId;
        const mf = failId !== null ? this.solution.memberForces.get(failId) : null;
        const pct = Math.round((mf?.stressRatio ?? this.solution.maxStressRatio) * 100);
        const modeTxt = mf && mf.axialForce < 0 ? "COMPRESSION BUCKLING" : "TENSION FRACTURE";
        this.triggerCollapse(failId, `${modeTxt} AT ${pct}% YIELD LIMIT`);
        return;
      }
      if (this.truck.x >= span + 2.2) {
        this.triggerVictory();
        return;
      }
      this.syncHud();
      if (this.selectedNodeId !== null || this.hoveredNodeId !== null) {
        this.updateJointInspector();
      }
    }
    computeTruckLoadsAndDeckContact() {
      const spec = this.currentLevel.truck;
      const span = this.currentLevel.spanMeters;
      const totalWeightKN = spec.massTons * 9.81;
      const loads = [];
      const roadBeams = this.members.filter((m) => m.type === "road");
      const nodeMap = /* @__PURE__ */ new Map();
      this.nodes.forEach((n) => nodeMap.set(n.id, n));
      let missingDeck = false;
      const axleYs = [];
      const axleXs = [];
      for (let i = 0; i < spec.axleOffsets.length; i++) {
        const ax = this.truck.x + spec.axleOffsets[i];
        const aw = totalWeightKN * spec.axleWeights[i];
        axleXs.push(ax);
        if (ax <= 0.1 || ax >= span - 0.1) {
          axleYs.push(0);
          continue;
        }
        let foundBeam = null;
        for (const m of roadBeams) {
          const na = nodeMap.get(m.a);
          const nb = nodeMap.get(m.b);
          if (!na || !nb) continue;
          const minX = Math.min(na.x, nb.x);
          const maxX = Math.max(na.x, nb.x);
          if (ax >= minX - 0.08 && ax <= maxX + 0.08 && maxX - minX > 0.25) {
            const left = na.x <= nb.x ? na : nb;
            const right = na.x <= nb.x ? nb : na;
            const t = Math.max(0, Math.min(1, (ax - left.x) / (right.x - left.x)));
            foundBeam = { a: left, b: right, t };
            break;
          }
        }
        if (!foundBeam) {
          missingDeck = true;
          axleYs.push(-0.2);
        } else {
          loads.push({ nodeId: foundBeam.a.id, fx: 0, fy: -aw * (1 - foundBeam.t) });
          loads.push({ nodeId: foundBeam.b.id, fx: 0, fy: -aw * foundBeam.t });
          const da = this.solution?.displacements.get(foundBeam.a.id);
          const db = this.solution?.displacements.get(foundBeam.b.id);
          const ya = foundBeam.a.y + (da ? da.uy * 2.6 : 0);
          const yb = foundBeam.b.y + (db ? db.uy * 2.6 : 0);
          axleYs.push(ya * (1 - foundBeam.t) + yb * foundBeam.t);
        }
      }
      const avgY = axleYs.reduce((a, b) => a + b, 0) / Math.max(1, axleYs.length);
      let slopeRad = 0;
      if (axleXs.length >= 2) {
        const dx = axleXs[axleXs.length - 1] - axleXs[0];
        const dy = axleYs[axleYs.length - 1] - axleYs[0];
        slopeRad = Math.atan2(dy, Math.max(0.5, dx));
      }
      return { loads, surfaceY: avgY, slopeRad, missingDeck };
    }
    triggerCollapse(snappedMemberId, reason) {
      this.mode = "collapse";
      this.audio.playSfx("beam_snap");
      navigator.vibrate?.(35);
      this.collapse.init(
        this.nodes,
        this.members,
        this.solution,
        snappedMemberId,
        this.truck,
        reason
      );
      this.syncHud();
    }
    triggerVictory() {
      this.mode = "victory";
      this.audio.playSfx("level_clear");
      const lvl = this.currentLevel;
      const budgetRatio = this.currentCost / lvl.budget;
      let stars = 1;
      if (budgetRatio <= 0.92 && this.peakStressRun <= 0.92) stars = 2;
      if (budgetRatio <= 0.82 && this.peakStressRun <= 0.85) stars = 3;
      const prev = this.saveData.levels[lvl.id];
      this.saveData.levels[lvl.id] = {
        cleared: true,
        bestCost: prev ? Math.min(prev.bestCost, this.currentCost) : this.currentCost,
        bestPeakStress: prev ? Math.min(prev.bestPeakStress, this.peakStressRun) : this.peakStressRun,
        stars: prev ? Math.max(prev.stars, stars) : stars
      };
      if (this.levelIndex + 1 > this.saveData.unlockedLevel && this.levelIndex + 1 < LEVELS.length) {
        this.saveData.unlockedLevel = this.levelIndex + 1;
      }
      this.recomputeTotalScore();
      void saveState(SAVE_KEY, this.saveData);
      this.showResultOverlay(
        true,
        `${lvl.truck.name} (${lvl.truck.massTons}t) crossed safely with equilibrium maintained!`,
        stars
      );
      this.syncHud();
    }
    showResultOverlay(win, detail, stars = 0) {
      this.resultOverlay.classList.remove("hud-hidden");
      this.resultCard.classList.toggle("is-win", win);
      this.resultCard.classList.toggle("is-fail", !win);
      document.getElementById("result-title").textContent = win ? "SPAN CERTIFIED" : "STRUCTURAL COLLAPSE";
      document.getElementById("result-detail").textContent = detail;
      document.getElementById("res-cost").textContent = `$${this.currentCost.toLocaleString()}`;
      document.getElementById("res-stress").textContent = `${Math.round(this.peakStressRun * 100)}%`;
      document.getElementById("res-rating").textContent = win ? "\u2605".repeat(stars) + "\u2606".repeat(3 - stars) : "FAIL";
      const nextBtn = document.getElementById("btn-res-next");
      if (win) {
        nextBtn.classList.remove("hud-hidden");
        nextBtn.textContent = this.levelIndex + 1 < LEVELS.length ? "NEXT SPAN \u25B6" : "ALL SPANS \u2605";
      } else {
        nextBtn.classList.add("hud-hidden");
      }
    }
    openLevelsModal() {
      const grid = document.getElementById("levels-grid");
      grid.innerHTML = "";
      LEVELS.forEach((lvl, idx) => {
        const unlocked = idx <= this.saveData.unlockedLevel;
        const prog = this.saveData.levels[lvl.id];
        const btn = document.createElement("button");
        btn.className = `lvl-item${!unlocked ? " locked" : ""}${idx === this.levelIndex ? " current" : ""}`;
        const starsStr = prog?.cleared ? "\u2605".repeat(prog.stars) + "\u2606".repeat(3 - prog.stars) : unlocked ? "OPEN" : "LOCKED";
        btn.innerHTML = `
        <div class="li-num">${lvl.code} \xB7 ${starsStr}</div>
        <div class="li-title">${lvl.name}</div>
        <div class="li-meta">Span: ${lvl.spanMeters}m \xB7 Load: ${lvl.truck.massTons}t<br/>Budget: $${lvl.budget.toLocaleString()}</div>
      `;
        if (unlocked) {
          btn.addEventListener("click", () => {
            this.audio.playSfx("ui_click");
            this.loadLevel(idx);
          });
        }
        grid.appendChild(btn);
      });
      this.levelsOverlay.classList.remove("hud-hidden");
    }
    syncHud() {
      const lvl = this.currentLevel;
      document.getElementById("hud-level-code").textContent = lvl.code;
      document.getElementById("hud-level-name").textContent = lvl.name;
      const budgetEl = document.getElementById("hud-budget");
      budgetEl.textContent = `$${this.currentCost.toLocaleString()} / $${lvl.budget.toLocaleString()}`;
      budgetEl.classList.toggle("over-budget", this.currentCost > lvl.budget);
      const bar = document.getElementById("hud-budget-bar");
      const pct = Math.min(100, this.currentCost / lvl.budget * 100);
      bar.style.width = `${pct}%`;
      bar.style.background = pct > 95 ? "#ff4757" : pct > 80 ? "#ffbe3d" : "#29d3ff";
      document.getElementById("hud-load").textContent = `${lvl.truck.massTons} t`;
      const stressPct = Math.round(
        (this.mode === "sim" ? this.solution?.maxStressRatio ?? 0 : this.peakStressRun || (this.solution?.maxStressRatio ?? 0)) * 100
      );
      const stressEl = document.getElementById("hud-stress");
      stressEl.textContent = `${stressPct}%`;
      stressEl.style.color = stressPct >= 95 ? "#ff4757" : stressPct >= 70 ? "#ffbe3d" : "#2ee59d";
    }
    updateJointInspector() {
      const nid = this.hoveredNodeId ?? this.selectedNodeId;
      if (nid === null || !this.solution || this.mode === "collapse") {
        this.jointInspector.classList.add("hud-hidden");
        return;
      }
      const info = this.solution.jointInfo.get(nid);
      if (!info || info.components.length === 0) {
        this.jointInspector.classList.add("hud-hidden");
        return;
      }
      const topComps = [...info.components].sort((a, b) => Math.abs(b.axialForce) - Math.abs(a.axialForce)).slice(0, 4);
      let rowsHtml = "";
      for (const c of topComps) {
        const cls = c.axialForce >= 0 ? "txt-tension" : "txt-compress";
        const tag = c.axialForce >= 0 ? "T" : "C";
        rowsHtml += `
        <div class="ji-row">
          <span class="${cls}">${tag} ${Math.abs(c.axialForce).toFixed(0)}kN @ ${Math.round(c.angleDeg)}\xB0</span>
          <span>cos=${c.cosTheta.toFixed(2)} sin=${c.sinTheta.toFixed(2)}</span>
        </div>
      `;
      }
      const reactRow = info.isAnchor ? `<div class="ji-row"><span class="txt-amber">ANCHOR R</span><span>Rx=${info.reactFx.toFixed(0)} Ry=${info.reactFy.toFixed(0)} kN</span></div>` : "";
      this.jointInspector.innerHTML = `
      <div class="ji-title">
        <span>JOINT #${nid} ${info.isAnchor ? "(ANCHOR)" : "(PIN)"}</span>
        <span>${info.components.length} MBRS</span>
      </div>
      <div class="ji-eq">\u03A3Fx = ${info.sumFx.toFixed(1)} kN \xB7 \u03A3Fy = ${info.sumFy.toFixed(1)} kN</div>
      ${rowsHtml}
      ${reactRow}
    `;
      this.jointInspector.classList.remove("hud-hidden");
    }
    updateMuteButton() {
      const btn = document.getElementById("btn-mute");
      if (btn) btn.textContent = this.audio.isMuted() ? "\u{1F507}" : "\u{1F50A}";
    }
    showToast(msg) {
      this.statusToast.textContent = msg;
      this.statusToast.classList.remove("hud-hidden");
      this.toastTimer = 2.8;
    }
    renderFrame(dt) {
      const state = {
        level: this.currentLevel,
        mode: this.mode,
        tool: this.tool,
        nodes: this.nodes,
        members: this.members,
        solution: this.solution,
        truck: this.truck,
        collapse: this.collapse,
        showVectors: this.showVectors,
        showGuide: this.showGuide,
        hoveredNodeId: this.hoveredNodeId,
        hoveredMemberId: this.hoveredMemberId,
        selectedNodeId: this.selectedNodeId,
        dragPreview: this.dragPreview,
        time: this.time
      };
      this.renderer.updateCamera(state, dt);
      this.renderer.render(state);
    }
    exposeWindowGame() {
      const self = this;
      window.game = {
        get state() {
          return {
            screen: self.screen,
            mode: self.mode,
            levelIndex: self.levelIndex,
            levelName: self.currentLevel.name,
            score: self.totalScore,
            lives: 1,
            cost: self.currentCost,
            budget: self.currentLevel.budget,
            peakStress: Math.round(self.peakStressRun * 100),
            nodeCount: self.nodes.length,
            memberCount: self.members.length,
            player: { x: Math.round(self.truck.x * 100) / 100, y: Math.round(self.truck.y * 100) / 100 }
          };
        },
        sim(seconds) {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            self.stepSimulation(dt);
          }
          self.renderFrame(dt);
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
          self.lastFrameMs = performance.now();
        },
        startGame() {
          self.startGame();
        },
        loadGhostBridge() {
          self.loadGhostBridge();
        },
        runTest() {
          self.runTest();
        },
        stopTest() {
          self.stopTest();
        },
        selectLevel(idx) {
          self.loadLevel(idx);
        }
      };
    }
  };
  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  // src/main.ts
  async function bootstrap() {
    if (document.fonts?.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    const canvas = document.getElementById("game-canvas");
    if (!canvas) {
      throw new Error("Missing #game-canvas element");
    }
    const game = new VectorBridgeGame(canvas);
    await game.init();
  }
  void bootstrap();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9sZXZlbHMudHMiLCAiLi4vc3JjL3NvbHZlci50cyIsICIuLi9zcmMvY29sbGFwc2UudHMiLCAiLi4vc3JjL3JlbmRlcmVyLnRzIiwgIi4uL3NyYy9nYW1lLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgTGV2ZWxDb25maWcsIEdob3N0TWVtYmVyIH0gZnJvbSAnLi90eXBlcyc7XG5cbi8vIE1hdGVyaWFsIHByaWNpbmcgJiBzdHJ1Y3R1cmFsIGNvbnN0YW50c1xuZXhwb3J0IGNvbnN0IE1BVEVSSUFMX1NQRUMgPSB7XG4gIHJvYWQ6IHtcbiAgICBjb3N0UGVyTWV0ZXI6IDEyMCxcbiAgICBtYXhMZW5ndGg6IDUuNSxcbiAgICBFQTogNDgwMDAwLCAvLyBrTiBheGlhbCBzdGlmZm5lc3NcbiAgICB0ZW5zaW9uQ2FwYWNpdHk6IDY0MCwgLy8ga05cbiAgICBjb21wcmVzc2lvbkNhcGFjaXR5OiA2MDAsIC8vIGtOXG4gICAgd2VpZ2h0UGVyTWV0ZXI6IDUuMCwgLy8ga04vbSBkZWFkIGxvYWRcbiAgfSxcbiAgc3RydXQ6IHtcbiAgICBjb3N0UGVyTWV0ZXI6IDY1LFxuICAgIG1heExlbmd0aDogNi41LFxuICAgIEVBOiAzNjAwMDAsIC8vIGtOIGF4aWFsIHN0aWZmbmVzc1xuICAgIHRlbnNpb25DYXBhY2l0eTogNTYwLCAvLyBrTlxuICAgIGNvbXByZXNzaW9uQ2FwYWNpdHk6IDUxMCwgLy8ga04gKGZ1cnRoZXIgcmVkdWNlZCBieSBzbGVuZGVybmVzcyBidWNrbGluZyBmb3IgbG9uZyBzdHJ1dHMpXG4gICAgd2VpZ2h0UGVyTWV0ZXI6IDIuNSwgLy8ga04vbSBkZWFkIGxvYWRcbiAgfSxcbn0gYXMgY29uc3Q7XG5cbmZ1bmN0aW9uIGJ1aWxkV2FycmVuVHJ1c3Moc3BhbjogbnVtYmVyLCBiYXlzOiBudW1iZXIsIGhlaWdodDogbnVtYmVyLCBpbnZlcnRlZCA9IGZhbHNlKTogR2hvc3RNZW1iZXJbXSB7XG4gIGNvbnN0IG1lbWJlcnM6IEdob3N0TWVtYmVyW10gPSBbXTtcbiAgY29uc3QgZHggPSBzcGFuIC8gYmF5cztcbiAgY29uc3QgZGlyID0gaW52ZXJ0ZWQgPyAtMSA6IDE7XG5cbiAgLy8gUm9hZCBkZWNrIHNlZ21lbnRzIGFsb25nIHk9MFxuICBmb3IgKGxldCBpID0gMDsgaSA8IGJheXM7IGkrKykge1xuICAgIG1lbWJlcnMucHVzaCh7IHgxOiBpICogZHgsIHkxOiAwLCB4MjogKGkgKyAxKSAqIGR4LCB5MjogMCwgdHlwZTogJ3JvYWQnIH0pO1xuICB9XG5cbiAgLy8gVG9wIChvciBib3R0b20pIGNob3JkIG5vZGVzIGF0IGhhbGYtYmF5IG9mZnNldHNcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBiYXlzOyBpKyspIHtcbiAgICBjb25zdCBjeCA9IChpICsgMC41KSAqIGR4O1xuICAgIGNvbnN0IGN5ID0gZGlyICogaGVpZ2h0O1xuICAgIG1lbWJlcnMucHVzaCh7IHgxOiBpICogZHgsIHkxOiAwLCB4MjogY3gsIHkyOiBjeSwgdHlwZTogJ3N0cnV0JyB9KTtcbiAgICBtZW1iZXJzLnB1c2goeyB4MTogKGkgKyAxKSAqIGR4LCB5MTogMCwgeDI6IGN4LCB5MjogY3ksIHR5cGU6ICdzdHJ1dCcgfSk7XG4gICAgaWYgKGkgPiAwKSB7XG4gICAgICBtZW1iZXJzLnB1c2goeyB4MTogKGkgLSAwLjUpICogZHgsIHkxOiBjeSwgeDI6IGN4LCB5MjogY3ksIHR5cGU6ICdzdHJ1dCcgfSk7XG4gICAgfVxuICB9XG4gIHJldHVybiBtZW1iZXJzO1xufVxuXG5leHBvcnQgY29uc3QgTEVWRUxTOiBMZXZlbENvbmZpZ1tdID0gW1xuICB7XG4gICAgaWQ6IDEsXG4gICAgY29kZTogJ1NQQU4gMDEnLFxuICAgIG5hbWU6ICdOQVJST1cgQ1JFRUsnLFxuICAgIHN1YnRpdGxlOiAnVHJpYW5ndWxhdGUgYSAxMm0gV2FycmVuIHRydXNzIHRvIGNhcnJ5IGEgMTR0IHN1cnZleSBwaWNrdXAuJyxcbiAgICBzcGFuTWV0ZXJzOiAxMixcbiAgICB3YXRlclk6IC02LjUsXG4gICAgYnVkZ2V0OiA0MjAwLFxuICAgIHRydWNrOiB7XG4gICAgICBuYW1lOiAnVXRpbGl0eSBQaWNrdXAnLFxuICAgICAgc3ByaXRlS2V5OiAndHJ1Y2tfbGlnaHQnLFxuICAgICAgbWFzc1RvbnM6IDE0LFxuICAgICAgd2lkdGhNZXRlcnM6IDMuNCxcbiAgICAgIGhlaWdodE1ldGVyczogMS43LFxuICAgICAgYXhsZU9mZnNldHM6IFstMS4wNSwgMS4wNV0sXG4gICAgICBheGxlV2VpZ2h0czogWzAuNDgsIDAuNTJdLFxuICAgICAgc3BlZWRNcHM6IDMuOCxcbiAgICB9LFxuICAgIGFuY2hvcnM6IFtcbiAgICAgIHsgeDogMCwgeTogMCwgbGFiZWw6ICdBMScgfSxcbiAgICAgIHsgeDogMTIsIHk6IDAsIGxhYmVsOiAnQTInIH0sXG4gICAgXSxcbiAgICBnaG9zdEd1aWRlOiBidWlsZFdhcnJlblRydXNzKDEyLCAzLCAzLCBmYWxzZSksXG4gIH0sXG4gIHtcbiAgICBpZDogMixcbiAgICBjb2RlOiAnU1BBTiAwMicsXG4gICAgbmFtZTogJ1RJTUJFUiBSQVZJTkUnLFxuICAgIHN1YnRpdGxlOiAnTG9uZ2VyIDE2bSBnb3JnZSB3aXRoIGEgMjR0IHN0b25lIGR1bXAgdHJ1Y2suIERlZXBlbiB5b3VyIHRydXNzIScsXG4gICAgc3Bhbk1ldGVyczogMTYsXG4gICAgd2F0ZXJZOiAtNy41LFxuICAgIGJ1ZGdldDogNjIwMCxcbiAgICB0cnVjazoge1xuICAgICAgbmFtZTogJ1N0b25lIER1bXAgVHJ1Y2snLFxuICAgICAgc3ByaXRlS2V5OiAndHJ1Y2tfbWVkaXVtJyxcbiAgICAgIG1hc3NUb25zOiAyNCxcbiAgICAgIHdpZHRoTWV0ZXJzOiA0LjEsXG4gICAgICBoZWlnaHRNZXRlcnM6IDIuMDUsXG4gICAgICBheGxlT2Zmc2V0czogWy0xLjM1LCAtMC40NSwgMS4yNV0sXG4gICAgICBheGxlV2VpZ2h0czogWzAuMzQsIDAuMzQsIDAuMzJdLFxuICAgICAgc3BlZWRNcHM6IDMuNSxcbiAgICB9LFxuICAgIGFuY2hvcnM6IFtcbiAgICAgIHsgeDogMCwgeTogMCwgbGFiZWw6ICdBMScgfSxcbiAgICAgIHsgeDogMCwgeTogLTMsIGxhYmVsOiAnQjEnIH0sXG4gICAgICB7IHg6IDE2LCB5OiAwLCBsYWJlbDogJ0EyJyB9LFxuICAgICAgeyB4OiAxNiwgeTogLTMsIGxhYmVsOiAnQjInIH0sXG4gICAgXSxcbiAgICBnaG9zdEd1aWRlOiBbXG4gICAgICAuLi5idWlsZFdhcnJlblRydXNzKDE2LCA0LCAzLCBmYWxzZSksXG4gICAgICB7IHgxOiAwLCB5MTogLTMsIHgyOiA0LCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTYsIHkxOiAtMywgeDI6IDEyLCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogMyxcbiAgICBjb2RlOiAnU1BBTiAwMycsXG4gICAgbmFtZTogJ1RXSU4tUElFUiBHT1JHRScsXG4gICAgc3VidGl0bGU6ICdVc2UgdGhlIGNlbnRyYWwgcm9jayBwaWVyIGFuY2hvciB0byBjaGFubmVsIGNvbXByZXNzaW9uIGxvYWRzIGRvd253YXJkLicsXG4gICAgc3Bhbk1ldGVyczogMjAsXG4gICAgd2F0ZXJZOiAtOC4wLFxuICAgIGJ1ZGdldDogNzQwMCxcbiAgICBwaWVyWDogMTAsXG4gICAgcGllclRvcFk6IC00LFxuICAgIHRydWNrOiB7XG4gICAgICBuYW1lOiAnSGVhdnkgRHVtcCBUcnVjaycsXG4gICAgICBzcHJpdGVLZXk6ICd0cnVja19tZWRpdW0nLFxuICAgICAgbWFzc1RvbnM6IDM0LFxuICAgICAgd2lkdGhNZXRlcnM6IDQuMixcbiAgICAgIGhlaWdodE1ldGVyczogMi4xLFxuICAgICAgYXhsZU9mZnNldHM6IFstMS40LCAtMC40NSwgMS4zXSxcbiAgICAgIGF4bGVXZWlnaHRzOiBbMC4zNSwgMC4zNSwgMC4zMF0sXG4gICAgICBzcGVlZE1wczogMy40LFxuICAgIH0sXG4gICAgYW5jaG9yczogW1xuICAgICAgeyB4OiAwLCB5OiAwLCBsYWJlbDogJ0ExJyB9LFxuICAgICAgeyB4OiAxMCwgeTogLTQsIGxhYmVsOiAnUDEnIH0sXG4gICAgICB7IHg6IDIwLCB5OiAwLCBsYWJlbDogJ0EyJyB9LFxuICAgIF0sXG4gICAgZ2hvc3RHdWlkZTogW1xuICAgICAgLy8gUm9hZCBkZWNrICg1IGJheXMgb2YgNG0pXG4gICAgICB7IHgxOiAwLCB5MTogMCwgeDI6IDQsIHkyOiAwLCB0eXBlOiAncm9hZCcgfSxcbiAgICAgIHsgeDE6IDQsIHkxOiAwLCB4MjogOCwgeTI6IDAsIHR5cGU6ICdyb2FkJyB9LFxuICAgICAgeyB4MTogOCwgeTE6IDAsIHgyOiAxMiwgeTI6IDAsIHR5cGU6ICdyb2FkJyB9LFxuICAgICAgeyB4MTogMTIsIHkxOiAwLCB4MjogMTYsIHkyOiAwLCB0eXBlOiAncm9hZCcgfSxcbiAgICAgIHsgeDE6IDE2LCB5MTogMCwgeDI6IDIwLCB5MjogMCwgdHlwZTogJ3JvYWQnIH0sXG4gICAgICAvLyBQaWVyIFYtc3RydXRzXG4gICAgICB7IHgxOiAxMCwgeTE6IC00LCB4MjogOCwgeTI6IDAsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDEwLCB5MTogLTQsIHgyOiAxMiwgeTI6IDAsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDEwLCB5MTogLTQsIHgyOiA0LCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTAsIHkxOiAtNCwgeDI6IDE2LCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgLy8gVG9wIHRydXNzIG92ZXIgb3V0ZXIgYmF5c1xuICAgICAgeyB4MTogMCwgeTE6IDAsIHgyOiA0LCB5MjogMywgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogNCwgeTE6IDAsIHgyOiA0LCB5MjogMywgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogNCwgeTE6IDMsIHgyOiA4LCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTIsIHkxOiAwLCB4MjogMTYsIHkyOiAzLCB0eXBlOiAnc3RydXQnIH0sXG4gICAgICB7IHgxOiAxNiwgeTE6IDAsIHgyOiAxNiwgeTI6IDMsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDE2LCB5MTogMywgeDI6IDIwLCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogNCwgeTE6IDMsIHgyOiAxMCwgeTI6IDMsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDEwLCB5MTogMywgeDI6IDE2LCB5MjogMywgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogOCwgeTE6IDAsIHgyOiAxMCwgeTI6IDMsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDEyLCB5MTogMCwgeDI6IDEwLCB5MjogMywgdHlwZTogJ3N0cnV0JyB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogNCxcbiAgICBjb2RlOiAnU1BBTiAwNCcsXG4gICAgbmFtZTogJ0RFRVAgUklWRVIgQ0FOWU9OJyxcbiAgICBzdWJ0aXRsZTogJzIwbSBzaGVlciBjYW55b24gd2l0aCBhIDQydCBzdGVlbC1naXJkZXIgZnJlaWdodCBmbGF0YmVkLicsXG4gICAgc3Bhbk1ldGVyczogMjAsXG4gICAgd2F0ZXJZOiAtOS4wLFxuICAgIGJ1ZGdldDogMTA1MDAsXG4gICAgdHJ1Y2s6IHtcbiAgICAgIG5hbWU6ICdHaXJkZXIgRmxhdGJlZCcsXG4gICAgICBzcHJpdGVLZXk6ICd0cnVja19oZWF2eScsXG4gICAgICBtYXNzVG9uczogNDIsXG4gICAgICB3aWR0aE1ldGVyczogNC44LFxuICAgICAgaGVpZ2h0TWV0ZXJzOiAyLjM1LFxuICAgICAgYXhsZU9mZnNldHM6IFstMS43NSwgLTAuNzUsIDEuNTVdLFxuICAgICAgYXhsZVdlaWdodHM6IFswLjM2LCAwLjM2LCAwLjI4XSxcbiAgICAgIHNwZWVkTXBzOiAzLjIsXG4gICAgfSxcbiAgICBhbmNob3JzOiBbXG4gICAgICB7IHg6IDAsIHk6IDAsIGxhYmVsOiAnQTEnIH0sXG4gICAgICB7IHg6IDAsIHk6IC00LCBsYWJlbDogJ0IxJyB9LFxuICAgICAgeyB4OiAyMCwgeTogMCwgbGFiZWw6ICdBMicgfSxcbiAgICAgIHsgeDogMjAsIHk6IC00LCBsYWJlbDogJ0IyJyB9LFxuICAgIF0sXG4gICAgZ2hvc3RHdWlkZTogW1xuICAgICAgLi4uYnVpbGRXYXJyZW5UcnVzcygyMCwgNSwgNCwgZmFsc2UpLFxuICAgICAgeyB4MTogMCwgeTE6IC00LCB4MjogNCwgeTI6IDAsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDIwLCB5MTogLTQsIHgyOiAxNiwgeTI6IDAsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDAsIHkxOiAtNCwgeDI6IDYsIHkyOiAtMywgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogNiwgeTE6IC0zLCB4MjogNCwgeTI6IDAsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDYsIHkxOiAtMywgeDI6IDgsIHkyOiAwLCB0eXBlOiAnc3RydXQnIH0sXG4gICAgICB7IHgxOiAyMCwgeTE6IC00LCB4MjogMTQsIHkyOiAtMywgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTQsIHkxOiAtMywgeDI6IDE2LCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTQsIHkxOiAtMywgeDI6IDEyLCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogNiwgeTE6IC0zLCB4MjogMTAsIHkyOiAtMywgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTAsIHkxOiAtMywgeDI6IDE0LCB5MjogLTMsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDEwLCB5MTogLTMsIHgyOiA4LCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTAsIHkxOiAtMywgeDI6IDEyLCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogNSxcbiAgICBjb2RlOiAnU1BBTiAwNScsXG4gICAgbmFtZTogJ0hFQVZZIEZSRUlHSFQgU1BBTicsXG4gICAgc3VidGl0bGU6ICcyNG0gbWFzdGVyIHNwYW4gcmF0ZWQgZm9yIGEgNDh0IGhlYXZ5LWhhdWwgZnJlaWdodCBzZW1pLicsXG4gICAgc3Bhbk1ldGVyczogMjQsXG4gICAgd2F0ZXJZOiAtOS41LFxuICAgIGJ1ZGdldDogMTMyMDAsXG4gICAgdHJ1Y2s6IHtcbiAgICAgIG5hbWU6ICdIZWF2eSBGcmVpZ2h0IFNlbWknLFxuICAgICAgc3ByaXRlS2V5OiAndHJ1Y2tfaGVhdnknLFxuICAgICAgbWFzc1RvbnM6IDQ4LFxuICAgICAgd2lkdGhNZXRlcnM6IDUuMCxcbiAgICAgIGhlaWdodE1ldGVyczogMi40NSxcbiAgICAgIGF4bGVPZmZzZXRzOiBbLTEuODUsIC0wLjgsIDEuNjVdLFxuICAgICAgYXhsZVdlaWdodHM6IFswLjM2LCAwLjM2LCAwLjI4XSxcbiAgICAgIHNwZWVkTXBzOiAzLjEsXG4gICAgfSxcbiAgICBhbmNob3JzOiBbXG4gICAgICB7IHg6IDAsIHk6IDAsIGxhYmVsOiAnQTEnIH0sXG4gICAgICB7IHg6IDAsIHk6IC00LCBsYWJlbDogJ0IxJyB9LFxuICAgICAgeyB4OiAyNCwgeTogMCwgbGFiZWw6ICdBMicgfSxcbiAgICAgIHsgeDogMjQsIHk6IC00LCBsYWJlbDogJ0IyJyB9LFxuICAgIF0sXG4gICAgZ2hvc3RHdWlkZTogW1xuICAgICAgLi4uYnVpbGRXYXJyZW5UcnVzcygyNCwgNiwgNCwgZmFsc2UpLFxuICAgICAgeyB4MTogMCwgeTE6IC00LCB4MjogNCwgeTI6IDAsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDI0LCB5MTogLTQsIHgyOiAyMCwgeTI6IDAsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDAsIHkxOiAtNCwgeDI6IDYsIHkyOiAtMywgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogNiwgeTE6IC0zLCB4MjogNCwgeTI6IDAsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDYsIHkxOiAtMywgeDI6IDgsIHkyOiAwLCB0eXBlOiAnc3RydXQnIH0sXG4gICAgICB7IHgxOiAyNCwgeTE6IC00LCB4MjogMTgsIHkyOiAtMywgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTgsIHkxOiAtMywgeDI6IDIwLCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTgsIHkxOiAtMywgeDI6IDE2LCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogNiwgeTE6IC0zLCB4MjogMTIsIHkyOiAtMywgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTIsIHkxOiAtMywgeDI6IDE4LCB5MjogLTMsIHR5cGU6ICdzdHJ1dCcgfSxcbiAgICAgIHsgeDE6IDEyLCB5MTogLTMsIHgyOiA4LCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTIsIHkxOiAtMywgeDI6IDEyLCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgICAgeyB4MTogMTIsIHkxOiAtMywgeDI6IDE2LCB5MjogMCwgdHlwZTogJ3N0cnV0JyB9LFxuICAgIF0sXG4gIH0sXG5dO1xuIiwgImltcG9ydCB7XG4gIEpvaW50RXF1aWxpYnJpdW1JbmZvLFxuICBKb2ludEZvcmNlQ29tcG9uZW50LFxuICBNZW1iZXIsXG4gIE1lbWJlckZvcmNlUmVzdWx0LFxuICBOb2RlMkQsXG4gIFRydXNzU29sdXRpb24sXG59IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgTUFURVJJQUxfU1BFQyB9IGZyb20gJy4vbGV2ZWxzJztcblxuZXhwb3J0IGludGVyZmFjZSBFeHRlcm5hbExvYWQge1xuICBub2RlSWQ6IG51bWJlcjtcbiAgZng6IG51bWJlcjsgLy8ga04gKCsgcmlnaHQpXG4gIGZ5OiBudW1iZXI7IC8vIGtOICgrIHVwLCBzbyBncmF2aXR5IGlzIG5lZ2F0aXZlKVxufVxuXG4vKipcbiAqIFNvbHZlcyBhIDJEIHBpbi1qb2ludGVkIHRydXNzIHVzaW5nIHRoZSBEaXJlY3QgU3RpZmZuZXNzIE1ldGhvZCAoRFNNKS5cbiAqIEV2ZXJ5IG1lbWJlciBjb250cmlidXRlcyBpdHMgZXhhY3QgNHg0IHN0aWZmbmVzcyBtYXRyaXggdXNpbmcgY29zKHRoZXRhKSBhbmQgc2luKHRoZXRhKS5cbiAqIEF0IGV2ZXJ5IGZyZWUgam9pbnQsIHRoZSBzb2x1dGlvbiBlbmZvcmNlcyBzdGF0aWMgZXF1aWxpYnJpdW06XG4gKiAgIHN1bShGX2kgKiBjb3ModGhldGFfaSkpICsgRl9leHRfeCA9IDBcbiAqICAgc3VtKEZfaSAqIHNpbih0aGV0YV9pKSkgKyBGX2V4dF95ID0gMFxuICovXG5leHBvcnQgZnVuY3Rpb24gc29sdmVUcnVzcyhcbiAgbm9kZXM6IE5vZGUyRFtdLFxuICBtZW1iZXJzOiBNZW1iZXJbXSxcbiAgZXh0ZXJuYWxMb2FkczogRXh0ZXJuYWxMb2FkW10gPSBbXSxcbiAgaW5jbHVkZURlYWRMb2FkID0gdHJ1ZSxcbik6IFRydXNzU29sdXRpb24ge1xuICBjb25zdCBuID0gbm9kZXMubGVuZ3RoO1xuICBjb25zdCBkb2YgPSBuICogMjtcbiAgY29uc3Qgbm9kZUluZGV4ID0gbmV3IE1hcDxudW1iZXIsIG51bWJlcj4oKTtcbiAgbm9kZXMuZm9yRWFjaCgobmQsIGkpID0+IG5vZGVJbmRleC5zZXQobmQuaWQsIGkpKTtcblxuICAvLyBCdWlsZCBnbG9iYWwgc3RpZmZuZXNzIG1hdHJpeCBLIChmbGF0dGVuZWQgZG9mIHggZG9mKSBhbmQgbG9hZCB2ZWN0b3IgRlxuICBjb25zdCBLID0gbmV3IEZsb2F0NjRBcnJheShkb2YgKiBkb2YpO1xuICBjb25zdCBGID0gbmV3IEZsb2F0NjRBcnJheShkb2YpO1xuXG4gIC8vIEFkZCBleHRlcm5hbCBub2RhbCBsb2FkcyAoZS5nLiwgbW92aW5nIHRydWNrIGF4bGUgbG9hZHMpXG4gIGZvciAoY29uc3QgbG9hZCBvZiBleHRlcm5hbExvYWRzKSB7XG4gICAgY29uc3QgaWR4ID0gbm9kZUluZGV4LmdldChsb2FkLm5vZGVJZCk7XG4gICAgaWYgKGlkeCA9PT0gdW5kZWZpbmVkKSBjb250aW51ZTtcbiAgICBGW2lkeCAqIDJdICs9IGxvYWQuZng7XG4gICAgRltpZHggKiAyICsgMV0gKz0gbG9hZC5meTtcbiAgfVxuXG4gIC8vIFRyYWNrIGFjdGl2ZSBtZW1iZXJzICYgYXNzZW1ibGUgc3RpZmZuZXNzICsgZGVhZCBsb2Fkc1xuICBjb25zdCBhY3RpdmVNZW1iZXJzID0gbWVtYmVycy5maWx0ZXIoKG0pID0+ICFtLmJyb2tlbik7XG5cbiAgZm9yIChjb25zdCBtIG9mIGFjdGl2ZU1lbWJlcnMpIHtcbiAgICBjb25zdCBpYSA9IG5vZGVJbmRleC5nZXQobS5hKTtcbiAgICBjb25zdCBpYiA9IG5vZGVJbmRleC5nZXQobS5iKTtcbiAgICBpZiAoaWEgPT09IHVuZGVmaW5lZCB8fCBpYiA9PT0gdW5kZWZpbmVkKSBjb250aW51ZTtcblxuICAgIGNvbnN0IG5hID0gbm9kZXNbaWFdO1xuICAgIGNvbnN0IG5iID0gbm9kZXNbaWJdO1xuICAgIGNvbnN0IGR4ID0gbmIueCAtIG5hLng7XG4gICAgY29uc3QgZHkgPSBuYi55IC0gbmEueTtcbiAgICBjb25zdCBMID0gTWF0aC5oeXBvdChkeCwgZHkpO1xuICAgIGlmIChMIDwgMWUtNSkgY29udGludWU7XG5cbiAgICBjb25zdCBjID0gZHggLyBMOyAvLyBjb3ModGhldGEpXG4gICAgY29uc3QgcyA9IGR5IC8gTDsgLy8gc2luKHRoZXRhKVxuICAgIGNvbnN0IHNwZWMgPSBNQVRFUklBTF9TUEVDW20udHlwZV07XG4gICAgY29uc3QgayA9IHNwZWMuRUEgLyBMO1xuXG4gICAgY29uc3QgY2MgPSBjICogYyAqIGs7XG4gICAgY29uc3QgY3MgPSBjICogcyAqIGs7XG4gICAgY29uc3Qgc3MgPSBzICogcyAqIGs7XG5cbiAgICBjb25zdCBkID0gW2lhICogMiwgaWEgKiAyICsgMSwgaWIgKiAyLCBpYiAqIDIgKyAxXTtcbiAgICBjb25zdCBrZSA9IFtcbiAgICAgIGNjLCBjcywgLWNjLCAtY3MsXG4gICAgICBjcywgc3MsIC1jcywgLXNzLFxuICAgICAgLWNjLCAtY3MsIGNjLCBjcyxcbiAgICAgIC1jcywgLXNzLCBjcywgc3MsXG4gICAgXTtcblxuICAgIGZvciAobGV0IHIgPSAwOyByIDwgNDsgcisrKSB7XG4gICAgICBjb25zdCByb3dPZmYgPSBkW3JdICogZG9mO1xuICAgICAgZm9yIChsZXQgY29sID0gMDsgY29sIDwgNDsgY29sKyspIHtcbiAgICAgICAgS1tyb3dPZmYgKyBkW2NvbF1dICs9IGtlW3IgKiA0ICsgY29sXTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBEZWFkIHdlaWdodCAoc2VsZi13ZWlnaHQgb2YgYmVhbSBkaXN0cmlidXRlZCBlcXVhbGx5IHRvIGJvdGggZW5kcG9pbnRzKVxuICAgIGlmIChpbmNsdWRlRGVhZExvYWQpIHtcbiAgICAgIGNvbnN0IGhhbGZXZWlnaHQgPSAwLjUgKiBzcGVjLndlaWdodFBlck1ldGVyICogTDtcbiAgICAgIEZbaWEgKiAyICsgMV0gLT0gaGFsZldlaWdodDtcbiAgICAgIEZbaWIgKiAyICsgMV0gLT0gaGFsZldlaWdodDtcbiAgICB9XG4gIH1cblxuICAvLyBLZWVwIGEgY29weSBvZiB1bnJlc3RyYWluZWQgSyp1IGZvciByZWFjdGlvbiBjYWxjdWxhdGlvbiwgYW5kIGFwcGx5IHRpbnkgcmVndWxhcml6YXRpb25cbiAgLy8gdG8gZnJlZSBET0ZzIHNvIGtpbmVtYXRpYyBtZWNoYW5pc21zICh1bmJyYWNlZCBzcXVhcmVzL2NhbnRpbGV2ZXJzKSBkZWZsZWN0IGhlYXZpbHlcbiAgLy8gYW5kIHNuYXAgbmF0dXJhbGx5IGluc3RlYWQgb2YgcHJvZHVjaW5nIHNpbmd1bGFyIG1hdHJpeCBOYU5zLlxuICBjb25zdCBLb3JpZyA9IG5ldyBGbG9hdDY0QXJyYXkoSyk7XG4gIGNvbnN0IEZvcmlnID0gbmV3IEZsb2F0NjRBcnJheShGKTtcblxuICBjb25zdCBmcmVlRG9mczogbnVtYmVyW10gPSBbXTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHtcbiAgICBpZiAoIW5vZGVzW2ldLmFuY2hvcikge1xuICAgICAgZnJlZURvZnMucHVzaChpICogMiwgaSAqIDIgKyAxKTtcbiAgICAgIC8vIFNtYWxsIHNvZnQtc3ByaW5nIHJlZ3VsYXJpemF0aW9uIChlcXVpdmFsZW50IHRvIDEuNSBrTi9tKVxuICAgICAgS1tpICogMiAqIGRvZiArIGkgKiAyXSArPSAxLjU7XG4gICAgICBLWyhpICogMiArIDEpICogZG9mICsgKGkgKiAyICsgMSldICs9IDEuNTtcbiAgICB9XG4gIH1cblxuICAvLyBTb2x2ZSByZWR1Y2VkIGxpbmVhciBzeXN0ZW0gS19mZiAqIHVfZiA9IEZfZiB2aWEgR2F1c3NpYW4gZWxpbWluYXRpb24gd2l0aCBwYXJ0aWFsIHBpdm90aW5nXG4gIGNvbnN0IHUgPSBuZXcgRmxvYXQ2NEFycmF5KGRvZik7XG4gIGNvbnN0IG5mID0gZnJlZURvZnMubGVuZ3RoO1xuXG4gIGlmIChuZiA+IDApIHtcbiAgICBjb25zdCBBID0gbmV3IEZsb2F0NjRBcnJheShuZiAqIG5mKTtcbiAgICBjb25zdCBiID0gbmV3IEZsb2F0NjRBcnJheShuZik7XG5cbiAgICBmb3IgKGxldCByID0gMDsgciA8IG5mOyByKyspIHtcbiAgICAgIGNvbnN0IGdyID0gZnJlZURvZnNbcl07XG4gICAgICBiW3JdID0gRltncl07XG4gICAgICBjb25zdCBnck9mZiA9IGdyICogZG9mO1xuICAgICAgY29uc3Qgck9mZiA9IHIgKiBuZjtcbiAgICAgIGZvciAobGV0IGMgPSAwOyBjIDwgbmY7IGMrKykge1xuICAgICAgICBBW3JPZmYgKyBjXSA9IEtbZ3JPZmYgKyBmcmVlRG9mc1tjXV07XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgeCA9IHNvbHZlTGluZWFyU3lzdGVtKEEsIGIsIG5mKTtcbiAgICBmb3IgKGxldCByID0gMDsgciA8IG5mOyByKyspIHtcbiAgICAgIGNvbnN0IHZhbCA9IHhbcl07XG4gICAgICB1W2ZyZWVEb2ZzW3JdXSA9IE51bWJlci5pc0Zpbml0ZSh2YWwpID8gTWF0aC5tYXgoLTUsIE1hdGgubWluKDUsIHZhbCkpIDogMDtcbiAgICB9XG4gIH1cblxuICAvLyBDb21wdXRlIGRpc3BsYWNlbWVudHMgbWFwXG4gIGNvbnN0IGRpc3BsYWNlbWVudHMgPSBuZXcgTWFwPG51bWJlciwgeyB1eDogbnVtYmVyOyB1eTogbnVtYmVyIH0+KCk7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgbjsgaSsrKSB7XG4gICAgZGlzcGxhY2VtZW50cy5zZXQobm9kZXNbaV0uaWQsIHtcbiAgICAgIHV4OiB1W2kgKiAyXSxcbiAgICAgIHV5OiB1W2kgKiAyICsgMV0sXG4gICAgfSk7XG4gIH1cblxuICAvLyBDb21wdXRlIGFuY2hvciByZWFjdGlvbnMgUiA9IEtvcmlnICogdSAtIEZvcmlnXG4gIGNvbnN0IHJlYWN0aW9ucyA9IG5ldyBNYXA8bnVtYmVyLCB7IHJ4OiBudW1iZXI7IHJ5OiBudW1iZXIgfT4oKTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBuOyBpKyspIHtcbiAgICBpZiAoIW5vZGVzW2ldLmFuY2hvcikgY29udGludWU7XG4gICAgbGV0IHJ4ID0gLUZvcmlnW2kgKiAyXTtcbiAgICBsZXQgcnkgPSAtRm9yaWdbaSAqIDIgKyAxXTtcbiAgICBjb25zdCByMCA9IGkgKiAyICogZG9mO1xuICAgIGNvbnN0IHIxID0gKGkgKiAyICsgMSkgKiBkb2Y7XG4gICAgZm9yIChsZXQgYyA9IDA7IGMgPCBkb2Y7IGMrKykge1xuICAgICAgcnggKz0gS29yaWdbcjAgKyBjXSAqIHVbY107XG4gICAgICByeSArPSBLb3JpZ1tyMSArIGNdICogdVtjXTtcbiAgICB9XG4gICAgcmVhY3Rpb25zLnNldChub2Rlc1tpXS5pZCwgeyByeCwgcnkgfSk7XG4gIH1cblxuICAvLyBDb21wdXRlIGF4aWFsIGZvcmNlIGFuZCBzdHJlc3MgcmF0aW8gZm9yIGVhY2ggbWVtYmVyXG4gIGNvbnN0IG1lbWJlckZvcmNlcyA9IG5ldyBNYXA8bnVtYmVyLCBNZW1iZXJGb3JjZVJlc3VsdD4oKTtcbiAgbGV0IG1heFN0cmVzc1JhdGlvID0gMDtcbiAgbGV0IG1vc3RTdHJlc3NlZE1lbWJlcklkOiBudW1iZXIgfCBudWxsID0gbnVsbDtcblxuICBmb3IgKGNvbnN0IG0gb2YgYWN0aXZlTWVtYmVycykge1xuICAgIGNvbnN0IGlhID0gbm9kZUluZGV4LmdldChtLmEpO1xuICAgIGNvbnN0IGliID0gbm9kZUluZGV4LmdldChtLmIpO1xuICAgIGlmIChpYSA9PT0gdW5kZWZpbmVkIHx8IGliID09PSB1bmRlZmluZWQpIGNvbnRpbnVlO1xuXG4gICAgY29uc3QgbmEgPSBub2Rlc1tpYV07XG4gICAgY29uc3QgbmIgPSBub2Rlc1tpYl07XG4gICAgY29uc3QgZHggPSBuYi54IC0gbmEueDtcbiAgICBjb25zdCBkeSA9IG5iLnkgLSBuYS55O1xuICAgIGNvbnN0IEwgPSBNYXRoLmh5cG90KGR4LCBkeSk7XG4gICAgaWYgKEwgPCAxZS01KSBjb250aW51ZTtcblxuICAgIGNvbnN0IGMgPSBkeCAvIEw7XG4gICAgY29uc3QgcyA9IGR5IC8gTDtcbiAgICBjb25zdCBzcGVjID0gTUFURVJJQUxfU1BFQ1ttLnR5cGVdO1xuXG4gICAgLy8gRWxvbmdhdGlvbiA9ICh1X3hiIC0gdV94YSkqY29zKHRoZXRhKSArICh1X3liIC0gdV95YSkqc2luKHRoZXRhKVxuICAgIGNvbnN0IGR1eCA9IHVbaWIgKiAyXSAtIHVbaWEgKiAyXTtcbiAgICBjb25zdCBkdXkgPSB1W2liICogMiArIDFdIC0gdVtpYSAqIDIgKyAxXTtcbiAgICBjb25zdCBlbG9uZ2F0aW9uID0gZHV4ICogYyArIGR1eSAqIHM7XG4gICAgY29uc3QgYXhpYWxGb3JjZSA9IChzcGVjLkVBIC8gTCkgKiBlbG9uZ2F0aW9uOyAvLyArIFRlbnNpb24sIC0gQ29tcHJlc3Npb25cblxuICAgIC8vIEV1bGVyIGJ1Y2tsaW5nIHBlbmFsdHkgZm9yIGxvbmcgc2xlbmRlciBtZW1iZXJzIGluIGNvbXByZXNzaW9uXG4gICAgY29uc3Qgc2xlbmRlcm5lc3NGYWN0b3IgPSBNYXRoLm1heCgwLjQ1LCBNYXRoLm1pbigxLjAsIDQuMiAvIE1hdGgubWF4KDIuNSwgTCkpKTtcbiAgICBjb25zdCBjYXBhY2l0eSA9XG4gICAgICBheGlhbEZvcmNlID49IDBcbiAgICAgICAgPyBzcGVjLnRlbnNpb25DYXBhY2l0eVxuICAgICAgICA6IHNwZWMuY29tcHJlc3Npb25DYXBhY2l0eSAqIHNsZW5kZXJuZXNzRmFjdG9yO1xuXG4gICAgLy8gQWxzbyBwZW5hbGl6ZSBleGNlc3NpdmUgbm9kYWwgc2FnIChtZWNoYW5pc20gY29sbGFwc2UpXG4gICAgY29uc3QgbWF4RGVmbCA9IE1hdGgubWF4KFxuICAgICAgTWF0aC5oeXBvdCh1W2lhICogMl0sIHVbaWEgKiAyICsgMV0pLFxuICAgICAgTWF0aC5oeXBvdCh1W2liICogMl0sIHVbaWIgKiAyICsgMV0pLFxuICAgICk7XG4gICAgY29uc3QgbWVjaGFuaXNtUGVuYWx0eSA9IG1heERlZmwgPiAwLjQ1ID8gKG1heERlZmwgLSAwLjQ1KSAqIDIuMiA6IDA7XG5cbiAgICBjb25zdCBzdHJlc3NSYXRpbyA9IE1hdGguYWJzKGF4aWFsRm9yY2UpIC8gY2FwYWNpdHkgKyBtZWNoYW5pc21QZW5hbHR5O1xuXG4gICAgbWVtYmVyRm9yY2VzLnNldChtLmlkLCB7XG4gICAgICBtZW1iZXJJZDogbS5pZCxcbiAgICAgIGF4aWFsRm9yY2UsXG4gICAgICBzdHJlc3NSYXRpbyxcbiAgICAgIGNhcGFjaXR5LFxuICAgICAgYW5nbGVSYWQ6IE1hdGguYXRhbjIoZHksIGR4KSxcbiAgICAgIGxlbmd0aDogTCxcbiAgICB9KTtcblxuICAgIGlmIChzdHJlc3NSYXRpbyA+IG1heFN0cmVzc1JhdGlvKSB7XG4gICAgICBtYXhTdHJlc3NSYXRpbyA9IHN0cmVzc1JhdGlvO1xuICAgICAgbW9zdFN0cmVzc2VkTWVtYmVySWQgPSBtLmlkO1xuICAgIH1cbiAgfVxuXG4gIC8vIEJ1aWxkIHBlci1qb2ludCBlcXVpbGlicml1bSBicmVha2Rvd24gKGZvciBsaXZlIHNpbih0aGV0YSkvY29zKHRoZXRhKSBDQUQgaW5zcGVjdG9yKVxuICBjb25zdCBqb2ludEluZm8gPSBuZXcgTWFwPG51bWJlciwgSm9pbnRFcXVpbGlicml1bUluZm8+KCk7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgbjsgaSsrKSB7XG4gICAgY29uc3QgbmQgPSBub2Rlc1tpXTtcbiAgICBjb25zdCBjb21wb25lbnRzOiBKb2ludEZvcmNlQ29tcG9uZW50W10gPSBbXTtcbiAgICBsZXQgc3VtRnggPSBGb3JpZ1tpICogMl07XG4gICAgbGV0IHN1bUZ5ID0gRm9yaWdbaSAqIDIgKyAxXTtcbiAgICBjb25zdCByZWFjdCA9IHJlYWN0aW9ucy5nZXQobmQuaWQpID8/IHsgcng6IDAsIHJ5OiAwIH07XG4gICAgc3VtRnggKz0gcmVhY3Qucng7XG4gICAgc3VtRnkgKz0gcmVhY3Qucnk7XG5cbiAgICBmb3IgKGNvbnN0IG0gb2YgYWN0aXZlTWVtYmVycykge1xuICAgICAgaWYgKG0uYSAhPT0gbmQuaWQgJiYgbS5iICE9PSBuZC5pZCkgY29udGludWU7XG4gICAgICBjb25zdCBtZiA9IG1lbWJlckZvcmNlcy5nZXQobS5pZCk7XG4gICAgICBpZiAoIW1mKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IG90aGVySWQgPSBtLmEgPT09IG5kLmlkID8gbS5iIDogbS5hO1xuICAgICAgY29uc3Qgb3RoZXJJZHggPSBub2RlSW5kZXguZ2V0KG90aGVySWQpO1xuICAgICAgaWYgKG90aGVySWR4ID09PSB1bmRlZmluZWQpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qgb3RoZXIgPSBub2Rlc1tvdGhlcklkeF07XG5cbiAgICAgIGNvbnN0IGR4ID0gb3RoZXIueCAtIG5kLng7XG4gICAgICBjb25zdCBkeSA9IG90aGVyLnkgLSBuZC55O1xuICAgICAgY29uc3QgTCA9IE1hdGguaHlwb3QoZHgsIGR5KTtcbiAgICAgIGlmIChMIDwgMWUtNSkgY29udGludWU7XG5cbiAgICAgIGNvbnN0IGNvc1RoZXRhID0gZHggLyBMO1xuICAgICAgY29uc3Qgc2luVGhldGEgPSBkeSAvIEw7XG4gICAgICBsZXQgYW5nbGVEZWcgPSAoTWF0aC5hdGFuMihkeSwgZHgpICogMTgwKSAvIE1hdGguUEk7XG4gICAgICBpZiAoYW5nbGVEZWcgPCAwKSBhbmdsZURlZyArPSAzNjA7XG5cbiAgICAgIC8vIFBvc2l0aXZlIGF4aWFsIGZvcmNlIChUZW5zaW9uKSBwdWxscyB0aGUgam9pbnQgdG93YXJkIHRoZSBvdGhlciBub2RlO1xuICAgICAgLy8gTmVnYXRpdmUgYXhpYWwgZm9yY2UgKENvbXByZXNzaW9uKSBwdXNoZXMgdGhlIGpvaW50IGF3YXkgZnJvbSB0aGUgb3RoZXIgbm9kZS5cbiAgICAgIGNvbnN0IGZ4ID0gbWYuYXhpYWxGb3JjZSAqIGNvc1RoZXRhO1xuICAgICAgY29uc3QgZnkgPSBtZi5heGlhbEZvcmNlICogc2luVGhldGE7XG4gICAgICBzdW1GeCArPSBmeDtcbiAgICAgIHN1bUZ5ICs9IGZ5O1xuXG4gICAgICBjb21wb25lbnRzLnB1c2goe1xuICAgICAgICBtZW1iZXJJZDogbS5pZCxcbiAgICAgICAgb3RoZXJOb2RlSWQ6IG90aGVySWQsXG4gICAgICAgIGFuZ2xlRGVnLFxuICAgICAgICBjb3NUaGV0YSxcbiAgICAgICAgc2luVGhldGEsXG4gICAgICAgIGF4aWFsRm9yY2U6IG1mLmF4aWFsRm9yY2UsXG4gICAgICAgIGZ4LFxuICAgICAgICBmeSxcbiAgICAgICAgc3RyZXNzUmF0aW86IG1mLnN0cmVzc1JhdGlvLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgam9pbnRJbmZvLnNldChuZC5pZCwge1xuICAgICAgbm9kZUlkOiBuZC5pZCxcbiAgICAgIGlzQW5jaG9yOiBuZC5hbmNob3IsXG4gICAgICBjb21wb25lbnRzLFxuICAgICAgZXh0Rng6IEZvcmlnW2kgKiAyXSxcbiAgICAgIGV4dEZ5OiBGb3JpZ1tpICogMiArIDFdLFxuICAgICAgcmVhY3RGeDogcmVhY3QucngsXG4gICAgICByZWFjdEZ5OiByZWFjdC5yeSxcbiAgICAgIHN1bUZ4LFxuICAgICAgc3VtRnksXG4gICAgfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGRpc3BsYWNlbWVudHMsXG4gICAgbWVtYmVyRm9yY2VzLFxuICAgIGpvaW50SW5mbyxcbiAgICBtYXhTdHJlc3NSYXRpbyxcbiAgICBtb3N0U3RyZXNzZWRNZW1iZXJJZCxcbiAgICByZWFjdGlvbnMsXG4gIH07XG59XG5cbmZ1bmN0aW9uIHNvbHZlTGluZWFyU3lzdGVtKEE6IEZsb2F0NjRBcnJheSwgYjogRmxvYXQ2NEFycmF5LCBuOiBudW1iZXIpOiBGbG9hdDY0QXJyYXkge1xuICBjb25zdCB4ID0gbmV3IEZsb2F0NjRBcnJheShuKTtcblxuICBmb3IgKGxldCBjb2wgPSAwOyBjb2wgPCBuOyBjb2wrKykge1xuICAgIC8vIFBhcnRpYWwgcGl2b3RpbmdcbiAgICBsZXQgcGl2b3RSb3cgPSBjb2w7XG4gICAgbGV0IG1heFZhbCA9IE1hdGguYWJzKEFbY29sICogbiArIGNvbF0pO1xuICAgIGZvciAobGV0IHIgPSBjb2wgKyAxOyByIDwgbjsgcisrKSB7XG4gICAgICBjb25zdCB2ID0gTWF0aC5hYnMoQVtyICogbiArIGNvbF0pO1xuICAgICAgaWYgKHYgPiBtYXhWYWwpIHtcbiAgICAgICAgbWF4VmFsID0gdjtcbiAgICAgICAgcGl2b3RSb3cgPSByO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmIChtYXhWYWwgPCAxZS0xMikgY29udGludWU7XG5cbiAgICBpZiAocGl2b3RSb3cgIT09IGNvbCkge1xuICAgICAgZm9yIChsZXQgayA9IGNvbDsgayA8IG47IGsrKykge1xuICAgICAgICBjb25zdCB0bXAgPSBBW2NvbCAqIG4gKyBrXTtcbiAgICAgICAgQVtjb2wgKiBuICsga10gPSBBW3Bpdm90Um93ICogbiArIGtdO1xuICAgICAgICBBW3Bpdm90Um93ICogbiArIGtdID0gdG1wO1xuICAgICAgfVxuICAgICAgY29uc3QgdGIgPSBiW2NvbF07XG4gICAgICBiW2NvbF0gPSBiW3Bpdm90Um93XTtcbiAgICAgIGJbcGl2b3RSb3ddID0gdGI7XG4gICAgfVxuXG4gICAgY29uc3QgcGl2b3QgPSBBW2NvbCAqIG4gKyBjb2xdO1xuICAgIGZvciAobGV0IHIgPSBjb2wgKyAxOyByIDwgbjsgcisrKSB7XG4gICAgICBjb25zdCBmYWN0b3IgPSBBW3IgKiBuICsgY29sXSAvIHBpdm90O1xuICAgICAgaWYgKE1hdGguYWJzKGZhY3RvcikgPCAxZS0xNSkgY29udGludWU7XG4gICAgICBBW3IgKiBuICsgY29sXSA9IDA7XG4gICAgICBjb25zdCByT2ZmID0gciAqIG47XG4gICAgICBjb25zdCBjT2ZmID0gY29sICogbjtcbiAgICAgIGZvciAobGV0IGsgPSBjb2wgKyAxOyBrIDwgbjsgaysrKSB7XG4gICAgICAgIEFbck9mZiArIGtdIC09IGZhY3RvciAqIEFbY09mZiArIGtdO1xuICAgICAgfVxuICAgICAgYltyXSAtPSBmYWN0b3IgKiBiW2NvbF07XG4gICAgfVxuICB9XG5cbiAgLy8gQmFjayBzdWJzdGl0dXRpb25cbiAgZm9yIChsZXQgciA9IG4gLSAxOyByID49IDA7IHItLSkge1xuICAgIGxldCBzdW0gPSBiW3JdO1xuICAgIGNvbnN0IHJPZmYgPSByICogbjtcbiAgICBmb3IgKGxldCBrID0gciArIDE7IGsgPCBuOyBrKyspIHtcbiAgICAgIHN1bSAtPSBBW3JPZmYgKyBrXSAqIHhba107XG4gICAgfVxuICAgIGNvbnN0IGRpYWcgPSBBW3JPZmYgKyByXTtcbiAgICB4W3JdID0gTWF0aC5hYnMoZGlhZykgPiAxZS0xMiA/IHN1bSAvIGRpYWcgOiAwO1xuICB9XG5cbiAgcmV0dXJuIHg7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlQnJpZGdlQ29zdChub2RlczogTm9kZTJEW10sIG1lbWJlcnM6IE1lbWJlcltdKTogbnVtYmVyIHtcbiAgY29uc3Qgbm9kZU1hcCA9IG5ldyBNYXA8bnVtYmVyLCBOb2RlMkQ+KCk7XG4gIG5vZGVzLmZvckVhY2goKG4pID0+IG5vZGVNYXAuc2V0KG4uaWQsIG4pKTtcbiAgbGV0IHRvdGFsID0gMDtcbiAgZm9yIChjb25zdCBtIG9mIG1lbWJlcnMpIHtcbiAgICBjb25zdCBhID0gbm9kZU1hcC5nZXQobS5hKTtcbiAgICBjb25zdCBiID0gbm9kZU1hcC5nZXQobS5iKTtcbiAgICBpZiAoIWEgfHwgIWIpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGxlbiA9IE1hdGguaHlwb3QoYi54IC0gYS54LCBiLnkgLSBhLnkpO1xuICAgIHRvdGFsICs9IGxlbiAqIE1BVEVSSUFMX1NQRUNbbS50eXBlXS5jb3N0UGVyTWV0ZXI7XG4gIH1cbiAgcmV0dXJuIE1hdGgucm91bmQodG90YWwpO1xufVxuIiwgImltcG9ydCB7XG4gIENvbGxhcHNlTm9kZSxcbiAgRGVicmlzQmVhbSxcbiAgTWVtYmVyLFxuICBOb2RlMkQsXG4gIFNwYXJrUGFydGljbGUsXG4gIFNwbGFzaFBhcnRpY2xlLFxuICBUcnVja1N0YXRlLFxuICBUcnVzc1NvbHV0aW9uLFxufSBmcm9tICcuL3R5cGVzJztcblxuaW50ZXJmYWNlIEFjdGl2ZUNvbGxhcHNlTGluayB7XG4gIGE6IG51bWJlcjtcbiAgYjogbnVtYmVyO1xuICByZXN0TGVuOiBudW1iZXI7XG4gIHR5cGU6ICdyb2FkJyB8ICdzdHJ1dCc7XG4gIGJyb2tlbjogYm9vbGVhbjtcbiAgc3RyZXNzUmF0aW86IG51bWJlcjtcbiAgaXNUZW5zaW9uOiBib29sZWFuO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbGxhcHNlRXZlbnRzIHtcbiAgYmVhbVNuYXBwZWQ6IGJvb2xlYW47XG4gIHNwbGFzaGVkOiBib29sZWFuO1xufVxuXG5leHBvcnQgY2xhc3MgQ29sbGFwc2VTaW11bGF0aW9uIHtcbiAgbm9kZXM6IENvbGxhcHNlTm9kZVtdID0gW107XG4gIG5vZGVNYXAgPSBuZXcgTWFwPG51bWJlciwgQ29sbGFwc2VOb2RlPigpO1xuICBsaW5rczogQWN0aXZlQ29sbGFwc2VMaW5rW10gPSBbXTtcbiAgZGVicmlzOiBEZWJyaXNCZWFtW10gPSBbXTtcbiAgc3BhcmtzOiBTcGFya1BhcnRpY2xlW10gPSBbXTtcbiAgc3BsYXNoZXM6IFNwbGFzaFBhcnRpY2xlW10gPSBbXTtcblxuICBlbGFwc2VkID0gMDtcbiAgdGltZVNjYWxlID0gMC4yNDsgLy8gRHJhbWF0aWMgc2xvdy1tb3Rpb24gb24gaW5pdGlhbCBzbmFwIVxuICBzaGFrZUludGVuc2l0eSA9IDA7XG4gIGZvY3VzWCA9IDA7XG4gIGZvY3VzWSA9IDA7XG4gIGZhaWx1cmVSZWFzb24gPSAnJztcblxuICBpbml0KFxuICAgIG9yaWdOb2RlczogTm9kZTJEW10sXG4gICAgb3JpZ01lbWJlcnM6IE1lbWJlcltdLFxuICAgIHNvbHV0aW9uOiBUcnVzc1NvbHV0aW9uIHwgbnVsbCxcbiAgICBzbmFwcGVkTWVtYmVySWQ6IG51bWJlciB8IG51bGwsXG4gICAgdHJ1Y2s6IFRydWNrU3RhdGUsXG4gICAgcmVhc29uOiBzdHJpbmcsXG4gICk6IHZvaWQge1xuICAgIHRoaXMuZWxhcHNlZCA9IDA7XG4gICAgdGhpcy50aW1lU2NhbGUgPSAwLjI0O1xuICAgIHRoaXMuc2hha2VJbnRlbnNpdHkgPSAwLjU1O1xuICAgIHRoaXMuZmFpbHVyZVJlYXNvbiA9IHJlYXNvbjtcbiAgICB0aGlzLm5vZGVzID0gW107XG4gICAgdGhpcy5ub2RlTWFwLmNsZWFyKCk7XG4gICAgdGhpcy5saW5rcyA9IFtdO1xuICAgIHRoaXMuZGVicmlzID0gW107XG4gICAgdGhpcy5zcGFya3MgPSBbXTtcbiAgICB0aGlzLnNwbGFzaGVzID0gW107XG5cbiAgICAvLyBDcmVhdGUgZHluYW1pYyBub2RlcyBpbml0aWFsaXplZCBmcm9tIGRlZm9ybWVkIHBvc2l0aW9uc1xuICAgIGZvciAoY29uc3QgbmQgb2Ygb3JpZ05vZGVzKSB7XG4gICAgICBjb25zdCBkaXNwID0gc29sdXRpb24/LmRpc3BsYWNlbWVudHMuZ2V0KG5kLmlkKTtcbiAgICAgIGNvbnN0IHNjYWxlVmlzID0gMi42O1xuICAgICAgY29uc3QgY246IENvbGxhcHNlTm9kZSA9IHtcbiAgICAgICAgaWQ6IG5kLmlkLFxuICAgICAgICB4OiBuZC54ICsgKGRpc3AgPyBkaXNwLnV4ICogc2NhbGVWaXMgOiAwKSxcbiAgICAgICAgeTogbmQueSArIChkaXNwID8gZGlzcC51eSAqIHNjYWxlVmlzIDogMCksXG4gICAgICAgIHZ4OiAwLFxuICAgICAgICB2eTogbmQuYW5jaG9yID8gMCA6IC0wLjYsXG4gICAgICAgIGFuY2hvcjogbmQuYW5jaG9yLFxuICAgICAgICBzcGxhc2hlZDogZmFsc2UsXG4gICAgICB9O1xuICAgICAgdGhpcy5ub2Rlcy5wdXNoKGNuKTtcbiAgICAgIHRoaXMubm9kZU1hcC5zZXQobmQuaWQsIGNuKTtcbiAgICB9XG5cbiAgICB0aGlzLmZvY3VzWCA9IHRydWNrLng7XG4gICAgdGhpcy5mb2N1c1kgPSB0cnVjay55O1xuXG4gICAgZm9yIChjb25zdCBtIG9mIG9yaWdNZW1iZXJzKSB7XG4gICAgICBjb25zdCBuYSA9IHRoaXMubm9kZU1hcC5nZXQobS5hKTtcbiAgICAgIGNvbnN0IG5iID0gdGhpcy5ub2RlTWFwLmdldChtLmIpO1xuICAgICAgaWYgKCFuYSB8fCAhbmIpIGNvbnRpbnVlO1xuXG4gICAgICBjb25zdCBtZiA9IHNvbHV0aW9uPy5tZW1iZXJGb3JjZXMuZ2V0KG0uaWQpO1xuICAgICAgY29uc3Qgc3RyZXNzUmF0aW8gPSBtZj8uc3RyZXNzUmF0aW8gPz8gMDtcbiAgICAgIGNvbnN0IGlzVGVuc2lvbiA9IChtZj8uYXhpYWxGb3JjZSA/PyAwKSA+PSAwO1xuXG4gICAgICBpZiAobS5pZCA9PT0gc25hcHBlZE1lbWJlcklkKSB7XG4gICAgICAgIC8vIFNuYXAgdGhpcyBtZW1iZXIgaW1tZWRpYXRlbHkgaW50byAyIHR1bWJsaW5nIGhhbHZlcyArIGJyaWdodCB3ZWxkLXNwYXJrIGJ1cnN0IVxuICAgICAgICB0aGlzLnNwYXduU25hcHBlZEJlYW1EZWJyaXMobmEsIG5iLCBtLnR5cGUsIHN0cmVzc1JhdGlvLCBpc1RlbnNpb24pO1xuICAgICAgICBjb25zdCBteCA9IChuYS54ICsgbmIueCkgKiAwLjU7XG4gICAgICAgIGNvbnN0IG15ID0gKG5hLnkgKyBuYi55KSAqIDAuNTtcbiAgICAgICAgdGhpcy5mb2N1c1ggPSAobXggKyB0cnVjay54KSAqIDAuNTtcbiAgICAgICAgdGhpcy5mb2N1c1kgPSAobXkgKyB0cnVjay55KSAqIDAuNTtcbiAgICAgICAgdGhpcy5zcGF3blNwYXJrcyhteCwgbXksIDI4LCBpc1RlbnNpb24gPyAnIzRjZTRmZicgOiAnI2ZmNmI1MicpO1xuICAgICAgICAvLyBLaWNrIGVuZHBvaW50cyBhcGFydFxuICAgICAgICBpZiAoIW5hLmFuY2hvcikge1xuICAgICAgICAgIG5hLnZ5IC09IDEuODtcbiAgICAgICAgICBuYS52eCAtPSAobmIueCAtIG5hLngpICogMC4zNTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoIW5iLmFuY2hvcikge1xuICAgICAgICAgIG5iLnZ5IC09IDEuODtcbiAgICAgICAgICBuYi52eCArPSAobmIueCAtIG5hLngpICogMC4zNTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5saW5rcy5wdXNoKHtcbiAgICAgICAgICBhOiBtLmEsXG4gICAgICAgICAgYjogbS5iLFxuICAgICAgICAgIHJlc3RMZW46IE1hdGguaHlwb3QobmIueCAtIG5hLngsIG5iLnkgLSBuYS55KSxcbiAgICAgICAgICB0eXBlOiBtLnR5cGUsXG4gICAgICAgICAgYnJva2VuOiBmYWxzZSxcbiAgICAgICAgICBzdHJlc3NSYXRpbzogTWF0aC5taW4oMSwgc3RyZXNzUmF0aW8pLFxuICAgICAgICAgIGlzVGVuc2lvbixcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gUmVsZWFzZSB0cnVjayBpbnRvIGZyZWUgdHVtYmxpbmcgbW90aW9uXG4gICAgdHJ1Y2suZmFsbGluZyA9IHRydWU7XG4gICAgdHJ1Y2sudnkgPSAtMS4yO1xuICAgIHRydWNrLm9tZWdhID0gKE1hdGgucmFuZG9tKCkgPiAwLjUgPyAxIDogLTEpICogMC43NSAtIDAuMzU7XG4gIH1cblxuICBzdGVwKFxuICAgIHJhd0R0OiBudW1iZXIsXG4gICAgdHJ1Y2s6IFRydWNrU3RhdGUsXG4gICAgd2F0ZXJZOiBudW1iZXIsXG4gICAgc3Bhbk1ldGVyczogbnVtYmVyLFxuICApOiBDb2xsYXBzZUV2ZW50cyB7XG4gICAgY29uc3QgZXZlbnRzOiBDb2xsYXBzZUV2ZW50cyA9IHsgYmVhbVNuYXBwZWQ6IGZhbHNlLCBzcGxhc2hlZDogZmFsc2UgfTtcblxuICAgIHRoaXMuZWxhcHNlZCArPSByYXdEdDtcbiAgICAvLyBFYXNlIHRpbWVTY2FsZSBmcm9tIDAuMjR4IHNsb3ctbW8gdXAgdG8gMC42OHggb3ZlciAyLjQgc2Vjb25kc1xuICAgIGNvbnN0IHJhbXAgPSBNYXRoLm1pbigxLCB0aGlzLmVsYXBzZWQgLyAyLjQpO1xuICAgIHRoaXMudGltZVNjYWxlID0gMC4yNCArIHJhbXAgKiAwLjQ0O1xuICAgIHRoaXMuc2hha2VJbnRlbnNpdHkgPSBNYXRoLm1heCgwLCB0aGlzLnNoYWtlSW50ZW5zaXR5IC0gcmF3RHQgKiAwLjc1KTtcblxuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4wMzMsIHJhd0R0ICogdGhpcy50aW1lU2NhbGUpO1xuICAgIGNvbnN0IGdyYXZpdHkgPSAtMTMuNTtcblxuICAgIC8vIEludGVncmF0ZSBjb2xsYXBzZSBub2Rlc1xuICAgIGZvciAoY29uc3QgbmQgb2YgdGhpcy5ub2Rlcykge1xuICAgICAgaWYgKG5kLmFuY2hvcikgY29udGludWU7XG4gICAgICBuZC52eSArPSBncmF2aXR5ICogZHQ7XG4gICAgICBuZC54ICs9IG5kLnZ4ICogZHQ7XG4gICAgICBuZC55ICs9IG5kLnZ5ICogZHQ7XG4gICAgICAvLyBXYXRlciBkcmFnIGlmIHN1Ym1lcmdlZFxuICAgICAgaWYgKG5kLnkgPCB3YXRlclkpIHtcbiAgICAgICAgbmQudnggKj0gMC45MjtcbiAgICAgICAgbmQudnkgKj0gMC44ODtcbiAgICAgICAgaWYgKCFuZC5zcGxhc2hlZCkge1xuICAgICAgICAgIG5kLnNwbGFzaGVkID0gdHJ1ZTtcbiAgICAgICAgICB0aGlzLnNwYXduU3BsYXNoKG5kLngsIHdhdGVyWSwgMTApO1xuICAgICAgICAgIGV2ZW50cy5zcGxhc2hlZCA9IHRydWU7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBDb25zdHJhaW50IHNvbHZlciBpdGVyYXRpb25zIGZvciByZW1haW5pbmcgdW5icm9rZW4gYmVhbXMgKyBjYXNjYWRpbmcgc2Vjb25kYXJ5IHNuYXBzXG4gICAgY29uc3Qgc3ViSXRlcnMgPSA1O1xuICAgIGZvciAobGV0IGl0ID0gMDsgaXQgPCBzdWJJdGVyczsgaXQrKykge1xuICAgICAgZm9yIChjb25zdCBsaW5rIG9mIHRoaXMubGlua3MpIHtcbiAgICAgICAgaWYgKGxpbmsuYnJva2VuKSBjb250aW51ZTtcbiAgICAgICAgY29uc3QgbmEgPSB0aGlzLm5vZGVNYXAuZ2V0KGxpbmsuYSk7XG4gICAgICAgIGNvbnN0IG5iID0gdGhpcy5ub2RlTWFwLmdldChsaW5rLmIpO1xuICAgICAgICBpZiAoIW5hIHx8ICFuYikgY29udGludWU7XG5cbiAgICAgICAgY29uc3QgZHggPSBuYi54IC0gbmEueDtcbiAgICAgICAgY29uc3QgZHkgPSBuYi55IC0gbmEueTtcbiAgICAgICAgY29uc3QgZGlzdCA9IE1hdGguaHlwb3QoZHgsIGR5KTtcbiAgICAgICAgaWYgKGRpc3QgPCAxZS01KSBjb250aW51ZTtcblxuICAgICAgICBjb25zdCBkaWZmID0gKGRpc3QgLSBsaW5rLnJlc3RMZW4pIC8gZGlzdDtcbiAgICAgICAgY29uc3Qgc3RyYWluID0gTWF0aC5hYnMoZGlzdCAtIGxpbmsucmVzdExlbikgLyBNYXRoLm1heCgwLjUsIGxpbmsucmVzdExlbik7XG5cbiAgICAgICAgLy8gQ2FzY2FkaW5nIHNlY29uZGFyeSBzbmFwIGlmIG92ZXJsb2FkZWQgZHVyaW5nIGNvbGxhcHNlXG4gICAgICAgIGlmIChpdCA9PT0gMCAmJiBzdHJhaW4gPiAwLjEyICYmIHRoaXMuZWxhcHNlZCA+IDAuMTQpIHtcbiAgICAgICAgICBsaW5rLmJyb2tlbiA9IHRydWU7XG4gICAgICAgICAgdGhpcy5zcGF3blNuYXBwZWRCZWFtRGVicmlzKG5hLCBuYiwgbGluay50eXBlLCAxLjEsIGRpc3QgPiBsaW5rLnJlc3RMZW4pO1xuICAgICAgICAgIHRoaXMuc3Bhd25TcGFya3MoKG5hLnggKyBuYi54KSAqIDAuNSwgKG5hLnkgKyBuYi55KSAqIDAuNSwgMTQsICcjZmZiZTNkJyk7XG4gICAgICAgICAgZXZlbnRzLmJlYW1TbmFwcGVkID0gdHJ1ZTtcbiAgICAgICAgICB0aGlzLnNoYWtlSW50ZW5zaXR5ID0gTWF0aC5taW4oMC40NSwgdGhpcy5zaGFrZUludGVuc2l0eSArIDAuMTgpO1xuICAgICAgICAgIGNvbnRpbnVlO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgbnggPSBkeCAqIGRpZmYgKiAwLjU7XG4gICAgICAgIGNvbnN0IG55ID0gZHkgKiBkaWZmICogMC41O1xuICAgICAgICBpZiAoIW5hLmFuY2hvciAmJiAhbmIuYW5jaG9yKSB7XG4gICAgICAgICAgbmEueCArPSBueDtcbiAgICAgICAgICBuYS55ICs9IG55O1xuICAgICAgICAgIG5iLnggLT0gbng7XG4gICAgICAgICAgbmIueSAtPSBueTtcbiAgICAgICAgfSBlbHNlIGlmICghbmEuYW5jaG9yKSB7XG4gICAgICAgICAgbmEueCArPSBueCAqIDI7XG4gICAgICAgICAgbmEueSArPSBueSAqIDI7XG4gICAgICAgIH0gZWxzZSBpZiAoIW5iLmFuY2hvcikge1xuICAgICAgICAgIG5iLnggLT0gbnggKiAyO1xuICAgICAgICAgIG5iLnkgLT0gbnkgKiAyO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVHJ1Y2sgdHVtYmxpbmcgcGh5c2ljc1xuICAgIHRydWNrLnZ5ICs9IGdyYXZpdHkgKiBkdDtcbiAgICB0cnVjay54ICs9IHRydWNrLnZ4ICogZHQ7XG4gICAgdHJ1Y2sueSArPSB0cnVjay52eSAqIGR0O1xuICAgIHRydWNrLmFuZ2xlICs9IHRydWNrLm9tZWdhICogZHQ7XG5cbiAgICAvLyBLZWVwIHRydWNrIGZyb20gcGFzc2luZyB0aHJvdWdoIGxlZnQvcmlnaHQgcm9jayBjbGlmZiB3YWxscyBiZWxvdyByb2FkIGxldmVsXG4gICAgaWYgKHRydWNrLnkgPCAtMC4zKSB7XG4gICAgICBpZiAodHJ1Y2sueCA8IDEuMikge1xuICAgICAgICB0cnVjay54ID0gMS4yO1xuICAgICAgICB0cnVjay52eCA9IE1hdGguYWJzKHRydWNrLnZ4KSAqIDAuNDtcbiAgICAgICAgdHJ1Y2sub21lZ2EgLT0gMC40O1xuICAgICAgfSBlbHNlIGlmICh0cnVjay54ID4gc3Bhbk1ldGVycyAtIDEuMikge1xuICAgICAgICB0cnVjay54ID0gc3Bhbk1ldGVycyAtIDEuMjtcbiAgICAgICAgdHJ1Y2sudnggPSAtTWF0aC5hYnModHJ1Y2sudngpICogMC40O1xuICAgICAgICB0cnVjay5vbWVnYSArPSAwLjQ7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKHRydWNrLnkgPCB3YXRlclkgKyAwLjQpIHtcbiAgICAgIHRydWNrLnZ4ICo9IDAuOTE7XG4gICAgICB0cnVjay52eSAqPSAwLjg1O1xuICAgICAgdHJ1Y2sub21lZ2EgKj0gMC45MjtcbiAgICAgIGlmICghdHJ1Y2suc3BsYXNoZWQpIHtcbiAgICAgICAgdHJ1Y2suc3BsYXNoZWQgPSB0cnVlO1xuICAgICAgICB0aGlzLnNwYXduU3BsYXNoKHRydWNrLngsIHdhdGVyWSwgMjYpO1xuICAgICAgICBldmVudHMuc3BsYXNoZWQgPSB0cnVlO1xuICAgICAgICB0aGlzLnNoYWtlSW50ZW5zaXR5ID0gTWF0aC5tYXgodGhpcy5zaGFrZUludGVuc2l0eSwgMC4zNSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gU21vb3RoIGNhbWVyYSBmb2N1cyBmb2xsb3dzIHRydWNrXG4gICAgdGhpcy5mb2N1c1ggKz0gKHRydWNrLnggLSB0aGlzLmZvY3VzWCkgKiBNYXRoLm1pbigxLCByYXdEdCAqIDQuNSk7XG4gICAgdGhpcy5mb2N1c1kgKz0gKE1hdGgubWF4KHdhdGVyWSArIDEuNSwgdHJ1Y2sueSkgLSB0aGlzLmZvY3VzWSkgKiBNYXRoLm1pbigxLCByYXdEdCAqIDQuNSk7XG5cbiAgICAvLyBVcGRhdGUgdHVtYmxpbmcgYmVhbSBkZWJyaXNcbiAgICBmb3IgKGNvbnN0IGQgb2YgdGhpcy5kZWJyaXMpIHtcbiAgICAgIGQudnkgKz0gZ3Jhdml0eSAqIGR0O1xuICAgICAgZC54ICs9IGQudnggKiBkdDtcbiAgICAgIGQueSArPSBkLnZ5ICogZHQ7XG4gICAgICBkLmFuZ2xlICs9IGQub21lZ2EgKiBkdDtcbiAgICAgIGlmIChkLnkgPCB3YXRlclkpIHtcbiAgICAgICAgZC52eCAqPSAwLjk7XG4gICAgICAgIGQudnkgKj0gMC44NjtcbiAgICAgICAgZC5vbWVnYSAqPSAwLjk7XG4gICAgICAgIGlmICghZC5zcGxhc2hlZCkge1xuICAgICAgICAgIGQuc3BsYXNoZWQgPSB0cnVlO1xuICAgICAgICAgIHRoaXMuc3Bhd25TcGxhc2goZC54LCB3YXRlclksIDgpO1xuICAgICAgICAgIGV2ZW50cy5zcGxhc2hlZCA9IHRydWU7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgc3BhcmtzXG4gICAgZm9yIChsZXQgaSA9IHRoaXMuc3BhcmtzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5zcGFya3NbaV07XG4gICAgICBwLmxpZmUgLT0gZHQ7XG4gICAgICBpZiAocC5saWZlIDw9IDApIHtcbiAgICAgICAgdGhpcy5zcGFya3Muc3BsaWNlKGksIDEpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIHAudnkgKz0gZ3Jhdml0eSAqIDAuNTUgKiBkdDtcbiAgICAgIHAueCArPSBwLnZ4ICogZHQ7XG4gICAgICBwLnkgKz0gcC52eSAqIGR0O1xuICAgIH1cblxuICAgIC8vIFVwZGF0ZSB3YXRlciBzcGxhc2hlc1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnNwbGFzaGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBzID0gdGhpcy5zcGxhc2hlc1tpXTtcbiAgICAgIHMubGlmZSAtPSBkdDtcbiAgICAgIGlmIChzLmxpZmUgPD0gMCkge1xuICAgICAgICB0aGlzLnNwbGFzaGVzLnNwbGljZShpLCAxKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBzLnZ5ICs9IGdyYXZpdHkgKiAwLjc1ICogZHQ7XG4gICAgICBzLnggKz0gcy52eCAqIGR0O1xuICAgICAgcy55ICs9IHMudnkgKiBkdDtcbiAgICB9XG5cbiAgICByZXR1cm4gZXZlbnRzO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3blNuYXBwZWRCZWFtRGVicmlzKFxuICAgIG5hOiBDb2xsYXBzZU5vZGUsXG4gICAgbmI6IENvbGxhcHNlTm9kZSxcbiAgICB0eXBlOiAncm9hZCcgfCAnc3RydXQnLFxuICAgIHN0cmVzc1JhdGlvOiBudW1iZXIsXG4gICAgaXNUZW5zaW9uOiBib29sZWFuLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBkeCA9IG5iLnggLSBuYS54O1xuICAgIGNvbnN0IGR5ID0gbmIueSAtIG5hLnk7XG4gICAgY29uc3QgbGVuID0gTWF0aC5oeXBvdChkeCwgZHkpO1xuICAgIGNvbnN0IGFuZ2xlID0gTWF0aC5hdGFuMihkeSwgZHgpO1xuICAgIGNvbnN0IGhhbGZMZW4gPSBsZW4gKiAwLjQ4O1xuXG4gICAgY29uc3QgcTF4ID0gbmEueCArIGR4ICogMC4yNTtcbiAgICBjb25zdCBxMXkgPSBuYS55ICsgZHkgKiAwLjI1O1xuICAgIGNvbnN0IHEyeCA9IG5hLnggKyBkeCAqIDAuNzU7XG4gICAgY29uc3QgcTJ5ID0gbmEueSArIGR5ICogMC43NTtcblxuICAgIHRoaXMuZGVicmlzLnB1c2goXG4gICAgICB7XG4gICAgICAgIHg6IHExeCxcbiAgICAgICAgeTogcTF5LFxuICAgICAgICB2eDogLWR4ICogMC40NSArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDEuNCxcbiAgICAgICAgdnk6IDEuNSArIE1hdGgucmFuZG9tKCkgKiAxLjYsXG4gICAgICAgIGFuZ2xlLFxuICAgICAgICBvbWVnYTogLTIuOCAtIE1hdGgucmFuZG9tKCkgKiAyLjUsXG4gICAgICAgIGxlbmd0aDogaGFsZkxlbixcbiAgICAgICAgdHlwZSxcbiAgICAgICAgc3RyZXNzUmF0aW8sXG4gICAgICAgIGlzVGVuc2lvbixcbiAgICAgICAgc3BsYXNoZWQ6IGZhbHNlLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgeDogcTJ4LFxuICAgICAgICB5OiBxMnksXG4gICAgICAgIHZ4OiBkeCAqIDAuNDUgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAxLjQsXG4gICAgICAgIHZ5OiAxLjUgKyBNYXRoLnJhbmRvbSgpICogMS42LFxuICAgICAgICBhbmdsZSxcbiAgICAgICAgb21lZ2E6IDIuOCArIE1hdGgucmFuZG9tKCkgKiAyLjUsXG4gICAgICAgIGxlbmd0aDogaGFsZkxlbixcbiAgICAgICAgdHlwZSxcbiAgICAgICAgc3RyZXNzUmF0aW8sXG4gICAgICAgIGlzVGVuc2lvbixcbiAgICAgICAgc3BsYXNoZWQ6IGZhbHNlLFxuICAgICAgfSxcbiAgICApO1xuICB9XG5cbiAgc3Bhd25TcGFya3MoeDogbnVtYmVyLCB5OiBudW1iZXIsIGNvdW50OiBudW1iZXIsIGNvbG9yOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGEgPSBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgICBjb25zdCBzcGQgPSAyLjUgKyBNYXRoLnJhbmRvbSgpICogNy41O1xuICAgICAgY29uc3QgbWF4TGlmZSA9IDAuMzUgKyBNYXRoLnJhbmRvbSgpICogMC41NTtcbiAgICAgIHRoaXMuc3BhcmtzLnB1c2goe1xuICAgICAgICB4LFxuICAgICAgICB5LFxuICAgICAgICB2eDogTWF0aC5jb3MoYSkgKiBzcGQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhKSAqIHNwZCArIDEuOCxcbiAgICAgICAgbGlmZTogbWF4TGlmZSxcbiAgICAgICAgbWF4TGlmZSxcbiAgICAgICAgY29sb3I6IGkgJSAzID09PSAwID8gJyNmZmZmZmYnIDogY29sb3IsXG4gICAgICAgIHNpemU6IDEuOCArIE1hdGgucmFuZG9tKCkgKiAyLjQsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBzcGF3blNwbGFzaCh4OiBudW1iZXIsIHk6IG51bWJlciwgY291bnQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3Qgc3ByZWFkID0gKE1hdGgucmFuZG9tKCkgLSAwLjUpICogNS4yO1xuICAgICAgY29uc3QgdXAgPSAyLjUgKyBNYXRoLnJhbmRvbSgpICogNS44O1xuICAgICAgY29uc3QgbWF4TGlmZSA9IDAuNTUgKyBNYXRoLnJhbmRvbSgpICogMC42NTtcbiAgICAgIHRoaXMuc3BsYXNoZXMucHVzaCh7XG4gICAgICAgIHg6IHggKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjksXG4gICAgICAgIHk6IHkgKyAwLjE1LFxuICAgICAgICB2eDogc3ByZWFkLFxuICAgICAgICB2eTogdXAsXG4gICAgICAgIGxpZmU6IG1heExpZmUsXG4gICAgICAgIG1heExpZmUsXG4gICAgICAgIHJhZGl1czogMi4yICsgTWF0aC5yYW5kb20oKSAqIDQuMCxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCB7XG4gIExldmVsQ29uZmlnLFxuICBNZW1iZXIsXG4gIE1lbWJlclR5cGUsXG4gIE5vZGUyRCxcbiAgU2ltTW9kZSxcbiAgVG9vbE1vZGUsXG4gIFRydWNrU3ByaXRlS2V5LFxuICBUcnVja1N0YXRlLFxuICBUcnVzc1NvbHV0aW9uLFxufSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IENvbGxhcHNlU2ltdWxhdGlvbiB9IGZyb20gJy4vY29sbGFwc2UnO1xuaW1wb3J0IHsgTUFURVJJQUxfU1BFQyB9IGZyb20gJy4vbGV2ZWxzJztcblxuZXhwb3J0IGludGVyZmFjZSBEcmFnUHJldmlldyB7XG4gIGZyb21Ob2RlOiBOb2RlMkQ7XG4gIHRvWDogbnVtYmVyO1xuICB0b1k6IG51bWJlcjtcbiAgdmFsaWQ6IGJvb2xlYW47XG4gIHJlYXNvbj86IHN0cmluZztcbiAgbGVuZ3RoOiBudW1iZXI7XG4gIGNvc3Q6IG51bWJlcjtcbiAgYW5nbGVEZWc6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSZW5kZXJDb250ZXh0U3RhdGUge1xuICBsZXZlbDogTGV2ZWxDb25maWc7XG4gIG1vZGU6IFNpbU1vZGU7XG4gIHRvb2w6IFRvb2xNb2RlO1xuICBub2RlczogTm9kZTJEW107XG4gIG1lbWJlcnM6IE1lbWJlcltdO1xuICBzb2x1dGlvbjogVHJ1c3NTb2x1dGlvbiB8IG51bGw7XG4gIHRydWNrOiBUcnVja1N0YXRlO1xuICBjb2xsYXBzZTogQ29sbGFwc2VTaW11bGF0aW9uO1xuICBzaG93VmVjdG9yczogYm9vbGVhbjtcbiAgc2hvd0d1aWRlOiBib29sZWFuO1xuICBob3ZlcmVkTm9kZUlkOiBudW1iZXIgfCBudWxsO1xuICBob3ZlcmVkTWVtYmVySWQ6IG51bWJlciB8IG51bGw7XG4gIHNlbGVjdGVkTm9kZUlkOiBudW1iZXIgfCBudWxsO1xuICBkcmFnUHJldmlldzogRHJhZ1ByZXZpZXcgfCBudWxsO1xuICB0aW1lOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ2FtZXJhVHJhbnNmb3JtIHtcbiAgc2NhbGU6IG51bWJlcjsgLy8gcGl4ZWxzIHBlciBtZXRlclxuICBvcmlnaW5YOiBudW1iZXI7IC8vIHNjcmVlbiBYIG9mIHdvcmxkICgwLDApXG4gIG9yaWdpblk6IG51bWJlcjsgLy8gc2NyZWVuIFkgb2Ygd29ybGQgKDAsMClcbiAgd2lkdGg6IG51bWJlcjtcbiAgaGVpZ2h0OiBudW1iZXI7XG59XG5cbmV4cG9ydCBjbGFzcyBDYWRSZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBiZ0ltYWdlOiBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdHJ1Y2tTcHJpdGVzID0gbmV3IE1hcDxUcnVja1Nwcml0ZUtleSwgSFRNTEltYWdlRWxlbWVudD4oKTtcblxuICBjYW06IENhbWVyYVRyYW5zZm9ybSA9IHtcbiAgICBzY2FsZTogNDIsXG4gICAgb3JpZ2luWDogMTYwLFxuICAgIG9yaWdpblk6IDM2MCxcbiAgICB3aWR0aDogMTI4MCxcbiAgICBoZWlnaHQ6IDcyMCxcbiAgfTtcblxuICAvLyBTbW9vdGggc2xvdy1tbyBjYW1lcmEgem9vbSBzdGF0ZVxuICBwcml2YXRlIHpvb21GYWN0b3IgPSAxLjA7XG4gIHByaXZhdGUgcGFuT2Zmc2V0WCA9IDA7XG4gIHByaXZhdGUgcGFuT2Zmc2V0WSA9IDA7XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0NvdWxkIG5vdCBhY3F1aXJlIDJEIGNhbnZhcyBjb250ZXh0Jyk7XG4gICAgdGhpcy5jdHggPSBjdHg7XG4gIH1cblxuICBhc3luYyBsb2FkQXNzZXRzKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGNvbnN0IGxvYWRJbWcgPSAoc3JjOiBzdHJpbmcpOiBQcm9taXNlPEhUTUxJbWFnZUVsZW1lbnQgfCBudWxsPiA9PlxuICAgICAgbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHtcbiAgICAgICAgY29uc3QgaW1nID0gbmV3IEltYWdlKCk7XG4gICAgICAgIGltZy5vbmxvYWQgPSAoKSA9PiByZXNvbHZlKGltZyk7XG4gICAgICAgIGltZy5vbmVycm9yID0gKCkgPT4gcmVzb2x2ZShudWxsKTtcbiAgICAgICAgaW1nLnNyYyA9IHNyYztcbiAgICAgIH0pO1xuXG4gICAgY29uc3QgW2JnLCBsaWdodCwgbWVkLCBoZWF2eV0gPSBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgICBsb2FkSW1nKCdhc3NldHMvYmFja2dyb3VuZHMvZ29yZ2VfYmcucG5nJyksXG4gICAgICBsb2FkSW1nKCdhc3NldHMvc3ByaXRlcy90cnVja19saWdodC5wbmcnKSxcbiAgICAgIGxvYWRJbWcoJ2Fzc2V0cy9zcHJpdGVzL3RydWNrX21lZGl1bS5wbmcnKSxcbiAgICAgIGxvYWRJbWcoJ2Fzc2V0cy9zcHJpdGVzL3RydWNrX2hlYXZ5LnBuZycpLFxuICAgIF0pO1xuXG4gICAgdGhpcy5iZ0ltYWdlID0gYmc7XG4gICAgaWYgKGxpZ2h0KSB0aGlzLnRydWNrU3ByaXRlcy5zZXQoJ3RydWNrX2xpZ2h0JywgbGlnaHQpO1xuICAgIGlmIChtZWQpIHRoaXMudHJ1Y2tTcHJpdGVzLnNldCgndHJ1Y2tfbWVkaXVtJywgbWVkKTtcbiAgICBpZiAoaGVhdnkpIHRoaXMudHJ1Y2tTcHJpdGVzLnNldCgndHJ1Y2tfaGVhdnknLCBoZWF2eSk7XG4gIH1cblxuICByZXNpemUoKTogdm9pZCB7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgY29uc3QgdyA9IHdpbmRvdy5pbm5lcldpZHRoO1xuICAgIGNvbnN0IGggPSB3aW5kb3cuaW5uZXJIZWlnaHQ7XG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLm1heCgxLCBNYXRoLmZsb29yKHcgKiBkcHIpKTtcbiAgICB0aGlzLmNhbnZhcy5oZWlnaHQgPSBNYXRoLm1heCgxLCBNYXRoLmZsb29yKGggKiBkcHIpKTtcbiAgICB0aGlzLmN0eC5zZXRUcmFuc2Zvcm0oZHByLCAwLCAwLCBkcHIsIDAsIDApO1xuICAgIHRoaXMuY2FtLndpZHRoID0gdztcbiAgICB0aGlzLmNhbS5oZWlnaHQgPSBoO1xuICB9XG5cbiAgdXBkYXRlQ2FtZXJhKHN0YXRlOiBSZW5kZXJDb250ZXh0U3RhdGUsIGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCB3ID0gdGhpcy5jYW0ud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuY2FtLmhlaWdodDtcbiAgICBjb25zdCBzcGFuID0gc3RhdGUubGV2ZWwuc3Bhbk1ldGVycztcblxuICAgIC8vIEZpdCBzcGFuICsgNm0gb2YgY2xpZmYgc2hvdWxkZXJzIGhvcml6b250YWxseSwgYW5kIH4xNW0gdmVydGljYWxseVxuICAgIGNvbnN0IGRlc2lyZWRXb3JsZFcgPSBzcGFuICsgOC41O1xuICAgIGNvbnN0IGRlc2lyZWRXb3JsZEggPSBNYXRoLmFicyhzdGF0ZS5sZXZlbC53YXRlclkpICsgOS41O1xuICAgIGNvbnN0IGJhc2VTY2FsZSA9IE1hdGgubWluKHcgLyBkZXNpcmVkV29ybGRXLCAoaCAtIDExMCkgLyBkZXNpcmVkV29ybGRIKTtcbiAgICBjb25zdCBjbGFtcGVkQmFzZVNjYWxlID0gTWF0aC5tYXgoMTgsIE1hdGgubWluKDY0LCBiYXNlU2NhbGUpKTtcblxuICAgIGxldCB0YXJnZXRab29tID0gMS4wO1xuICAgIGxldCB0YXJnZXRQYW5YID0gMDtcbiAgICBsZXQgdGFyZ2V0UGFuWSA9IDA7XG5cbiAgICBpZiAoc3RhdGUubW9kZSA9PT0gJ2NvbGxhcHNlJykge1xuICAgICAgdGFyZ2V0Wm9vbSA9IDEuMjg7XG4gICAgICBjb25zdCBtaWRTcGFuID0gc3BhbiAqIDAuNTtcbiAgICAgIHRhcmdldFBhblggPSAobWlkU3BhbiAtIHN0YXRlLmNvbGxhcHNlLmZvY3VzWCkgKiBjbGFtcGVkQmFzZVNjYWxlICogMC41NTtcbiAgICAgIHRhcmdldFBhblkgPSAoc3RhdGUuY29sbGFwc2UuZm9jdXNZIC0gLTEuMCkgKiBjbGFtcGVkQmFzZVNjYWxlICogMC40NTtcbiAgICB9XG5cbiAgICBjb25zdCBsZXJwID0gTWF0aC5taW4oMSwgZHQgKiA0LjUpO1xuICAgIHRoaXMuem9vbUZhY3RvciArPSAodGFyZ2V0Wm9vbSAtIHRoaXMuem9vbUZhY3RvcikgKiBsZXJwO1xuICAgIHRoaXMucGFuT2Zmc2V0WCArPSAodGFyZ2V0UGFuWCAtIHRoaXMucGFuT2Zmc2V0WCkgKiBsZXJwO1xuICAgIHRoaXMucGFuT2Zmc2V0WSArPSAodGFyZ2V0UGFuWSAtIHRoaXMucGFuT2Zmc2V0WSkgKiBsZXJwO1xuXG4gICAgY29uc3Qgc2NhbGUgPSBjbGFtcGVkQmFzZVNjYWxlICogdGhpcy56b29tRmFjdG9yO1xuICAgIGNvbnN0IHNoYWtlWCA9XG4gICAgICBzdGF0ZS5tb2RlID09PSAnY29sbGFwc2UnXG4gICAgICAgID8gKE1hdGgucmFuZG9tKCkgLSAwLjUpICogc3RhdGUuY29sbGFwc2Uuc2hha2VJbnRlbnNpdHkgKiAyMlxuICAgICAgICA6IDA7XG4gICAgY29uc3Qgc2hha2VZID1cbiAgICAgIHN0YXRlLm1vZGUgPT09ICdjb2xsYXBzZSdcbiAgICAgICAgPyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiBzdGF0ZS5jb2xsYXBzZS5zaGFrZUludGVuc2l0eSAqIDIyXG4gICAgICAgIDogMDtcblxuICAgIHRoaXMuY2FtLnNjYWxlID0gc2NhbGU7XG4gICAgdGhpcy5jYW0ub3JpZ2luWCA9IHcgKiAwLjUgLSAoc3BhbiAqIDAuNSkgKiBzY2FsZSArIHRoaXMucGFuT2Zmc2V0WCArIHNoYWtlWDtcbiAgICB0aGlzLmNhbS5vcmlnaW5ZID0gaCAqIDAuNTIgKyB0aGlzLnBhbk9mZnNldFkgKyBzaGFrZVk7XG4gIH1cblxuICB3b3JsZFRvU2NyZWVuKHd4OiBudW1iZXIsIHd5OiBudW1iZXIpOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0ge1xuICAgIHJldHVybiB7XG4gICAgICB4OiB0aGlzLmNhbS5vcmlnaW5YICsgd3ggKiB0aGlzLmNhbS5zY2FsZSxcbiAgICAgIHk6IHRoaXMuY2FtLm9yaWdpblkgLSB3eSAqIHRoaXMuY2FtLnNjYWxlLFxuICAgIH07XG4gIH1cblxuICBzY3JlZW5Ub1dvcmxkKHN4OiBudW1iZXIsIHN5OiBudW1iZXIpOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0ge1xuICAgIHJldHVybiB7XG4gICAgICB4OiAoc3ggLSB0aGlzLmNhbS5vcmlnaW5YKSAvIHRoaXMuY2FtLnNjYWxlLFxuICAgICAgeTogKHRoaXMuY2FtLm9yaWdpblkgLSBzeSkgLyB0aGlzLmNhbS5zY2FsZSxcbiAgICB9O1xuICB9XG5cbiAgcmVuZGVyKHN0YXRlOiBSZW5kZXJDb250ZXh0U3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCB7IHdpZHRoLCBoZWlnaHQgfSA9IHRoaXMuY2FtO1xuXG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCB3aWR0aCwgaGVpZ2h0KTtcblxuICAgIC8vIDEuIEJhY2tkcm9wIChnZW5lcmF0ZWQgYXJjaGl0ZWN0dXJhbCBjYW55b24gZ29yZ2UgKyBkYXJrIENBRCBibHVlcHJpbnQgdGludClcbiAgICB0aGlzLmRyYXdCYWNrZHJvcChjdHgsIHdpZHRoLCBoZWlnaHQpO1xuXG4gICAgLy8gMi4gQmx1ZXByaW50IERyYWZ0aW5nIEdyaWQgJiBDb29yZGluYXRlIFJ1bGVyc1xuICAgIHRoaXMuZHJhd0JsdWVwcmludEdyaWQoY3R4LCBzdGF0ZSk7XG5cbiAgICAvLyAzLiBDYW55b24gQ2xpZmZzLCBDZW50cmFsIFBpZXIsIGFuZCBTaGltbWVyaW5nIFJpdmVyIEdvcmdlXG4gICAgdGhpcy5kcmF3Q2FueW9uQW5kUml2ZXIoY3R4LCBzdGF0ZSk7XG5cbiAgICAvLyA0LiBPcHRpb25hbCBHaG9zdCBCbHVlcHJpbnQgVHJ1c3MgR3VpZGVcbiAgICBpZiAoc3RhdGUuc2hvd0d1aWRlICYmIHN0YXRlLm1vZGUgPT09ICdidWlsZCcpIHtcbiAgICAgIHRoaXMuZHJhd0dob3N0R3VpZGUoY3R4LCBzdGF0ZSk7XG4gICAgfVxuXG4gICAgLy8gNS4gQnJpZGdlIE1lbWJlcnMgJiBOb2RlcyAoZWl0aGVyIFN0YXRpYy9FbGFzdGljIG9yIER5bmFtaWMgQ29sbGFwc2UpXG4gICAgaWYgKHN0YXRlLm1vZGUgPT09ICdjb2xsYXBzZScpIHtcbiAgICAgIHRoaXMuZHJhd0NvbGxhcHNlU3RhdGUoY3R4LCBzdGF0ZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZHJhd0ludGFjdEJyaWRnZShjdHgsIHN0YXRlKTtcbiAgICB9XG5cbiAgICAvLyA2LiBEcmFnLXRvLXBsYWNlIENBRCBkcmFmdGluZyBwcmV2aWV3XG4gICAgaWYgKHN0YXRlLm1vZGUgPT09ICdidWlsZCcgJiYgc3RhdGUuZHJhZ1ByZXZpZXcpIHtcbiAgICAgIHRoaXMuZHJhd0RyYWdQcmV2aWV3KGN0eCwgc3RhdGUuZHJhZ1ByZXZpZXcpO1xuICAgIH1cblxuICAgIC8vIDcuIENhcmdvIFRlc3QgVHJ1Y2tcbiAgICB0aGlzLmRyYXdUcnVjayhjdHgsIHN0YXRlKTtcblxuICAgIC8vIDguIExpdmUgRm9yY2UgVmVjdG9ycyAmIEFuZ2xlIEFyY3MgKHdoZW4gaG92ZXJpbmcvc2VsZWN0aW5nIGEgbm9kZSBvciBcdTAzQTNGIHRvZ2dsZSBvbilcbiAgICBpZiAoc3RhdGUubW9kZSAhPT0gJ2NvbGxhcHNlJyAmJiBzdGF0ZS5zb2x1dGlvbikge1xuICAgICAgdGhpcy5kcmF3Rm9yY2VWZWN0b3JzKGN0eCwgc3RhdGUpO1xuICAgIH1cblxuICAgIC8vIDkuIENvbGxhcHNlIFBhcnRpY2xlcyAmIFNsb3ctTW8gVGVsZW1ldHJ5IEJhZGdlXG4gICAgaWYgKHN0YXRlLm1vZGUgPT09ICdjb2xsYXBzZScpIHtcbiAgICAgIHRoaXMuZHJhd0NvbGxhcHNlUGFydGljbGVzKGN0eCwgc3RhdGUpO1xuICAgICAgdGhpcy5kcmF3U2xvd01vVmlnbmV0dGUoY3R4LCB3aWR0aCwgaGVpZ2h0LCBzdGF0ZS5jb2xsYXBzZS50aW1lU2NhbGUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0JhY2tkcm9wKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCB3OiBudW1iZXIsIGg6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLmJnSW1hZ2UgJiYgdGhpcy5iZ0ltYWdlLmNvbXBsZXRlICYmIHRoaXMuYmdJbWFnZS5uYXR1cmFsV2lkdGggPiAwKSB7XG4gICAgICBjb25zdCBpbWdBc3BlY3QgPSB0aGlzLmJnSW1hZ2UubmF0dXJhbFdpZHRoIC8gdGhpcy5iZ0ltYWdlLm5hdHVyYWxIZWlnaHQ7XG4gICAgICBjb25zdCB2aWV3QXNwZWN0ID0gdyAvIGg7XG4gICAgICBsZXQgZHJhd1cgPSB3O1xuICAgICAgbGV0IGRyYXdIID0gaDtcbiAgICAgIGxldCBkeCA9IDA7XG4gICAgICBsZXQgZHkgPSAwO1xuICAgICAgaWYgKHZpZXdBc3BlY3QgPiBpbWdBc3BlY3QpIHtcbiAgICAgICAgZHJhd0ggPSB3IC8gaW1nQXNwZWN0O1xuICAgICAgICBkeSA9IChoIC0gZHJhd0gpICogMC40NTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGRyYXdXID0gaCAqIGltZ0FzcGVjdDtcbiAgICAgICAgZHggPSAodyAtIGRyYXdXKSAqIDAuNTtcbiAgICAgIH1cbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuNzg7XG4gICAgICBjdHguZHJhd0ltYWdlKHRoaXMuYmdJbWFnZSwgZHgsIGR5LCBkcmF3VywgZHJhd0gpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMTtcbiAgICB9XG5cbiAgICAvLyBTdWJ0bGUgQ0FEIGJsdWVwcmludCBncmFkaWVudCB2ZWlsIHNvIGJyaWdodCBzdHJlc3MtY29sb3JlZCBzdGVlbCBwb3BzXG4gICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCAwLCAwLCBoKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSg4LCAyMCwgMzQsIDAuNTYpJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMC41NSwgJ3JnYmEoMTEsIDI3LCA0NSwgMC4zNCknKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSg2LCAxNSwgMjYsIDAuNjgpJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHcsIGgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Qmx1ZXByaW50R3JpZChjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgc3RhdGU6IFJlbmRlckNvbnRleHRTdGF0ZSk6IHZvaWQge1xuICAgIGNvbnN0IHsgd2lkdGgsIGhlaWdodCwgc2NhbGUgfSA9IHRoaXMuY2FtO1xuICAgIGNvbnN0IG1pblcgPSB0aGlzLnNjcmVlblRvV29ybGQoMCwgaGVpZ2h0KTtcbiAgICBjb25zdCBtYXhXID0gdGhpcy5zY3JlZW5Ub1dvcmxkKHdpZHRoLCAwKTtcblxuICAgIGNvbnN0IHN0YXJ0WCA9IE1hdGguZmxvb3IobWluVy54KTtcbiAgICBjb25zdCBlbmRYID0gTWF0aC5jZWlsKG1heFcueCk7XG4gICAgY29uc3Qgc3RhcnRZID0gTWF0aC5mbG9vcihtaW5XLnkpO1xuICAgIGNvbnN0IGVuZFkgPSBNYXRoLmNlaWwobWF4Vy55KTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG5cbiAgICAvLyBNaW5vciAxbSBncmlkIGxpbmVzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNzIsIDE2MCwgMjM1LCAwLjA5KSc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IHggPSBzdGFydFg7IHggPD0gZW5kWDsgeCsrKSB7XG4gICAgICBpZiAoeCAlIDIgPT09IDApIGNvbnRpbnVlO1xuICAgICAgY29uc3Qgc3ggPSB0aGlzLndvcmxkVG9TY3JlZW4oeCwgMCkueDtcbiAgICAgIGN0eC5tb3ZlVG8oc3gsIDApO1xuICAgICAgY3R4LmxpbmVUbyhzeCwgaGVpZ2h0KTtcbiAgICB9XG4gICAgZm9yIChsZXQgeSA9IHN0YXJ0WTsgeSA8PSBlbmRZOyB5KyspIHtcbiAgICAgIGlmICh5ICUgMiA9PT0gMCkgY29udGludWU7XG4gICAgICBjb25zdCBzeSA9IHRoaXMud29ybGRUb1NjcmVlbigwLCB5KS55O1xuICAgICAgY3R4Lm1vdmVUbygwLCBzeSk7XG4gICAgICBjdHgubGluZVRvKHdpZHRoLCBzeSk7XG4gICAgfVxuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIE1ham9yIDJtIGdyaWQgbGluZXNcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSg3MiwgMTYwLCAyMzUsIDAuMTgpJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgeCA9IHN0YXJ0WDsgeCA8PSBlbmRYOyB4KyspIHtcbiAgICAgIGlmICh4ICUgMiAhPT0gMCkgY29udGludWU7XG4gICAgICBjb25zdCBzeCA9IHRoaXMud29ybGRUb1NjcmVlbih4LCAwKS54O1xuICAgICAgY3R4Lm1vdmVUbyhzeCwgMCk7XG4gICAgICBjdHgubGluZVRvKHN4LCBoZWlnaHQpO1xuICAgIH1cbiAgICBmb3IgKGxldCB5ID0gc3RhcnRZOyB5IDw9IGVuZFk7IHkrKykge1xuICAgICAgaWYgKHkgJSAyICE9PSAwKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHN5ID0gdGhpcy53b3JsZFRvU2NyZWVuKDAsIHkpLnk7XG4gICAgICBjdHgubW92ZVRvKDAsIHN5KTtcbiAgICAgIGN0eC5saW5lVG8od2lkdGgsIHN5KTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gUm9hZCBkZWNrIGRhdHVtIGxpbmUgKHkgPSAwKSBhY3Jvc3MgdGhlIHNwYW5cbiAgICBjb25zdCBsZWZ0RGVjayA9IHRoaXMud29ybGRUb1NjcmVlbigwLCAwKTtcbiAgICBjb25zdCByaWdodERlY2sgPSB0aGlzLndvcmxkVG9TY3JlZW4oc3RhdGUubGV2ZWwuc3Bhbk1ldGVycywgMCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNDEsIDIxMSwgMjU1LCAwLjM0KSc7XG4gICAgY3R4LnNldExpbmVEYXNoKFs3LCA3XSk7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhsZWZ0RGVjay54LCBsZWZ0RGVjay55KTtcbiAgICBjdHgubGluZVRvKHJpZ2h0RGVjay54LCByaWdodERlY2sueSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG5cbiAgICAvLyBEaW1lbnNpb24gY2FsbG91dCBsaW5lIHNob3dpbmcgc3BhbiB3aWR0aCAoZS5nLiwgXCI8LS0gMTYuMG0gU1BBTiAtLT5cIilcbiAgICBpZiAoc2NhbGUgPj0gMjIpIHtcbiAgICAgIGNvbnN0IGRpbVkgPSB0aGlzLndvcmxkVG9TY3JlZW4oMCwgLTEuMikueTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0MywgMTc4LCAyMTIsIDAuMzUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhsZWZ0RGVjay54ICsgNiwgZGltWSk7XG4gICAgICBjdHgubGluZVRvKHJpZ2h0RGVjay54IC0gNiwgZGltWSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5mb250ID0gJzcwMCAxMXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE2NiwgMjA4LCAyNDQsIDAuNjUpJztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC5maWxsVGV4dChcbiAgICAgICAgYFNQQU4gJHtzdGF0ZS5sZXZlbC5zcGFuTWV0ZXJzLnRvRml4ZWQoMSl9bWAsXG4gICAgICAgIChsZWZ0RGVjay54ICsgcmlnaHREZWNrLngpICogMC41LFxuICAgICAgICBkaW1ZIC0gNSxcbiAgICAgICk7XG4gICAgfVxuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0NhbnlvbkFuZFJpdmVyKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBzdGF0ZTogUmVuZGVyQ29udGV4dFN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgeyB3aWR0aCwgaGVpZ2h0IH0gPSB0aGlzLmNhbTtcbiAgICBjb25zdCBzcGFuID0gc3RhdGUubGV2ZWwuc3Bhbk1ldGVycztcbiAgICBjb25zdCB3YXRlclNjcmVlblkgPSB0aGlzLndvcmxkVG9TY3JlZW4oMCwgc3RhdGUubGV2ZWwud2F0ZXJZKS55O1xuICAgIGNvbnN0IGxlZnRFZGdlID0gdGhpcy53b3JsZFRvU2NyZWVuKDAsIDApO1xuICAgIGNvbnN0IHJpZ2h0RWRnZSA9IHRoaXMud29ybGRUb1NjcmVlbihzcGFuLCAwKTtcblxuICAgIC8vIFJpdmVyIHdhdGVyIGF0IGdvcmdlIGJvdHRvbVxuICAgIGNvbnN0IHdhdGVyR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCB3YXRlclNjcmVlblksIDAsIGhlaWdodCk7XG4gICAgd2F0ZXJHcmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgxNiwgOTgsIDE1MiwgMC43MiknKTtcbiAgICB3YXRlckdyYWQuYWRkQ29sb3JTdG9wKDAuMzUsICdyZ2JhKDEwLCA2MiwgMTA4LCAwLjg4KScpO1xuICAgIHdhdGVyR3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoNSwgMjYsIDQ4LCAwLjk2KScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSB3YXRlckdyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIHdhdGVyU2NyZWVuWSwgd2lkdGgsIE1hdGgubWF4KDAsIGhlaWdodCAtIHdhdGVyU2NyZWVuWSkpO1xuXG4gICAgLy8gQW5pbWF0ZWQgd2F0ZXIgc3VyZmFjZSBoaWdobGlnaHRzXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxMTAsIDIyNCwgMjU1LCAwLjQ1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IHN4ID0gMDsgc3ggPD0gd2lkdGg7IHN4ICs9IDE4KSB7XG4gICAgICBjb25zdCB3YXZlID0gTWF0aC5zaW4oc3ggKiAwLjAzICsgc3RhdGUudGltZSAqIDIuNikgKiAyLjU7XG4gICAgICBpZiAoc3ggPT09IDApIGN0eC5tb3ZlVG8oc3gsIHdhdGVyU2NyZWVuWSArIHdhdmUpO1xuICAgICAgZWxzZSBjdHgubGluZVRvKHN4LCB3YXRlclNjcmVlblkgKyB3YXZlKTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBMZWZ0IENsaWZmIEFidXRtZW50XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjb25zdCBjbGlmZkdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgbGVmdEVkZ2UueSwgMCwgaGVpZ2h0KTtcbiAgICBjbGlmZkdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMWUzMDQ0Jyk7XG4gICAgY2xpZmZHcmFkLmFkZENvbG9yU3RvcCgwLjQsICcjMTQyMjMyJyk7XG4gICAgY2xpZmZHcmFkLmFkZENvbG9yU3RvcCgxLCAnIzBiMTQxZicpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBjbGlmZkdyYWQ7XG5cbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygwLCBsZWZ0RWRnZS55KTtcbiAgICBjdHgubGluZVRvKGxlZnRFZGdlLngsIGxlZnRFZGdlLnkpO1xuICAgIGN0eC5saW5lVG8obGVmdEVkZ2UueCArIDgsIGxlZnRFZGdlLnkgKyA0Mik7XG4gICAgY3R4LmxpbmVUbyhsZWZ0RWRnZS54IC0gMTAsIGxlZnRFZGdlLnkgKyAxMTUpO1xuICAgIGN0eC5saW5lVG8obGVmdEVkZ2UueCArIDI2LCBoZWlnaHQpO1xuICAgIGN0eC5saW5lVG8oMCwgaGVpZ2h0KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFJpZ2h0IENsaWZmIEFidXRtZW50XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8od2lkdGgsIHJpZ2h0RWRnZS55KTtcbiAgICBjdHgubGluZVRvKHJpZ2h0RWRnZS54LCByaWdodEVkZ2UueSk7XG4gICAgY3R4LmxpbmVUbyhyaWdodEVkZ2UueCAtIDgsIHJpZ2h0RWRnZS55ICsgNDIpO1xuICAgIGN0eC5saW5lVG8ocmlnaHRFZGdlLnggKyAxMCwgcmlnaHRFZGdlLnkgKyAxMTUpO1xuICAgIGN0eC5saW5lVG8ocmlnaHRFZGdlLnggLSAyNiwgaGVpZ2h0KTtcbiAgICBjdHgubGluZVRvKHdpZHRoLCBoZWlnaHQpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gQ3Jpc3AgQ0FEIGNsaWZmIG91dGxpbmUgKyBjb25jcmV0ZSByb2FkIGFwcHJvYWNoZXNcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSg5OCwgMTcyLCAyMzIsIDAuNDUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygwLCBsZWZ0RWRnZS55KTtcbiAgICBjdHgubGluZVRvKGxlZnRFZGdlLngsIGxlZnRFZGdlLnkpO1xuICAgIGN0eC5saW5lVG8obGVmdEVkZ2UueCArIDgsIGxlZnRFZGdlLnkgKyA0Mik7XG4gICAgY3R4LmxpbmVUbyhsZWZ0RWRnZS54IC0gMTAsIGxlZnRFZGdlLnkgKyAxMTUpO1xuICAgIGN0eC5saW5lVG8obGVmdEVkZ2UueCArIDI2LCBoZWlnaHQpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHdpZHRoLCByaWdodEVkZ2UueSk7XG4gICAgY3R4LmxpbmVUbyhyaWdodEVkZ2UueCwgcmlnaHRFZGdlLnkpO1xuICAgIGN0eC5saW5lVG8ocmlnaHRFZGdlLnggLSA4LCByaWdodEVkZ2UueSArIDQyKTtcbiAgICBjdHgubGluZVRvKHJpZ2h0RWRnZS54ICsgMTAsIHJpZ2h0RWRnZS55ICsgMTE1KTtcbiAgICBjdHgubGluZVRvKHJpZ2h0RWRnZS54IC0gMjYsIGhlaWdodCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQXBwcm9hY2ggQXNwaGFsdCBTdHJpcHMgb24gYm90aCBjbGlmZnNcbiAgICBjdHguZmlsbFN0eWxlID0gJyMzMzQ2NWEnO1xuICAgIGN0eC5maWxsUmVjdCgwLCBsZWZ0RWRnZS55IC0gNiwgbGVmdEVkZ2UueCwgOCk7XG4gICAgY3R4LmZpbGxSZWN0KHJpZ2h0RWRnZS54LCByaWdodEVkZ2UueSAtIDYsIHdpZHRoIC0gcmlnaHRFZGdlLngsIDgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmZiZTNkJztcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguc2V0TGluZURhc2goWzEyLCAxMF0pO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKDAsIGxlZnRFZGdlLnkgLSAyKTtcbiAgICBjdHgubGluZVRvKGxlZnRFZGdlLnggLSA0LCBsZWZ0RWRnZS55IC0gMik7XG4gICAgY3R4Lm1vdmVUbyhyaWdodEVkZ2UueCArIDQsIHJpZ2h0RWRnZS55IC0gMik7XG4gICAgY3R4LmxpbmVUbyh3aWR0aCwgcmlnaHRFZGdlLnkgLSAyKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFtdKTtcblxuICAgIC8vIEZpbmlzaCBHb2FsIE1hcmtlciBvbiBmYXIgcmlnaHQgY2xpZmZcbiAgICBjb25zdCBmbGFnUG9zID0gdGhpcy53b3JsZFRvU2NyZWVuKHNwYW4gKyAyLjIsIDApO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMmVlNTlkJztcbiAgICBjdHgubGluZVdpZHRoID0gMi41O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGZsYWdQb3MueCwgZmxhZ1Bvcy55IC0gNCk7XG4gICAgY3R4LmxpbmVUbyhmbGFnUG9zLngsIGZsYWdQb3MueSAtIDQ4KTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMmVlNTlkJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhmbGFnUG9zLngsIGZsYWdQb3MueSAtIDQ4KTtcbiAgICBjdHgubGluZVRvKGZsYWdQb3MueCArIDI0LCBmbGFnUG9zLnkgLSAzOCk7XG4gICAgY3R4LmxpbmVUbyhmbGFnUG9zLngsIGZsYWdQb3MueSAtIDI4KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIE9wdGlvbmFsIENlbnRyYWwgUm9jayBQaWVyIChUd2luLVBpZXIgR29yZ2UpXG4gICAgaWYgKHN0YXRlLmxldmVsLnBpZXJYICE9PSB1bmRlZmluZWQgJiYgc3RhdGUubGV2ZWwucGllclRvcFkgIT09IHVuZGVmaW5lZCkge1xuICAgICAgY29uc3QgcGllclRvcCA9IHRoaXMud29ybGRUb1NjcmVlbihzdGF0ZS5sZXZlbC5waWVyWCwgc3RhdGUubGV2ZWwucGllclRvcFkpO1xuICAgICAgY29uc3QgcHcgPSB0aGlzLmNhbS5zY2FsZSAqIDAuNzI7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMxYjJlNDInO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhwaWVyVG9wLnggLSBwdywgcGllclRvcC55KTtcbiAgICAgIGN0eC5saW5lVG8ocGllclRvcC54ICsgcHcsIHBpZXJUb3AueSk7XG4gICAgICBjdHgubGluZVRvKHBpZXJUb3AueCArIHB3ICogMS42NSwgaGVpZ2h0KTtcbiAgICAgIGN0eC5saW5lVG8ocGllclRvcC54IC0gcHcgKiAxLjY1LCBoZWlnaHQpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDk4LCAxNzIsIDIzMiwgMC41NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIENvbmNyZXRlIHBpZXIgY2FwXG4gICAgICBjdHguZmlsbFN0eWxlID0gJyM1MzZjODQnO1xuICAgICAgY3R4LmZpbGxSZWN0KHBpZXJUb3AueCAtIHB3IC0gNCwgcGllclRvcC55IC0gNSwgKHB3ICsgNCkgKiAyLCAxMCk7XG4gICAgfVxuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0dob3N0R3VpZGUoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHN0YXRlOiBSZW5kZXJDb250ZXh0U3RhdGUpOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGZvciAoY29uc3QgZ20gb2Ygc3RhdGUubGV2ZWwuZ2hvc3RHdWlkZSkge1xuICAgICAgY29uc3QgcDEgPSB0aGlzLndvcmxkVG9TY3JlZW4oZ20ueDEsIGdtLnkxKTtcbiAgICAgIGNvbnN0IHAyID0gdGhpcy53b3JsZFRvU2NyZWVuKGdtLngyLCBnbS55Mik7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPVxuICAgICAgICBnbS50eXBlID09PSAncm9hZCdcbiAgICAgICAgICA/ICdyZ2JhKDI1NSwgMTkwLCA2MSwgMC4yOCknXG4gICAgICAgICAgOiAncmdiYSg0MSwgMjExLCAyNTUsIDAuMjYpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBnbS50eXBlID09PSAncm9hZCcgPyA1IDogMi41O1xuICAgICAgY3R4LnNldExpbmVEYXNoKFs2LCA2XSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHAxLngsIHAxLnkpO1xuICAgICAgY3R4LmxpbmVUbyhwMi54LCBwMi55KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG4gICAgY3R4LnNldExpbmVEYXNoKFtdKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3SW50YWN0QnJpZGdlKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBzdGF0ZTogUmVuZGVyQ29udGV4dFN0YXRlKTogdm9pZCB7XG4gICAgY29uc3Qgbm9kZU1hcCA9IG5ldyBNYXA8bnVtYmVyLCB7IHg6IG51bWJlcjsgeTogbnVtYmVyOyBub2RlOiBOb2RlMkQgfT4oKTtcbiAgICBjb25zdCBkZWZsU2NhbGUgPSBzdGF0ZS5tb2RlID09PSAnc2ltJyA/IDIuNiA6IDAuODtcblxuICAgIGZvciAoY29uc3QgbmQgb2Ygc3RhdGUubm9kZXMpIHtcbiAgICAgIGNvbnN0IGRpc3AgPSBzdGF0ZS5zb2x1dGlvbj8uZGlzcGxhY2VtZW50cy5nZXQobmQuaWQpO1xuICAgICAgY29uc3Qgd3ggPSBuZC54ICsgKGRpc3AgPyBkaXNwLnV4ICogZGVmbFNjYWxlIDogMCk7XG4gICAgICBjb25zdCB3eSA9IG5kLnkgKyAoZGlzcCA/IGRpc3AudXkgKiBkZWZsU2NhbGUgOiAwKTtcbiAgICAgIGNvbnN0IHNwID0gdGhpcy53b3JsZFRvU2NyZWVuKHd4LCB3eSk7XG4gICAgICBub2RlTWFwLnNldChuZC5pZCwgeyB4OiBzcC54LCB5OiBzcC55LCBub2RlOiBuZCB9KTtcbiAgICB9XG5cbiAgICAvLyBEcmF3IHN0cnV0cyBmaXJzdCwgdGhlbiByb2FkIGRlY2sgb24gdG9wXG4gICAgY29uc3Qgb3JkZXJlZCA9IFsuLi5zdGF0ZS5tZW1iZXJzXS5zb3J0KChhLCBiKSA9PlxuICAgICAgYS50eXBlID09PSBiLnR5cGUgPyAwIDogYS50eXBlID09PSAnc3RydXQnID8gLTEgOiAxLFxuICAgICk7XG5cbiAgICBmb3IgKGNvbnN0IG0gb2Ygb3JkZXJlZCkge1xuICAgICAgY29uc3QgYSA9IG5vZGVNYXAuZ2V0KG0uYSk7XG4gICAgICBjb25zdCBiID0gbm9kZU1hcC5nZXQobS5iKTtcbiAgICAgIGlmICghYSB8fCAhYikgY29udGludWU7XG5cbiAgICAgIGNvbnN0IG1mID0gc3RhdGUuc29sdXRpb24/Lm1lbWJlckZvcmNlcy5nZXQobS5pZCk7XG4gICAgICBjb25zdCByYXRpbyA9IG1mID8gbWYuc3RyZXNzUmF0aW8gOiAwO1xuICAgICAgY29uc3QgaXNUZW5zaW9uID0gbWYgPyBtZi5heGlhbEZvcmNlID49IDAgOiB0cnVlO1xuICAgICAgY29uc3QgaXNIb3ZlcmVkID0gc3RhdGUuaG92ZXJlZE1lbWJlcklkID09PSBtLmlkO1xuXG4gICAgICB0aGlzLmRyYXdCZWFtU2VnbWVudChcbiAgICAgICAgY3R4LFxuICAgICAgICBhLngsXG4gICAgICAgIGEueSxcbiAgICAgICAgYi54LFxuICAgICAgICBiLnksXG4gICAgICAgIG0udHlwZSxcbiAgICAgICAgcmF0aW8sXG4gICAgICAgIGlzVGVuc2lvbixcbiAgICAgICAgaXNIb3ZlcmVkICYmIHN0YXRlLnRvb2wgPT09ICdlcmFzZScsXG4gICAgICAgIHN0YXRlLnRpbWUsXG4gICAgICApO1xuXG4gICAgICAvLyBTaG93IHN0cmVzcyAlIHBpbGwgb24gc2lnbmlmaWNhbnRseSBsb2FkZWQgbWVtYmVycyBkdXJpbmcgc2ltdWxhdGlvbiBvciB2ZWN0b3IgaW5zcGVjdGlvblxuICAgICAgaWYgKG1mICYmIChzdGF0ZS5tb2RlID09PSAnc2ltJyB8fCBzdGF0ZS5zaG93VmVjdG9ycykgJiYgcmF0aW8gPiAwLjEyKSB7XG4gICAgICAgIGNvbnN0IG14ID0gKGEueCArIGIueCkgKiAwLjU7XG4gICAgICAgIGNvbnN0IG15ID0gKGEueSArIGIueSkgKiAwLjU7XG4gICAgICAgIGNvbnN0IHBjdCA9IE1hdGgubWluKDk5OSwgTWF0aC5yb3VuZChyYXRpbyAqIDEwMCkpO1xuICAgICAgICBpZiAoc3RhdGUuc2hvd1ZlY3RvcnMgfHwgcmF0aW8gPiAwLjQ4KSB7XG4gICAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgICBjdHguZm9udCA9ICc3MDAgMTBweCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgICAgICBjb25zdCB0eHQgPSBgJHtwY3R9JWA7XG4gICAgICAgICAgY29uc3QgdHcgPSBjdHgubWVhc3VyZVRleHQodHh0KS53aWR0aCArIDg7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDcsIDE2LCAyNiwgMC44MiknO1xuICAgICAgICAgIGN0eC5maWxsUmVjdChteCAtIHR3ICogMC41LCBteSAtIDgsIHR3LCAxNSk7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9XG4gICAgICAgICAgICByYXRpbyA+IDAuODVcbiAgICAgICAgICAgICAgPyAnI2ZmZmZmZidcbiAgICAgICAgICAgICAgOiBpc1RlbnNpb25cbiAgICAgICAgICAgICAgICA/ICcjNWVlMGZmJ1xuICAgICAgICAgICAgICAgIDogJyNmZjcwN2QnO1xuICAgICAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICAgICAgY3R4LmZpbGxUZXh0KHR4dCwgbXgsIG15KTtcbiAgICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gRHJhdyBKb2ludCBOb2Rlc1xuICAgIGZvciAoY29uc3QgbmQgb2Ygc3RhdGUubm9kZXMpIHtcbiAgICAgIGNvbnN0IHAgPSBub2RlTWFwLmdldChuZC5pZCk7XG4gICAgICBpZiAoIXApIGNvbnRpbnVlO1xuICAgICAgY29uc3QgaXNIb3ZlcmVkID0gc3RhdGUuaG92ZXJlZE5vZGVJZCA9PT0gbmQuaWQ7XG4gICAgICBjb25zdCBpc1NlbGVjdGVkID0gc3RhdGUuc2VsZWN0ZWROb2RlSWQgPT09IG5kLmlkO1xuICAgICAgdGhpcy5kcmF3Sm9pbnROb2RlKGN0eCwgcC54LCBwLnksIG5kLCBpc0hvdmVyZWQsIGlzU2VsZWN0ZWQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0JlYW1TZWdtZW50KFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHgxOiBudW1iZXIsXG4gICAgeTE6IG51bWJlcixcbiAgICB4MjogbnVtYmVyLFxuICAgIHkyOiBudW1iZXIsXG4gICAgdHlwZTogTWVtYmVyVHlwZSxcbiAgICBzdHJlc3NSYXRpbzogbnVtYmVyLFxuICAgIGlzVGVuc2lvbjogYm9vbGVhbixcbiAgICBlcmFzZUhpZ2hsaWdodDogYm9vbGVhbixcbiAgICB0aW1lOiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGNvbG9yID0gZXJhc2VIaWdobGlnaHRcbiAgICAgID8gJyNmZjNiNWMnXG4gICAgICA6IGdldFN0cmVzc0NvbG9yKHN0cmVzc1JhdGlvLCBpc1RlbnNpb24sIHR5cGUpO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG5cbiAgICAvLyBPdXRlciBnbG93IGZvciBoaWdoIHN0cmVzcyAoPjY1JSlcbiAgICBpZiAoIWVyYXNlSGlnaGxpZ2h0ICYmIHN0cmVzc1JhdGlvID4gMC41NSkge1xuICAgICAgY29uc3QgcHVsc2UgPSBzdHJlc3NSYXRpbyA+IDAuODUgPyAwLjcgKyAwLjMgKiBNYXRoLnNpbih0aW1lICogMjQpIDogMC42O1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNUZW5zaW9uXG4gICAgICAgID8gYHJnYmEoMCwgMjI5LCAyNTUsICR7MC40MiAqIHB1bHNlfSlgXG4gICAgICAgIDogYHJnYmEoMjU1LCAzNSwgNjUsICR7MC41MiAqIHB1bHNlfSlgO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9ICh0eXBlID09PSAncm9hZCcgPyAxNCA6IDExKSArIE1hdGgubWluKDgsIHN0cmVzc1JhdGlvICogNSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHgxLCB5MSk7XG4gICAgICBjdHgubGluZVRvKHgyLCB5Mik7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gRGFyayBzdGVlbCBjYXNpbmcgb3V0bGluZVxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMDkxMzFlJztcbiAgICBjdHgubGluZVdpZHRoID0gdHlwZSA9PT0gJ3JvYWQnID8gMTEgOiA4O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHgxLCB5MSk7XG4gICAgY3R4LmxpbmVUbyh4MiwgeTIpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIE1haW4gc3RyZXNzLWNvbG9yZWQgc3RlZWwgY29yZVxuICAgIGN0eC5zdHJva2VTdHlsZSA9IGNvbG9yO1xuICAgIGN0eC5saW5lV2lkdGggPSB0eXBlID09PSAncm9hZCcgPyA3IDogNC41O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHgxLCB5MSk7XG4gICAgY3R4LmxpbmVUbyh4MiwgeTIpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIENlbnRlciBoaWdobGlnaHQgLyByb2FkIGRlY2sgc3VyZmFjZSBsaW5lXG4gICAgaWYgKHR5cGUgPT09ICdyb2FkJykge1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjM1LCAyNDUsIDI1NSwgMC40NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oeDEsIHkxIC0gMi41KTtcbiAgICAgIGN0eC5saW5lVG8oeDIsIHkyIC0gMi41KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Sm9pbnROb2RlKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgbm9kZTogTm9kZTJELFxuICAgIGlzSG92ZXJlZDogYm9vbGVhbixcbiAgICBpc1NlbGVjdGVkOiBib29sZWFuLFxuICApOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGNvbnN0IHIgPSBub2RlLmFuY2hvciA/IDcuNSA6IDUuNTtcblxuICAgIGlmIChpc0hvdmVyZWQgfHwgaXNTZWxlY3RlZCkge1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNTZWxlY3RlZCA/ICcjMmVlNTlkJyA6ICcjMjlkM2ZmJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyh4LCB5LCByICsgNSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIGlmIChub2RlLmFuY2hvcikge1xuICAgICAgLy8gVHJpYW5ndWxhciBjb25jcmV0ZS9zdGVlbCBmaXhlZCBwaW4gc3VwcG9ydCBzeW1ib2xcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmYmUzZCc7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzA5MTMxZSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoeCwgeSwgciwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMGIxNjIyJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoeCwgeSwgMi41LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICBpZiAobm9kZS5sYWJlbCkge1xuICAgICAgICBjdHguZm9udCA9ICc3MDAgMTBweCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZiZTNkJztcbiAgICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgICBjdHguZmlsbFRleHQobm9kZS5sYWJlbCwgeCwgeSArIDE4KTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgLy8gUml2ZXRlZCBzdGVlbCBndXNzZXQgcGluIGpvaW50XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNlYWY0ZmYnO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMwYjE2MjInO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHgsIHksIHIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzI5ZDNmZic7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHgsIHksIDIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdEcmFnUHJldmlldyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgcHJldmlldzogRHJhZ1ByZXZpZXcpOiB2b2lkIHtcbiAgICBjb25zdCBwMSA9IHRoaXMud29ybGRUb1NjcmVlbihwcmV2aWV3LmZyb21Ob2RlLngsIHByZXZpZXcuZnJvbU5vZGUueSk7XG4gICAgY29uc3QgcDIgPSB0aGlzLndvcmxkVG9TY3JlZW4ocHJldmlldy50b1gsIHByZXZpZXcudG9ZKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gcHJldmlldy52YWxpZCA/ICcjMmVlNTlkJyA6ICcjZmY0NzU3JztcbiAgICBjdHgubGluZVdpZHRoID0gNDtcbiAgICBjdHguc2V0TGluZURhc2goWzgsIDVdKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhwMS54LCBwMS55KTtcbiAgICBjdHgubGluZVRvKHAyLngsIHAyLnkpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguc2V0TGluZURhc2goW10pO1xuXG4gICAgLy8gU25hcCB0YXJnZXQgcmV0aWNsZVxuICAgIGN0eC5zdHJva2VTdHlsZSA9IHByZXZpZXcudmFsaWQgPyAnIzJlZTU5ZCcgOiAnI2ZmNDc1Nyc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMocDIueCwgcDIueSwgNywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIENBRCBsZW5ndGggKyBhbmdsZSArIGNvc3QgY2FsbG91dCBwaWxsXG4gICAgY29uc3QgbXggPSAocDEueCArIHAyLngpICogMC41O1xuICAgIGNvbnN0IG15ID0gKHAxLnkgKyBwMi55KSAqIDAuNSAtIDE2O1xuICAgIGNvbnN0IGxhYmVsID0gcHJldmlldy52YWxpZFxuICAgICAgPyBgJHtwcmV2aWV3Lmxlbmd0aC50b0ZpeGVkKDEpfW0gfCBcdTAzQjg9JHtNYXRoLnJvdW5kKHByZXZpZXcuYW5nbGVEZWcpfVx1MDBCMCB8ICQke3ByZXZpZXcuY29zdH1gXG4gICAgICA6IHByZXZpZXcucmVhc29uIHx8ICdJTlZBTElEJztcblxuICAgIGN0eC5mb250ID0gJzcwMCAxMXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGNvbnN0IHR3ID0gY3R4Lm1lYXN1cmVUZXh0KGxhYmVsKS53aWR0aCArIDE0O1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg4LCAxOCwgMzAsIDAuOTIpJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBwcmV2aWV3LnZhbGlkID8gJyMyZWU1OWQnIDogJyNmZjQ3NTcnO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGN0eC5maWxsUmVjdChteCAtIHR3ICogMC41LCBteSAtIDEwLCB0dywgMjApO1xuICAgIGN0eC5zdHJva2VSZWN0KG14IC0gdHcgKiAwLjUsIG15IC0gMTAsIHR3LCAyMCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHByZXZpZXcudmFsaWQgPyAnI2VhZjRmZicgOiAnI2ZmOGE5NSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguZmlsbFRleHQobGFiZWwsIG14LCBteSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RydWNrKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBzdGF0ZTogUmVuZGVyQ29udGV4dFN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgdHJ1Y2sgPSBzdGF0ZS50cnVjaztcbiAgICBjb25zdCBzcGVjID0gc3RhdGUubGV2ZWwudHJ1Y2s7XG4gICAgY29uc3QgcG9zID0gdGhpcy53b3JsZFRvU2NyZWVuKHRydWNrLngsIHRydWNrLnkpO1xuICAgIGNvbnN0IHdQeCA9IHNwZWMud2lkdGhNZXRlcnMgKiB0aGlzLmNhbS5zY2FsZTtcbiAgICBjb25zdCBoUHggPSBzcGVjLmhlaWdodE1ldGVycyAqIHRoaXMuY2FtLnNjYWxlO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKHBvcy54LCBwb3MueSk7XG4gICAgY3R4LnJvdGF0ZSgtdHJ1Y2suYW5nbGUpOyAvLyBjYW52YXMgWSBpcyBkb3duLCB3b3JsZCBhbmdsZSBpcyBDQ1dcblxuICAgIGNvbnN0IHNwcml0ZSA9IHRoaXMudHJ1Y2tTcHJpdGVzLmdldChzcGVjLnNwcml0ZUtleSk7XG4gICAgaWYgKHNwcml0ZSAmJiBzcHJpdGUuY29tcGxldGUgJiYgc3ByaXRlLm5hdHVyYWxXaWR0aCA+IDApIHtcbiAgICAgIC8vIEJvdHRvbSBvZiB3aGVlbHMgc2l0cyBkaXJlY3RseSBvbiB5ID0gMCAocm9hZCBkZWNrIGNvbnRhY3QgbGluZSlcbiAgICAgIGN0eC5kcmF3SW1hZ2Uoc3ByaXRlLCAtd1B4ICogMC41LCAtaFB4ICsgMywgd1B4LCBoUHgpO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBGYWxsYmFjayBjcmlzcCBDQUQgdHJ1Y2sgc2lsaG91ZXR0ZVxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZiZTNkJztcbiAgICAgIGN0eC5maWxsUmVjdCgtd1B4ICogMC40NSwgLWhQeCAqIDAuODUsIHdQeCAqIDAuOSwgaFB4ICogMC42NSk7XG4gICAgfVxuXG4gICAgLy8gSW4gdGVzdCBtb2RlLCBkcmF3IGRvd253YXJkIGdyYXZpdHkgbG9hZCB2ZWN0b3IgYXJyb3cgYWJvdmUgdHJ1Y2tcbiAgICBpZiAoc3RhdGUubW9kZSA9PT0gJ3NpbScpIHtcbiAgICAgIGNvbnN0IGtOID0gTWF0aC5yb3VuZChzcGVjLm1hc3NUb25zICogOS44MSk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2ZmYmUzZCc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNmZmJlM2QnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICBjb25zdCB0b3BZID0gLWhQeCAtIDI0O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbygwLCB0b3BZKTtcbiAgICAgIGN0eC5saW5lVG8oMCwgLWhQeCAtIDQpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbygtNSwgLWhQeCAtIDEwKTtcbiAgICAgIGN0eC5saW5lVG8oNSwgLWhQeCAtIDEwKTtcbiAgICAgIGN0eC5saW5lVG8oMCwgLWhQeCAtIDMpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHguZmlsbFRleHQoYCR7a059IGtOYCwgMCwgdG9wWSAtIDYpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdGb3JjZVZlY3RvcnMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHN0YXRlOiBSZW5kZXJDb250ZXh0U3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCBzb2wgPSBzdGF0ZS5zb2x1dGlvbjtcbiAgICBpZiAoIXNvbCkgcmV0dXJuO1xuXG4gICAgY29uc3QgdGFyZ2V0Tm9kZUlkID0gc3RhdGUuaG92ZXJlZE5vZGVJZCA/PyBzdGF0ZS5zZWxlY3RlZE5vZGVJZDtcbiAgICBjb25zdCBub2RlSWRzVG9TaG93OiBudW1iZXJbXSA9IFtdO1xuXG4gICAgaWYgKHRhcmdldE5vZGVJZCAhPT0gbnVsbCkge1xuICAgICAgbm9kZUlkc1RvU2hvdy5wdXNoKHRhcmdldE5vZGVJZCk7XG4gICAgfSBlbHNlIGlmIChzdGF0ZS5zaG93VmVjdG9ycykge1xuICAgICAgZm9yIChjb25zdCBuZCBvZiBzdGF0ZS5ub2Rlcykge1xuICAgICAgICBub2RlSWRzVG9TaG93LnB1c2gobmQuaWQpO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmIChub2RlSWRzVG9TaG93Lmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXG4gICAgY29uc3QgZGVmbFNjYWxlID0gc3RhdGUubW9kZSA9PT0gJ3NpbScgPyAyLjYgOiAwLjg7XG4gICAgY3R4LnNhdmUoKTtcblxuICAgIGZvciAoY29uc3QgbmlkIG9mIG5vZGVJZHNUb1Nob3cpIHtcbiAgICAgIGNvbnN0IG5kID0gc3RhdGUubm9kZXMuZmluZCgobikgPT4gbi5pZCA9PT0gbmlkKTtcbiAgICAgIGNvbnN0IGpJbmZvID0gc29sLmpvaW50SW5mby5nZXQobmlkKTtcbiAgICAgIGlmICghbmQgfHwgIWpJbmZvKSBjb250aW51ZTtcblxuICAgICAgY29uc3QgZGlzcCA9IHNvbC5kaXNwbGFjZW1lbnRzLmdldChuaWQpO1xuICAgICAgY29uc3Qgc3AgPSB0aGlzLndvcmxkVG9TY3JlZW4oXG4gICAgICAgIG5kLnggKyAoZGlzcCA/IGRpc3AudXggKiBkZWZsU2NhbGUgOiAwKSxcbiAgICAgICAgbmQueSArIChkaXNwID8gZGlzcC51eSAqIGRlZmxTY2FsZSA6IDApLFxuICAgICAgKTtcblxuICAgICAgZm9yIChjb25zdCBjb21wIG9mIGpJbmZvLmNvbXBvbmVudHMpIHtcbiAgICAgICAgY29uc3QgbWFnID0gTWF0aC5hYnMoY29tcC5heGlhbEZvcmNlKTtcbiAgICAgICAgaWYgKG1hZyA8IDIpIGNvbnRpbnVlO1xuXG4gICAgICAgIGNvbnN0IGlzVGVuc2lvbiA9IGNvbXAuYXhpYWxGb3JjZSA+PSAwO1xuICAgICAgICBjb25zdCBhcnJvd0xlbiA9IE1hdGgubWluKDU2LCAxNiArIG1hZyAqIDAuMTQpO1xuICAgICAgICAvLyBUZW5zaW9uIHB1bGxzIGF3YXkgZnJvbSBqb2ludCBhbG9uZyBtZW1iZXI7IGNvbXByZXNzaW9uIHB1c2hlcyBpbnRvIGpvaW50XG4gICAgICAgIGNvbnN0IGRpclggPSBpc1RlbnNpb24gPyBjb21wLmNvc1RoZXRhIDogLWNvbXAuY29zVGhldGE7XG4gICAgICAgIGNvbnN0IGRpclkgPSBpc1RlbnNpb24gPyAtY29tcC5zaW5UaGV0YSA6IGNvbXAuc2luVGhldGE7IC8vIHNjcmVlbiBZIGZsaXBwZWRcblxuICAgICAgICBjb25zdCBleCA9IHNwLnggKyBkaXJYICogYXJyb3dMZW47XG4gICAgICAgIGNvbnN0IGV5ID0gc3AueSArIGRpclkgKiBhcnJvd0xlbjtcblxuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc1RlbnNpb24gPyAnIzI5ZTNmZicgOiAnI2ZmNGQ2Mic7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBpc1RlbnNpb24gPyAnIzI5ZTNmZicgOiAnI2ZmNGQ2Mic7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAyLjQ7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhzcC54LCBzcC55KTtcbiAgICAgICAgY3R4LmxpbmVUbyhleCwgZXkpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgICAgLy8gQXJyb3doZWFkXG4gICAgICAgIGNvbnN0IGEgPSBNYXRoLmF0YW4yKGV5IC0gc3AueSwgZXggLSBzcC54KTtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgubW92ZVRvKGV4LCBleSk7XG4gICAgICAgIGN0eC5saW5lVG8oZXggLSBNYXRoLmNvcyhhIC0gMC40MikgKiA4LCBleSAtIE1hdGguc2luKGEgLSAwLjQyKSAqIDgpO1xuICAgICAgICBjdHgubGluZVRvKGV4IC0gTWF0aC5jb3MoYSArIDAuNDIpICogOCwgZXkgLSBNYXRoLnNpbihhICsgMC40MikgKiA4KTtcbiAgICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDb2xsYXBzZVN0YXRlKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBzdGF0ZTogUmVuZGVyQ29udGV4dFN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgY29sID0gc3RhdGUuY29sbGFwc2U7XG5cbiAgICAvLyBEcmF3IHJlbWFpbmluZyB1bmJyb2tlbiBsaW5rc1xuICAgIGZvciAoY29uc3QgbGluayBvZiBjb2wubGlua3MpIHtcbiAgICAgIGlmIChsaW5rLmJyb2tlbikgY29udGludWU7XG4gICAgICBjb25zdCBuYSA9IGNvbC5ub2RlTWFwLmdldChsaW5rLmEpO1xuICAgICAgY29uc3QgbmIgPSBjb2wubm9kZU1hcC5nZXQobGluay5iKTtcbiAgICAgIGlmICghbmEgfHwgIW5iKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHAxID0gdGhpcy53b3JsZFRvU2NyZWVuKG5hLngsIG5hLnkpO1xuICAgICAgY29uc3QgcDIgPSB0aGlzLndvcmxkVG9TY3JlZW4obmIueCwgbmIueSk7XG4gICAgICB0aGlzLmRyYXdCZWFtU2VnbWVudChcbiAgICAgICAgY3R4LFxuICAgICAgICBwMS54LFxuICAgICAgICBwMS55LFxuICAgICAgICBwMi54LFxuICAgICAgICBwMi55LFxuICAgICAgICBsaW5rLnR5cGUsXG4gICAgICAgIGxpbmsuc3RyZXNzUmF0aW8sXG4gICAgICAgIGxpbmsuaXNUZW5zaW9uLFxuICAgICAgICBmYWxzZSxcbiAgICAgICAgc3RhdGUudGltZSxcbiAgICAgICk7XG4gICAgfVxuXG4gICAgLy8gRHJhdyBzbmFwcGVkIHR1bWJsaW5nIGJlYW0gZGVicmlzXG4gICAgZm9yIChjb25zdCBkIG9mIGNvbC5kZWJyaXMpIHtcbiAgICAgIGNvbnN0IGhhbGYgPSBkLmxlbmd0aCAqIDAuNTtcbiAgICAgIGNvbnN0IGR4ID0gTWF0aC5jb3MoZC5hbmdsZSkgKiBoYWxmO1xuICAgICAgY29uc3QgZHkgPSBNYXRoLnNpbihkLmFuZ2xlKSAqIGhhbGY7XG4gICAgICBjb25zdCBwMSA9IHRoaXMud29ybGRUb1NjcmVlbihkLnggLSBkeCwgZC55IC0gZHkpO1xuICAgICAgY29uc3QgcDIgPSB0aGlzLndvcmxkVG9TY3JlZW4oZC54ICsgZHgsIGQueSArIGR5KTtcbiAgICAgIHRoaXMuZHJhd0JlYW1TZWdtZW50KFxuICAgICAgICBjdHgsXG4gICAgICAgIHAxLngsXG4gICAgICAgIHAxLnksXG4gICAgICAgIHAyLngsXG4gICAgICAgIHAyLnksXG4gICAgICAgIGQudHlwZSxcbiAgICAgICAgZC5zdHJlc3NSYXRpbyxcbiAgICAgICAgZC5pc1RlbnNpb24sXG4gICAgICAgIGZhbHNlLFxuICAgICAgICBzdGF0ZS50aW1lLFxuICAgICAgKTtcbiAgICB9XG5cbiAgICAvLyBEcmF3IG5vZGVzXG4gICAgZm9yIChjb25zdCBjbiBvZiBjb2wubm9kZXMpIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLndvcmxkVG9TY3JlZW4oY24ueCwgY24ueSk7XG4gICAgICB0aGlzLmRyYXdKb2ludE5vZGUoXG4gICAgICAgIGN0eCxcbiAgICAgICAgcC54LFxuICAgICAgICBwLnksXG4gICAgICAgIHsgaWQ6IGNuLmlkLCB4OiBjbi54LCB5OiBjbi55LCBhbmNob3I6IGNuLmFuY2hvciB9LFxuICAgICAgICBmYWxzZSxcbiAgICAgICAgZmFsc2UsXG4gICAgICApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0NvbGxhcHNlUGFydGljbGVzKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBzdGF0ZTogUmVuZGVyQ29udGV4dFN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgY29sID0gc3RhdGUuY29sbGFwc2U7XG4gICAgY3R4LnNhdmUoKTtcblxuICAgIC8vIFdlbGQgc3BhcmtzXG4gICAgZm9yIChjb25zdCBzcCBvZiBjb2wuc3BhcmtzKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy53b3JsZFRvU2NyZWVuKHNwLngsIHNwLnkpO1xuICAgICAgY29uc3QgYWxwaGEgPSBNYXRoLm1heCgwLCBzcC5saWZlIC8gc3AubWF4TGlmZSk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBhbHBoYTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBzcC5jb2xvcjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocC54LCBwLnksIHNwLnNpemUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfVxuXG4gICAgLy8gV2F0ZXIgc3BsYXNoZXNcbiAgICBmb3IgKGNvbnN0IHNwbCBvZiBjb2wuc3BsYXNoZXMpIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLndvcmxkVG9TY3JlZW4oc3BsLngsIHNwbC55KTtcbiAgICAgIGNvbnN0IGFscGhhID0gTWF0aC5tYXgoMCwgc3BsLmxpZmUgLyBzcGwubWF4TGlmZSkgKiAwLjg1O1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gYWxwaGE7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyM5Y2VlZmYnO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhwLngsIHAueSwgc3BsLnJhZGl1cywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U2xvd01vVmlnbmV0dGUoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgdzogbnVtYmVyLFxuICAgIGg6IG51bWJlcixcbiAgICB0aW1lU2NhbGU6IG51bWJlcixcbiAgKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KHcgKiAwLjUsIGggKiAwLjUsIE1hdGgubWluKHcsIGgpICogMC4zLCB3ICogMC41LCBoICogMC41LCBNYXRoLm1heCh3LCBoKSAqIDAuNzIpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDAsIDAsIDAsIDApJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjU1LCAyNCwgNDgsIDAuMjQpJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHcsIGgpO1xuXG4gICAgLy8gU3VidGxlIENBRCBzbG93LW1vIGluZGljYXRvclxuICAgIGN0eC5mb250ID0gJzcwMCAxM3B4IFwiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmNmI3YSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC5maWxsVGV4dChgXHUyNUNGIFNMT1ctTU8gQ09MTEFQU0UgVFJBQ0tJTkcgKCR7dGltZVNjYWxlLnRvRml4ZWQoMil9eClgLCB3ICogMC41LCBoIC0gNzgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cblxuZnVuY3Rpb24gZ2V0U3RyZXNzQ29sb3IocmF0aW86IG51bWJlciwgaXNUZW5zaW9uOiBib29sZWFuLCB0eXBlOiBNZW1iZXJUeXBlKTogc3RyaW5nIHtcbiAgY29uc3QgciA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEuMTUsIHJhdGlvKSk7XG4gIGlmIChyIDwgMC4wNCkge1xuICAgIHJldHVybiB0eXBlID09PSAncm9hZCcgPyAnIzZhN2Y5NicgOiAnIzg1YTZjNyc7XG4gIH1cbiAgY29uc3QgdCA9IE1hdGgubWluKDEsIHIpO1xuICBpZiAoaXNUZW5zaW9uKSB7XG4gICAgLy8gQ29vbCBTdGVlbCAtPiBFbGVjdHJpYyBDQUQgQmx1ZSAtPiBHbG93aW5nIEN5YW5cbiAgICBjb25zdCByZWQgPSBNYXRoLnJvdW5kKDExMCAqICgxIC0gdCkgKyAxMiAqIHQpO1xuICAgIGNvbnN0IGdyZWVuID0gTWF0aC5yb3VuZCgxNTggKiAoMSAtIHQpICsgMjE4ICogdCk7XG4gICAgY29uc3QgYmx1ZSA9IE1hdGgucm91bmQoMTk2ICogKDEgLSB0KSArIDI1NSAqIHQpO1xuICAgIHJldHVybiBgcmdiKCR7cmVkfSwgJHtncmVlbn0sICR7Ymx1ZX0pYDtcbiAgfSBlbHNlIHtcbiAgICAvLyBDb29sIFN0ZWVsIC0+IFdhcm5pbmcgQ29yYWwgLT4gSGlnaC1TdHJlc3MgQ3JpbXNvbiBSZWRcbiAgICBjb25zdCByZWQgPSBNYXRoLnJvdW5kKDEzOCAqICgxIC0gdCkgKyAyNTUgKiB0KTtcbiAgICBjb25zdCBncmVlbiA9IE1hdGgucm91bmQoMTMwICogKDEgLSB0KSArIDQyICogdCk7XG4gICAgY29uc3QgYmx1ZSA9IE1hdGgucm91bmQoMTM4ICogKDEgLSB0KSArIDY0ICogdCk7XG4gICAgcmV0dXJuIGByZ2IoJHtyZWR9LCAke2dyZWVufSwgJHtibHVlfSlgO1xuICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRNZW1iZXJNYXhMZW5ndGgodHlwZTogTWVtYmVyVHlwZSk6IG51bWJlciB7XG4gIHJldHVybiBNQVRFUklBTF9TUEVDW3R5cGVdLm1heExlbmd0aDtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5pbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSwgcmVnaXN0ZXJBdXRvU2F2ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHtcbiAgR2FtZVNjcmVlbixcbiAgR2hvc3RNZW1iZXIsXG4gIExldmVsQ29uZmlnLFxuICBNZW1iZXIsXG4gIE1lbWJlclR5cGUsXG4gIE5vZGUyRCxcbiAgU2F2ZURhdGEsXG4gIFNpbU1vZGUsXG4gIFRvb2xNb2RlLFxuICBUcnVja1N0YXRlLFxuICBUcnVzc1NvbHV0aW9uLFxufSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IExFVkVMUywgTUFURVJJQUxfU1BFQyB9IGZyb20gJy4vbGV2ZWxzJztcbmltcG9ydCB7IGNvbXB1dGVCcmlkZ2VDb3N0LCBFeHRlcm5hbExvYWQsIHNvbHZlVHJ1c3MgfSBmcm9tICcuL3NvbHZlcic7XG5pbXBvcnQgeyBDb2xsYXBzZVNpbXVsYXRpb24gfSBmcm9tICcuL2NvbGxhcHNlJztcbmltcG9ydCB7IENhZFJlbmRlcmVyLCBEcmFnUHJldmlldywgZ2V0TWVtYmVyTWF4TGVuZ3RoIH0gZnJvbSAnLi9yZW5kZXJlcic7XG5cbmNvbnN0IERFRkFVTFRfU0FWRTogU2F2ZURhdGEgPSB7XG4gIHNjaGVtYVZlcnNpb246IDEsXG4gIHVubG9ja2VkTGV2ZWw6IDAsXG4gIGN1cnJlbnRMZXZlbEluZGV4OiAwLFxuICBsZXZlbHM6IHt9LFxufTtcblxuY29uc3QgU0FWRV9LRVkgPSAndmVjdG9yX2JyaWRnZV90cnVzc19zYXZlX3YxJztcblxuaW50ZXJmYWNlIEhpc3RvcnlTbmFwc2hvdCB7XG4gIG5vZGVzOiBOb2RlMkRbXTtcbiAgbWVtYmVyczogTWVtYmVyW107XG4gIG5leHROb2RlSWQ6IG51bWJlcjtcbiAgbmV4dE1lbWJlcklkOiBudW1iZXI7XG59XG5cbmV4cG9ydCBjbGFzcyBWZWN0b3JCcmlkZ2VHYW1lIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIHJlbmRlcmVyOiBDYWRSZW5kZXJlcjtcbiAgcHJpdmF0ZSBhdWRpbzogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGNvbGxhcHNlID0gbmV3IENvbGxhcHNlU2ltdWxhdGlvbigpO1xuXG4gIHByaXZhdGUgc2NyZWVuOiBHYW1lU2NyZWVuID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBtb2RlOiBTaW1Nb2RlID0gJ2J1aWxkJztcbiAgcHJpdmF0ZSB0b29sOiBUb29sTW9kZSA9ICdyb2FkJztcbiAgcHJpdmF0ZSBsZXZlbEluZGV4ID0gMDtcblxuICBwcml2YXRlIG5vZGVzOiBOb2RlMkRbXSA9IFtdO1xuICBwcml2YXRlIG1lbWJlcnM6IE1lbWJlcltdID0gW107XG4gIHByaXZhdGUgbmV4dE5vZGVJZCA9IDE7XG4gIHByaXZhdGUgbmV4dE1lbWJlcklkID0gMTtcbiAgcHJpdmF0ZSBoaXN0b3J5OiBIaXN0b3J5U25hcHNob3RbXSA9IFtdO1xuXG4gIHByaXZhdGUgc29sdXRpb246IFRydXNzU29sdXRpb24gfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBwZWFrU3RyZXNzUnVuID0gMDtcbiAgcHJpdmF0ZSBjdXJyZW50Q29zdCA9IDA7XG4gIHByaXZhdGUgdG90YWxTY29yZSA9IDA7XG5cbiAgcHJpdmF0ZSBzaG93VmVjdG9ycyA9IGZhbHNlO1xuICBwcml2YXRlIHNob3dHdWlkZSA9IHRydWU7XG4gIHByaXZhdGUgaG92ZXJlZE5vZGVJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaG92ZXJlZE1lbWJlcklkOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzZWxlY3RlZE5vZGVJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJhZ1ByZXZpZXc6IERyYWdQcmV2aWV3IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaXNEcmFnZ2luZyA9IGZhbHNlO1xuICBwcml2YXRlIGRyYWdTdGFydFNjcmVlbiA9IHsgeDogMCwgeTogMCB9O1xuXG4gIHByaXZhdGUgdHJ1Y2s6IFRydWNrU3RhdGUgPSB7XG4gICAgeDogLTIuNSxcbiAgICB5OiAwLFxuICAgIHZ4OiAwLFxuICAgIHZ5OiAwLFxuICAgIGFuZ2xlOiAwLFxuICAgIG9tZWdhOiAwLFxuICAgIHdoZWVsU3BpbjogMCxcbiAgICBmYWxsaW5nOiBmYWxzZSxcbiAgICBzcGxhc2hlZDogZmFsc2UsXG4gIH07XG5cbiAgcHJpdmF0ZSBzYXZlRGF0YTogU2F2ZURhdGEgPSBzdHJ1Y3R1cmVkQ2xvbmUoREVGQVVMVF9TQVZFKTtcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB0aW1lID0gMDtcbiAgcHJpdmF0ZSBsYXN0RnJhbWVNcyA9IDA7XG4gIHByaXZhdGUgcmFmSWQgPSAwO1xuICBwcml2YXRlIGNvbGxhcHNlQmFubmVyU2hvd24gPSBmYWxzZTtcbiAgcHJpdmF0ZSBjcmVha0Nvb2xkb3duID0gMDtcbiAgcHJpdmF0ZSB0b2FzdFRpbWVyID0gMDtcbiAgcHJpdmF0ZSBhdWRpb1VubG9ja2VkID0gZmFsc2U7XG4gIHByaXZhdGUgaXNDb2Fyc2VQb2ludGVyID0gZmFsc2U7XG5cbiAgLy8gVUkgRWxlbWVudCByZWZzXG4gIHByaXZhdGUgdWlMYXllciE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHRpdGxlT3ZlcmxheSE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdE92ZXJsYXkhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXN1bHRDYXJkITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbGV2ZWxzT3ZlcmxheSE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGpvaW50SW5zcGVjdG9yITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3RhdHVzVG9hc3QhOiBIVE1MRWxlbWVudDtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgdGhpcy5yZW5kZXJlciA9IG5ldyBDYWRSZW5kZXJlcihjYW52YXMpO1xuICAgIHRoaXMuYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMzQsXG4gICAgICBzZnhWb2x1bWU6IDAuNzIsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ3ZidF9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDQ1LFxuICAgIH0pO1xuICAgIHRoaXMuaXNDb2Fyc2VQb2ludGVyID0gd2luZG93Lm1hdGNoTWVkaWE/LignKHBvaW50ZXI6IGNvYXJzZSknKS5tYXRjaGVzID8/IGZhbHNlO1xuICB9XG5cbiAgZ2V0IGN1cnJlbnRMZXZlbCgpOiBMZXZlbENvbmZpZyB7XG4gICAgcmV0dXJuIExFVkVMU1t0aGlzLmxldmVsSW5kZXhdID8/IExFVkVMU1swXTtcbiAgfVxuXG4gIGFzeW5jIGluaXQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5jYWNoZURvbSgpO1xuICAgIHRoaXMuYmluZFVpRXZlbnRzKCk7XG4gICAgdGhpcy5iaW5kQ2FudmFzRXZlbnRzKCk7XG4gICAgdGhpcy5iaW5kS2V5Ym9hcmRFdmVudHMoKTtcblxuICAgIHRoaXMucmVuZGVyZXIucmVzaXplKCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsICgpID0+IHRoaXMucmVuZGVyZXIucmVzaXplKCkpO1xuXG4gICAgLy8gTG9hZCB2aXN1YWwgYXNzZXRzLCBhdWRpbywgYW5kIHNhdmVkIHByb2dyZXNzIGluIHBhcmFsbGVsXG4gICAgY29uc3QgWywgLCBsb2FkZWRTYXZlXSA9IGF3YWl0IFByb21pc2UuYWxsKFtcbiAgICAgIHRoaXMucmVuZGVyZXIubG9hZEFzc2V0cygpLFxuICAgICAgdGhpcy5hdWRpby5sb2FkKHtcbiAgICAgICAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV9kcmFmdGluZy5tcDMnLFxuICAgICAgICBub2RlX3NuYXA6ICdhc3NldHMvYXVkaW8vbm9kZV9zbmFwLndhdicsXG4gICAgICAgIHN0cnV0X3BsYWNlOiAnYXNzZXRzL2F1ZGlvL3N0cnV0X3BsYWNlLndhdicsXG4gICAgICAgIGVyYXNlOiAnYXNzZXRzL2F1ZGlvL2VyYXNlLndhdicsXG4gICAgICAgIHVpX2NsaWNrOiAnYXNzZXRzL2F1ZGlvL3VpX2NsaWNrLndhdicsXG4gICAgICAgIHN0cmVzc19jcmVhazogJ2Fzc2V0cy9hdWRpby9zdHJlc3NfY3JlYWsud2F2JyxcbiAgICAgICAgYmVhbV9zbmFwOiAnYXNzZXRzL2F1ZGlvL2JlYW1fc25hcC53YXYnLFxuICAgICAgICBzcGxhc2g6ICdhc3NldHMvYXVkaW8vc3BsYXNoLndhdicsXG4gICAgICAgIGxldmVsX2NsZWFyOiAnYXNzZXRzL2F1ZGlvL2xldmVsX2NsZWFyLndhdicsXG4gICAgICB9KSxcbiAgICAgIGxvYWRTdGF0ZTxTYXZlRGF0YT4oU0FWRV9LRVksIERFRkFVTFRfU0FWRSksXG4gICAgXSk7XG5cbiAgICB0aGlzLmh5ZHJhdGVTYXZlKGxvYWRlZFNhdmUpO1xuXG4gICAgcmVnaXN0ZXJBdXRvU2F2ZShcbiAgICAgICgpID0+ICh7IFtTQVZFX0tFWV06IHRoaXMuc2F2ZURhdGEgfSksXG4gICAgICB7IGludGVydmFsTXM6IDEyMDAwIH0sXG4gICAgKTtcblxuICAgIC8vIFNldHVwIGFuaW1hdGVkIHRpdGxlIHNob3djYXNlIG9uIExldmVsIDFcbiAgICB0aGlzLmxldmVsSW5kZXggPSAwO1xuICAgIHRoaXMuc2V0dXBUaXRsZURlbW8oKTtcbiAgICB0aGlzLnVwZGF0ZU11dGVCdXR0b24oKTtcbiAgICB0aGlzLmV4cG9zZVdpbmRvd0dhbWUoKTtcblxuICAgIHRoaXMubGFzdEZyYW1lTXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKChub3cpID0+IHRoaXMubG9vcChub3cpKTtcbiAgfVxuXG4gIHByaXZhdGUgaHlkcmF0ZVNhdmUocmF3OiBTYXZlRGF0YSB8IG51bGwpOiB2b2lkIHtcbiAgICBpZiAoIXJhdyB8fCB0eXBlb2YgcmF3ICE9PSAnb2JqZWN0Jykge1xuICAgICAgdGhpcy5zYXZlRGF0YSA9IHN0cnVjdHVyZWRDbG9uZShERUZBVUxUX1NBVkUpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCB1bmxvY2tlZCA9IE51bWJlci5pc0Zpbml0ZShyYXcudW5sb2NrZWRMZXZlbClcbiAgICAgID8gTWF0aC5tYXgoMCwgTWF0aC5taW4oTEVWRUxTLmxlbmd0aCAtIDEsIHJhdy51bmxvY2tlZExldmVsKSlcbiAgICAgIDogMDtcbiAgICBjb25zdCBjdXIgPSBOdW1iZXIuaXNGaW5pdGUocmF3LmN1cnJlbnRMZXZlbEluZGV4KVxuICAgICAgPyBNYXRoLm1heCgwLCBNYXRoLm1pbih1bmxvY2tlZCwgcmF3LmN1cnJlbnRMZXZlbEluZGV4KSlcbiAgICAgIDogMDtcbiAgICB0aGlzLnNhdmVEYXRhID0ge1xuICAgICAgc2NoZW1hVmVyc2lvbjogMSxcbiAgICAgIHVubG9ja2VkTGV2ZWw6IHVubG9ja2VkLFxuICAgICAgY3VycmVudExldmVsSW5kZXg6IGN1cixcbiAgICAgIGxldmVsczogcmF3LmxldmVscyAmJiB0eXBlb2YgcmF3LmxldmVscyA9PT0gJ29iamVjdCcgPyB7IC4uLnJhdy5sZXZlbHMgfSA6IHt9LFxuICAgIH07XG4gICAgdGhpcy5yZWNvbXB1dGVUb3RhbFNjb3JlKCk7XG4gIH1cblxuICBwcml2YXRlIHJlY29tcHV0ZVRvdGFsU2NvcmUoKTogdm9pZCB7XG4gICAgbGV0IHNjb3JlID0gMDtcbiAgICBmb3IgKGNvbnN0IGx2bCBvZiBMRVZFTFMpIHtcbiAgICAgIGNvbnN0IHByb2cgPSB0aGlzLnNhdmVEYXRhLmxldmVsc1tsdmwuaWRdO1xuICAgICAgaWYgKHByb2c/LmNsZWFyZWQpIHtcbiAgICAgICAgc2NvcmUgKz0gMTAwMCArIHByb2cuc3RhcnMgKiA1MDAgKyBNYXRoLm1heCgwLCBsdmwuYnVkZ2V0IC0gcHJvZy5iZXN0Q29zdCk7XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMudG90YWxTY29yZSA9IHNjb3JlO1xuICB9XG5cbiAgcHJpdmF0ZSBjYWNoZURvbSgpOiB2b2lkIHtcbiAgICB0aGlzLnVpTGF5ZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndWktbGF5ZXInKSE7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtb3ZlcmxheScpITtcbiAgICB0aGlzLnJlc3VsdE92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdWx0LW92ZXJsYXknKSE7XG4gICAgdGhpcy5yZXN1bHRDYXJkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC1jYXJkJykhO1xuICAgIHRoaXMubGV2ZWxzT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZXZlbHMtb3ZlcmxheScpITtcbiAgICB0aGlzLmpvaW50SW5zcGVjdG9yID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2pvaW50LWluc3BlY3RvcicpITtcbiAgICB0aGlzLnN0YXR1c1RvYXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXR1cy10b2FzdCcpITtcblxuICAgIGNvbnN0IGhpbnRFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtaGludC1zaG9ydCcpO1xuICAgIGlmIChoaW50RWwgJiYgdGhpcy5pc0NvYXJzZVBvaW50ZXIpIHtcbiAgICAgIGhpbnRFbC50ZXh0Q29udGVudCA9ICdUQVAgT1IgRFJBRyBOT0RFUyc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1bmxvY2tBdWRpb09uY2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuYXVkaW9VbmxvY2tlZCkgcmV0dXJuO1xuICAgIHRoaXMuYXVkaW9VbmxvY2tlZCA9IHRydWU7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjM0LCBmYWRlTXM6IDYwMCB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZFVpRXZlbnRzKCk6IHZvaWQge1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvT25jZSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCd1aV9jbGljaycpO1xuICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0b29sLXJvYWQnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvT25jZSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCd1aV9jbGljaycpO1xuICAgICAgdGhpcy5zZXRUb29sKCdyb2FkJyk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndG9vbC1zdHJ1dCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMudW5sb2NrQXVkaW9PbmNlKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3VpX2NsaWNrJyk7XG4gICAgICB0aGlzLnNldFRvb2woJ3N0cnV0Jyk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndG9vbC1lcmFzZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMudW5sb2NrQXVkaW9PbmNlKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3VpX2NsaWNrJyk7XG4gICAgICB0aGlzLnNldFRvb2woJ2VyYXNlJyk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXVuZG8nKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvT25jZSgpO1xuICAgICAgdGhpcy51bmRvKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNsZWFyJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy51bmxvY2tBdWRpb09uY2UoKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnZXJhc2UnKTtcbiAgICAgIHRoaXMuY2xlYXJCcmlkZ2UoKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcnVuJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy51bmxvY2tBdWRpb09uY2UoKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNmeCgndWlfY2xpY2snKTtcbiAgICAgIGlmICh0aGlzLm1vZGUgPT09ICdidWlsZCcpIHtcbiAgICAgICAgdGhpcy5ydW5UZXN0KCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnN0b3BUZXN0KCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXZlY3RvcnMnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvT25jZSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCd1aV9jbGljaycpO1xuICAgICAgdGhpcy5zaG93VmVjdG9ycyA9ICF0aGlzLnNob3dWZWN0b3JzO1xuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi12ZWN0b3JzJykhLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHRoaXMuc2hvd1ZlY3RvcnMpO1xuICAgICAgdGhpcy5zaG93VG9hc3QodGhpcy5zaG93VmVjdG9ycyA/ICdGT1JDRSBWRUNUT1JTICYgXHUwM0EzRiBFTkFCTEVEJyA6ICdGT1JDRSBWRUNUT1JTIEhJRERFTicpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1ndWlkZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMudW5sb2NrQXVkaW9PbmNlKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3VpX2NsaWNrJyk7XG4gICAgICB0aGlzLnNob3dHdWlkZSA9ICF0aGlzLnNob3dHdWlkZTtcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZ3VpZGUnKSEuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhpcy5zaG93R3VpZGUpO1xuICAgICAgdGhpcy5zaG93VG9hc3QodGhpcy5zaG93R3VpZGUgPyAnVFJVU1MgQkxVRVBSSU5UIEdVSURFIE9OJyA6ICdCTFVFUFJJTlQgR1VJREUgT0ZGJyk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnVubG9ja0F1ZGlvT25jZSgpO1xuICAgICAgdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnVwZGF0ZU11dGVCdXR0b24oKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbGV2ZWxzJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy51bmxvY2tBdWRpb09uY2UoKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNmeCgndWlfY2xpY2snKTtcbiAgICAgIHRoaXMub3BlbkxldmVsc01vZGFsKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWxldmVscy1jbG9zZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNmeCgndWlfY2xpY2snKTtcbiAgICAgIHRoaXMubGV2ZWxzT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdodWQtaGlkZGVuJyk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlcy1lZGl0JykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCd1aV9jbGljaycpO1xuICAgICAgdGhpcy5zdG9wVGVzdCgpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXMtbmV4dCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVNmeCgndWlfY2xpY2snKTtcbiAgICAgIGlmICh0aGlzLmxldmVsSW5kZXggKyAxIDwgTEVWRUxTLmxlbmd0aCkge1xuICAgICAgICB0aGlzLmxvYWRMZXZlbCh0aGlzLmxldmVsSW5kZXggKyAxKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMub3BlbkxldmVsc01vZGFsKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRLZXlib2FyZEV2ZW50cygpOiB2b2lkIHtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgICAgaWYgKGUuY29kZSA9PT0gJ1NwYWNlJyB8fCBlLmNvZGUgPT09ICdFbnRlcicpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy51bmxvY2tBdWRpb09uY2UoKTtcbiAgICAgICAgICB0aGlzLnN0YXJ0R2FtZSgpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKGUuY29kZSA9PT0gJ0RpZ2l0MScpIHRoaXMuc2V0VG9vbCgncm9hZCcpO1xuICAgICAgZWxzZSBpZiAoZS5jb2RlID09PSAnRGlnaXQyJykgdGhpcy5zZXRUb29sKCdzdHJ1dCcpO1xuICAgICAgZWxzZSBpZiAoZS5jb2RlID09PSAnRGlnaXQzJyB8fCBlLmNvZGUgPT09ICdLZXlFJykgdGhpcy5zZXRUb29sKCdlcmFzZScpO1xuICAgICAgZWxzZSBpZiAoZS5jb2RlID09PSAnS2V5WicpIHRoaXMudW5kbygpO1xuICAgICAgZWxzZSBpZiAoZS5jb2RlID09PSAnS2V5VicpIHtcbiAgICAgICAgdGhpcy5zaG93VmVjdG9ycyA9ICF0aGlzLnNob3dWZWN0b3JzO1xuICAgICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXZlY3RvcnMnKSEuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhpcy5zaG93VmVjdG9ycyk7XG4gICAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0tleUcnKSB7XG4gICAgICAgIHRoaXMuc2hvd0d1aWRlID0gIXRoaXMuc2hvd0d1aWRlO1xuICAgICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWd1aWRlJykhLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHRoaXMuc2hvd0d1aWRlKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnU3BhY2UnKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgaWYgKHRoaXMubW9kZSA9PT0gJ2J1aWxkJykgdGhpcy5ydW5UZXN0KCk7XG4gICAgICAgIGVsc2UgdGhpcy5zdG9wVGVzdCgpO1xuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdFc2NhcGUnKSB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWROb2RlSWQgPSBudWxsO1xuICAgICAgICB0aGlzLmRyYWdQcmV2aWV3ID0gbnVsbDtcbiAgICAgICAgdGhpcy5sZXZlbHNPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2h1ZC1oaWRkZW4nKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZENhbnZhc0V2ZW50cygpOiB2b2lkIHtcbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdjb250ZXh0bWVudScsIChlKSA9PiBlLnByZXZlbnREZWZhdWx0KCkpO1xuXG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgdGhpcy51bmxvY2tBdWRpb09uY2UoKTtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG5cbiAgICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIGNvbnN0IHN4ID0gZS5jbGllbnRYIC0gcmVjdC5sZWZ0O1xuICAgICAgY29uc3Qgc3kgPSBlLmNsaWVudFkgLSByZWN0LnRvcDtcblxuICAgICAgLy8gSW4gc2ltIG1vZGUsIHRhcHBpbmcgYSBub2RlIHNlbGVjdHMgaXQgZm9yIGpvaW50IGZvcmNlIGluc3BlY3Rpb25cbiAgICAgIGlmICh0aGlzLm1vZGUgPT09ICdzaW0nKSB7XG4gICAgICAgIGNvbnN0IGhpdE5vZGUgPSB0aGlzLmZpbmROb2RlQXRTY3JlZW4oc3gsIHN5LCAyNik7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWROb2RlSWQgPSBoaXROb2RlID8gaGl0Tm9kZS5pZCA6IG51bGw7XG4gICAgICAgIHRoaXMudXBkYXRlSm9pbnRJbnNwZWN0b3IoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy5tb2RlICE9PSAnYnVpbGQnKSByZXR1cm47XG5cbiAgICAgIC8vIFJpZ2h0LWNsaWNrIGFsd2F5cyBlcmFzZXNcbiAgICAgIGlmIChlLmJ1dHRvbiA9PT0gMiB8fCB0aGlzLnRvb2wgPT09ICdlcmFzZScpIHtcbiAgICAgICAgdGhpcy5oYW5kbGVFcmFzZUF0KHN4LCBzeSk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgdGhpcy5jYW52YXMuc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICAgICAgY29uc3QgaGl0Tm9kZSA9IHRoaXMuZmluZE5vZGVBdFNjcmVlbihzeCwgc3ksIHRoaXMuaXNDb2Fyc2VQb2ludGVyID8gMzIgOiAyNCk7XG5cbiAgICAgIGlmIChoaXROb2RlKSB7XG4gICAgICAgIC8vIElmIGFub3RoZXIgbm9kZSB3YXMgYWxyZWFkeSB0YXAtc2VsZWN0ZWQgYW5kIHVzZXIgdGFwcGVkIGEgZGlmZmVyZW50IG5vZGUsIGNvbm5lY3QgdGhlbSFcbiAgICAgICAgaWYgKHRoaXMuc2VsZWN0ZWROb2RlSWQgIT09IG51bGwgJiYgdGhpcy5zZWxlY3RlZE5vZGVJZCAhPT0gaGl0Tm9kZS5pZCkge1xuICAgICAgICAgIGNvbnN0IGZyb21Ob2RlID0gdGhpcy5ub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSB0aGlzLnNlbGVjdGVkTm9kZUlkKTtcbiAgICAgICAgICBpZiAoZnJvbU5vZGUgJiYgdGhpcy50cnlQbGFjZU1lbWJlcihmcm9tTm9kZSwgaGl0Tm9kZS54LCBoaXROb2RlLnkpKSB7XG4gICAgICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZUlkID0gaGl0Tm9kZS5pZDtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5zZWxlY3RlZE5vZGVJZCA9IGhpdE5vZGUuaWQ7XG4gICAgICAgIHRoaXMuaXNEcmFnZ2luZyA9IHRydWU7XG4gICAgICAgIHRoaXMuZHJhZ1N0YXJ0U2NyZWVuID0geyB4OiBzeCwgeTogc3kgfTtcbiAgICAgICAgdGhpcy51cGRhdGVEcmFnUHJldmlldyhoaXROb2RlLCBzeCwgc3kpO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLnNlbGVjdGVkTm9kZUlkICE9PSBudWxsKSB7XG4gICAgICAgIC8vIFRhcC10by1jb25uZWN0IGZyb20gY3VycmVudGx5IHNlbGVjdGVkIG5vZGUgdG8gYW4gb3BlbiBncmlkIHBvaW50XG4gICAgICAgIGNvbnN0IGZyb21Ob2RlID0gdGhpcy5ub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSB0aGlzLnNlbGVjdGVkTm9kZUlkKTtcbiAgICAgICAgaWYgKGZyb21Ob2RlKSB7XG4gICAgICAgICAgY29uc3Qgc25hcHBlZCA9IHRoaXMuc25hcFdvcmxkUG9pbnQoc3gsIHN5KTtcbiAgICAgICAgICBpZiAodGhpcy50cnlQbGFjZU1lbWJlcihmcm9tTm9kZSwgc25hcHBlZC54LCBzbmFwcGVkLnkpKSB7XG4gICAgICAgICAgICBjb25zdCBuZXdOb2RlID0gdGhpcy5maW5kTm9kZUF0V29ybGQoc25hcHBlZC54LCBzbmFwcGVkLnksIDAuMik7XG4gICAgICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZUlkID0gbmV3Tm9kZSA/IG5ld05vZGUuaWQgOiBudWxsO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICB0aGlzLnNlbGVjdGVkTm9kZUlkID0gbnVsbDtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBzeCA9IGUuY2xpZW50WCAtIHJlY3QubGVmdDtcbiAgICAgIGNvbnN0IHN5ID0gZS5jbGllbnRZIC0gcmVjdC50b3A7XG5cbiAgICAgIGlmICh0aGlzLmlzRHJhZ2dpbmcgJiYgdGhpcy5zZWxlY3RlZE5vZGVJZCAhPT0gbnVsbCAmJiB0aGlzLm1vZGUgPT09ICdidWlsZCcpIHtcbiAgICAgICAgY29uc3QgZnJvbU5vZGUgPSB0aGlzLm5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IHRoaXMuc2VsZWN0ZWROb2RlSWQpO1xuICAgICAgICBpZiAoZnJvbU5vZGUpIHtcbiAgICAgICAgICB0aGlzLnVwZGF0ZURyYWdQcmV2aWV3KGZyb21Ob2RlLCBzeCwgc3kpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgLy8gSG92ZXIgZGV0ZWN0aW9uXG4gICAgICBjb25zdCBoaXROb2RlID0gdGhpcy5maW5kTm9kZUF0U2NyZWVuKHN4LCBzeSwgMjIpO1xuICAgICAgdGhpcy5ob3ZlcmVkTm9kZUlkID0gaGl0Tm9kZSA/IGhpdE5vZGUuaWQgOiBudWxsO1xuICAgICAgaWYgKCFoaXROb2RlICYmIHRoaXMudG9vbCA9PT0gJ2VyYXNlJyAmJiB0aGlzLm1vZGUgPT09ICdidWlsZCcpIHtcbiAgICAgICAgY29uc3QgaGl0TWVtID0gdGhpcy5maW5kTWVtYmVyQXRTY3JlZW4oc3gsIHN5LCAxNCk7XG4gICAgICAgIHRoaXMuaG92ZXJlZE1lbWJlcklkID0gaGl0TWVtID8gaGl0TWVtLmlkIDogbnVsbDtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuaG92ZXJlZE1lbWJlcklkID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIHRoaXMudXBkYXRlSm9pbnRJbnNwZWN0b3IoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIChlKSA9PiB7XG4gICAgICBpZiAoIXRoaXMuaXNEcmFnZ2luZykgcmV0dXJuO1xuICAgICAgdGhpcy5pc0RyYWdnaW5nID0gZmFsc2U7XG5cbiAgICAgIGlmICh0aGlzLmNhbnZhcy5oYXNQb2ludGVyQ2FwdHVyZShlLnBvaW50ZXJJZCkpIHtcbiAgICAgICAgdGhpcy5jYW52YXMucmVsZWFzZVBvaW50ZXJDYXB0dXJlKGUucG9pbnRlcklkKTtcbiAgICAgIH1cblxuICAgICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgY29uc3Qgc3ggPSBlLmNsaWVudFggLSByZWN0LmxlZnQ7XG4gICAgICBjb25zdCBzeSA9IGUuY2xpZW50WSAtIHJlY3QudG9wO1xuICAgICAgY29uc3QgbW92ZWQgPSBNYXRoLmh5cG90KHN4IC0gdGhpcy5kcmFnU3RhcnRTY3JlZW4ueCwgc3kgLSB0aGlzLmRyYWdTdGFydFNjcmVlbi55KTtcblxuICAgICAgaWYgKG1vdmVkID4gMTQgJiYgdGhpcy5kcmFnUHJldmlldyAmJiB0aGlzLmRyYWdQcmV2aWV3LnZhbGlkKSB7XG4gICAgICAgIGNvbnN0IGZyb21Ob2RlID0gdGhpcy5kcmFnUHJldmlldy5mcm9tTm9kZTtcbiAgICAgICAgY29uc3QgdHggPSB0aGlzLmRyYWdQcmV2aWV3LnRvWDtcbiAgICAgICAgY29uc3QgdHkgPSB0aGlzLmRyYWdQcmV2aWV3LnRvWTtcbiAgICAgICAgaWYgKHRoaXMudHJ5UGxhY2VNZW1iZXIoZnJvbU5vZGUsIHR4LCB0eSkpIHtcbiAgICAgICAgICBjb25zdCBlbmROb2RlID0gdGhpcy5maW5kTm9kZUF0V29ybGQodHgsIHR5LCAwLjIpO1xuICAgICAgICAgIHRoaXMuc2VsZWN0ZWROb2RlSWQgPSBlbmROb2RlID8gZW5kTm9kZS5pZCA6IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHRoaXMuZHJhZ1ByZXZpZXcgPSBudWxsO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXR1cFRpdGxlRGVtbygpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICd0aXRsZSc7XG4gICAgdGhpcy5tb2RlID0gJ3NpbSc7XG4gICAgdGhpcy5sZXZlbEluZGV4ID0gMDtcbiAgICB0aGlzLmJ1aWxkRnJvbUdob3N0KHRoaXMuY3VycmVudExldmVsLmdob3N0R3VpZGUpO1xuICAgIHRoaXMucmVzZXRUcnVja1RvU3RhcnQoKTtcbiAgfVxuXG4gIHN0YXJ0R2FtZSgpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdodWQtaGlkZGVuJyk7XG4gICAgdGhpcy51aUxheWVyLmNsYXNzTGlzdC5yZW1vdmUoJ2h1ZC1oaWRkZW4nKTtcbiAgICBjb25zdCB0YXJnZXRMZXZlbCA9IE1hdGgubWluKHRoaXMuc2F2ZURhdGEuY3VycmVudExldmVsSW5kZXgsIHRoaXMuc2F2ZURhdGEudW5sb2NrZWRMZXZlbCk7XG4gICAgdGhpcy5sb2FkTGV2ZWwodGFyZ2V0TGV2ZWwpO1xuICB9XG5cbiAgbG9hZExldmVsKGluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmxldmVsSW5kZXggPSBNYXRoLm1heCgwLCBNYXRoLm1pbihMRVZFTFMubGVuZ3RoIC0gMSwgaW5kZXgpKTtcbiAgICB0aGlzLnNhdmVEYXRhLmN1cnJlbnRMZXZlbEluZGV4ID0gdGhpcy5sZXZlbEluZGV4O1xuICAgIHRoaXMubW9kZSA9ICdidWlsZCc7XG4gICAgdGhpcy5yZXN1bHRPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2h1ZC1oaWRkZW4nKTtcbiAgICB0aGlzLmxldmVsc092ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaHVkLWhpZGRlbicpO1xuICAgIHRoaXMuc2VsZWN0ZWROb2RlSWQgPSBudWxsO1xuICAgIHRoaXMuaG92ZXJlZE5vZGVJZCA9IG51bGw7XG4gICAgdGhpcy5kcmFnUHJldmlldyA9IG51bGw7XG4gICAgdGhpcy5oaXN0b3J5ID0gW107XG4gICAgdGhpcy5wZWFrU3RyZXNzUnVuID0gMDtcblxuICAgIC8vIFNob3cgZ2hvc3QgYmx1ZXByaW50IGd1aWRlIGJ5IGRlZmF1bHQgb24gTGV2ZWwgMSwgb3B0aW9uYWwgb24gbGF0ZXIgbGV2ZWxzXG4gICAgdGhpcy5zaG93R3VpZGUgPSB0aGlzLmxldmVsSW5kZXggPT09IDA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1ndWlkZScpIS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCB0aGlzLnNob3dHdWlkZSk7XG5cbiAgICB0aGlzLnJlc2V0QnJpZGdlVG9BbmNob3JzKCk7XG4gICAgdGhpcy5yZXNldFRydWNrVG9TdGFydCgpO1xuICAgIHRoaXMuc2V0VG9vbCgncm9hZCcpO1xuICAgIHRoaXMuc29sdmVCdWlsZFN0YXRpYygpO1xuICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgIHRoaXMuc2hvd1RvYXN0KGAke3RoaXMuY3VycmVudExldmVsLmNvZGV9OiAke3RoaXMuY3VycmVudExldmVsLnN1YnRpdGxlfWApO1xuICB9XG5cbiAgcHJpdmF0ZSByZXNldEJyaWRnZVRvQW5jaG9ycygpOiB2b2lkIHtcbiAgICB0aGlzLm5vZGVzID0gW107XG4gICAgdGhpcy5tZW1iZXJzID0gW107XG4gICAgdGhpcy5uZXh0Tm9kZUlkID0gMTtcbiAgICB0aGlzLm5leHRNZW1iZXJJZCA9IDE7XG4gICAgZm9yIChjb25zdCBhIG9mIHRoaXMuY3VycmVudExldmVsLmFuY2hvcnMpIHtcbiAgICAgIHRoaXMubm9kZXMucHVzaCh7XG4gICAgICAgIGlkOiB0aGlzLm5leHROb2RlSWQrKyxcbiAgICAgICAgeDogYS54LFxuICAgICAgICB5OiBhLnksXG4gICAgICAgIGFuY2hvcjogdHJ1ZSxcbiAgICAgICAgbGFiZWw6IGEubGFiZWwsXG4gICAgICB9KTtcbiAgICB9XG4gICAgdGhpcy5jdXJyZW50Q29zdCA9IDA7XG4gIH1cblxuICBsb2FkR2hvc3RCcmlkZ2UoKTogdm9pZCB7XG4gICAgdGhpcy5wdXNoSGlzdG9yeSgpO1xuICAgIHRoaXMuYnVpbGRGcm9tR2hvc3QodGhpcy5jdXJyZW50TGV2ZWwuZ2hvc3RHdWlkZSk7XG4gICAgdGhpcy5zb2x2ZUJ1aWxkU3RhdGljKCk7XG4gICAgdGhpcy5zeW5jSHVkKCk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkRnJvbUdob3N0KGdob3N0OiBHaG9zdE1lbWJlcltdKTogdm9pZCB7XG4gICAgdGhpcy5yZXNldEJyaWRnZVRvQW5jaG9ycygpO1xuICAgIGNvbnN0IGdldE9yQ3JlYXRlTm9kZSA9ICh4OiBudW1iZXIsIHk6IG51bWJlcik6IE5vZGUyRCA9PiB7XG4gICAgICBjb25zdCBleGlzdGluZyA9IHRoaXMubm9kZXMuZmluZCgobikgPT4gTWF0aC5oeXBvdChuLnggLSB4LCBuLnkgLSB5KSA8IDAuMTUpO1xuICAgICAgaWYgKGV4aXN0aW5nKSByZXR1cm4gZXhpc3Rpbmc7XG4gICAgICBjb25zdCBuZDogTm9kZTJEID0geyBpZDogdGhpcy5uZXh0Tm9kZUlkKyssIHgsIHksIGFuY2hvcjogZmFsc2UgfTtcbiAgICAgIHRoaXMubm9kZXMucHVzaChuZCk7XG4gICAgICByZXR1cm4gbmQ7XG4gICAgfTtcblxuICAgIGZvciAoY29uc3QgZ20gb2YgZ2hvc3QpIHtcbiAgICAgIGNvbnN0IGEgPSBnZXRPckNyZWF0ZU5vZGUoZ20ueDEsIGdtLnkxKTtcbiAgICAgIGNvbnN0IGIgPSBnZXRPckNyZWF0ZU5vZGUoZ20ueDIsIGdtLnkyKTtcbiAgICAgIGlmIChhLmlkID09PSBiLmlkKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGR1cCA9IHRoaXMubWVtYmVycy5zb21lKFxuICAgICAgICAobSkgPT4gKG0uYSA9PT0gYS5pZCAmJiBtLmIgPT09IGIuaWQpIHx8IChtLmEgPT09IGIuaWQgJiYgbS5iID09PSBhLmlkKSxcbiAgICAgICk7XG4gICAgICBpZiAoIWR1cCkge1xuICAgICAgICB0aGlzLm1lbWJlcnMucHVzaCh7IGlkOiB0aGlzLm5leHRNZW1iZXJJZCsrLCBhOiBhLmlkLCBiOiBiLmlkLCB0eXBlOiBnbS50eXBlIH0pO1xuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLmN1cnJlbnRDb3N0ID0gY29tcHV0ZUJyaWRnZUNvc3QodGhpcy5ub2RlcywgdGhpcy5tZW1iZXJzKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzZXRUcnVja1RvU3RhcnQoKTogdm9pZCB7XG4gICAgY29uc3Qgc3BlYyA9IHRoaXMuY3VycmVudExldmVsLnRydWNrO1xuICAgIHRoaXMudHJ1Y2sgPSB7XG4gICAgICB4OiAtc3BlYy53aWR0aE1ldGVycyAqIDAuNjUgLSAwLjYsXG4gICAgICB5OiAwLFxuICAgICAgdng6IHNwZWMuc3BlZWRNcHMsXG4gICAgICB2eTogMCxcbiAgICAgIGFuZ2xlOiAwLFxuICAgICAgb21lZ2E6IDAsXG4gICAgICB3aGVlbFNwaW46IDAsXG4gICAgICBmYWxsaW5nOiBmYWxzZSxcbiAgICAgIHNwbGFzaGVkOiBmYWxzZSxcbiAgICB9O1xuICB9XG5cbiAgc2V0VG9vbCh0b29sOiBUb29sTW9kZSk6IHZvaWQge1xuICAgIHRoaXMudG9vbCA9IHRvb2w7XG4gICAgdGhpcy5zZWxlY3RlZE5vZGVJZCA9IG51bGw7XG4gICAgdGhpcy5kcmFnUHJldmlldyA9IG51bGw7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Rvb2wtcm9hZCcpIS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCB0b29sID09PSAncm9hZCcpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0b29sLXN0cnV0JykhLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHRvb2wgPT09ICdzdHJ1dCcpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0b29sLWVyYXNlJykhLmNsYXNzTGlzdC50b2dnbGUoJ2Rhbmdlci1hY3RpdmUnLCB0b29sID09PSAnZXJhc2UnKTtcbiAgfVxuXG4gIHByaXZhdGUgcHVzaEhpc3RvcnkoKTogdm9pZCB7XG4gICAgdGhpcy5oaXN0b3J5LnB1c2goe1xuICAgICAgbm9kZXM6IHRoaXMubm9kZXMubWFwKChuKSA9PiAoeyAuLi5uIH0pKSxcbiAgICAgIG1lbWJlcnM6IHRoaXMubWVtYmVycy5tYXAoKG0pID0+ICh7IC4uLm0gfSkpLFxuICAgICAgbmV4dE5vZGVJZDogdGhpcy5uZXh0Tm9kZUlkLFxuICAgICAgbmV4dE1lbWJlcklkOiB0aGlzLm5leHRNZW1iZXJJZCxcbiAgICB9KTtcbiAgICBpZiAodGhpcy5oaXN0b3J5Lmxlbmd0aCA+IDQwKSB0aGlzLmhpc3Rvcnkuc2hpZnQoKTtcbiAgfVxuXG4gIHVuZG8oKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubW9kZSAhPT0gJ2J1aWxkJyB8fCB0aGlzLmhpc3RvcnkubGVuZ3RoID09PSAwKSByZXR1cm47XG4gICAgY29uc3QgcHJldiA9IHRoaXMuaGlzdG9yeS5wb3AoKSE7XG4gICAgdGhpcy5ub2RlcyA9IHByZXYubm9kZXM7XG4gICAgdGhpcy5tZW1iZXJzID0gcHJldi5tZW1iZXJzO1xuICAgIHRoaXMubmV4dE5vZGVJZCA9IHByZXYubmV4dE5vZGVJZDtcbiAgICB0aGlzLm5leHRNZW1iZXJJZCA9IHByZXYubmV4dE1lbWJlcklkO1xuICAgIHRoaXMuc2VsZWN0ZWROb2RlSWQgPSBudWxsO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnZXJhc2UnKTtcbiAgICB0aGlzLmN1cnJlbnRDb3N0ID0gY29tcHV0ZUJyaWRnZUNvc3QodGhpcy5ub2RlcywgdGhpcy5tZW1iZXJzKTtcbiAgICB0aGlzLnNvbHZlQnVpbGRTdGF0aWMoKTtcbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgfVxuXG4gIGNsZWFyQnJpZGdlKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLm1vZGUgIT09ICdidWlsZCcpIHJldHVybjtcbiAgICBpZiAodGhpcy5tZW1iZXJzLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuICAgIHRoaXMucHVzaEhpc3RvcnkoKTtcbiAgICB0aGlzLnJlc2V0QnJpZGdlVG9BbmNob3JzKCk7XG4gICAgdGhpcy5zZWxlY3RlZE5vZGVJZCA9IG51bGw7XG4gICAgdGhpcy5zb2x2ZUJ1aWxkU3RhdGljKCk7XG4gICAgdGhpcy5zeW5jSHVkKCk7XG4gIH1cblxuICBwcml2YXRlIHNuYXBXb3JsZFBvaW50KHN4OiBudW1iZXIsIHN5OiBudW1iZXIpOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0ge1xuICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5maW5kTm9kZUF0U2NyZWVuKHN4LCBzeSwgMjIpO1xuICAgIGlmIChleGlzdGluZykgcmV0dXJuIHsgeDogZXhpc3RpbmcueCwgeTogZXhpc3RpbmcueSB9O1xuXG4gICAgY29uc3QgdyA9IHRoaXMucmVuZGVyZXIuc2NyZWVuVG9Xb3JsZChzeCwgc3kpO1xuICAgIC8vIFNuYXAgdG8gMW0gQ0FEIGdyaWQgKGFuZCBrZWVwIGluc2lkZSBwbGF5YWJsZSBjYW55b24gZW52ZWxvcGUpXG4gICAgY29uc3QgcnggPSBNYXRoLnJvdW5kKHcueCk7XG4gICAgY29uc3QgcnkgPSBNYXRoLnJvdW5kKHcueSk7XG4gICAgY29uc3Qgc3BhbiA9IHRoaXMuY3VycmVudExldmVsLnNwYW5NZXRlcnM7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IE1hdGgubWF4KDAsIE1hdGgubWluKHNwYW4sIHJ4KSksXG4gICAgICB5OiBNYXRoLm1heChNYXRoLmNlaWwodGhpcy5jdXJyZW50TGV2ZWwud2F0ZXJZICsgMSksIE1hdGgubWluKDcsIHJ5KSksXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlRHJhZ1ByZXZpZXcoZnJvbU5vZGU6IE5vZGUyRCwgc3g6IG51bWJlciwgc3k6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHRhcmdldCA9IHRoaXMuc25hcFdvcmxkUG9pbnQoc3gsIHN5KTtcbiAgICBjb25zdCBkeCA9IHRhcmdldC54IC0gZnJvbU5vZGUueDtcbiAgICBjb25zdCBkeSA9IHRhcmdldC55IC0gZnJvbU5vZGUueTtcbiAgICBjb25zdCBsZW4gPSBNYXRoLmh5cG90KGR4LCBkeSk7XG4gICAgY29uc3QgbVR5cGU6IE1lbWJlclR5cGUgPSB0aGlzLnRvb2wgPT09ICdyb2FkJyA/ICdyb2FkJyA6ICdzdHJ1dCc7XG4gICAgY29uc3QgbWF4TGVuID0gZ2V0TWVtYmVyTWF4TGVuZ3RoKG1UeXBlKTtcbiAgICBjb25zdCBjb3N0ID0gTWF0aC5yb3VuZChsZW4gKiBNQVRFUklBTF9TUEVDW21UeXBlXS5jb3N0UGVyTWV0ZXIpO1xuICAgIGxldCBhbmdsZURlZyA9IChNYXRoLmF0YW4yKGR5LCBkeCkgKiAxODApIC8gTWF0aC5QSTtcbiAgICBpZiAoYW5nbGVEZWcgPCAwKSBhbmdsZURlZyArPSAzNjA7XG5cbiAgICBsZXQgdmFsaWQgPSB0cnVlO1xuICAgIGxldCByZWFzb246IHN0cmluZyB8IHVuZGVmaW5lZDtcblxuICAgIGlmIChsZW4gPCAwLjQpIHtcbiAgICAgIHZhbGlkID0gZmFsc2U7XG4gICAgICByZWFzb24gPSAnVE9PIFNIT1JUJztcbiAgICB9IGVsc2UgaWYgKGxlbiA+IG1heExlbiArIDAuMDUpIHtcbiAgICAgIHZhbGlkID0gZmFsc2U7XG4gICAgICByZWFzb24gPSBgTUFYICR7bWF4TGVuLnRvRml4ZWQoMSl9bWA7XG4gICAgfSBlbHNlIGlmICh0aGlzLmN1cnJlbnRDb3N0ICsgY29zdCA+IHRoaXMuY3VycmVudExldmVsLmJ1ZGdldCkge1xuICAgICAgdmFsaWQgPSBmYWxzZTtcbiAgICAgIHJlYXNvbiA9ICdPVkVSIEJVREdFVCc7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IGVuZE5vZGUgPSB0aGlzLmZpbmROb2RlQXRXb3JsZCh0YXJnZXQueCwgdGFyZ2V0LnksIDAuMTUpO1xuICAgICAgaWYgKGVuZE5vZGUpIHtcbiAgICAgICAgY29uc3QgZHVwID0gdGhpcy5tZW1iZXJzLnNvbWUoXG4gICAgICAgICAgKG0pID0+XG4gICAgICAgICAgICAobS5hID09PSBmcm9tTm9kZS5pZCAmJiBtLmIgPT09IGVuZE5vZGUuaWQpIHx8XG4gICAgICAgICAgICAobS5hID09PSBlbmROb2RlLmlkICYmIG0uYiA9PT0gZnJvbU5vZGUuaWQpLFxuICAgICAgICApO1xuICAgICAgICBpZiAoZHVwKSB7XG4gICAgICAgICAgdmFsaWQgPSBmYWxzZTtcbiAgICAgICAgICByZWFzb24gPSAnRVhJU1RTJztcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMuZHJhZ1ByZXZpZXcgPSB7XG4gICAgICBmcm9tTm9kZSxcbiAgICAgIHRvWDogdGFyZ2V0LngsXG4gICAgICB0b1k6IHRhcmdldC55LFxuICAgICAgdmFsaWQsXG4gICAgICByZWFzb24sXG4gICAgICBsZW5ndGg6IGxlbixcbiAgICAgIGNvc3QsXG4gICAgICBhbmdsZURlZyxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSB0cnlQbGFjZU1lbWJlcihmcm9tTm9kZTogTm9kZTJELCB0eDogbnVtYmVyLCB0eTogbnVtYmVyKTogYm9vbGVhbiB7XG4gICAgY29uc3QgZHggPSB0eCAtIGZyb21Ob2RlLng7XG4gICAgY29uc3QgZHkgPSB0eSAtIGZyb21Ob2RlLnk7XG4gICAgY29uc3QgbGVuID0gTWF0aC5oeXBvdChkeCwgZHkpO1xuICAgIGNvbnN0IG1UeXBlOiBNZW1iZXJUeXBlID0gdGhpcy50b29sID09PSAncm9hZCcgPyAncm9hZCcgOiAnc3RydXQnO1xuICAgIGNvbnN0IG1heExlbiA9IGdldE1lbWJlck1heExlbmd0aChtVHlwZSk7XG4gICAgY29uc3QgY29zdCA9IE1hdGgucm91bmQobGVuICogTUFURVJJQUxfU1BFQ1ttVHlwZV0uY29zdFBlck1ldGVyKTtcblxuICAgIGlmIChsZW4gPCAwLjQpIHJldHVybiBmYWxzZTtcbiAgICBpZiAobGVuID4gbWF4TGVuICsgMC4wNSkge1xuICAgICAgdGhpcy5zaG93VG9hc3QoYE1FTUJFUiBUT08gTE9ORyAoTUFYICR7bWF4TGVuLnRvRml4ZWQoMSl9bSlgKTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgaWYgKHRoaXMuY3VycmVudENvc3QgKyBjb3N0ID4gdGhpcy5jdXJyZW50TGV2ZWwuYnVkZ2V0KSB7XG4gICAgICB0aGlzLnNob3dUb2FzdCgnRVhDRUVEUyBNQVRFUklBTCBCVURHRVQhJyk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgbGV0IGVuZE5vZGUgPSB0aGlzLmZpbmROb2RlQXRXb3JsZCh0eCwgdHksIDAuMTgpO1xuICAgIGlmIChlbmROb2RlKSB7XG4gICAgICBjb25zdCBkdXAgPSB0aGlzLm1lbWJlcnMuc29tZShcbiAgICAgICAgKG0pID0+XG4gICAgICAgICAgKG0uYSA9PT0gZnJvbU5vZGUuaWQgJiYgbS5iID09PSBlbmROb2RlIS5pZCkgfHxcbiAgICAgICAgICAobS5hID09PSBlbmROb2RlIS5pZCAmJiBtLmIgPT09IGZyb21Ob2RlLmlkKSxcbiAgICAgICk7XG4gICAgICBpZiAoZHVwKSByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgdGhpcy5wdXNoSGlzdG9yeSgpO1xuXG4gICAgaWYgKCFlbmROb2RlKSB7XG4gICAgICBlbmROb2RlID0geyBpZDogdGhpcy5uZXh0Tm9kZUlkKyssIHg6IHR4LCB5OiB0eSwgYW5jaG9yOiBmYWxzZSB9O1xuICAgICAgdGhpcy5ub2Rlcy5wdXNoKGVuZE5vZGUpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdub2RlX3NuYXAnLCB7IGppdHRlcjogMC4wNSB9KTtcbiAgICB9XG5cbiAgICB0aGlzLm1lbWJlcnMucHVzaCh7XG4gICAgICBpZDogdGhpcy5uZXh0TWVtYmVySWQrKyxcbiAgICAgIGE6IGZyb21Ob2RlLmlkLFxuICAgICAgYjogZW5kTm9kZS5pZCxcbiAgICAgIHR5cGU6IG1UeXBlLFxuICAgIH0pO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnc3RydXRfcGxhY2UnLCB7IGppdHRlcjogMC4wNiB9KTtcblxuICAgIHRoaXMuY3VycmVudENvc3QgPSBjb21wdXRlQnJpZGdlQ29zdCh0aGlzLm5vZGVzLCB0aGlzLm1lbWJlcnMpO1xuICAgIHRoaXMuc29sdmVCdWlsZFN0YXRpYygpO1xuICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVFcmFzZUF0KHN4OiBudW1iZXIsIHN5OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBoaXRNZW0gPSB0aGlzLmZpbmRNZW1iZXJBdFNjcmVlbihzeCwgc3ksIDE2KTtcbiAgICBpZiAoaGl0TWVtKSB7XG4gICAgICB0aGlzLnB1c2hIaXN0b3J5KCk7XG4gICAgICB0aGlzLm1lbWJlcnMgPSB0aGlzLm1lbWJlcnMuZmlsdGVyKChtKSA9PiBtLmlkICE9PSBoaXRNZW0uaWQpO1xuICAgICAgdGhpcy5wcnVuZU9ycGhhbk5vZGVzKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2VyYXNlJyk7XG4gICAgICB0aGlzLmN1cnJlbnRDb3N0ID0gY29tcHV0ZUJyaWRnZUNvc3QodGhpcy5ub2RlcywgdGhpcy5tZW1iZXJzKTtcbiAgICAgIHRoaXMuc29sdmVCdWlsZFN0YXRpYygpO1xuICAgICAgdGhpcy5zeW5jSHVkKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgaGl0Tm9kZSA9IHRoaXMuZmluZE5vZGVBdFNjcmVlbihzeCwgc3ksIDIyKTtcbiAgICBpZiAoaGl0Tm9kZSAmJiAhaGl0Tm9kZS5hbmNob3IpIHtcbiAgICAgIHRoaXMucHVzaEhpc3RvcnkoKTtcbiAgICAgIHRoaXMubWVtYmVycyA9IHRoaXMubWVtYmVycy5maWx0ZXIoKG0pID0+IG0uYSAhPT0gaGl0Tm9kZS5pZCAmJiBtLmIgIT09IGhpdE5vZGUuaWQpO1xuICAgICAgdGhpcy5ub2RlcyA9IHRoaXMubm9kZXMuZmlsdGVyKChuKSA9PiBuLmlkICE9PSBoaXROb2RlLmlkKTtcbiAgICAgIHRoaXMucHJ1bmVPcnBoYW5Ob2RlcygpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdlcmFzZScpO1xuICAgICAgdGhpcy5jdXJyZW50Q29zdCA9IGNvbXB1dGVCcmlkZ2VDb3N0KHRoaXMubm9kZXMsIHRoaXMubWVtYmVycyk7XG4gICAgICB0aGlzLnNvbHZlQnVpbGRTdGF0aWMoKTtcbiAgICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcHJ1bmVPcnBoYW5Ob2RlcygpOiB2b2lkIHtcbiAgICBjb25zdCB1c2VkID0gbmV3IFNldDxudW1iZXI+KCk7XG4gICAgZm9yIChjb25zdCBtIG9mIHRoaXMubWVtYmVycykge1xuICAgICAgdXNlZC5hZGQobS5hKTtcbiAgICAgIHVzZWQuYWRkKG0uYik7XG4gICAgfVxuICAgIHRoaXMubm9kZXMgPSB0aGlzLm5vZGVzLmZpbHRlcigobikgPT4gbi5hbmNob3IgfHwgdXNlZC5oYXMobi5pZCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBmaW5kTm9kZUF0U2NyZWVuKHN4OiBudW1iZXIsIHN5OiBudW1iZXIsIHJhZGl1c1B4OiBudW1iZXIpOiBOb2RlMkQgfCBudWxsIHtcbiAgICBsZXQgYmVzdDogTm9kZTJEIHwgbnVsbCA9IG51bGw7XG4gICAgbGV0IGJlc3REaXN0ID0gcmFkaXVzUHg7XG4gICAgZm9yIChjb25zdCBuZCBvZiB0aGlzLm5vZGVzKSB7XG4gICAgICBjb25zdCBzcCA9IHRoaXMucmVuZGVyZXIud29ybGRUb1NjcmVlbihuZC54LCBuZC55KTtcbiAgICAgIGNvbnN0IGQgPSBNYXRoLmh5cG90KHNwLnggLSBzeCwgc3AueSAtIHN5KTtcbiAgICAgIGlmIChkIDwgYmVzdERpc3QpIHtcbiAgICAgICAgYmVzdERpc3QgPSBkO1xuICAgICAgICBiZXN0ID0gbmQ7XG4gICAgICB9XG4gICAgfVxuICAgIHJldHVybiBiZXN0O1xuICB9XG5cbiAgcHJpdmF0ZSBmaW5kTm9kZUF0V29ybGQod3g6IG51bWJlciwgd3k6IG51bWJlciwgdG9sOiBudW1iZXIpOiBOb2RlMkQgfCBudWxsIHtcbiAgICBmb3IgKGNvbnN0IG5kIG9mIHRoaXMubm9kZXMpIHtcbiAgICAgIGlmIChNYXRoLmh5cG90KG5kLnggLSB3eCwgbmQueSAtIHd5KSA8PSB0b2wpIHJldHVybiBuZDtcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICBwcml2YXRlIGZpbmRNZW1iZXJBdFNjcmVlbihzeDogbnVtYmVyLCBzeTogbnVtYmVyLCB0b2xQeDogbnVtYmVyKTogTWVtYmVyIHwgbnVsbCB7XG4gICAgbGV0IGJlc3Q6IE1lbWJlciB8IG51bGwgPSBudWxsO1xuICAgIGxldCBiZXN0RGlzdCA9IHRvbFB4O1xuICAgIGZvciAoY29uc3QgbSBvZiB0aGlzLm1lbWJlcnMpIHtcbiAgICAgIGNvbnN0IG5hID0gdGhpcy5ub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSBtLmEpO1xuICAgICAgY29uc3QgbmIgPSB0aGlzLm5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IG0uYik7XG4gICAgICBpZiAoIW5hIHx8ICFuYikgY29udGludWU7XG4gICAgICBjb25zdCBwMSA9IHRoaXMucmVuZGVyZXIud29ybGRUb1NjcmVlbihuYS54LCBuYS55KTtcbiAgICAgIGNvbnN0IHAyID0gdGhpcy5yZW5kZXJlci53b3JsZFRvU2NyZWVuKG5iLngsIG5iLnkpO1xuICAgICAgY29uc3QgZCA9IGRpc3RUb1NlZ21lbnQoc3gsIHN5LCBwMS54LCBwMS55LCBwMi54LCBwMi55KTtcbiAgICAgIGlmIChkIDwgYmVzdERpc3QpIHtcbiAgICAgICAgYmVzdERpc3QgPSBkO1xuICAgICAgICBiZXN0ID0gbTtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIGJlc3Q7XG4gIH1cblxuICBwcml2YXRlIHNvbHZlQnVpbGRTdGF0aWMoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubWVtYmVycy5sZW5ndGggPT09IDApIHtcbiAgICAgIHRoaXMuc29sdXRpb24gPSBudWxsO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLnNvbHV0aW9uID0gc29sdmVUcnVzcyh0aGlzLm5vZGVzLCB0aGlzLm1lbWJlcnMsIFtdLCB0cnVlKTtcbiAgfVxuXG4gIHJ1blRlc3QoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubW9kZSAhPT0gJ2J1aWxkJykgcmV0dXJuO1xuICAgIGNvbnN0IHJvYWRDb3VudCA9IHRoaXMubWVtYmVycy5maWx0ZXIoKG0pID0+IG0udHlwZSA9PT0gJ3JvYWQnKS5sZW5ndGg7XG4gICAgaWYgKHJvYWRDb3VudCA9PT0gMCkge1xuICAgICAgdGhpcy5zaG93VG9hc3QoJ1BMQUNFIFJPQUQgREVDSyBCRUFNUyBBQ1JPU1MgVEhFIEdPUkdFIEZJUlNUJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgdGhpcy5tb2RlID0gJ3NpbSc7XG4gICAgdGhpcy5zZWxlY3RlZE5vZGVJZCA9IG51bGw7XG4gICAgdGhpcy5kcmFnUHJldmlldyA9IG51bGw7XG4gICAgdGhpcy5wZWFrU3RyZXNzUnVuID0gMDtcbiAgICB0aGlzLmNvbGxhcHNlQmFubmVyU2hvd24gPSBmYWxzZTtcbiAgICB0aGlzLnJlc3VsdE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaHVkLWhpZGRlbicpO1xuICAgIHRoaXMucmVzZXRUcnVja1RvU3RhcnQoKTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidWlsZC10b29scycpIS5jbGFzc0xpc3QuYWRkKCdodWQtaGlkZGVuJyk7XG4gICAgY29uc3QgcnVuQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1ydW4nKSE7XG4gICAgcnVuQnRuLnRleHRDb250ZW50ID0gJ1x1MjVBMCBFRElUJztcbiAgICBydW5CdG4uY2xhc3NMaXN0LnJlbW92ZSgncHJpbWFyeS1ydW4nKTtcbiAgICBydW5CdG4uY2xhc3NMaXN0LmFkZCgncHJpbWFyeS1zdG9wJyk7XG4gICAgdGhpcy5zeW5jSHVkKCk7XG4gIH1cblxuICBzdG9wVGVzdCgpOiB2b2lkIHtcbiAgICB0aGlzLm1vZGUgPSAnYnVpbGQnO1xuICAgIHRoaXMucmVzdWx0T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdodWQtaGlkZGVuJyk7XG4gICAgdGhpcy5yZXNldFRydWNrVG9TdGFydCgpO1xuICAgIHRoaXMuc29sdmVCdWlsZFN0YXRpYygpO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J1aWxkLXRvb2xzJykhLmNsYXNzTGlzdC5yZW1vdmUoJ2h1ZC1oaWRkZW4nKTtcbiAgICBjb25zdCBydW5CdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJ1bicpITtcbiAgICBydW5CdG4udGV4dENvbnRlbnQgPSAnXHUyNUI2IFJVTiBURVNUJztcbiAgICBydW5CdG4uY2xhc3NMaXN0LnJlbW92ZSgncHJpbWFyeS1zdG9wJyk7XG4gICAgcnVuQnRuLmNsYXNzTGlzdC5hZGQoJ3ByaW1hcnktcnVuJyk7XG4gICAgdGhpcy5zeW5jSHVkKCk7XG4gIH1cblxuICBwcml2YXRlIGxvb3Aobm93OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCByYXdEdCA9IE1hdGgubWluKDAuMDUsIE1hdGgubWF4KDAuMDAxLCAobm93IC0gdGhpcy5sYXN0RnJhbWVNcykgLyAxMDAwKSk7XG4gICAgdGhpcy5sYXN0RnJhbWVNcyA9IG5vdztcblxuICAgIGlmICghdGhpcy5wYXVzZWQpIHtcbiAgICAgIHRoaXMuc3RlcFNpbXVsYXRpb24ocmF3RHQpO1xuICAgIH1cblxuICAgIHRoaXMucmVuZGVyRnJhbWUocmF3RHQpO1xuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKHQpID0+IHRoaXMubG9vcCh0KSk7XG4gIH1cblxuICBzdGVwU2ltdWxhdGlvbihkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy50aW1lICs9IGR0O1xuICAgIGlmICh0aGlzLmNyZWFrQ29vbGRvd24gPiAwKSB0aGlzLmNyZWFrQ29vbGRvd24gLT0gZHQ7XG4gICAgaWYgKHRoaXMudG9hc3RUaW1lciA+IDApIHtcbiAgICAgIHRoaXMudG9hc3RUaW1lciAtPSBkdDtcbiAgICAgIGlmICh0aGlzLnRvYXN0VGltZXIgPD0gMCkge1xuICAgICAgICB0aGlzLnN0YXR1c1RvYXN0LmNsYXNzTGlzdC5hZGQoJ2h1ZC1oaWRkZW4nKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMuc3RlcFRpdGxlRGVtbyhkdCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ3NpbScpIHtcbiAgICAgIHRoaXMuc3RlcEFjdGl2ZVNpbShkdCk7XG4gICAgfSBlbHNlIGlmICh0aGlzLm1vZGUgPT09ICdjb2xsYXBzZScpIHtcbiAgICAgIGNvbnN0IGV2ID0gdGhpcy5jb2xsYXBzZS5zdGVwKFxuICAgICAgICBkdCxcbiAgICAgICAgdGhpcy50cnVjayxcbiAgICAgICAgdGhpcy5jdXJyZW50TGV2ZWwud2F0ZXJZLFxuICAgICAgICB0aGlzLmN1cnJlbnRMZXZlbC5zcGFuTWV0ZXJzLFxuICAgICAgKTtcbiAgICAgIGlmIChldi5iZWFtU25hcHBlZCkgdGhpcy5hdWRpby5wbGF5U2Z4KCdiZWFtX3NuYXAnLCB7IGppdHRlcjogMC4xIH0pO1xuICAgICAgaWYgKGV2LnNwbGFzaGVkKSB0aGlzLmF1ZGlvLnBsYXlTZngoJ3NwbGFzaCcsIHsgaml0dGVyOiAwLjA4IH0pO1xuXG4gICAgICBpZiAoIXRoaXMuY29sbGFwc2VCYW5uZXJTaG93biAmJiB0aGlzLmNvbGxhcHNlLmVsYXBzZWQgPiAyLjIpIHtcbiAgICAgICAgdGhpcy5jb2xsYXBzZUJhbm5lclNob3duID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5zaG93UmVzdWx0T3ZlcmxheShmYWxzZSwgdGhpcy5jb2xsYXBzZS5mYWlsdXJlUmVhc29uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN0ZXBUaXRsZURlbW8oZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNwZWMgPSB0aGlzLmN1cnJlbnRMZXZlbC50cnVjaztcbiAgICBjb25zdCBzcGFuID0gdGhpcy5jdXJyZW50TGV2ZWwuc3Bhbk1ldGVycztcbiAgICB0aGlzLnRydWNrLnggKz0gc3BlYy5zcGVlZE1wcyAqIDAuODUgKiBkdDtcbiAgICBpZiAodGhpcy50cnVjay54ID4gc3BhbiArIDQuNSkge1xuICAgICAgdGhpcy5yZXNldFRydWNrVG9TdGFydCgpO1xuICAgIH1cbiAgICBjb25zdCB7IGxvYWRzLCBzdXJmYWNlWSwgc2xvcGVSYWQgfSA9IHRoaXMuY29tcHV0ZVRydWNrTG9hZHNBbmREZWNrQ29udGFjdCgpO1xuICAgIHRoaXMuc29sdXRpb24gPSBzb2x2ZVRydXNzKHRoaXMubm9kZXMsIHRoaXMubWVtYmVycywgbG9hZHMsIHRydWUpO1xuICAgIHRoaXMudHJ1Y2sueSA9IHN1cmZhY2VZO1xuICAgIHRoaXMudHJ1Y2suYW5nbGUgPSBzbG9wZVJhZDtcbiAgfVxuXG4gIHByaXZhdGUgc3RlcEFjdGl2ZVNpbShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc3BlYyA9IHRoaXMuY3VycmVudExldmVsLnRydWNrO1xuICAgIGNvbnN0IHNwYW4gPSB0aGlzLmN1cnJlbnRMZXZlbC5zcGFuTWV0ZXJzO1xuXG4gICAgdGhpcy50cnVjay54ICs9IHNwZWMuc3BlZWRNcHMgKiBkdDtcbiAgICB0aGlzLnRydWNrLnZ4ID0gc3BlYy5zcGVlZE1wcztcblxuICAgIGNvbnN0IHsgbG9hZHMsIHN1cmZhY2VZLCBzbG9wZVJhZCwgbWlzc2luZ0RlY2sgfSA9IHRoaXMuY29tcHV0ZVRydWNrTG9hZHNBbmREZWNrQ29udGFjdCgpO1xuICAgIHRoaXMuc29sdXRpb24gPSBzb2x2ZVRydXNzKHRoaXMubm9kZXMsIHRoaXMubWVtYmVycywgbG9hZHMsIHRydWUpO1xuXG4gICAgaWYgKHRoaXMuc29sdXRpb24pIHtcbiAgICAgIHRoaXMucGVha1N0cmVzc1J1biA9IE1hdGgubWF4KHRoaXMucGVha1N0cmVzc1J1biwgdGhpcy5zb2x1dGlvbi5tYXhTdHJlc3NSYXRpbyk7XG4gICAgfVxuXG4gICAgLy8gUmUtZXZhbHVhdGUgZGVmb3JtZWQgZGVjayBoZWlnaHQgYXQgdHJ1Y2sgcG9zaXRpb25cbiAgICB0aGlzLnRydWNrLnkgPSBzdXJmYWNlWTtcbiAgICB0aGlzLnRydWNrLmFuZ2xlID0gc2xvcGVSYWQ7XG5cbiAgICAvLyBTdHJlc3MgY3JlYWsgYXVkaW8gd2FybmluZyBhYm92ZSA3OCVcbiAgICBpZiAodGhpcy5zb2x1dGlvbiAmJiB0aGlzLnNvbHV0aW9uLm1heFN0cmVzc1JhdGlvID4gMC43OCAmJiB0aGlzLmNyZWFrQ29vbGRvd24gPD0gMCkge1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdzdHJlc3NfY3JlYWsnLCB7IHZvbHVtZTogMC41NSwgaml0dGVyOiAwLjA4IH0pO1xuICAgICAgdGhpcy5jcmVha0Nvb2xkb3duID0gMC42NTtcbiAgICB9XG5cbiAgICAvLyBDaGVjayBmYWlsdXJlOiByb2FkIGRlY2sgZ2FwXG4gICAgaWYgKG1pc3NpbmdEZWNrKSB7XG4gICAgICB0aGlzLnRyaWdnZXJDb2xsYXBzZShudWxsLCAnUk9BRCBERUNLIEdBUCBcdTIwMTQgVU5TVVBQT1JURUQgQVhMRSBGRUxMIElOVE8gR09SR0UnKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBDaGVjayBmYWlsdXJlOiBtZW1iZXIgZXhjZWVkZWQgMTAwJSBzdHJlc3MgY2FwYWNpdHlcbiAgICBpZiAodGhpcy5zb2x1dGlvbiAmJiB0aGlzLnNvbHV0aW9uLm1heFN0cmVzc1JhdGlvID49IDEuMCkge1xuICAgICAgY29uc3QgZmFpbElkID0gdGhpcy5zb2x1dGlvbi5tb3N0U3RyZXNzZWRNZW1iZXJJZDtcbiAgICAgIGNvbnN0IG1mID0gZmFpbElkICE9PSBudWxsID8gdGhpcy5zb2x1dGlvbi5tZW1iZXJGb3JjZXMuZ2V0KGZhaWxJZCkgOiBudWxsO1xuICAgICAgY29uc3QgcGN0ID0gTWF0aC5yb3VuZCgobWY/LnN0cmVzc1JhdGlvID8/IHRoaXMuc29sdXRpb24ubWF4U3RyZXNzUmF0aW8pICogMTAwKTtcbiAgICAgIGNvbnN0IG1vZGVUeHQgPVxuICAgICAgICBtZiAmJiBtZi5heGlhbEZvcmNlIDwgMCA/ICdDT01QUkVTU0lPTiBCVUNLTElORycgOiAnVEVOU0lPTiBGUkFDVFVSRSc7XG4gICAgICB0aGlzLnRyaWdnZXJDb2xsYXBzZShmYWlsSWQsIGAke21vZGVUeHR9IEFUICR7cGN0fSUgWUlFTEQgTElNSVRgKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBDaGVjayB2aWN0b3J5OiB0cnVjayBjcm9zc2VkIHRvIHRoZSByaWdodCBjbGlmZiBzYWZlbHlcbiAgICBpZiAodGhpcy50cnVjay54ID49IHNwYW4gKyAyLjIpIHtcbiAgICAgIHRoaXMudHJpZ2dlclZpY3RvcnkoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgICBpZiAodGhpcy5zZWxlY3RlZE5vZGVJZCAhPT0gbnVsbCB8fCB0aGlzLmhvdmVyZWROb2RlSWQgIT09IG51bGwpIHtcbiAgICAgIHRoaXMudXBkYXRlSm9pbnRJbnNwZWN0b3IoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNvbXB1dGVUcnVja0xvYWRzQW5kRGVja0NvbnRhY3QoKToge1xuICAgIGxvYWRzOiBFeHRlcm5hbExvYWRbXTtcbiAgICBzdXJmYWNlWTogbnVtYmVyO1xuICAgIHNsb3BlUmFkOiBudW1iZXI7XG4gICAgbWlzc2luZ0RlY2s6IGJvb2xlYW47XG4gIH0ge1xuICAgIGNvbnN0IHNwZWMgPSB0aGlzLmN1cnJlbnRMZXZlbC50cnVjaztcbiAgICBjb25zdCBzcGFuID0gdGhpcy5jdXJyZW50TGV2ZWwuc3Bhbk1ldGVycztcbiAgICBjb25zdCB0b3RhbFdlaWdodEtOID0gc3BlYy5tYXNzVG9ucyAqIDkuODE7XG4gICAgY29uc3QgbG9hZHM6IEV4dGVybmFsTG9hZFtdID0gW107XG5cbiAgICBjb25zdCByb2FkQmVhbXMgPSB0aGlzLm1lbWJlcnMuZmlsdGVyKChtKSA9PiBtLnR5cGUgPT09ICdyb2FkJyk7XG4gICAgY29uc3Qgbm9kZU1hcCA9IG5ldyBNYXA8bnVtYmVyLCBOb2RlMkQ+KCk7XG4gICAgdGhpcy5ub2Rlcy5mb3JFYWNoKChuKSA9PiBub2RlTWFwLnNldChuLmlkLCBuKSk7XG5cbiAgICBsZXQgbWlzc2luZ0RlY2sgPSBmYWxzZTtcbiAgICBjb25zdCBheGxlWXM6IG51bWJlcltdID0gW107XG4gICAgY29uc3QgYXhsZVhzOiBudW1iZXJbXSA9IFtdO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzcGVjLmF4bGVPZmZzZXRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBheCA9IHRoaXMudHJ1Y2sueCArIHNwZWMuYXhsZU9mZnNldHNbaV07XG4gICAgICBjb25zdCBhdyA9IHRvdGFsV2VpZ2h0S04gKiBzcGVjLmF4bGVXZWlnaHRzW2ldO1xuICAgICAgYXhsZVhzLnB1c2goYXgpO1xuXG4gICAgICAvLyBPbiBzb2xpZCBsZWZ0IG9yIHJpZ2h0IGNsaWZmIGFwcHJvYWNoXG4gICAgICBpZiAoYXggPD0gMC4xIHx8IGF4ID49IHNwYW4gLSAwLjEpIHtcbiAgICAgICAgYXhsZVlzLnB1c2goMCk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBGaW5kIHJvYWQgYmVhbSBzcGFubmluZyBheFxuICAgICAgbGV0IGZvdW5kQmVhbTogeyBhOiBOb2RlMkQ7IGI6IE5vZGUyRDsgdDogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcbiAgICAgIGZvciAoY29uc3QgbSBvZiByb2FkQmVhbXMpIHtcbiAgICAgICAgY29uc3QgbmEgPSBub2RlTWFwLmdldChtLmEpO1xuICAgICAgICBjb25zdCBuYiA9IG5vZGVNYXAuZ2V0KG0uYik7XG4gICAgICAgIGlmICghbmEgfHwgIW5iKSBjb250aW51ZTtcbiAgICAgICAgY29uc3QgbWluWCA9IE1hdGgubWluKG5hLngsIG5iLngpO1xuICAgICAgICBjb25zdCBtYXhYID0gTWF0aC5tYXgobmEueCwgbmIueCk7XG4gICAgICAgIGlmIChheCA+PSBtaW5YIC0gMC4wOCAmJiBheCA8PSBtYXhYICsgMC4wOCAmJiBtYXhYIC0gbWluWCA+IDAuMjUpIHtcbiAgICAgICAgICBjb25zdCBsZWZ0ID0gbmEueCA8PSBuYi54ID8gbmEgOiBuYjtcbiAgICAgICAgICBjb25zdCByaWdodCA9IG5hLnggPD0gbmIueCA/IG5iIDogbmE7XG4gICAgICAgICAgY29uc3QgdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIChheCAtIGxlZnQueCkgLyAocmlnaHQueCAtIGxlZnQueCkpKTtcbiAgICAgICAgICBmb3VuZEJlYW0gPSB7IGE6IGxlZnQsIGI6IHJpZ2h0LCB0IH07XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgaWYgKCFmb3VuZEJlYW0pIHtcbiAgICAgICAgbWlzc2luZ0RlY2sgPSB0cnVlO1xuICAgICAgICBheGxlWXMucHVzaCgtMC4yKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGxvYWRzLnB1c2goeyBub2RlSWQ6IGZvdW5kQmVhbS5hLmlkLCBmeDogMCwgZnk6IC1hdyAqICgxIC0gZm91bmRCZWFtLnQpIH0pO1xuICAgICAgICBsb2Fkcy5wdXNoKHsgbm9kZUlkOiBmb3VuZEJlYW0uYi5pZCwgZng6IDAsIGZ5OiAtYXcgKiBmb3VuZEJlYW0udCB9KTtcblxuICAgICAgICBjb25zdCBkYSA9IHRoaXMuc29sdXRpb24/LmRpc3BsYWNlbWVudHMuZ2V0KGZvdW5kQmVhbS5hLmlkKTtcbiAgICAgICAgY29uc3QgZGIgPSB0aGlzLnNvbHV0aW9uPy5kaXNwbGFjZW1lbnRzLmdldChmb3VuZEJlYW0uYi5pZCk7XG4gICAgICAgIGNvbnN0IHlhID0gZm91bmRCZWFtLmEueSArIChkYSA/IGRhLnV5ICogMi42IDogMCk7XG4gICAgICAgIGNvbnN0IHliID0gZm91bmRCZWFtLmIueSArIChkYiA/IGRiLnV5ICogMi42IDogMCk7XG4gICAgICAgIGF4bGVZcy5wdXNoKHlhICogKDEgLSBmb3VuZEJlYW0udCkgKyB5YiAqIGZvdW5kQmVhbS50KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBhdmdZID0gYXhsZVlzLnJlZHVjZSgoYSwgYikgPT4gYSArIGIsIDApIC8gTWF0aC5tYXgoMSwgYXhsZVlzLmxlbmd0aCk7XG4gICAgbGV0IHNsb3BlUmFkID0gMDtcbiAgICBpZiAoYXhsZVhzLmxlbmd0aCA+PSAyKSB7XG4gICAgICBjb25zdCBkeCA9IGF4bGVYc1theGxlWHMubGVuZ3RoIC0gMV0gLSBheGxlWHNbMF07XG4gICAgICBjb25zdCBkeSA9IGF4bGVZc1theGxlWXMubGVuZ3RoIC0gMV0gLSBheGxlWXNbMF07XG4gICAgICBzbG9wZVJhZCA9IE1hdGguYXRhbjIoZHksIE1hdGgubWF4KDAuNSwgZHgpKTtcbiAgICB9XG5cbiAgICByZXR1cm4geyBsb2Fkcywgc3VyZmFjZVk6IGF2Z1ksIHNsb3BlUmFkLCBtaXNzaW5nRGVjayB9O1xuICB9XG5cbiAgcHJpdmF0ZSB0cmlnZ2VyQ29sbGFwc2Uoc25hcHBlZE1lbWJlcklkOiBudW1iZXIgfCBudWxsLCByZWFzb246IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMubW9kZSA9ICdjb2xsYXBzZSc7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdiZWFtX3NuYXAnKTtcbiAgICBuYXZpZ2F0b3IudmlicmF0ZT8uKDM1KTtcbiAgICB0aGlzLmNvbGxhcHNlLmluaXQoXG4gICAgICB0aGlzLm5vZGVzLFxuICAgICAgdGhpcy5tZW1iZXJzLFxuICAgICAgdGhpcy5zb2x1dGlvbixcbiAgICAgIHNuYXBwZWRNZW1iZXJJZCxcbiAgICAgIHRoaXMudHJ1Y2ssXG4gICAgICByZWFzb24sXG4gICAgKTtcbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgdHJpZ2dlclZpY3RvcnkoKTogdm9pZCB7XG4gICAgdGhpcy5tb2RlID0gJ3ZpY3RvcnknO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnbGV2ZWxfY2xlYXInKTtcblxuICAgIGNvbnN0IGx2bCA9IHRoaXMuY3VycmVudExldmVsO1xuICAgIGNvbnN0IGJ1ZGdldFJhdGlvID0gdGhpcy5jdXJyZW50Q29zdCAvIGx2bC5idWRnZXQ7XG4gICAgbGV0IHN0YXJzID0gMTtcbiAgICBpZiAoYnVkZ2V0UmF0aW8gPD0gMC45MiAmJiB0aGlzLnBlYWtTdHJlc3NSdW4gPD0gMC45Mikgc3RhcnMgPSAyO1xuICAgIGlmIChidWRnZXRSYXRpbyA8PSAwLjgyICYmIHRoaXMucGVha1N0cmVzc1J1biA8PSAwLjg1KSBzdGFycyA9IDM7XG5cbiAgICBjb25zdCBwcmV2ID0gdGhpcy5zYXZlRGF0YS5sZXZlbHNbbHZsLmlkXTtcbiAgICB0aGlzLnNhdmVEYXRhLmxldmVsc1tsdmwuaWRdID0ge1xuICAgICAgY2xlYXJlZDogdHJ1ZSxcbiAgICAgIGJlc3RDb3N0OiBwcmV2ID8gTWF0aC5taW4ocHJldi5iZXN0Q29zdCwgdGhpcy5jdXJyZW50Q29zdCkgOiB0aGlzLmN1cnJlbnRDb3N0LFxuICAgICAgYmVzdFBlYWtTdHJlc3M6IHByZXZcbiAgICAgICAgPyBNYXRoLm1pbihwcmV2LmJlc3RQZWFrU3RyZXNzLCB0aGlzLnBlYWtTdHJlc3NSdW4pXG4gICAgICAgIDogdGhpcy5wZWFrU3RyZXNzUnVuLFxuICAgICAgc3RhcnM6IHByZXYgPyBNYXRoLm1heChwcmV2LnN0YXJzLCBzdGFycykgOiBzdGFycyxcbiAgICB9O1xuXG4gICAgaWYgKHRoaXMubGV2ZWxJbmRleCArIDEgPiB0aGlzLnNhdmVEYXRhLnVubG9ja2VkTGV2ZWwgJiYgdGhpcy5sZXZlbEluZGV4ICsgMSA8IExFVkVMUy5sZW5ndGgpIHtcbiAgICAgIHRoaXMuc2F2ZURhdGEudW5sb2NrZWRMZXZlbCA9IHRoaXMubGV2ZWxJbmRleCArIDE7XG4gICAgfVxuXG4gICAgdGhpcy5yZWNvbXB1dGVUb3RhbFNjb3JlKCk7XG4gICAgdm9pZCBzYXZlU3RhdGUoU0FWRV9LRVksIHRoaXMuc2F2ZURhdGEpO1xuICAgIHRoaXMuc2hvd1Jlc3VsdE92ZXJsYXkoXG4gICAgICB0cnVlLFxuICAgICAgYCR7bHZsLnRydWNrLm5hbWV9ICgke2x2bC50cnVjay5tYXNzVG9uc310KSBjcm9zc2VkIHNhZmVseSB3aXRoIGVxdWlsaWJyaXVtIG1haW50YWluZWQhYCxcbiAgICAgIHN0YXJzLFxuICAgICk7XG4gICAgdGhpcy5zeW5jSHVkKCk7XG4gIH1cblxuICBwcml2YXRlIHNob3dSZXN1bHRPdmVybGF5KHdpbjogYm9vbGVhbiwgZGV0YWlsOiBzdHJpbmcsIHN0YXJzID0gMCk6IHZvaWQge1xuICAgIHRoaXMucmVzdWx0T3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdodWQtaGlkZGVuJyk7XG4gICAgdGhpcy5yZXN1bHRDYXJkLmNsYXNzTGlzdC50b2dnbGUoJ2lzLXdpbicsIHdpbik7XG4gICAgdGhpcy5yZXN1bHRDYXJkLmNsYXNzTGlzdC50b2dnbGUoJ2lzLWZhaWwnLCAhd2luKTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXN1bHQtdGl0bGUnKSEudGV4dENvbnRlbnQgPSB3aW5cbiAgICAgID8gJ1NQQU4gQ0VSVElGSUVEJ1xuICAgICAgOiAnU1RSVUNUVVJBTCBDT0xMQVBTRSc7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC1kZXRhaWwnKSEudGV4dENvbnRlbnQgPSBkZXRhaWw7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlcy1jb3N0JykhLnRleHRDb250ZW50ID0gYCQke3RoaXMuY3VycmVudENvc3QudG9Mb2NhbGVTdHJpbmcoKX1gO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtc3RyZXNzJykhLnRleHRDb250ZW50ID0gYCR7TWF0aC5yb3VuZCh0aGlzLnBlYWtTdHJlc3NSdW4gKiAxMDApfSVgO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtcmF0aW5nJykhLnRleHRDb250ZW50ID0gd2luXG4gICAgICA/ICdcdTI2MDUnLnJlcGVhdChzdGFycykgKyAnXHUyNjA2Jy5yZXBlYXQoMyAtIHN0YXJzKVxuICAgICAgOiAnRkFJTCc7XG5cbiAgICBjb25zdCBuZXh0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXMtbmV4dCcpITtcbiAgICBpZiAod2luKSB7XG4gICAgICBuZXh0QnRuLmNsYXNzTGlzdC5yZW1vdmUoJ2h1ZC1oaWRkZW4nKTtcbiAgICAgIG5leHRCdG4udGV4dENvbnRlbnQgPVxuICAgICAgICB0aGlzLmxldmVsSW5kZXggKyAxIDwgTEVWRUxTLmxlbmd0aCA/ICdORVhUIFNQQU4gXHUyNUI2JyA6ICdBTEwgU1BBTlMgXHUyNjA1JztcbiAgICB9IGVsc2Uge1xuICAgICAgbmV4dEJ0bi5jbGFzc0xpc3QuYWRkKCdodWQtaGlkZGVuJyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBvcGVuTGV2ZWxzTW9kYWwoKTogdm9pZCB7XG4gICAgY29uc3QgZ3JpZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZXZlbHMtZ3JpZCcpITtcbiAgICBncmlkLmlubmVySFRNTCA9ICcnO1xuXG4gICAgTEVWRUxTLmZvckVhY2goKGx2bCwgaWR4KSA9PiB7XG4gICAgICBjb25zdCB1bmxvY2tlZCA9IGlkeCA8PSB0aGlzLnNhdmVEYXRhLnVubG9ja2VkTGV2ZWw7XG4gICAgICBjb25zdCBwcm9nID0gdGhpcy5zYXZlRGF0YS5sZXZlbHNbbHZsLmlkXTtcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9IGBsdmwtaXRlbSR7IXVubG9ja2VkID8gJyBsb2NrZWQnIDogJyd9JHtpZHggPT09IHRoaXMubGV2ZWxJbmRleCA/ICcgY3VycmVudCcgOiAnJ31gO1xuICAgICAgY29uc3Qgc3RhcnNTdHIgPSBwcm9nPy5jbGVhcmVkID8gJ1x1MjYwNScucmVwZWF0KHByb2cuc3RhcnMpICsgJ1x1MjYwNicucmVwZWF0KDMgLSBwcm9nLnN0YXJzKSA6IHVubG9ja2VkID8gJ09QRU4nIDogJ0xPQ0tFRCc7XG4gICAgICBidG4uaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwibGktbnVtXCI+JHtsdmwuY29kZX0gXHUwMEI3ICR7c3RhcnNTdHJ9PC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJsaS10aXRsZVwiPiR7bHZsLm5hbWV9PC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJsaS1tZXRhXCI+U3BhbjogJHtsdmwuc3Bhbk1ldGVyc31tIFx1MDBCNyBMb2FkOiAke2x2bC50cnVjay5tYXNzVG9uc310PGJyLz5CdWRnZXQ6ICQke2x2bC5idWRnZXQudG9Mb2NhbGVTdHJpbmcoKX08L2Rpdj5cbiAgICAgIGA7XG4gICAgICBpZiAodW5sb2NrZWQpIHtcbiAgICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheVNmeCgndWlfY2xpY2snKTtcbiAgICAgICAgICB0aGlzLmxvYWRMZXZlbChpZHgpO1xuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICAgIGdyaWQuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICB9KTtcblxuICAgIHRoaXMubGV2ZWxzT3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdodWQtaGlkZGVuJyk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNIdWQoKTogdm9pZCB7XG4gICAgY29uc3QgbHZsID0gdGhpcy5jdXJyZW50TGV2ZWw7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1sZXZlbC1jb2RlJykhLnRleHRDb250ZW50ID0gbHZsLmNvZGU7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1sZXZlbC1uYW1lJykhLnRleHRDb250ZW50ID0gbHZsLm5hbWU7XG5cbiAgICBjb25zdCBidWRnZXRFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtYnVkZ2V0JykhO1xuICAgIGJ1ZGdldEVsLnRleHRDb250ZW50ID0gYCQke3RoaXMuY3VycmVudENvc3QudG9Mb2NhbGVTdHJpbmcoKX0gLyAkJHtsdmwuYnVkZ2V0LnRvTG9jYWxlU3RyaW5nKCl9YDtcbiAgICBidWRnZXRFbC5jbGFzc0xpc3QudG9nZ2xlKCdvdmVyLWJ1ZGdldCcsIHRoaXMuY3VycmVudENvc3QgPiBsdmwuYnVkZ2V0KTtcblxuICAgIGNvbnN0IGJhciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtYnVkZ2V0LWJhcicpITtcbiAgICBjb25zdCBwY3QgPSBNYXRoLm1pbigxMDAsICh0aGlzLmN1cnJlbnRDb3N0IC8gbHZsLmJ1ZGdldCkgKiAxMDApO1xuICAgIGJhci5zdHlsZS53aWR0aCA9IGAke3BjdH0lYDtcbiAgICBiYXIuc3R5bGUuYmFja2dyb3VuZCA9XG4gICAgICBwY3QgPiA5NSA/ICcjZmY0NzU3JyA6IHBjdCA+IDgwID8gJyNmZmJlM2QnIDogJyMyOWQzZmYnO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1sb2FkJykhLnRleHRDb250ZW50ID0gYCR7bHZsLnRydWNrLm1hc3NUb25zfSB0YDtcblxuICAgIGNvbnN0IHN0cmVzc1BjdCA9IE1hdGgucm91bmQoXG4gICAgICAodGhpcy5tb2RlID09PSAnc2ltJ1xuICAgICAgICA/IHRoaXMuc29sdXRpb24/Lm1heFN0cmVzc1JhdGlvID8/IDBcbiAgICAgICAgOiB0aGlzLnBlYWtTdHJlc3NSdW4gfHwgKHRoaXMuc29sdXRpb24/Lm1heFN0cmVzc1JhdGlvID8/IDApKSAqIDEwMCxcbiAgICApO1xuICAgIGNvbnN0IHN0cmVzc0VsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zdHJlc3MnKSE7XG4gICAgc3RyZXNzRWwudGV4dENvbnRlbnQgPSBgJHtzdHJlc3NQY3R9JWA7XG4gICAgc3RyZXNzRWwuc3R5bGUuY29sb3IgPVxuICAgICAgc3RyZXNzUGN0ID49IDk1ID8gJyNmZjQ3NTcnIDogc3RyZXNzUGN0ID49IDcwID8gJyNmZmJlM2QnIDogJyMyZWU1OWQnO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVKb2ludEluc3BlY3RvcigpOiB2b2lkIHtcbiAgICBjb25zdCBuaWQgPSB0aGlzLmhvdmVyZWROb2RlSWQgPz8gdGhpcy5zZWxlY3RlZE5vZGVJZDtcbiAgICBpZiAobmlkID09PSBudWxsIHx8ICF0aGlzLnNvbHV0aW9uIHx8IHRoaXMubW9kZSA9PT0gJ2NvbGxhcHNlJykge1xuICAgICAgdGhpcy5qb2ludEluc3BlY3Rvci5jbGFzc0xpc3QuYWRkKCdodWQtaGlkZGVuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgaW5mbyA9IHRoaXMuc29sdXRpb24uam9pbnRJbmZvLmdldChuaWQpO1xuICAgIGlmICghaW5mbyB8fCBpbmZvLmNvbXBvbmVudHMubGVuZ3RoID09PSAwKSB7XG4gICAgICB0aGlzLmpvaW50SW5zcGVjdG9yLmNsYXNzTGlzdC5hZGQoJ2h1ZC1oaWRkZW4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCB0b3BDb21wcyA9IFsuLi5pbmZvLmNvbXBvbmVudHNdXG4gICAgICAuc29ydCgoYSwgYikgPT4gTWF0aC5hYnMoYi5heGlhbEZvcmNlKSAtIE1hdGguYWJzKGEuYXhpYWxGb3JjZSkpXG4gICAgICAuc2xpY2UoMCwgNCk7XG5cbiAgICBsZXQgcm93c0h0bWwgPSAnJztcbiAgICBmb3IgKGNvbnN0IGMgb2YgdG9wQ29tcHMpIHtcbiAgICAgIGNvbnN0IGNscyA9IGMuYXhpYWxGb3JjZSA+PSAwID8gJ3R4dC10ZW5zaW9uJyA6ICd0eHQtY29tcHJlc3MnO1xuICAgICAgY29uc3QgdGFnID0gYy5heGlhbEZvcmNlID49IDAgPyAnVCcgOiAnQyc7XG4gICAgICByb3dzSHRtbCArPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJqaS1yb3dcIj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cIiR7Y2xzfVwiPiR7dGFnfSAke01hdGguYWJzKGMuYXhpYWxGb3JjZSkudG9GaXhlZCgwKX1rTiBAICR7TWF0aC5yb3VuZChjLmFuZ2xlRGVnKX1cdTAwQjA8L3NwYW4+XG4gICAgICAgICAgPHNwYW4+Y29zPSR7Yy5jb3NUaGV0YS50b0ZpeGVkKDIpfSBzaW49JHtjLnNpblRoZXRhLnRvRml4ZWQoMil9PC9zcGFuPlxuICAgICAgICA8L2Rpdj5cbiAgICAgIGA7XG4gICAgfVxuXG4gICAgY29uc3QgcmVhY3RSb3cgPSBpbmZvLmlzQW5jaG9yXG4gICAgICA/IGA8ZGl2IGNsYXNzPVwiamktcm93XCI+PHNwYW4gY2xhc3M9XCJ0eHQtYW1iZXJcIj5BTkNIT1IgUjwvc3Bhbj48c3Bhbj5SeD0ke2luZm8ucmVhY3RGeC50b0ZpeGVkKDApfSBSeT0ke2luZm8ucmVhY3RGeS50b0ZpeGVkKDApfSBrTjwvc3Bhbj48L2Rpdj5gXG4gICAgICA6ICcnO1xuXG4gICAgdGhpcy5qb2ludEluc3BlY3Rvci5pbm5lckhUTUwgPSBgXG4gICAgICA8ZGl2IGNsYXNzPVwiamktdGl0bGVcIj5cbiAgICAgICAgPHNwYW4+Sk9JTlQgIyR7bmlkfSAke2luZm8uaXNBbmNob3IgPyAnKEFOQ0hPUiknIDogJyhQSU4pJ308L3NwYW4+XG4gICAgICAgIDxzcGFuPiR7aW5mby5jb21wb25lbnRzLmxlbmd0aH0gTUJSUzwvc3Bhbj5cbiAgICAgIDwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cImppLWVxXCI+XHUwM0EzRnggPSAke2luZm8uc3VtRngudG9GaXhlZCgxKX0ga04gXHUwMEI3IFx1MDNBM0Z5ID0gJHtpbmZvLnN1bUZ5LnRvRml4ZWQoMSl9IGtOPC9kaXY+XG4gICAgICAke3Jvd3NIdG1sfVxuICAgICAgJHtyZWFjdFJvd31cbiAgICBgO1xuICAgIHRoaXMuam9pbnRJbnNwZWN0b3IuY2xhc3NMaXN0LnJlbW92ZSgnaHVkLWhpZGRlbicpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVNdXRlQnV0dG9uKCk6IHZvaWQge1xuICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpO1xuICAgIGlmIChidG4pIGJ0bi50ZXh0Q29udGVudCA9IHRoaXMuYXVkaW8uaXNNdXRlZCgpID8gJ1x1RDgzRFx1REQwNycgOiAnXHVEODNEXHVERDBBJztcbiAgfVxuXG4gIHByaXZhdGUgc2hvd1RvYXN0KG1zZzogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5zdGF0dXNUb2FzdC50ZXh0Q29udGVudCA9IG1zZztcbiAgICB0aGlzLnN0YXR1c1RvYXN0LmNsYXNzTGlzdC5yZW1vdmUoJ2h1ZC1oaWRkZW4nKTtcbiAgICB0aGlzLnRvYXN0VGltZXIgPSAyLjg7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckZyYW1lKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBzdGF0ZSA9IHtcbiAgICAgIGxldmVsOiB0aGlzLmN1cnJlbnRMZXZlbCxcbiAgICAgIG1vZGU6IHRoaXMubW9kZSxcbiAgICAgIHRvb2w6IHRoaXMudG9vbCxcbiAgICAgIG5vZGVzOiB0aGlzLm5vZGVzLFxuICAgICAgbWVtYmVyczogdGhpcy5tZW1iZXJzLFxuICAgICAgc29sdXRpb246IHRoaXMuc29sdXRpb24sXG4gICAgICB0cnVjazogdGhpcy50cnVjayxcbiAgICAgIGNvbGxhcHNlOiB0aGlzLmNvbGxhcHNlLFxuICAgICAgc2hvd1ZlY3RvcnM6IHRoaXMuc2hvd1ZlY3RvcnMsXG4gICAgICBzaG93R3VpZGU6IHRoaXMuc2hvd0d1aWRlLFxuICAgICAgaG92ZXJlZE5vZGVJZDogdGhpcy5ob3ZlcmVkTm9kZUlkLFxuICAgICAgaG92ZXJlZE1lbWJlcklkOiB0aGlzLmhvdmVyZWRNZW1iZXJJZCxcbiAgICAgIHNlbGVjdGVkTm9kZUlkOiB0aGlzLnNlbGVjdGVkTm9kZUlkLFxuICAgICAgZHJhZ1ByZXZpZXc6IHRoaXMuZHJhZ1ByZXZpZXcsXG4gICAgICB0aW1lOiB0aGlzLnRpbWUsXG4gICAgfTtcblxuICAgIHRoaXMucmVuZGVyZXIudXBkYXRlQ2FtZXJhKHN0YXRlLCBkdCk7XG4gICAgdGhpcy5yZW5kZXJlci5yZW5kZXIoc3RhdGUpO1xuICB9XG5cbiAgcHJpdmF0ZSBleHBvc2VXaW5kb3dHYW1lKCk6IHZvaWQge1xuICAgIGNvbnN0IHNlbGYgPSB0aGlzO1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgZ2V0IHN0YXRlKCkge1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgIHNjcmVlbjogc2VsZi5zY3JlZW4sXG4gICAgICAgICAgbW9kZTogc2VsZi5tb2RlLFxuICAgICAgICAgIGxldmVsSW5kZXg6IHNlbGYubGV2ZWxJbmRleCxcbiAgICAgICAgICBsZXZlbE5hbWU6IHNlbGYuY3VycmVudExldmVsLm5hbWUsXG4gICAgICAgICAgc2NvcmU6IHNlbGYudG90YWxTY29yZSxcbiAgICAgICAgICBsaXZlczogMSxcbiAgICAgICAgICBjb3N0OiBzZWxmLmN1cnJlbnRDb3N0LFxuICAgICAgICAgIGJ1ZGdldDogc2VsZi5jdXJyZW50TGV2ZWwuYnVkZ2V0LFxuICAgICAgICAgIHBlYWtTdHJlc3M6IE1hdGgucm91bmQoc2VsZi5wZWFrU3RyZXNzUnVuICogMTAwKSxcbiAgICAgICAgICBub2RlQ291bnQ6IHNlbGYubm9kZXMubGVuZ3RoLFxuICAgICAgICAgIG1lbWJlckNvdW50OiBzZWxmLm1lbWJlcnMubGVuZ3RoLFxuICAgICAgICAgIHBsYXllcjogeyB4OiBNYXRoLnJvdW5kKHNlbGYudHJ1Y2sueCAqIDEwMCkgLyAxMDAsIHk6IE1hdGgucm91bmQoc2VsZi50cnVjay55ICogMTAwKSAvIDEwMCB9LFxuICAgICAgICB9O1xuICAgICAgfSxcbiAgICAgIHNpbShzZWNvbmRzOiBudW1iZXIpIHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgKiA2MCkpO1xuICAgICAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgICAgc2VsZi5zdGVwU2ltdWxhdGlvbihkdCk7XG4gICAgICAgIH1cbiAgICAgICAgc2VsZi5yZW5kZXJGcmFtZShkdCk7XG4gICAgICB9LFxuICAgICAgcGF1c2UoKSB7XG4gICAgICAgIHNlbGYucGF1c2VkID0gdHJ1ZTtcbiAgICAgIH0sXG4gICAgICByZXN1bWUoKSB7XG4gICAgICAgIHNlbGYucGF1c2VkID0gZmFsc2U7XG4gICAgICAgIHNlbGYubGFzdEZyYW1lTXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICAgIH0sXG4gICAgICBzdGFydEdhbWUoKSB7XG4gICAgICAgIHNlbGYuc3RhcnRHYW1lKCk7XG4gICAgICB9LFxuICAgICAgbG9hZEdob3N0QnJpZGdlKCkge1xuICAgICAgICBzZWxmLmxvYWRHaG9zdEJyaWRnZSgpO1xuICAgICAgfSxcbiAgICAgIHJ1blRlc3QoKSB7XG4gICAgICAgIHNlbGYucnVuVGVzdCgpO1xuICAgICAgfSxcbiAgICAgIHN0b3BUZXN0KCkge1xuICAgICAgICBzZWxmLnN0b3BUZXN0KCk7XG4gICAgICB9LFxuICAgICAgc2VsZWN0TGV2ZWwoaWR4OiBudW1iZXIpIHtcbiAgICAgICAgc2VsZi5sb2FkTGV2ZWwoaWR4KTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxufVxuXG5mdW5jdGlvbiBkaXN0VG9TZWdtZW50KFxuICBweDogbnVtYmVyLFxuICBweTogbnVtYmVyLFxuICB4MTogbnVtYmVyLFxuICB5MTogbnVtYmVyLFxuICB4MjogbnVtYmVyLFxuICB5MjogbnVtYmVyLFxuKTogbnVtYmVyIHtcbiAgY29uc3QgZHggPSB4MiAtIHgxO1xuICBjb25zdCBkeSA9IHkyIC0geTE7XG4gIGNvbnN0IGxlblNxID0gZHggKiBkeCArIGR5ICogZHk7XG4gIGlmIChsZW5TcSA8IDFlLTYpIHJldHVybiBNYXRoLmh5cG90KHB4IC0geDEsIHB5IC0geTEpO1xuICBjb25zdCB0ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgKChweCAtIHgxKSAqIGR4ICsgKHB5IC0geTEpICogZHkpIC8gbGVuU3EpKTtcbiAgcmV0dXJuIE1hdGguaHlwb3QocHggLSAoeDEgKyB0ICogZHgpLCBweSAtICh5MSArIHQgKiBkeSkpO1xufVxuIiwgImltcG9ydCB7IFZlY3RvckJyaWRnZUdhbWUgfSBmcm9tICcuL2dhbWUnO1xuXG5hc3luYyBmdW5jdGlvbiBib290c3RyYXAoKTogUHJvbWlzZTx2b2lkPiB7XG4gIC8vIFdhaXQgZm9yIGJ1bmRsZWQgT0ZMIGZvbnRzIGJlZm9yZSBmaXJzdCBjYW52YXMgZHJhd1xuICBpZiAoZG9jdW1lbnQuZm9udHM/LnJlYWR5KSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGRvY3VtZW50LmZvbnRzLnJlYWR5O1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gUHJvY2VlZCB3aXRoIGZhbGxiYWNrIGZvbnRzIGlmIG5lZWRlZFxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYW1lLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50IHwgbnVsbDtcbiAgaWYgKCFjYW52YXMpIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoJ01pc3NpbmcgI2dhbWUtY2FudmFzIGVsZW1lbnQnKTtcbiAgfVxuXG4gIGNvbnN0IGdhbWUgPSBuZXcgVmVjdG9yQnJpZGdlR2FtZShjYW52YXMpO1xuICBhd2FpdCBnYW1lLmluaXQoKTtcbn1cblxudm9pZCBib290c3RyYXAoKTtcbiJdLAogICJtYXBwaW5ncyI6ICI7O0FBNERBLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxFQUN6RDtBQUVBLFdBQVMsZ0JBQ1AsU0FDQSxJQUNZO0FBQ1osUUFBSSxpQkFBaUIsSUFBSSxPQUFPLEdBQUc7QUFDakMsYUFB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LGFBQWEsQ0FBQyxNQUFNLE9BQU8sR0FBRztBQUFBLFFBQzlCLGFBQWEsQ0FBQyxNQUFNLE1BQU0sR0FBSTtBQUFBLFFBQzlCLFVBQVU7QUFBQSxNQUNaO0FBQUEsTUFDQSxTQUFTO0FBQUEsUUFDUCxFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsT0FBTyxLQUFLO0FBQUEsUUFDMUIsRUFBRSxHQUFHLElBQUksR0FBRyxJQUFJLE9BQU8sS0FBSztBQUFBLFFBQzVCLEVBQUUsR0FBRyxJQUFJLEdBQUcsR0FBRyxPQUFPLEtBQUs7QUFBQSxNQUM3QjtBQUFBLE1BQ0EsWUFBWTtBQUFBO0FBQUEsUUFFVixFQUFFLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUksR0FBRyxNQUFNLE9BQU87QUFBQSxRQUMzQyxFQUFFLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUksR0FBRyxNQUFNLE9BQU87QUFBQSxRQUMzQyxFQUFFLElBQUksR0FBRyxJQUFJLEdBQUcsSUFBSSxJQUFJLElBQUksR0FBRyxNQUFNLE9BQU87QUFBQSxRQUM1QyxFQUFFLElBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLElBQUksR0FBRyxNQUFNLE9BQU87QUFBQSxRQUM3QyxFQUFFLElBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxJQUFJLElBQUksR0FBRyxNQUFNLE9BQU87QUFBQTtBQUFBLFFBRTdDLEVBQUUsSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLE1BQU0sUUFBUTtBQUFBLFFBQzlDLEVBQUUsSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxHQUFHLE1BQU0sUUFBUTtBQUFBLFFBQy9DLEVBQUUsSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLE1BQU0sUUFBUTtBQUFBLFFBQzlDLEVBQUUsSUFBSSxJQUFJLElBQUksSUFBSSxJQUFJLElBQUksSUFBSSxHQUFHLE1BQU0sUUFBUTtBQUFBO0FBQUEsUUFFL0MsRUFBRSxJQUFJLEdBQUcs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
