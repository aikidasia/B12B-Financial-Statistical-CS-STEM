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

  // ../tmp/pf-build-phaser-shim-z0Z2mG/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-z0Z2mG/phaser-global-shim.cjs"(exports, module) {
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

  // src/scenes/MapScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/levels.ts
  var LEVELS = [
    {
      id: 1,
      name: "PINECREST ATOLL",
      subtitle: "Introductory shortest-path relaxation & 0-odd Euler circuit",
      startBattery: 100,
      nodes: [
        { id: "A", label: "A", name: "Med Hub", x: 0.16, y: 0.5, isHub: true },
        { id: "B", label: "B", name: "Pine Cove", x: 0.38, y: 0.26 },
        { id: "C", label: "C", name: "Mid Ridge", x: 0.48, y: 0.64 },
        { id: "D", label: "D", name: "East Bluff", x: 0.7, y: 0.28 },
        { id: "E", label: "E", name: "Haven Bay", x: 0.84, y: 0.54, isTarget: true }
      ],
      edges: [
        { id: "e1", from: "A", to: "B", weight: 2 },
        { id: "e2", from: "A", to: "C", weight: 5 },
        { id: "e3", from: "B", to: "C", weight: 2 },
        { id: "e4", from: "C", to: "D", weight: 3 },
        { id: "e5", from: "C", to: "E", weight: 6, crosswindCost: 45 },
        { id: "e6", from: "D", to: "E", weight: 2, crosswindCost: 35 }
      ]
      // Degrees: A:2, B:2, C:4, D:2, E:2 => 0 odd vertices (Euler Circuit Possible!)
      // Shortest path A->B(2)->C(4)->D(7)->E(9) by clearing D-E (35% battery)
    },
    {
      id: 2,
      name: "KESTREL RIDGE",
      subtitle: "Crosswind bypass & 2-odd Euler path",
      startBattery: 95,
      nodes: [
        { id: "A", label: "A", name: "Med Hub", x: 0.15, y: 0.48, isHub: true },
        { id: "B", label: "B", name: "North Crag", x: 0.36, y: 0.24 },
        { id: "C", label: "C", name: "Basin", x: 0.38, y: 0.68 },
        { id: "D", label: "D", name: "Wind Pass", x: 0.62, y: 0.3 },
        { id: "E", label: "E", name: "South Dell", x: 0.64, y: 0.72 },
        { id: "F", label: "F", name: "Kestrel Peak", x: 0.85, y: 0.5, isTarget: true }
      ],
      edges: [
        { id: "e1", from: "A", to: "B", weight: 3 },
        { id: "e2", from: "A", to: "C", weight: 2 },
        { id: "e3", from: "B", to: "D", weight: 2, crosswindCost: 35 },
        { id: "e4", from: "C", to: "D", weight: 4 },
        { id: "e5", from: "C", to: "E", weight: 2 },
        { id: "e6", from: "D", to: "F", weight: 3 },
        { id: "e7", from: "E", to: "F", weight: 5, crosswindCost: 45 }
      ]
      // Degrees: A:2, B:2, C:3(odd), D:3(odd), E:2, F:2 => 2 odd vertices (Euler Path Possible!)
      // Shortest path A->B(3)->D(5)->F(8) by clearing B-D (35% battery)
    },
    {
      id: 3,
      name: "SHATTERPEAK ISLES",
      subtitle: "Tight battery budget & 4-odd Euler impossibility proof",
      startBattery: 85,
      nodes: [
        { id: "A", label: "A", name: "Med Hub", x: 0.15, y: 0.5, isHub: true },
        { id: "B", label: "B", name: "Slate Point", x: 0.36, y: 0.24 },
        { id: "C", label: "C", name: "Drift Hollow", x: 0.38, y: 0.72 },
        { id: "D", label: "D", name: "Frost Spire", x: 0.62, y: 0.26 },
        { id: "E", label: "E", name: "Gale Arch", x: 0.62, y: 0.72 },
        { id: "F", label: "F", name: "Summit Camp", x: 0.85, y: 0.5, isTarget: true }
      ],
      edges: [
        { id: "e1", from: "A", to: "B", weight: 2 },
        { id: "e2", from: "A", to: "C", weight: 4 },
        { id: "e3", from: "B", to: "C", weight: 1 },
        { id: "e4", from: "B", to: "D", weight: 6, crosswindCost: 45 },
        { id: "e5", from: "C", to: "E", weight: 3 },
        { id: "e6", from: "D", to: "E", weight: 2 },
        { id: "e7", from: "D", to: "F", weight: 2, crosswindCost: 40 },
        { id: "e8", from: "E", to: "F", weight: 6 }
      ]
      // Degrees: A:2, B:3(odd), C:3(odd), D:3(odd), E:3(odd), F:2 => 4 odd vertices (Euler IMPOSSIBLE!)
      // Clearing both B-D(45) + D-F(40) = 85 -> Signal Loss! Must only clear D-F (40%)!
    },
    {
      id: 4,
      name: "CLOUDSPIRE CHAIN",
      subtitle: "Multi-branch relaxation & 7-village Euler path",
      startBattery: 90,
      nodes: [
        { id: "A", label: "A", name: "Med Hub", x: 0.13, y: 0.5, isHub: true },
        { id: "B", label: "B", name: "Mist Shelf", x: 0.3, y: 0.24 },
        { id: "C", label: "C", name: "Cedar Cove", x: 0.3, y: 0.74 },
        { id: "D", label: "D", name: "Granite Pass", x: 0.52, y: 0.24 },
        { id: "E", label: "E", name: "Cloud Relay", x: 0.52, y: 0.64 },
        { id: "F", label: "F", name: "Spire Terrace", x: 0.72, y: 0.34 },
        { id: "G", label: "G", name: "Outpost 7", x: 0.87, y: 0.56, isTarget: true }
      ],
      edges: [
        { id: "e1", from: "A", to: "B", weight: 2 },
        { id: "e2", from: "A", to: "C", weight: 3 },
        { id: "e3", from: "B", to: "D", weight: 4 },
        { id: "e4", from: "C", to: "E", weight: 2, crosswindCost: 35 },
        { id: "e5", from: "D", to: "E", weight: 2 },
        { id: "e6", from: "D", to: "F", weight: 5, crosswindCost: 45 },
        { id: "e7", from: "E", to: "F", weight: 1 },
        { id: "e8", from: "E", to: "G", weight: 6, crosswindCost: 45 },
        { id: "e9", from: "F", to: "G", weight: 2 }
      ]
      // Degrees: A:2, B:2, C:2, D:3(odd), E:4, F:3(odd), G:2 => 2 odd vertices (D, F) -> Euler Path Possible!
      // Shortest path A->C(3)->E(5)->F(6)->G(8) by clearing C-E (35% battery).
    },
    {
      id: 5,
      name: "AETHER SUMMIT",
      subtitle: "Grand archipelago dispatch & full Euler circuit",
      startBattery: 95,
      nodes: [
        { id: "A", label: "A", name: "Med Hub", x: 0.13, y: 0.5, isHub: true },
        { id: "B", label: "B", name: "North Watch", x: 0.32, y: 0.22 },
        { id: "C", label: "C", name: "Tide Basin", x: 0.34, y: 0.72 },
        { id: "D", label: "D", name: "High Col", x: 0.58, y: 0.22 },
        { id: "E", label: "E", name: "Echo Mesa", x: 0.56, y: 0.78 },
        { id: "F", label: "F", name: "Beacon Crest", x: 0.72, y: 0.52 },
        { id: "G", label: "G", name: "Aether Clinic", x: 0.87, y: 0.34, isTarget: true }
      ],
      edges: [
        { id: "e1", from: "A", to: "B", weight: 2 },
        { id: "e2", from: "A", to: "C", weight: 4 },
        { id: "e3", from: "B", to: "D", weight: 3, crosswindCost: 35 },
        { id: "e4", from: "D", to: "G", weight: 7, crosswindCost: 45 },
        { id: "e5", from: "G", to: "F", weight: 2 },
        { id: "e6", from: "F", to: "E", weight: 2, crosswindCost: 35 },
        { id: "e7", from: "E", to: "C", weight: 3 },
        { id: "e8", from: "C", to: "D", weight: 4 },
        { id: "e9", from: "D", to: "F", weight: 2 },
        { id: "e10", from: "C", to: "F", weight: 6 }
      ]
      // Degrees: A:2, B:2, C:4, D:4, E:2, F:4, G:2 => 0 odd vertices (Euler Circuit Possible!)
      // Shortest path A->B(2)->D(5)->F(7)->G(9) by clearing B-D (35% battery).
    }
  ];

  // src/graphLogic.ts
  function getEdgeOtherNode(edge, nodeId) {
    if (edge.from === nodeId) return edge.to;
    if (edge.to === nodeId) return edge.from;
    return null;
  }
  function isEdgeBlocked(edge, clearedEdgeIds) {
    return Boolean(edge.crosswindCost && edge.crosswindCost > 0 && !clearedEdgeIds.has(edge.id));
  }
  function computeFrontier(level, settledDistances, clearedEdgeIds) {
    const entries = /* @__PURE__ */ new Map();
    for (const edge of level.edges) {
      if (isEdgeBlocked(edge, clearedEdgeIds)) continue;
      const fromSettled = settledDistances.has(edge.from);
      const toSettled = settledDistances.has(edge.to);
      if (fromSettled && !toSettled) {
        const candDist = (settledDistances.get(edge.from) ?? Infinity) + edge.weight;
        const existing = entries.get(edge.to);
        if (!existing || candDist < existing.distance) {
          entries.set(edge.to, {
            nodeId: edge.to,
            distance: candDist,
            parentNodeId: edge.from,
            parentEdgeId: edge.id
          });
        }
      } else if (toSettled && !fromSettled) {
        const candDist = (settledDistances.get(edge.to) ?? Infinity) + edge.weight;
        const existing = entries.get(edge.from);
        if (!existing || candDist < existing.distance) {
          entries.set(edge.from, {
            nodeId: edge.from,
            distance: candDist,
            parentNodeId: edge.to,
            parentEdgeId: edge.id
          });
        }
      }
    }
    let minDistance = Infinity;
    for (const entry of entries.values()) {
      if (entry.distance < minDistance) {
        minDistance = entry.distance;
      }
    }
    const optimalFrontierIds = /* @__PURE__ */ new Set();
    if (minDistance < Infinity) {
      for (const entry of entries.values()) {
        if (entry.distance === minDistance) {
          optimalFrontierIds.add(entry.nodeId);
        }
      }
    }
    return { entries, minDistance, optimalFrontierIds };
  }
  function reconstructShortestPath(parentNodeMap, startId, targetId) {
    const path = [];
    let cur = targetId;
    const guard = /* @__PURE__ */ new Set();
    while (cur && !guard.has(cur)) {
      guard.add(cur);
      path.push(cur);
      if (cur === startId) break;
      cur = parentNodeMap.get(cur);
    }
    path.reverse();
    return path;
  }
  function analyzeEuler(level) {
    const degrees = /* @__PURE__ */ new Map();
    for (const n of level.nodes) {
      degrees.set(n.id, 0);
    }
    for (const e of level.edges) {
      degrees.set(e.from, (degrees.get(e.from) ?? 0) + 1);
      degrees.set(e.to, (degrees.get(e.to) ?? 0) + 1);
    }
    const oddNodeIds = [];
    for (const n of level.nodes) {
      if ((degrees.get(n.id) ?? 0) % 2 === 1) {
        oddNodeIds.push(n.id);
      }
    }
    return {
      degrees,
      oddNodeIds,
      isPossible: oddNodeIds.length === 0 || oddNodeIds.length === 2,
      isCircuit: oddNodeIds.length === 0
    };
  }
  function getIncidentUncrossedEdges(level, nodeId, crossedEdgeIds) {
    return level.edges.filter(
      (e) => !crossedEdgeIds.has(e.id) && (e.from === nodeId || e.to === nodeId)
    );
  }

  // src/scenes/MapScene.ts
  var MapScene = class extends import_phaser.default.Scene {
    audio;
    hud;
    bgImage;
    ambientGfx;
    edgeGfx;
    nodeRingGfx;
    trailGfx;
    supplyDrone;
    inspectionDrone;
    nodeVisuals = /* @__PURE__ */ new Map();
    edgeVisuals = /* @__PURE__ */ new Map();
    popups = [];
    // Run state
    phase = "title";
    levelIndex = 0;
    score = 0;
    battery = 100;
    simTime = 0;
    // Phase 1: Dijkstra state
    settledDistances = /* @__PURE__ */ new Map();
    parentNodeMap = /* @__PURE__ */ new Map();
    parentEdgeMap = /* @__PURE__ */ new Map();
    clearedEdgeIds = /* @__PURE__ */ new Set();
    frontier = {
      entries: /* @__PURE__ */ new Map(),
      minDistance: Infinity,
      optimalFrontierIds: /* @__PURE__ */ new Set()
    };
    shortestPathNodeIds = [];
    shortestPathCost = 0;
    // Drone flight animation state (simulated cleanly in update/sim)
    flyPath = [];
    flySegmentIndex = 0;
    flySegmentProgress = 0;
    flyTrailPoints = [];
    flyCompleteDelay = 0;
    activeFlyType = "none";
    // Phase 2: Euler state
    eulerInfo;
    eulerCurrentNodeId = null;
    crossedEdgeIds = /* @__PURE__ */ new Set();
    eulerStepHistory = [];
    // Layout bounds
    playRect = { x: 80, y: 90, w: 1120, h: 520 };
    nodeScale = 0.25;
    droneScale = 0.22;
    constructor() {
      super("MapScene");
    }
    setServices(audio, hud) {
      this.audio = audio;
      this.hud = hud;
    }
    init() {
      this.simTime = 0;
      this.activeFlyType = "none";
      this.flyPath = [];
      this.flyTrailPoints = [];
      this.popups = [];
    }
    preload() {
      this.load.image("topo_map", "assets/backgrounds/topo_map.png");
      this.load.image("supply_drone", "assets/sprites/supply_drone.png");
      this.load.image("inspection_drone", "assets/sprites/inspection_drone.png");
      this.load.image("hub_pad", "assets/sprites/hub_pad.png");
      this.load.image("village_pad", "assets/sprites/village_pad.png");
    }
    create() {
      this.bgImage = this.add.image(0, 0, "topo_map").setOrigin(0.5, 0.5).setDepth(0);
      this.ambientGfx = this.add.graphics().setDepth(1);
      this.edgeGfx = this.add.graphics().setDepth(3);
      this.trailGfx = this.add.graphics().setDepth(4);
      this.nodeRingGfx = this.add.graphics().setDepth(5);
      this.supplyDrone = this.add.image(0, 0, "supply_drone").setOrigin(0.5, 0.5).setDepth(20).setVisible(false);
      this.inspectionDrone = this.add.image(0, 0, "inspection_drone").setOrigin(0.5, 0.5).setDepth(21).setVisible(false);
      this.loadLevelState(0, true);
      this.handleResize();
      this.scale.on("resize", this.handleResize, this);
      this.input.on("pointerdown", this.handlePointerDown, this);
      this.events.once(import_phaser.default.Scenes.Events.SHUTDOWN, () => {
        this.scale.off("resize", this.handleResize, this);
        this.input.off("pointerdown", this.handlePointerDown, this);
      });
      this.hud.setReady();
      this.hud.showTitle();
    }
    get currentLevel() {
      return LEVELS[this.levelIndex] ?? LEVELS[0];
    }
    toScreen(nx, ny) {
      return {
        x: this.playRect.x + nx * this.playRect.w,
        y: this.playRect.y + ny * this.playRect.h
      };
    }
    computeLayout() {
      const w = this.scale.width;
      const h = this.scale.height;
      const bgTex = this.textures.get("topo_map").getSourceImage();
      const bgW = bgTex ? bgTex.width : 2048;
      const bgH = bgTex ? bgTex.height : 1024;
      const coverScale = Math.max(w / bgW, h / bgH);
      this.bgImage.setPosition(w / 2, h / 2).setScale(coverScale);
      const compact = h < 480 || w < 860;
      const topPad = compact ? 76 : 76;
      const bottomPad = compact ? 72 : 96;
      const sidePad = compact ? 22 : 44;
      const availW = Math.max(240, w - sidePad * 2);
      const availH = Math.max(180, h - topPad - bottomPad);
      this.playRect = {
        x: sidePad,
        y: topPad,
        w: availW,
        h: availH
      };
      const minDim = Math.min(availW, availH);
      this.nodeScale = import_phaser.default.Math.Clamp(minDim / 2250, 0.17, 0.27);
      this.droneScale = import_phaser.default.Math.Clamp(minDim / 2450, 0.16, 0.25);
    }
    handleResize() {
      this.computeLayout();
      this.repositionEntities();
      this.redrawGraph();
    }
    startNewCampaign() {
      this.score = 0;
      this.audio.unlock();
      this.audio.playBgm("bgm", { loop: true, volume: 0.36 });
      this.audio.playSfx("select");
      this.hud.showGameplay();
      this.loadLevelState(0, false);
    }
    startLevel(index) {
      const clamped = import_phaser.default.Math.Clamp(index, 0, LEVELS.length - 1);
      this.hud.showGameplay();
      this.hud.hideModal();
      this.loadLevelState(clamped, false);
    }
    restartCurrentLevel() {
      this.audio.playSfx("select");
      this.hud.hideModal();
      this.hud.showGameplay();
      this.loadLevelState(this.levelIndex, false);
    }
    nextLevel() {
      this.audio.playSfx("select");
      if (this.levelIndex + 1 < LEVELS.length) {
        this.startLevel(this.levelIndex + 1);
      } else {
        this.startNewCampaign();
      }
    }
    clearGraphVisuals() {
      for (const nv of this.nodeVisuals.values()) {
        nv.container.destroy(true);
      }
      this.nodeVisuals.clear();
      for (const ev of this.edgeVisuals.values()) {
        ev.pillContainer.destroy(true);
      }
      this.edgeVisuals.clear();
      for (const p of this.popups) {
        p.text.destroy();
      }
      this.popups = [];
    }
    loadLevelState(index, isTitlePreview) {
      this.levelIndex = index;
      const level = this.currentLevel;
      this.phase = isTitlePreview ? "title" : "dijkstra";
      this.battery = level.startBattery;
      this.settledDistances.clear();
      this.parentNodeMap.clear();
      this.parentEdgeMap.clear();
      this.clearedEdgeIds.clear();
      this.shortestPathNodeIds = [];
      this.shortestPathCost = 0;
      this.activeFlyType = "none";
      this.flyPath = [];
      this.flyTrailPoints = [];
      this.flyCompleteDelay = 0;
      this.eulerInfo = analyzeEuler(level);
      this.eulerCurrentNodeId = null;
      this.crossedEdgeIds.clear();
      this.eulerStepHistory = [];
      const hub = level.nodes.find((n) => n.isHub) ?? level.nodes[0];
      this.settledDistances.set(hub.id, 0);
      this.frontier = computeFrontier(level, this.settledDistances, this.clearedEdgeIds);
      this.buildGraphVisuals(level);
      this.repositionEntities();
      const hubPos = this.toScreen(hub.x, hub.y);
      this.supplyDrone.setPosition(hubPos.x, hubPos.y).setRotation(0).setScale(this.droneScale).setVisible(true);
      this.inspectionDrone.setVisible(false);
      if (!isTitlePreview) {
        this.syncHud();
        this.hud.setPrompt(
          "PHASE 1: DIJKSTRA SHORTEST-PATH DISPATCH",
          "Tap the glowing frontier village with the LOWEST cumulative cost (d). Tap amber crosswind badges to clear blocked routes using battery.",
          "info"
        );
        this.hud.setActionBar("dijkstra");
      }
      this.redrawGraph();
    }
    buildGraphVisuals(level) {
      this.clearGraphVisuals();
      for (const edge of level.edges) {
        const container = this.add.container(0, 0).setDepth(8);
        const bg = this.add.graphics();
        const text = this.add.text(0, 0, String(edge.weight), {
          fontFamily: "SpaceMono, monospace",
          fontSize: "13px",
          color: "#e2f1f8",
          fontStyle: "bold"
        }).setOrigin(0.5, 0.5);
        container.add([bg, text]);
        this.edgeVisuals.set(edge.id, { def: edge, pillContainer: container, pillBg: bg, pillText: text });
      }
      for (const node of level.nodes) {
        const container = this.add.container(0, 0).setDepth(12);
        const padKey = node.isHub ? "hub_pad" : "village_pad";
        const padSprite = this.add.image(0, 0, padKey).setOrigin(0.5, 0.5);
        const letterText = this.add.text(0, 0, node.label, {
          fontFamily: "ChakraPetch, sans-serif",
          fontSize: "20px",
          color: "#ffffff",
          stroke: "#06101c",
          strokeThickness: 4
        }).setOrigin(0.5, 0.5);
        const nameText = this.add.text(0, 34, node.name.toUpperCase(), {
          fontFamily: "SpaceMono, monospace",
          fontSize: "11px",
          color: "#cfe8f5",
          backgroundColor: "rgba(7, 17, 28, 0.82)",
          padding: { x: 5, y: 2 }
        }).setOrigin(0.5, 0);
        const badgeBg = this.add.graphics();
        const badgeText = this.add.text(24, -24, "d=\u221E", {
          fontFamily: "SpaceMono, monospace",
          fontSize: "12px",
          color: "#ffffff",
          fontStyle: "bold"
        }).setOrigin(0.5, 0.5);
        const tagText = this.add.text(0, -39, node.isHub ? "HUB" : node.isTarget ? "TARGET" : "", {
          fontFamily: "ChakraPetch, sans-serif",
          fontSize: "11px",
          color: node.isTarget ? "#34d399" : "#22d3ee",
          backgroundColor: "rgba(7, 17, 28, 0.88)",
          padding: { x: 5, y: 1 }
        }).setOrigin(0.5, 0.5);
        tagText.setVisible(Boolean(node.isHub || node.isTarget));
        container.add([padSprite, letterText, nameText, badgeBg, badgeText, tagText]);
        this.nodeVisuals.set(node.id, {
          def: node,
          container,
          padSprite,
          letterText,
          nameText,
          badgeBg,
          badgeText,
          tagText
        });
      }
    }
    repositionEntities() {
      const level = this.currentLevel;
      const padRadius = 128 * this.nodeScale;
      for (const nv of this.nodeVisuals.values()) {
        const p = this.toScreen(nv.def.x, nv.def.y);
        nv.container.setPosition(p.x, p.y);
        nv.padSprite.setScale(this.nodeScale);
        nv.nameText.setPosition(0, padRadius + 6);
        nv.tagText.setPosition(0, -(padRadius + 12));
        nv.badgeText.setPosition(padRadius + 6, -(padRadius - 4));
      }
      for (const ev of this.edgeVisuals.values()) {
        const n1 = level.nodes.find((n) => n.id === ev.def.from);
        const n2 = level.nodes.find((n) => n.id === ev.def.to);
        const p1 = this.toScreen(n1.x, n1.y);
        const p2 = this.toScreen(n2.x, n2.y);
        ev.pillContainer.setPosition((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
      }
      this.supplyDrone.setScale(this.droneScale);
      this.inspectionDrone.setScale(this.droneScale);
      if (this.phase === "dijkstra" || this.phase === "title") {
        const hub = level.nodes.find((n) => n.isHub) ?? level.nodes[0];
        const hp = this.toScreen(hub.x, hub.y);
        this.supplyDrone.setPosition(hp.x, hp.y);
      } else if (this.phase === "euler_trace" && this.eulerCurrentNodeId && this.activeFlyType === "none") {
        const cur = level.nodes.find((n) => n.id === this.eulerCurrentNodeId);
        if (cur) {
          const cp = this.toScreen(cur.x, cur.y);
          this.inspectionDrone.setPosition(cp.x, cp.y);
        }
      }
    }
    handlePointerDown(pointer) {
      if (this.phase === "title" || this.phase === "level_complete" || this.phase === "signal_loss" || this.phase === "campaign_complete") {
        return;
      }
      this.audio.unlock();
      const px = pointer.x;
      const py = pointer.y;
      if (this.phase === "dijkstra") {
        const hitRadius = Math.max(36, 128 * this.nodeScale + 12);
        for (const nv of this.nodeVisuals.values()) {
          const p = this.toScreen(nv.def.x, nv.def.y);
          if (import_phaser.default.Math.Distance.Between(px, py, p.x, p.y) <= hitRadius) {
            this.onDijkstraNodeTap(nv.def);
            return;
          }
        }
        const level = this.currentLevel;
        for (const edge of level.edges) {
          if (!isEdgeBlocked(edge, this.clearedEdgeIds)) continue;
          const n1 = level.nodes.find((n) => n.id === edge.from);
          const n2 = level.nodes.find((n) => n.id === edge.to);
          const p1 = this.toScreen(n1.x, n1.y);
          const p2 = this.toScreen(n2.x, n2.y);
          const midX = (p1.x + p2.x) / 2;
          const midY = (p1.y + p2.y) / 2;
          const distMid = import_phaser.default.Math.Distance.Between(px, py, midX, midY);
          const distSeg = this.pointToSegmentDist(px, py, p1.x, p1.y, p2.x, p2.y);
          if (distMid <= 42 || distSeg <= 22) {
            this.onClearCrosswindTap(edge, midX, midY);
            return;
          }
        }
      } else if (this.phase === "euler_trace" && this.activeFlyType === "none") {
        const hitRadius = Math.max(36, 128 * this.nodeScale + 12);
        for (const nv of this.nodeVisuals.values()) {
          const p = this.toScreen(nv.def.x, nv.def.y);
          if (import_phaser.default.Math.Distance.Between(px, py, p.x, p.y) <= hitRadius) {
            this.onEulerNodeTap(nv.def);
            return;
          }
        }
        if (this.eulerCurrentNodeId) {
          const level = this.currentLevel;
          const incident = getIncidentUncrossedEdges(level, this.eulerCurrentNodeId, this.crossedEdgeIds);
          for (const edge of incident) {
            const n1 = level.nodes.find((n) => n.id === edge.from);
            const n2 = level.nodes.find((n) => n.id === edge.to);
            const p1 = this.toScreen(n1.x, n1.y);
            const p2 = this.toScreen(n2.x, n2.y);
            if (this.pointToSegmentDist(px, py, p1.x, p1.y, p2.x, p2.y) <= 24) {
              const otherId = getEdgeOtherNode(edge, this.eulerCurrentNodeId);
              if (otherId) {
                const targetNode = level.nodes.find((n) => n.id === otherId);
                if (targetNode) this.onEulerNodeTap(targetNode);
              }
              return;
            }
          }
        }
      }
    }
    pointToSegmentDist(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) return Math.hypot(px - x1, py - y1);
      const t = import_phaser.default.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }
    onClearCrosswindTap(edge, mx, my) {
      const cost = edge.crosswindCost ?? 0;
      this.battery -= cost;
      this.clearedEdgeIds.add(edge.id);
      this.audio.playSfx("wind_clear");
      this.spawnPopup(mx, my - 12, `-${cost}% BATTERY`, "#f59e0b");
      if (this.battery <= 0) {
        this.battery = 0;
        this.triggerSignalLoss("Battery depleted while clearing crosswinds! Drone telemetry lost.");
        return;
      }
      this.frontier = computeFrontier(this.currentLevel, this.settledDistances, this.clearedEdgeIds);
      this.syncHud();
      this.hud.setPrompt(
        "CROSSWIND CLEARED",
        `Route ${edge.from}\u2013${edge.to} (cost ${edge.weight}) is now open! Frontier distances updated.`,
        "success"
      );
      this.redrawGraph();
    }
    onDijkstraNodeTap(node) {
      if (this.settledDistances.has(node.id)) {
        this.audio.playSfx("select");
        this.hud.setPrompt(
          "ALREADY SETTLED",
          `Village ${node.label} (${node.name}) is already settled at shortest distance d=${this.settledDistances.get(node.id)}.`,
          "info"
        );
        return;
      }
      const entry = this.frontier.entries.get(node.id);
      if (!entry) {
        this.audio.playSfx("error");
        this.hud.setPrompt(
          "UNREACHABLE VILLAGE",
          `Village ${node.label} is not yet adjacent to a settled node via an open route. Expand closer frontier nodes or clear a crosswind first.`,
          "warn"
        );
        return;
      }
      if (!this.frontier.optimalFrontierIds.has(node.id)) {
        this.audio.playSfx("error");
        this.battery = Math.max(0, this.battery - 10);
        const bestIds = Array.from(this.frontier.optimalFrontierIds).join(" or ");
        const p2 = this.toScreen(node.x, node.y);
        this.spawnPopup(p2.x, p2.y - 26, "-10% SCAN", "#f43f5e");
        this.cameras.main.shake(140, 4e-3);
        if (this.battery <= 0) {
          this.triggerSignalLoss("Battery depleted from repeated suboptimal route scans!");
          return;
        }
        this.syncHud();
        this.hud.setPrompt(
          "SUBOPTIMAL FRONTIER CHOICE (-10% BATTERY)",
          `Village ${node.label} has cumulative cost d=${entry.distance}, but frontier node ${bestIds} is lower (d=${this.frontier.minDistance}). Dijkstra always settles the lowest-cost frontier node!`,
          "error"
        );
        return;
      }
      this.settledDistances.set(node.id, entry.distance);
      this.parentNodeMap.set(node.id, entry.parentNodeId);
      this.parentEdgeMap.set(node.id, entry.parentEdgeId);
      this.score += 50;
      this.audio.playSfx("relax");
      const p = this.toScreen(node.x, node.y);
      this.spawnPopup(p.x, p.y - 28, `SETTLED d=${entry.distance}`, "#34d399");
      if (node.isTarget) {
        const hub = this.currentLevel.nodes.find((n) => n.isHub) ?? this.currentLevel.nodes[0];
        this.shortestPathNodeIds = reconstructShortestPath(this.parentNodeMap, hub.id, node.id);
        this.shortestPathCost = entry.distance;
        this.score += 150;
        this.beginDijkstraFlight();
        return;
      }
      this.frontier = computeFrontier(this.currentLevel, this.settledDistances, this.clearedEdgeIds);
      this.syncHud();
      if (this.frontier.entries.size === 0) {
        this.hud.setPrompt(
          "FRONTIER BLOCKED BY CROSSWINDS",
          "All remaining routes are blocked by amber crosswinds! Tap a crosswind badge to clear it with battery.",
          "warn"
        );
      } else {
        const nextBest = Array.from(this.frontier.optimalFrontierIds).join("/");
        this.hud.setPrompt(
          `SETTLED ${node.label} (d=${entry.distance})`,
          `Neighbors relaxed! Pick the next lowest-cost frontier village (lowest d=${this.frontier.minDistance}, e.g. ${nextBest}).`,
          "success"
        );
      }
      this.redrawGraph();
    }
    beginDijkstraFlight() {
      this.phase = "dijkstra_fly";
      this.activeFlyType = "dijkstra";
      this.flyPath = this.shortestPathNodeIds.map((id) => {
        const n = this.currentLevel.nodes.find((nd) => nd.id === id);
        return this.toScreen(n.x, n.y);
      });
      this.flySegmentIndex = 0;
      this.flySegmentProgress = 0;
      this.flyTrailPoints = this.flyPath.length > 0 ? [{ ...this.flyPath[0] }] : [];
      this.flyCompleteDelay = 0;
      this.audio.playSfx("drone_fly");
      this.syncHud();
      this.hud.setPrompt(
        "SHORTEST PATH LOCKED \u2014 DISPATCHING SUPPLY DRONE",
        `Optimal route ${this.shortestPathNodeIds.join(" \u2192 ")} (total wind cost: ${this.shortestPathCost}). Preparing Phase 2 Euler inspection...`,
        "success"
      );
      this.redrawGraph();
    }
    enterEulerCheckPhase() {
      this.phase = "euler_check";
      this.activeFlyType = "none";
      this.flyTrailPoints = [];
      this.supplyDrone.setVisible(false);
      this.inspectionDrone.setVisible(false);
      this.audio.playSfx("phase_clear");
      this.syncHud();
      this.hud.setActionBar("euler_check");
      this.hud.setPrompt(
        "PHASE 2: EULER BRIDGE INSPECTION CHECK",
        "Inspect the DEG badges on every village. Count ODD-degree vertices (amber). Can the inspection drone cross every bridge exactly once? (0 or 2 odd = Possible; >2 odd = Impossible)",
        "warn"
      );
      this.redrawGraph();
    }
    submitEulerVerdict(claimedPossible) {
      if (this.phase !== "euler_check") return;
      const oddCount = this.eulerInfo.oddNodeIds.length;
      const oddList = this.eulerInfo.oddNodeIds.join(", ");
      if (claimedPossible !== this.eulerInfo.isPossible) {
        this.audio.playSfx("error");
        this.battery = Math.max(0, this.battery - 15);
        this.cameras.main.shake(160, 5e-3);
        if (this.battery <= 0) {
          this.triggerSignalLoss("Battery depleted from failed Euler network diagnostics!");
          return;
        }
        this.syncHud();
        const reason = this.eulerInfo.isPossible ? `Check the amber badges again: there are ${oddCount} odd-degree vertices (${oddList || "none"}). 0 or 2 odd vertices means an Euler tour IS possible!` : `Check the amber badges again: there are ${oddCount} odd-degree vertices (${oddList}). More than 2 odd vertices makes a one-stroke Euler tour IMPOSSIBLE!`;
        this.hud.setPrompt("INCORRECT EULER PROOF (-15% BATTERY)", reason, "error");
        return;
      }
      this.score += 200;
      this.audio.playSfx("phase_clear");
      if (!this.eulerInfo.isPossible) {
        this.completeLevel(
          `Proven IMPOSSIBLE: ${oddCount} odd-degree vertices (${oddList}) prevent a one-stroke Euler tour.`
        );
        return;
      }
      this.phase = "euler_trace";
      this.eulerCurrentNodeId = null;
      this.crossedEdgeIds.clear();
      this.eulerStepHistory = [];
      this.syncHud();
      this.hud.setActionBar("euler_trace", 0, this.currentLevel.edges.length);
      if (this.eulerInfo.isCircuit) {
        this.hud.setPrompt(
          "EULER CIRCUIT CONFIRMED (0 ODD VERTICES)",
          "Tap ANY village to launch the inspection drone, then cross every bridge exactly once!",
          "success"
        );
      } else {
        this.hud.setPrompt(
          `EULER PATH CONFIRMED (2 ODD VERTICES: ${oddList})`,
          `Tap an ODD-degree village (${oddList}) to launch the inspection drone, then cross every bridge once!`,
          "success"
        );
      }
      this.redrawGraph();
    }
    onEulerNodeTap(node) {
      const level = this.currentLevel;
      if (!this.eulerCurrentNodeId) {
        if (!this.eulerInfo.isCircuit && !this.eulerInfo.oddNodeIds.includes(node.id)) {
          this.audio.playSfx("error");
          this.hud.setPrompt(
            "START AT AN ODD-DEGREE VERTEX",
            `This island has 2 odd-degree vertices (${this.eulerInfo.oddNodeIds.join(" & ")}). An Euler path MUST start at one of them!`,
            "warn"
          );
          return;
        }
        this.eulerCurrentNodeId = node.id;
        const p = this.toScreen(node.x, node.y);
        this.inspectionDrone.setPosition(p.x, p.y).setRotation(0).setScale(this.droneScale).setVisible(true);
        this.audio.playSfx("select");
        this.spawnPopup(p.x, p.y - 28, "LAUNCHED", "#f59e0b");
        this.hud.setPrompt(
          `INSPECTION DRONE AT ${node.label} (${node.name})`,
          "Tap a glowing amber bridge or connected village to cross it. Cross every bridge exactly once!",
          "info"
        );
        this.redrawGraph();
        return;
      }
      if (node.id === this.eulerCurrentNodeId) return;
      const edge = level.edges.find(
        (e) => !this.crossedEdgeIds.has(e.id) && (e.from === this.eulerCurrentNodeId && e.to === node.id || e.to === this.eulerCurrentNodeId && e.from === node.id)
      );
      if (!edge) {
        this.audio.playSfx("error");
        this.hud.setPrompt(
          "NO AVAILABLE BRIDGE",
          `There is no uncrossed bridge directly from ${this.eulerCurrentNodeId} to ${node.label}. Follow the pulsing amber bridges!`,
          "warn"
        );
        return;
      }
      const fromNode = level.nodes.find((n) => n.id === this.eulerCurrentNodeId);
      this.crossedEdgeIds.add(edge.id);
      this.eulerStepHistory.push({ edgeId: edge.id, fromNode: fromNode.id });
      this.eulerCurrentNodeId = node.id;
      this.score += 40;
      this.audio.playSfx("bridge_cross");
      this.activeFlyType = "euler";
      this.flyPath = [this.toScreen(fromNode.x, fromNode.y), this.toScreen(node.x, node.y)];
      this.flySegmentIndex = 0;
      this.flySegmentProgress = 0;
      this.flyCompleteDelay = 0;
      this.syncHud();
      this.hud.setActionBar("euler_trace", this.crossedEdgeIds.size, level.edges.length);
      this.redrawGraph();
    }
    resetEulerTour() {
      if (this.phase !== "euler_trace") return;
      this.audio.playSfx("select");
      this.eulerCurrentNodeId = null;
      this.crossedEdgeIds.clear();
      this.eulerStepHistory = [];
      this.activeFlyType = "none";
      this.inspectionDrone.setVisible(false);
      this.syncHud();
      this.hud.setActionBar("euler_trace", 0, this.currentLevel.edges.length);
      this.hud.setPrompt(
        "TOUR RESET",
        this.eulerInfo.isCircuit ? "Tap any village to relaunch the inspection drone." : `Tap an odd-degree village (${this.eulerInfo.oddNodeIds.join(" or ")}) to relaunch the inspection drone.`,
        "info"
      );
      this.redrawGraph();
    }
    triggerSignalLoss(reason) {
      this.phase = "signal_loss";
      this.activeFlyType = "none";
      this.audio.playSfx("signal_loss");
      this.cameras.main.shake(260, 8e-3);
      this.syncHud();
      this.hud.showModal({
        eyebrow: "CRITICAL FAILURE \u2014 0% BATTERY",
        title: "SIGNAL LOSS",
        body: `${reason} Full network restart required for ${this.currentLevel.name}.`,
        tone: "danger",
        stats: [
          { label: "ISLAND", value: `${this.levelIndex + 1}/${LEVELS.length}` },
          { label: "BATTERY", value: "0%" },
          { label: "SCORE", value: String(this.score) }
        ],
        primaryLabel: "RESTART NETWORK",
        primaryStyle: "danger",
        onPrimary: () => this.restartCurrentLevel()
      });
    }
    completeLevel(eulerSummary) {
      const batteryBonus = Math.round(this.battery * 3);
      this.score += batteryBonus;
      this.audio.playSfx("phase_clear");
      const isLast = this.levelIndex + 1 >= LEVELS.length;
      this.phase = isLast ? "campaign_complete" : "level_complete";
      this.syncHud();
      this.hud.showModal({
        eyebrow: isLast ? "ALL ARCHIPELAGO NETWORKS VERIFIED" : `ISLAND ${this.levelIndex + 1} COMPLETE`,
        title: isLast ? "CAMPAIGN COMPLETE!" : `${this.currentLevel.name} CLEARED`,
        body: `Shortest-path delivery completed (cost ${this.shortestPathCost}). ${eulerSummary}`,
        tone: "success",
        stats: [
          { label: "SHORTEST COST", value: String(this.shortestPathCost) },
          { label: "BATTERY LEFT", value: `${Math.round(this.battery)}%` },
          { label: "TOTAL SCORE", value: String(this.score) }
        ],
        primaryLabel: isLast ? "PLAY AGAIN" : "NEXT ISLAND",
        primaryStyle: "primary",
        onPrimary: () => this.nextLevel(),
        secondaryLabel: "REPLAY ISLAND",
        onSecondary: () => this.restartCurrentLevel()
      });
    }
    spawnPopup(x, y, label, color) {
      const text = this.add.text(x, y, label, {
        fontFamily: "ChakraPetch, sans-serif",
        fontSize: "14px",
        color,
        stroke: "#06101c",
        strokeThickness: 4
      }).setOrigin(0.5, 0.5).setDepth(30);
      this.popups.push({ text, elapsed: 0, duration: 0.95, startY: y });
    }
    syncHud() {
      const level = this.currentLevel;
      let metricLabel = "LOWEST FRONTIER";
      let metricValue = this.frontier.minDistance < Infinity ? `d=${this.frontier.minDistance}` : "BLOCKED";
      if (this.phase === "dijkstra_fly") {
        metricLabel = "SHORTEST COST";
        metricValue = String(this.shortestPathCost);
      } else if (this.phase === "euler_check") {
        metricLabel = "BRIDGES";
        metricValue = String(level.edges.length);
      } else if (this.phase === "euler_trace") {
        metricLabel = "CROSSED";
        metricValue = `${this.crossedEdgeIds.size}/${level.edges.length}`;
      }
      this.hud.updateHeader({
        levelIndex: this.levelIndex,
        totalLevels: LEVELS.length,
        levelName: level.name,
        phase: this.phase,
        battery: this.battery,
        metricLabel,
        metricValue,
        score: this.score
      });
    }
    redrawGraph() {
      const level = this.currentLevel;
      const isEuler = this.phase === "euler_check" || this.phase === "euler_trace";
      const pulse = 0.5 + 0.5 * Math.sin(this.simTime * 4.5);
      this.edgeGfx.clear();
      this.nodeRingGfx.clear();
      for (const edge of level.edges) {
        const n1 = level.nodes.find((n) => n.id === edge.from);
        const n2 = level.nodes.find((n) => n.id === edge.to);
        const p1 = this.toScreen(n1.x, n1.y);
        const p2 = this.toScreen(n2.x, n2.y);
        const ev = this.edgeVisuals.get(edge.id);
        const blocked = !isEuler && isEdgeBlocked(edge, this.clearedEdgeIds);
        let lineColor = 2776954;
        let glowColor = 1461859;
        let lineWidth = 3.5;
        let glowAlpha = 0.25;
        if (!isEuler) {
          const isSettledTree = this.parentEdgeMap.get(edge.from) === edge.id || this.parentEdgeMap.get(edge.to) === edge.id;
          const isShortest = this.shortestPathNodeIds.length > 1 && this.isEdgeInPath(edge, this.shortestPathNodeIds);
          const isFrontierEdge = !blocked && (this.settledDistances.has(edge.from) && this.frontier.entries.has(edge.to) || this.settledDistances.has(edge.to) && this.frontier.entries.has(edge.from));
          if (blocked) {
            lineColor = 16007006;
            glowColor = 16096779;
            lineWidth = 3;
            glowAlpha = 0.28 + 0.16 * pulse;
          } else if (isShortest) {
            lineColor = 3462041;
            glowColor = 2282478;
            lineWidth = 5;
            glowAlpha = 0.5;
          } else if (isSettledTree) {
            lineColor = 2282478;
            glowColor = 2282478;
            lineWidth = 4;
            glowAlpha = 0.35;
          } else if (isFrontierEdge) {
            lineColor = 3718648;
            glowColor = 2282478;
            lineWidth = 3.5;
            glowAlpha = 0.25 + 0.2 * pulse;
          }
        } else {
          const isCrossed = this.crossedEdgeIds.has(edge.id);
          const isNextValid = this.phase === "euler_trace" && !isCrossed && this.eulerCurrentNodeId !== null && (edge.from === this.eulerCurrentNodeId || edge.to === this.eulerCurrentNodeId);
          if (isCrossed) {
            lineColor = 3462041;
            glowColor = 1096065;
            lineWidth = 5;
            glowAlpha = 0.45;
          } else if (isNextValid) {
            lineColor = 16498468;
            glowColor = 16096779;
            lineWidth = 4.5;
            glowAlpha = 0.32 + 0.25 * pulse;
          } else {
            lineColor = 3718648;
            glowColor = 165063;
            lineWidth = 3.2;
            glowAlpha = 0.2;
          }
        }
        this.edgeGfx.lineStyle(lineWidth + 7, glowColor, glowAlpha);
        this.edgeGfx.lineBetween(p1.x, p1.y, p2.x, p2.y);
        if (blocked) {
          this.drawDashedLine(this.edgeGfx, p1.x, p1.y, p2.x, p2.y, 10, 8, lineColor, lineWidth);
          this.drawCrosswindStreaks(this.edgeGfx, p1.x, p1.y, p2.x, p2.y);
        } else {
          this.edgeGfx.lineStyle(lineWidth, lineColor, 0.95);
          this.edgeGfx.lineBetween(p1.x, p1.y, p2.x, p2.y);
        }
        const isCompact = this.scale.height < 480 || this.scale.width < 860;
        ev.pillContainer.setScale(isCompact ? 0.84 : 1);
        ev.pillBg.clear();
        if (!isEuler) {
          ev.pillContainer.setVisible(true);
          if (blocked) {
            ev.pillText.setText(isCompact ? `-${edge.crosswindCost}%|w:${edge.weight}` : `WIND -${edge.crosswindCost}% | w:${edge.weight}`);
            ev.pillText.setColor("#fef08a");
            const pw = Math.max(isCompact ? 82 : 118, ev.pillText.width + 14);
            ev.pillBg.fillStyle(4526621, 0.94);
            ev.pillBg.lineStyle(1.8, 16096779, 0.9);
            ev.pillBg.fillRoundedRect(-pw / 2, -13, pw, 26, 7);
            ev.pillBg.strokeRoundedRect(-pw / 2, -13, pw, 26, 7);
          } else {
            ev.pillText.setText(String(edge.weight));
            ev.pillText.setColor("#e2f1f8");
            ev.pillBg.fillStyle(662574, 0.94);
            ev.pillBg.lineStyle(1.5, lineColor, 0.9);
            ev.pillBg.fillRoundedRect(-15, -12, 30, 24, 6);
            ev.pillBg.strokeRoundedRect(-15, -12, 30, 24, 6);
          }
        } else {
          const isCrossed = this.crossedEdgeIds.has(edge.id);
          ev.pillContainer.setVisible(isCrossed);
          if (isCrossed) {
            ev.pillText.setText("\u2713");
            ev.pillText.setColor("#34d399");
            ev.pillBg.fillStyle(403742, 0.95);
            ev.pillBg.lineStyle(1.5, 3462041, 0.9);
            ev.pillBg.fillRoundedRect(-12, -11, 24, 22, 6);
            ev.pillBg.strokeRoundedRect(-12, -11, 24, 22, 6);
          }
        }
      }
      const padRadius = 128 * this.nodeScale;
      for (const nv of this.nodeVisuals.values()) {
        const p = this.toScreen(nv.def.x, nv.def.y);
        nv.badgeBg.clear();
        if (!isEuler) {
          const settled = this.settledDistances.has(nv.def.id);
          const front = this.frontier.entries.get(nv.def.id);
          if (settled) {
            this.nodeRingGfx.lineStyle(3, 2282478, 0.9);
            this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 4);
          } else if (front) {
            this.nodeRingGfx.lineStyle(3.5, 16498468, 0.55 + 0.45 * pulse);
            this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 5 + pulse * 4);
          }
          if (nv.def.isTarget) {
            this.nodeRingGfx.lineStyle(2.5, 3462041, 0.55 + 0.4 * pulse);
            this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 11 + pulse * 3);
          }
          const dText = settled ? `d=${this.settledDistances.get(nv.def.id)}` : front ? `d=${front.distance}` : "d=\u221E";
          nv.badgeText.setText(dText);
          nv.badgeText.setColor(settled ? "#67e8f9" : front ? "#fde68a" : "#7a9ab0");
          const bx = nv.badgeText.x;
          const by = nv.badgeText.y;
          const bw = Math.max(42, nv.badgeText.width + 12);
          nv.badgeBg.fillStyle(settled ? 731708 : front ? 3351047 : 726564, 0.94);
          nv.badgeBg.lineStyle(1.5, settled ? 2282478 : front ? 16096779 : 3822954, 0.9);
          nv.badgeBg.fillRoundedRect(bx - bw / 2, by - 11, bw, 22, 6);
          nv.badgeBg.strokeRoundedRect(bx - bw / 2, by - 11, bw, 22, 6);
        } else {
          const deg = this.eulerInfo.degrees.get(nv.def.id) ?? 0;
          const isOdd = deg % 2 === 1;
          const isCurrent = this.eulerCurrentNodeId === nv.def.id;
          if (isCurrent) {
            this.nodeRingGfx.lineStyle(4, 16498468, 0.95);
            this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 7);
          } else if (isOdd) {
            this.nodeRingGfx.lineStyle(3, 16096779, 0.55 + 0.35 * pulse);
            this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 4 + pulse * 2);
          } else {
            this.nodeRingGfx.lineStyle(2, 2282478, 0.55);
            this.nodeRingGfx.strokeCircle(p.x, p.y, padRadius + 3);
          }
          nv.badgeText.setText(`DEG ${deg}`);
          nv.badgeText.setColor(isOdd ? "#fde68a" : "#67e8f9");
          const bx = nv.badgeText.x;
          const by = nv.badgeText.y;
          const bw = Math.max(54, nv.badgeText.width + 12);
          nv.badgeBg.fillStyle(isOdd ? 4006406 : 599094, 0.96);
          nv.badgeBg.lineStyle(1.8, isOdd ? 16096779 : 2282478, 0.95);
          nv.badgeBg.fillRoundedRect(bx - bw / 2, by - 11, bw, 22, 6);
          nv.badgeBg.strokeRoundedRect(bx - bw / 2, by - 11, bw, 22, 6);
        }
      }
      this.trailGfx.clear();
      if (this.flyTrailPoints.length >= 2) {
        this.trailGfx.lineStyle(4, 3462041, 0.8);
        this.trailGfx.beginPath();
        this.trailGfx.moveTo(this.flyTrailPoints[0].x, this.flyTrailPoints[0].y);
        for (let i = 1; i < this.flyTrailPoints.length; i++) {
          this.trailGfx.lineTo(this.flyTrailPoints[i].x, this.flyTrailPoints[i].y);
        }
        this.trailGfx.strokePath();
      }
    }
    drawDashedLine(gfx, x1, y1, x2, y2, dashLen, gapLen, color, width) {
      const dist = Math.hypot(x2 - x1, y2 - y1);
      if (dist <= 1) return;
      const dx = (x2 - x1) / dist;
      const dy = (y2 - y1) / dist;
      gfx.lineStyle(width, color, 0.9);
      for (let d = 0; d < dist; d += dashLen + gapLen) {
        const end = Math.min(dist, d + dashLen);
        gfx.lineBetween(x1 + dx * d, y1 + dy * d, x1 + dx * end, y1 + dy * end);
      }
    }
    drawCrosswindStreaks(gfx, x1, y1, x2, y2) {
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      const angle = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const tx = Math.cos(angle - Math.PI / 2);
      const ty = Math.sin(angle - Math.PI / 2);
      gfx.lineStyle(2, 16498468, 0.72);
      for (let i = -1; i <= 1; i++) {
        const drift = (this.simTime * 42 + (i + 2) * 14) % 36 - 18;
        const ox = mx + tx * (i * 18) + cos * drift;
        const oy = my + ty * (i * 18) + sin * drift;
        gfx.lineBetween(ox - cos * 9, oy - sin * 9, ox + cos * 9, oy + sin * 9);
      }
    }
    isEdgeInPath(edge, path) {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i];
        const b = path[i + 1];
        if (edge.from === a && edge.to === b || edge.from === b && edge.to === a) {
          return true;
        }
      }
      return false;
    }
    update(_time, delta) {
      const dt = Math.min(delta / 1e3, 0.1);
      this.stepSimulation(dt);
    }
    stepSimulation(dt) {
      this.simTime += dt;
      this.ambientGfx.clear();
      const cx = this.scale.width / 2;
      const cy = this.scale.height / 2;
      const maxR = Math.max(this.scale.width, this.scale.height) * 0.55;
      const r = this.simTime * 75 % maxR;
      const alpha = Math.max(0, 0.12 * (1 - r / maxR));
      this.ambientGfx.lineStyle(1.5, 2282478, alpha);
      this.ambientGfx.strokeCircle(cx, cy, r);
      if (this.activeFlyType === "none") {
        if (this.supplyDrone.visible) {
          this.supplyDrone.setScale(this.droneScale * (1 + 0.04 * Math.sin(this.simTime * 3.8)));
        }
        if (this.inspectionDrone.visible) {
          this.inspectionDrone.setScale(this.droneScale * (1 + 0.04 * Math.sin(this.simTime * 4.2)));
        }
      } else {
        this.stepDroneFlight(dt);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.elapsed += dt;
        const t = p.elapsed / p.duration;
        if (t >= 1) {
          p.text.destroy();
          this.popups.splice(i, 1);
        } else {
          p.text.y = p.startY - t * 28;
          p.text.setAlpha(1 - t * t);
        }
      }
      this.redrawGraph();
    }
    stepDroneFlight(dt) {
      const drone = this.activeFlyType === "dijkstra" ? this.supplyDrone : this.inspectionDrone;
      if (this.flySegmentIndex < this.flyPath.length - 1) {
        const from = this.flyPath[this.flySegmentIndex];
        const to = this.flyPath[this.flySegmentIndex + 1];
        const speed = this.activeFlyType === "dijkstra" ? 2.6 : 4.2;
        this.flySegmentProgress += dt * speed;
        const t = Math.min(1, this.flySegmentProgress);
        const x = import_phaser.default.Math.Linear(from.x, to.x, t);
        const y = import_phaser.default.Math.Linear(from.y, to.y, t);
        const angle = Math.atan2(to.y - from.y, to.x - from.x) + Math.PI / 2;
        drone.setPosition(x, y).setRotation(angle);
        if (this.activeFlyType === "dijkstra") {
          this.flyTrailPoints.push({ x, y });
        }
        if (this.flySegmentProgress >= 1) {
          this.flySegmentProgress = 0;
          this.flySegmentIndex++;
        }
      } else {
        this.flyCompleteDelay += dt;
        if (this.activeFlyType === "dijkstra" && this.flyCompleteDelay >= 0.45) {
          this.enterEulerCheckPhase();
        } else if (this.activeFlyType === "euler" && this.flyCompleteDelay >= 0.05) {
          this.activeFlyType = "none";
          this.checkEulerTourProgress();
        }
      }
    }
    checkEulerTourProgress() {
      const level = this.currentLevel;
      if (this.crossedEdgeIds.size === level.edges.length) {
        this.completeLevel(
          `One-stroke Euler ${this.eulerInfo.isCircuit ? "circuit" : "path"} flown across all ${level.edges.length} bridges!`
        );
        return;
      }
      if (this.eulerCurrentNodeId) {
        const remaining = getIncidentUncrossedEdges(level, this.eulerCurrentNodeId, this.crossedEdgeIds);
        if (remaining.length === 0) {
          this.audio.playSfx("error");
          this.hud.setPrompt(
            "DEAD END REACHED",
            `No uncrossed bridges leave ${this.eulerCurrentNodeId}, with ${level.edges.length - this.crossedEdgeIds.size} bridges still uninspected. Tap RESET TOUR to try another one-stroke route!`,
            "warn"
          );
        } else {
          this.hud.setPrompt(
            `BRIDGES INSPECTED: ${this.crossedEdgeIds.size}/${level.edges.length}`,
            `Drone at ${this.eulerCurrentNodeId}. Tap a glowing amber bridge or connected village to continue.`,
            "info"
          );
        }
      }
    }
    getStateSnapshot() {
      const level = this.currentLevel;
      const screen = this.phase === "title" ? "title" : this.phase === "signal_loss" || this.phase === "campaign_complete" ? "gameover" : "playing";
      const activeDrone = this.inspectionDrone.visible ? this.inspectionDrone : this.supplyDrone;
      const currentNode = this.eulerCurrentNodeId ?? this.shortestPathNodeIds[this.shortestPathNodeIds.length - 1] ?? level.nodes[0].id;
      return {
        screen,
        phase: this.phase,
        levelIndex: this.levelIndex,
        levelName: level.name,
        score: this.score,
        battery: Math.round(this.battery),
        lives: this.battery > 0 ? 1 : 0,
        settledCount: this.settledDistances.size,
        totalNodes: level.nodes.length,
        crossedCount: this.crossedEdgeIds.size,
        totalEdges: level.edges.length,
        oddDegreeCount: this.eulerInfo ? this.eulerInfo.oddNodeIds.length : 0,
        player: {
          x: Math.round(activeDrone.x),
          y: Math.round(activeDrone.y),
          nodeId: currentNode
        }
      };
    }
  };

  // src/ui.ts
  var HudController = class {
    hudLayer;
    titleOverlay;
    modalOverlay;
    modalCard;
    modalEyebrow;
    modalTitle;
    modalBody;
    modalStats;
    modalActions;
    islandNumEl;
    islandNameEl;
    phaseBadgeEl;
    batteryFillEl;
    batteryTextEl;
    metricLabelEl;
    metricValueEl;
    scoreValueEl;
    promptBoxEl;
    promptTitleEl;
    promptTextEl;
    actionBarEl;
    btnStart;
    btnRestart;
    btnMute;
    callbacks;
    isReady = false;
    constructor(callbacks) {
      this.callbacks = callbacks;
      this.hudLayer = this.mustEl("hud-layer");
      this.titleOverlay = this.mustEl("title-overlay");
      this.modalOverlay = this.mustEl("modal-overlay");
      this.modalCard = this.mustEl("modal-card");
      this.modalEyebrow = this.mustEl("modal-eyebrow");
      this.modalTitle = this.mustEl("modal-title");
      this.modalBody = this.mustEl("modal-body");
      this.modalStats = this.mustEl("modal-stats");
      this.modalActions = this.mustEl("modal-actions");
      this.islandNumEl = this.mustEl("hud-island-num");
      this.islandNameEl = this.mustEl("hud-island-name");
      this.phaseBadgeEl = this.mustEl("hud-phase-badge");
      this.batteryFillEl = this.mustEl("hud-battery-fill");
      this.batteryTextEl = this.mustEl("hud-battery-text");
      this.metricLabelEl = this.mustEl("hud-metric-label");
      this.metricValueEl = this.mustEl("hud-metric-value");
      this.scoreValueEl = this.mustEl("hud-score-value");
      this.promptBoxEl = this.mustEl("prompt-box");
      this.promptTitleEl = this.mustEl("prompt-title");
      this.promptTextEl = this.mustEl("prompt-text");
      this.actionBarEl = this.mustEl("action-bar");
      this.btnStart = this.mustEl("btn-start");
      this.btnRestart = this.mustEl("btn-restart");
      this.btnMute = this.mustEl("btn-mute");
      this.btnStart.addEventListener("click", () => {
        if (!this.isReady) return;
        this.callbacks.onStart();
      });
      this.btnRestart.addEventListener("click", () => {
        this.callbacks.onRestart();
      });
      this.btnMute.addEventListener("click", () => {
        this.callbacks.onToggleMute();
      });
      window.addEventListener("keydown", this.handleKeyDown);
    }
    mustEl(id) {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing HUD element #${id}`);
      return el;
    }
    handleKeyDown = (e) => {
      if (e.key === "r" || e.key === "R") {
        if (this.titleOverlay.classList.contains("hud-hidden")) {
          this.callbacks.onRestart();
        }
      } else if (e.key === "m" || e.key === "M") {
        this.callbacks.onToggleMute();
      } else if (e.key === "Enter" || e.key === " ") {
        if (!this.titleOverlay.classList.contains("hud-hidden") && this.isReady) {
          e.preventDefault();
          this.callbacks.onStart();
        }
      }
    };
    setReady() {
      this.isReady = true;
      this.btnStart.disabled = false;
      this.btnStart.textContent = "START DISPATCH";
    }
    setMuted(muted) {
      this.btnMute.textContent = muted ? "SFX OFF" : "SFX ON";
    }
    showTitle() {
      this.titleOverlay.classList.remove("hud-hidden");
      this.hudLayer.classList.add("hud-hidden");
      this.modalOverlay.classList.add("hud-hidden");
    }
    showGameplay() {
      this.titleOverlay.classList.add("hud-hidden");
      this.hudLayer.classList.remove("hud-hidden");
      this.modalOverlay.classList.add("hud-hidden");
    }
    updateHeader(opts) {
      this.islandNumEl.textContent = `ISLAND ${opts.levelIndex + 1}/${opts.totalLevels}`;
      this.islandNameEl.textContent = opts.levelName;
      const isEuler = opts.phase === "euler_check" || opts.phase === "euler_trace";
      this.phaseBadgeEl.textContent = isEuler ? "PHASE 2: EULER TOUR" : "PHASE 1: DIJKSTRA ROUTE";
      this.phaseBadgeEl.classList.toggle("euler", isEuler);
      const clamped = Math.max(0, Math.min(100, Math.round(opts.battery)));
      this.batteryFillEl.style.width = `${clamped}%`;
      this.batteryFillEl.classList.toggle("warn", clamped <= 45 && clamped > 20);
      this.batteryFillEl.classList.toggle("critical", clamped <= 20);
      this.batteryTextEl.textContent = `${clamped}%`;
      this.metricLabelEl.textContent = opts.metricLabel;
      this.metricValueEl.textContent = opts.metricValue;
      this.scoreValueEl.textContent = String(opts.score);
    }
    setPrompt(title, text, tone = "info") {
      this.promptTitleEl.textContent = title;
      this.promptTextEl.textContent = text;
      this.promptBoxEl.classList.remove("warn", "error", "success");
      if (tone !== "info") {
        this.promptBoxEl.classList.add(tone);
      }
    }
    setActionBar(phase, crossedCount = 0, totalEdges = 0) {
      this.actionBarEl.innerHTML = "";
      if (phase === "euler_check") {
        const btnPossible = document.createElement("button");
        btnPossible.className = "hud-btn primary";
        btnPossible.textContent = "EULER POSSIBLE (0 OR 2 ODD)";
        btnPossible.addEventListener("click", () => this.callbacks.onEulerVerdict(true));
        const btnImpossible = document.createElement("button");
        btnImpossible.className = "hud-btn amber";
        btnImpossible.textContent = "EULER IMPOSSIBLE (>2 ODD)";
        btnImpossible.addEventListener("click", () => this.callbacks.onEulerVerdict(false));
        this.actionBarEl.append(btnPossible, btnImpossible);
      } else if (phase === "euler_trace") {
        const pill = document.createElement("div");
        pill.className = "hud-pill";
        pill.innerHTML = `<span class="hud-label">BRIDGES</span><span class="hud-value">${crossedCount}/${totalEdges}</span>`;
        const btnReset = document.createElement("button");
        btnReset.className = "hud-btn amber";
        btnReset.textContent = "RESET TOUR";
        btnReset.addEventListener("click", () => this.callbacks.onResetTour());
        this.actionBarEl.append(pill, btnReset);
      }
    }
    showModal(opts) {
      this.modalCard.classList.remove("success", "danger");
      if (opts.tone !== "info") this.modalCard.classList.add(opts.tone);
      this.modalEyebrow.textContent = opts.eyebrow;
      this.modalTitle.textContent = opts.title;
      this.modalBody.textContent = opts.body;
      this.modalStats.innerHTML = "";
      if (opts.stats && opts.stats.length > 0) {
        this.modalStats.style.display = "grid";
        for (const s of opts.stats) {
          const box = document.createElement("div");
          box.className = "stat-box";
          box.innerHTML = `<div class="k">${s.label}</div><div class="v">${s.value}</div>`;
          this.modalStats.appendChild(box);
        }
      } else {
        this.modalStats.style.display = "none";
      }
      this.modalActions.innerHTML = "";
      const primaryBtn = document.createElement("button");
      primaryBtn.className = `hud-btn ${opts.primaryStyle ?? "primary"}`;
      primaryBtn.textContent = opts.primaryLabel;
      primaryBtn.addEventListener("click", opts.onPrimary);
      this.modalActions.appendChild(primaryBtn);
      if (opts.secondaryLabel && opts.onSecondary) {
        const secBtn = document.createElement("button");
        secBtn.className = "hud-btn";
        secBtn.textContent = opts.secondaryLabel;
        secBtn.addEventListener("click", opts.onSecondary);
        this.modalActions.appendChild(secBtn);
      }
      this.modalOverlay.classList.remove("hud-hidden");
    }
    hideModal() {
      this.modalOverlay.classList.add("hud-hidden");
    }
    dispose() {
      window.removeEventListener("keydown", this.handleKeyDown);
    }
  };

  // src/main.ts
  async function bootstrap() {
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    const audio = createAudio({
      bgmVolume: 0.38,
      sfxVolume: 0.72,
      muteStorageKey: "ridgeway_graph_courier_mute"
    });
    void audio.load({
      bgm: "assets/audio/bgm_ridgeway.mp3",
      select: "assets/audio/sfx_select.wav",
      relax: "assets/audio/sfx_relax.wav",
      error: "assets/audio/sfx_error.wav",
      wind_clear: "assets/audio/sfx_wind_clear.wav",
      drone_fly: "assets/audio/sfx_drone_fly.wav",
      bridge_cross: "assets/audio/sfx_bridge_cross.wav",
      phase_clear: "assets/audio/sfx_phase_clear.wav",
      signal_loss: "assets/audio/sfx_signal_loss.wav"
    });
    const scene = new MapScene();
    const hud = new HudController({
      onStart: () => scene.startNewCampaign(),
      onRestart: () => scene.restartCurrentLevel(),
      onToggleMute: () => {
        audio.unlock();
        const muted = audio.toggleMute();
        hud.setMuted(muted);
      },
      onEulerVerdict: (possible) => scene.submitEulerVerdict(possible),
      onResetTour: () => scene.resetEulerTour(),
      onNextLevel: () => scene.nextLevel(),
      onReplayCampaign: () => scene.startNewCampaign()
    });
    hud.setMuted(audio.isMuted());
    scene.setServices(audio, hud);
    const game = new import_phaser2.default.Game({
      type: import_phaser2.default.AUTO,
      parent: "game-container",
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#07111c",
      scale: {
        mode: import_phaser2.default.Scale.RESIZE,
        autoCenter: import_phaser2.default.Scale.NO_CENTER
      },
      render: {
        antialias: true,
        mipmapFilter: "LINEAR_MIPMAP_LINEAR"
      },
      scene: [scene]
    });
    game.events.once(import_phaser2.default.Core.Events.READY, () => {
      const canvas = game.canvas;
      if (canvas) {
        canvas.addEventListener("webglcontextlost", (ev) => {
          ev.preventDefault();
        });
      }
    });
    const handle = {
      get state() {
        return scene.getStateSnapshot();
      },
      sim(seconds) {
        const steps = Math.max(1, Math.round(seconds / (1 / 60)));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          scene.stepSimulation(dt);
        }
      },
      pause() {
        game.scene.pause("MapScene");
      },
      resume() {
        game.scene.resume("MapScene");
      },
      startGame() {
        scene.startNewCampaign();
      },
      startLevel(index) {
        scene.startLevel(index);
      }
    };
    window.game = handle;
  }
  void bootstrap();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLXowWjJtRy9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvc2NlbmVzL01hcFNjZW5lLnRzIiwgIi4uL3NyYy9sZXZlbHMudHMiLCAiLi4vc3JjL2dyYXBoTG9naWMudHMiLCAiLi4vc3JjL3VpLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJtb2R1bGUuZXhwb3J0cyA9IGdsb2JhbFRoaXMuUGhhc2VyO1xuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IGNyZWF0ZUF1ZGlvIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5pbXBvcnQgeyBNYXBTY2VuZSB9IGZyb20gJy4vc2NlbmVzL01hcFNjZW5lJztcbmltcG9ydCB7IEh1ZENvbnRyb2xsZXIgfSBmcm9tICcuL3VpJztcbmltcG9ydCB0eXBlIHsgR2FtZUhhbmRsZSB9IGZyb20gJy4vdHlwZXMnO1xuXG5hc3luYyBmdW5jdGlvbiBib290c3RyYXAoKTogUHJvbWlzZTx2b2lkPiB7XG4gIC8vIFdhaXQgZm9yIGxvY2FsIE9GTCBmb250cyBzbyBDYW52YXMvV2ViR0wgdGV4dCByZW5kZXJzIGNsZWFubHlcbiAgaWYgKGRvY3VtZW50LmZvbnRzICYmIGRvY3VtZW50LmZvbnRzLnJlYWR5KSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGRvY3VtZW50LmZvbnRzLnJlYWR5O1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gUHJvY2VlZCB3aXRoIGZhbGxiYWNrIGZvbnRzIGlmIGJyb3dzZXIgZm9udCBwcm9taXNlIHJlamVjdHNcbiAgICB9XG4gIH1cblxuICBjb25zdCBhdWRpbyA9IGNyZWF0ZUF1ZGlvKHtcbiAgICBiZ21Wb2x1bWU6IDAuMzgsXG4gICAgc2Z4Vm9sdW1lOiAwLjcyLFxuICAgIG11dGVTdG9yYWdlS2V5OiAncmlkZ2V3YXlfZ3JhcGhfY291cmllcl9tdXRlJyxcbiAgfSk7XG5cbiAgLy8gUHJlbG9hZCBCR00gYW5kIGxheWVyZWQgU0ZYIGFzeW5jaHJvbm91c2x5XG4gIHZvaWQgYXVkaW8ubG9hZCh7XG4gICAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV9yaWRnZXdheS5tcDMnLFxuICAgIHNlbGVjdDogJ2Fzc2V0cy9hdWRpby9zZnhfc2VsZWN0LndhdicsXG4gICAgcmVsYXg6ICdhc3NldHMvYXVkaW8vc2Z4X3JlbGF4LndhdicsXG4gICAgZXJyb3I6ICdhc3NldHMvYXVkaW8vc2Z4X2Vycm9yLndhdicsXG4gICAgd2luZF9jbGVhcjogJ2Fzc2V0cy9hdWRpby9zZnhfd2luZF9jbGVhci53YXYnLFxuICAgIGRyb25lX2ZseTogJ2Fzc2V0cy9hdWRpby9zZnhfZHJvbmVfZmx5LndhdicsXG4gICAgYnJpZGdlX2Nyb3NzOiAnYXNzZXRzL2F1ZGlvL3NmeF9icmlkZ2VfY3Jvc3Mud2F2JyxcbiAgICBwaGFzZV9jbGVhcjogJ2Fzc2V0cy9hdWRpby9zZnhfcGhhc2VfY2xlYXIud2F2JyxcbiAgICBzaWduYWxfbG9zczogJ2Fzc2V0cy9hdWRpby9zZnhfc2lnbmFsX2xvc3Mud2F2JyxcbiAgfSk7XG5cbiAgY29uc3Qgc2NlbmUgPSBuZXcgTWFwU2NlbmUoKTtcblxuICBjb25zdCBodWQgPSBuZXcgSHVkQ29udHJvbGxlcih7XG4gICAgb25TdGFydDogKCkgPT4gc2NlbmUuc3RhcnROZXdDYW1wYWlnbigpLFxuICAgIG9uUmVzdGFydDogKCkgPT4gc2NlbmUucmVzdGFydEN1cnJlbnRMZXZlbCgpLFxuICAgIG9uVG9nZ2xlTXV0ZTogKCkgPT4ge1xuICAgICAgYXVkaW8udW5sb2NrKCk7XG4gICAgICBjb25zdCBtdXRlZCA9IGF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgIGh1ZC5zZXRNdXRlZChtdXRlZCk7XG4gICAgfSxcbiAgICBvbkV1bGVyVmVyZGljdDogKHBvc3NpYmxlKSA9PiBzY2VuZS5zdWJtaXRFdWxlclZlcmRpY3QocG9zc2libGUpLFxuICAgIG9uUmVzZXRUb3VyOiAoKSA9PiBzY2VuZS5yZXNldEV1bGVyVG91cigpLFxuICAgIG9uTmV4dExldmVsOiAoKSA9PiBzY2VuZS5uZXh0TGV2ZWwoKSxcbiAgICBvblJlcGxheUNhbXBhaWduOiAoKSA9PiBzY2VuZS5zdGFydE5ld0NhbXBhaWduKCksXG4gIH0pO1xuXG4gIGh1ZC5zZXRNdXRlZChhdWRpby5pc011dGVkKCkpO1xuICBzY2VuZS5zZXRTZXJ2aWNlcyhhdWRpbywgaHVkKTtcblxuICBjb25zdCBnYW1lID0gbmV3IFBoYXNlci5HYW1lKHtcbiAgICB0eXBlOiBQaGFzZXIuQVVUTyxcbiAgICBwYXJlbnQ6ICdnYW1lLWNvbnRhaW5lcicsXG4gICAgd2lkdGg6IHdpbmRvdy5pbm5lcldpZHRoLFxuICAgIGhlaWdodDogd2luZG93LmlubmVySGVpZ2h0LFxuICAgIGJhY2tncm91bmRDb2xvcjogJyMwNzExMWMnLFxuICAgIHNjYWxlOiB7XG4gICAgICBtb2RlOiBQaGFzZXIuU2NhbGUuUkVTSVpFLFxuICAgICAgYXV0b0NlbnRlcjogUGhhc2VyLlNjYWxlLk5PX0NFTlRFUixcbiAgICB9LFxuICAgIHJlbmRlcjoge1xuICAgICAgYW50aWFsaWFzOiB0cnVlLFxuICAgICAgbWlwbWFwRmlsdGVyOiAnTElORUFSX01JUE1BUF9MSU5FQVInLFxuICAgIH0sXG4gICAgc2NlbmU6IFtzY2VuZV0sXG4gIH0pO1xuXG4gIC8vIEhhbmRsZSBXZWJHTCBjb250ZXh0IGxvc3MgZ3JhY2VmdWxseVxuICBnYW1lLmV2ZW50cy5vbmNlKFBoYXNlci5Db3JlLkV2ZW50cy5SRUFEWSwgKCkgPT4ge1xuICAgIGNvbnN0IGNhbnZhcyA9IGdhbWUuY2FudmFzO1xuICAgIGlmIChjYW52YXMpIHtcbiAgICAgIGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRsb3N0JywgKGV2KSA9PiB7XG4gICAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB9KTtcbiAgICB9XG4gIH0pO1xuXG4gIGNvbnN0IGhhbmRsZTogR2FtZUhhbmRsZSA9IHtcbiAgICBnZXQgc3RhdGUoKSB7XG4gICAgICByZXR1cm4gc2NlbmUuZ2V0U3RhdGVTbmFwc2hvdCgpO1xuICAgIH0sXG4gICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgLyAoMSAvIDYwKSkpO1xuICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgc2NlbmUuc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgICAgfVxuICAgIH0sXG4gICAgcGF1c2UoKSB7XG4gICAgICBnYW1lLnNjZW5lLnBhdXNlKCdNYXBTY2VuZScpO1xuICAgIH0sXG4gICAgcmVzdW1lKCkge1xuICAgICAgZ2FtZS5zY2VuZS5yZXN1bWUoJ01hcFNjZW5lJyk7XG4gICAgfSxcbiAgICBzdGFydEdhbWUoKSB7XG4gICAgICBzY2VuZS5zdGFydE5ld0NhbXBhaWduKCk7XG4gICAgfSxcbiAgICBzdGFydExldmVsKGluZGV4OiBudW1iZXIpIHtcbiAgICAgIHNjZW5lLnN0YXJ0TGV2ZWwoaW5kZXgpO1xuICAgIH0sXG4gIH07XG5cbiAgd2luZG93LmdhbWUgPSBoYW5kbGU7XG59XG5cbnZvaWQgYm9vdHN0cmFwKCk7XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB0eXBlIHsgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5pbXBvcnQgeyBMRVZFTFMgfSBmcm9tICcuLi9sZXZlbHMnO1xuaW1wb3J0IHtcbiAgYW5hbHl6ZUV1bGVyLFxuICBjb21wdXRlRnJvbnRpZXIsXG4gIGdldEVkZ2VPdGhlck5vZGUsXG4gIGdldEluY2lkZW50VW5jcm9zc2VkRWRnZXMsXG4gIGlzRWRnZUJsb2NrZWQsXG4gIHJlY29uc3RydWN0U2hvcnRlc3RQYXRoLFxufSBmcm9tICcuLi9ncmFwaExvZ2ljJztcbmltcG9ydCB0eXBlIHtcbiAgRWRnZURlZixcbiAgRXVsZXJBbmFseXNpcyxcbiAgRnJvbnRpZXJTdGF0ZSxcbiAgR2FtZVBoYXNlLFxuICBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgTGV2ZWxEZWYsXG4gIE5vZGVEZWYsXG59IGZyb20gJy4uL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgSHVkQ29udHJvbGxlciB9IGZyb20gJy4uL3VpJztcblxuaW50ZXJmYWNlIFNjcmVlblBvaW50IHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBOb2RlVmlzdWFsIHtcbiAgZGVmOiBOb2RlRGVmO1xuICBjb250YWluZXI6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHBhZFNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBsZXR0ZXJUZXh0OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgbmFtZVRleHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBiYWRnZUJnOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIGJhZGdlVGV4dDogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHRhZ1RleHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xufVxuXG5pbnRlcmZhY2UgRWRnZVZpc3VhbCB7XG4gIGRlZjogRWRnZURlZjtcbiAgcGlsbENvbnRhaW5lcjogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcGlsbEJnOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHBpbGxUZXh0OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbn1cblxuaW50ZXJmYWNlIEZsb2F0aW5nUG9wdXAge1xuICB0ZXh0OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgZWxhcHNlZDogbnVtYmVyO1xuICBkdXJhdGlvbjogbnVtYmVyO1xuICBzdGFydFk6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNsYXNzIE1hcFNjZW5lIGV4dGVuZHMgUGhhc2VyLlNjZW5lIHtcbiAgcHJpdmF0ZSBhdWRpbyE6IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBodWQhOiBIdWRDb250cm9sbGVyO1xuXG4gIHByaXZhdGUgYmdJbWFnZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSBhbWJpZW50R2Z4ITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIGVkZ2VHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgbm9kZVJpbmdHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgdHJhaWxHZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG5cbiAgcHJpdmF0ZSBzdXBwbHlEcm9uZSE6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgcHJpdmF0ZSBpbnNwZWN0aW9uRHJvbmUhOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG5cbiAgcHJpdmF0ZSBub2RlVmlzdWFscyA9IG5ldyBNYXA8c3RyaW5nLCBOb2RlVmlzdWFsPigpO1xuICBwcml2YXRlIGVkZ2VWaXN1YWxzID0gbmV3IE1hcDxzdHJpbmcsIEVkZ2VWaXN1YWw+KCk7XG4gIHByaXZhdGUgcG9wdXBzOiBGbG9hdGluZ1BvcHVwW10gPSBbXTtcblxuICAvLyBSdW4gc3RhdGVcbiAgcHJpdmF0ZSBwaGFzZTogR2FtZVBoYXNlID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBsZXZlbEluZGV4ID0gMDtcbiAgcHJpdmF0ZSBzY29yZSA9IDA7XG4gIHByaXZhdGUgYmF0dGVyeSA9IDEwMDtcbiAgcHJpdmF0ZSBzaW1UaW1lID0gMDtcblxuICAvLyBQaGFzZSAxOiBEaWprc3RyYSBzdGF0ZVxuICBwcml2YXRlIHNldHRsZWREaXN0YW5jZXMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBwcml2YXRlIHBhcmVudE5vZGVNYXAgPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpO1xuICBwcml2YXRlIHBhcmVudEVkZ2VNYXAgPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpO1xuICBwcml2YXRlIGNsZWFyZWRFZGdlSWRzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHByaXZhdGUgZnJvbnRpZXI6IEZyb250aWVyU3RhdGUgPSB7XG4gICAgZW50cmllczogbmV3IE1hcCgpLFxuICAgIG1pbkRpc3RhbmNlOiBJbmZpbml0eSxcbiAgICBvcHRpbWFsRnJvbnRpZXJJZHM6IG5ldyBTZXQoKSxcbiAgfTtcbiAgcHJpdmF0ZSBzaG9ydGVzdFBhdGhOb2RlSWRzOiBzdHJpbmdbXSA9IFtdO1xuICBwcml2YXRlIHNob3J0ZXN0UGF0aENvc3QgPSAwO1xuXG4gIC8vIERyb25lIGZsaWdodCBhbmltYXRpb24gc3RhdGUgKHNpbXVsYXRlZCBjbGVhbmx5IGluIHVwZGF0ZS9zaW0pXG4gIHByaXZhdGUgZmx5UGF0aDogU2NyZWVuUG9pbnRbXSA9IFtdO1xuICBwcml2YXRlIGZseVNlZ21lbnRJbmRleCA9IDA7XG4gIHByaXZhdGUgZmx5U2VnbWVudFByb2dyZXNzID0gMDtcbiAgcHJpdmF0ZSBmbHlUcmFpbFBvaW50czogU2NyZWVuUG9pbnRbXSA9IFtdO1xuICBwcml2YXRlIGZseUNvbXBsZXRlRGVsYXkgPSAwO1xuICBwcml2YXRlIGFjdGl2ZUZseVR5cGU6ICdub25lJyB8ICdkaWprc3RyYScgfCAnZXVsZXInID0gJ25vbmUnO1xuXG4gIC8vIFBoYXNlIDI6IEV1bGVyIHN0YXRlXG4gIHByaXZhdGUgZXVsZXJJbmZvITogRXVsZXJBbmFseXNpcztcbiAgcHJpdmF0ZSBldWxlckN1cnJlbnROb2RlSWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGNyb3NzZWRFZGdlSWRzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHByaXZhdGUgZXVsZXJTdGVwSGlzdG9yeTogQXJyYXk8eyBlZGdlSWQ6IHN0cmluZzsgZnJvbU5vZGU6IHN0cmluZyB9PiA9IFtdO1xuXG4gIC8vIExheW91dCBib3VuZHNcbiAgcHJpdmF0ZSBwbGF5UmVjdCA9IHsgeDogODAsIHk6IDkwLCB3OiAxMTIwLCBoOiA1MjAgfTtcbiAgcHJpdmF0ZSBub2RlU2NhbGUgPSAwLjI1O1xuICBwcml2YXRlIGRyb25lU2NhbGUgPSAwLjIyO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHN1cGVyKCdNYXBTY2VuZScpO1xuICB9XG5cbiAgc2V0U2VydmljZXMoYXVkaW86IEF1ZGlvTWFuYWdlciwgaHVkOiBIdWRDb250cm9sbGVyKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpbyA9IGF1ZGlvO1xuICAgIHRoaXMuaHVkID0gaHVkO1xuICB9XG5cbiAgaW5pdCgpOiB2b2lkIHtcbiAgICB0aGlzLnNpbVRpbWUgPSAwO1xuICAgIHRoaXMuYWN0aXZlRmx5VHlwZSA9ICdub25lJztcbiAgICB0aGlzLmZseVBhdGggPSBbXTtcbiAgICB0aGlzLmZseVRyYWlsUG9pbnRzID0gW107XG4gICAgdGhpcy5wb3B1cHMgPSBbXTtcbiAgfVxuXG4gIHByZWxvYWQoKTogdm9pZCB7XG4gICAgdGhpcy5sb2FkLmltYWdlKCd0b3BvX21hcCcsICdhc3NldHMvYmFja2dyb3VuZHMvdG9wb19tYXAucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdzdXBwbHlfZHJvbmUnLCAnYXNzZXRzL3Nwcml0ZXMvc3VwcGx5X2Ryb25lLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnaW5zcGVjdGlvbl9kcm9uZScsICdhc3NldHMvc3ByaXRlcy9pbnNwZWN0aW9uX2Ryb25lLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnaHViX3BhZCcsICdhc3NldHMvc3ByaXRlcy9odWJfcGFkLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgndmlsbGFnZV9wYWQnLCAnYXNzZXRzL3Nwcml0ZXMvdmlsbGFnZV9wYWQucG5nJyk7XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgdGhpcy5iZ0ltYWdlID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgJ3RvcG9fbWFwJykuc2V0T3JpZ2luKDAuNSwgMC41KS5zZXREZXB0aCgwKTtcbiAgICB0aGlzLmFtYmllbnRHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDEpO1xuICAgIHRoaXMuZWRnZUdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoMyk7XG4gICAgdGhpcy50cmFpbEdmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoNCk7XG4gICAgdGhpcy5ub2RlUmluZ0dmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoNSk7XG5cbiAgICB0aGlzLnN1cHBseURyb25lID0gdGhpcy5hZGRcbiAgICAgIC5pbWFnZSgwLCAwLCAnc3VwcGx5X2Ryb25lJylcbiAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpXG4gICAgICAuc2V0RGVwdGgoMjApXG4gICAgICAuc2V0VmlzaWJsZShmYWxzZSk7XG5cbiAgICB0aGlzLmluc3BlY3Rpb25Ecm9uZSA9IHRoaXMuYWRkXG4gICAgICAuaW1hZ2UoMCwgMCwgJ2luc3BlY3Rpb25fZHJvbmUnKVxuICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSlcbiAgICAgIC5zZXREZXB0aCgyMSlcbiAgICAgIC5zZXRWaXNpYmxlKGZhbHNlKTtcblxuICAgIC8vIEJ1aWxkIGluaXRpYWwgcHJldmlldyBuZXR3b3JrIGJlaGluZCB0aXRsZSBzY3JlZW5cbiAgICB0aGlzLmxvYWRMZXZlbFN0YXRlKDAsIHRydWUpO1xuICAgIHRoaXMuaGFuZGxlUmVzaXplKCk7XG5cbiAgICB0aGlzLnNjYWxlLm9uKCdyZXNpemUnLCB0aGlzLmhhbmRsZVJlc2l6ZSwgdGhpcyk7XG4gICAgdGhpcy5pbnB1dC5vbigncG9pbnRlcmRvd24nLCB0aGlzLmhhbmRsZVBvaW50ZXJEb3duLCB0aGlzKTtcblxuICAgIHRoaXMuZXZlbnRzLm9uY2UoUGhhc2VyLlNjZW5lcy5FdmVudHMuU0hVVERPV04sICgpID0+IHtcbiAgICAgIHRoaXMuc2NhbGUub2ZmKCdyZXNpemUnLCB0aGlzLmhhbmRsZVJlc2l6ZSwgdGhpcyk7XG4gICAgICB0aGlzLmlucHV0Lm9mZigncG9pbnRlcmRvd24nLCB0aGlzLmhhbmRsZVBvaW50ZXJEb3duLCB0aGlzKTtcbiAgICB9KTtcblxuICAgIHRoaXMuaHVkLnNldFJlYWR5KCk7XG4gICAgdGhpcy5odWQuc2hvd1RpdGxlKCk7XG4gIH1cblxuICBnZXQgY3VycmVudExldmVsKCk6IExldmVsRGVmIHtcbiAgICByZXR1cm4gTEVWRUxTW3RoaXMubGV2ZWxJbmRleF0gPz8gTEVWRUxTWzBdO1xuICB9XG5cbiAgcHJpdmF0ZSB0b1NjcmVlbihueDogbnVtYmVyLCBueTogbnVtYmVyKTogU2NyZWVuUG9pbnQge1xuICAgIHJldHVybiB7XG4gICAgICB4OiB0aGlzLnBsYXlSZWN0LnggKyBueCAqIHRoaXMucGxheVJlY3QudyxcbiAgICAgIHk6IHRoaXMucGxheVJlY3QueSArIG55ICogdGhpcy5wbGF5UmVjdC5oLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGNvbXB1dGVMYXlvdXQoKTogdm9pZCB7XG4gICAgY29uc3QgdyA9IHRoaXMuc2NhbGUud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuc2NhbGUuaGVpZ2h0O1xuXG4gICAgLy8gQ292ZXIgYmFja2dyb3VuZCBwcm9wb3J0aW9uYWxseVxuICAgIGNvbnN0IGJnVGV4ID0gdGhpcy50ZXh0dXJlcy5nZXQoJ3RvcG9fbWFwJykuZ2V0U291cmNlSW1hZ2UoKTtcbiAgICBjb25zdCBiZ1cgPSBiZ1RleCA/IGJnVGV4LndpZHRoIDogMjA0ODtcbiAgICBjb25zdCBiZ0ggPSBiZ1RleCA/IGJnVGV4LmhlaWdodCA6IDEwMjQ7XG4gICAgY29uc3QgY292ZXJTY2FsZSA9IE1hdGgubWF4KHcgLyBiZ1csIGggLyBiZ0gpO1xuICAgIHRoaXMuYmdJbWFnZS5zZXRQb3NpdGlvbih3IC8gMiwgaCAvIDIpLnNldFNjYWxlKGNvdmVyU2NhbGUpO1xuXG4gICAgLy8gUmVzZXJ2ZSBzYWZlIEhVRCB0b3AgJiBib3R0b20gem9uZXNcbiAgICBjb25zdCBjb21wYWN0ID0gaCA8IDQ4MCB8fCB3IDwgODYwO1xuICAgIGNvbnN0IHRvcFBhZCA9IGNvbXBhY3QgPyA3NiA6IDc2O1xuICAgIGNvbnN0IGJvdHRvbVBhZCA9IGNvbXBhY3QgPyA3MiA6IDk2O1xuICAgIGNvbnN0IHNpZGVQYWQgPSBjb21wYWN0ID8gMjIgOiA0NDtcblxuICAgIGNvbnN0IGF2YWlsVyA9IE1hdGgubWF4KDI0MCwgdyAtIHNpZGVQYWQgKiAyKTtcbiAgICBjb25zdCBhdmFpbEggPSBNYXRoLm1heCgxODAsIGggLSB0b3BQYWQgLSBib3R0b21QYWQpO1xuXG4gICAgdGhpcy5wbGF5UmVjdCA9IHtcbiAgICAgIHg6IHNpZGVQYWQsXG4gICAgICB5OiB0b3BQYWQsXG4gICAgICB3OiBhdmFpbFcsXG4gICAgICBoOiBhdmFpbEgsXG4gICAgfTtcblxuICAgIGNvbnN0IG1pbkRpbSA9IE1hdGgubWluKGF2YWlsVywgYXZhaWxIKTtcbiAgICB0aGlzLm5vZGVTY2FsZSA9IFBoYXNlci5NYXRoLkNsYW1wKG1pbkRpbSAvIDIyNTAsIDAuMTcsIDAuMjcpO1xuICAgIHRoaXMuZHJvbmVTY2FsZSA9IFBoYXNlci5NYXRoLkNsYW1wKG1pbkRpbSAvIDI0NTAsIDAuMTYsIDAuMjUpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVSZXNpemUoKTogdm9pZCB7XG4gICAgdGhpcy5jb21wdXRlTGF5b3V0KCk7XG4gICAgdGhpcy5yZXBvc2l0aW9uRW50aXRpZXMoKTtcbiAgICB0aGlzLnJlZHJhd0dyYXBoKCk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnROZXdDYW1wYWlnbigpOiB2b2lkIHtcbiAgICB0aGlzLnNjb3JlID0gMDtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIHRoaXMuYXVkaW8ucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMzYgfSk7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdzZWxlY3QnKTtcbiAgICB0aGlzLmh1ZC5zaG93R2FtZXBsYXkoKTtcbiAgICB0aGlzLmxvYWRMZXZlbFN0YXRlKDAsIGZhbHNlKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydExldmVsKGluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjbGFtcGVkID0gUGhhc2VyLk1hdGguQ2xhbXAoaW5kZXgsIDAsIExFVkVMUy5sZW5ndGggLSAxKTtcbiAgICB0aGlzLmh1ZC5zaG93R2FtZXBsYXkoKTtcbiAgICB0aGlzLmh1ZC5oaWRlTW9kYWwoKTtcbiAgICB0aGlzLmxvYWRMZXZlbFN0YXRlKGNsYW1wZWQsIGZhbHNlKTtcbiAgfVxuXG4gIHB1YmxpYyByZXN0YXJ0Q3VycmVudExldmVsKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnc2VsZWN0Jyk7XG4gICAgdGhpcy5odWQuaGlkZU1vZGFsKCk7XG4gICAgdGhpcy5odWQuc2hvd0dhbWVwbGF5KCk7XG4gICAgdGhpcy5sb2FkTGV2ZWxTdGF0ZSh0aGlzLmxldmVsSW5kZXgsIGZhbHNlKTtcbiAgfVxuXG4gIHB1YmxpYyBuZXh0TGV2ZWwoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdzZWxlY3QnKTtcbiAgICBpZiAodGhpcy5sZXZlbEluZGV4ICsgMSA8IExFVkVMUy5sZW5ndGgpIHtcbiAgICAgIHRoaXMuc3RhcnRMZXZlbCh0aGlzLmxldmVsSW5kZXggKyAxKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zdGFydE5ld0NhbXBhaWduKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBjbGVhckdyYXBoVmlzdWFscygpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IG52IG9mIHRoaXMubm9kZVZpc3VhbHMudmFsdWVzKCkpIHtcbiAgICAgIG52LmNvbnRhaW5lci5kZXN0cm95KHRydWUpO1xuICAgIH1cbiAgICB0aGlzLm5vZGVWaXN1YWxzLmNsZWFyKCk7XG5cbiAgICBmb3IgKGNvbnN0IGV2IG9mIHRoaXMuZWRnZVZpc3VhbHMudmFsdWVzKCkpIHtcbiAgICAgIGV2LnBpbGxDb250YWluZXIuZGVzdHJveSh0cnVlKTtcbiAgICB9XG4gICAgdGhpcy5lZGdlVmlzdWFscy5jbGVhcigpO1xuXG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucG9wdXBzKSB7XG4gICAgICBwLnRleHQuZGVzdHJveSgpO1xuICAgIH1cbiAgICB0aGlzLnBvcHVwcyA9IFtdO1xuICB9XG5cbiAgcHJpdmF0ZSBsb2FkTGV2ZWxTdGF0ZShpbmRleDogbnVtYmVyLCBpc1RpdGxlUHJldmlldzogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMubGV2ZWxJbmRleCA9IGluZGV4O1xuICAgIGNvbnN0IGxldmVsID0gdGhpcy5jdXJyZW50TGV2ZWw7XG5cbiAgICB0aGlzLnBoYXNlID0gaXNUaXRsZVByZXZpZXcgPyAndGl0bGUnIDogJ2RpamtzdHJhJztcbiAgICB0aGlzLmJhdHRlcnkgPSBsZXZlbC5zdGFydEJhdHRlcnk7XG4gICAgdGhpcy5zZXR0bGVkRGlzdGFuY2VzLmNsZWFyKCk7XG4gICAgdGhpcy5wYXJlbnROb2RlTWFwLmNsZWFyKCk7XG4gICAgdGhpcy5wYXJlbnRFZGdlTWFwLmNsZWFyKCk7XG4gICAgdGhpcy5jbGVhcmVkRWRnZUlkcy5jbGVhcigpO1xuICAgIHRoaXMuc2hvcnRlc3RQYXRoTm9kZUlkcyA9IFtdO1xuICAgIHRoaXMuc2hvcnRlc3RQYXRoQ29zdCA9IDA7XG5cbiAgICB0aGlzLmFjdGl2ZUZseVR5cGUgPSAnbm9uZSc7XG4gICAgdGhpcy5mbHlQYXRoID0gW107XG4gICAgdGhpcy5mbHlUcmFpbFBvaW50cyA9IFtdO1xuICAgIHRoaXMuZmx5Q29tcGxldGVEZWxheSA9IDA7XG5cbiAgICB0aGlzLmV1bGVySW5mbyA9IGFuYWx5emVFdWxlcihsZXZlbCk7XG4gICAgdGhpcy5ldWxlckN1cnJlbnROb2RlSWQgPSBudWxsO1xuICAgIHRoaXMuY3Jvc3NlZEVkZ2VJZHMuY2xlYXIoKTtcbiAgICB0aGlzLmV1bGVyU3RlcEhpc3RvcnkgPSBbXTtcblxuICAgIGNvbnN0IGh1YiA9IGxldmVsLm5vZGVzLmZpbmQoKG4pID0+IG4uaXNIdWIpID8/IGxldmVsLm5vZGVzWzBdO1xuICAgIHRoaXMuc2V0dGxlZERpc3RhbmNlcy5zZXQoaHViLmlkLCAwKTtcbiAgICB0aGlzLmZyb250aWVyID0gY29tcHV0ZUZyb250aWVyKGxldmVsLCB0aGlzLnNldHRsZWREaXN0YW5jZXMsIHRoaXMuY2xlYXJlZEVkZ2VJZHMpO1xuXG4gICAgdGhpcy5idWlsZEdyYXBoVmlzdWFscyhsZXZlbCk7XG4gICAgdGhpcy5yZXBvc2l0aW9uRW50aXRpZXMoKTtcblxuICAgIGNvbnN0IGh1YlBvcyA9IHRoaXMudG9TY3JlZW4oaHViLngsIGh1Yi55KTtcbiAgICB0aGlzLnN1cHBseURyb25lXG4gICAgICAuc2V0UG9zaXRpb24oaHViUG9zLngsIGh1YlBvcy55KVxuICAgICAgLnNldFJvdGF0aW9uKDApXG4gICAgICAuc2V0U2NhbGUodGhpcy5kcm9uZVNjYWxlKVxuICAgICAgLnNldFZpc2libGUodHJ1ZSk7XG4gICAgdGhpcy5pbnNwZWN0aW9uRHJvbmUuc2V0VmlzaWJsZShmYWxzZSk7XG5cbiAgICBpZiAoIWlzVGl0bGVQcmV2aWV3KSB7XG4gICAgICB0aGlzLnN5bmNIdWQoKTtcbiAgICAgIHRoaXMuaHVkLnNldFByb21wdChcbiAgICAgICAgJ1BIQVNFIDE6IERJSktTVFJBIFNIT1JURVNULVBBVEggRElTUEFUQ0gnLFxuICAgICAgICAnVGFwIHRoZSBnbG93aW5nIGZyb250aWVyIHZpbGxhZ2Ugd2l0aCB0aGUgTE9XRVNUIGN1bXVsYXRpdmUgY29zdCAoZCkuIFRhcCBhbWJlciBjcm9zc3dpbmQgYmFkZ2VzIHRvIGNsZWFyIGJsb2NrZWQgcm91dGVzIHVzaW5nIGJhdHRlcnkuJyxcbiAgICAgICAgJ2luZm8nXG4gICAgICApO1xuICAgICAgdGhpcy5odWQuc2V0QWN0aW9uQmFyKCdkaWprc3RyYScpO1xuICAgIH1cblxuICAgIHRoaXMucmVkcmF3R3JhcGgoKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRHcmFwaFZpc3VhbHMobGV2ZWw6IExldmVsRGVmKTogdm9pZCB7XG4gICAgdGhpcy5jbGVhckdyYXBoVmlzdWFscygpO1xuXG4gICAgLy8gRWRnZSBtaWRwb2ludCB3ZWlnaHQgLyBjcm9zc3dpbmQgYmFkZ2VzXG4gICAgZm9yIChjb25zdCBlZGdlIG9mIGxldmVsLmVkZ2VzKSB7XG4gICAgICBjb25zdCBjb250YWluZXIgPSB0aGlzLmFkZC5jb250YWluZXIoMCwgMCkuc2V0RGVwdGgoOCk7XG4gICAgICBjb25zdCBiZyA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgICBjb25zdCB0ZXh0ID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMCwgU3RyaW5nKGVkZ2Uud2VpZ2h0KSwge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdTcGFjZU1vbm8sIG1vbm9zcGFjZScsXG4gICAgICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgICAgICBjb2xvcjogJyNlMmYxZjgnLFxuICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KTtcbiAgICAgIGNvbnRhaW5lci5hZGQoW2JnLCB0ZXh0XSk7XG4gICAgICB0aGlzLmVkZ2VWaXN1YWxzLnNldChlZGdlLmlkLCB7IGRlZjogZWRnZSwgcGlsbENvbnRhaW5lcjogY29udGFpbmVyLCBwaWxsQmc6IGJnLCBwaWxsVGV4dDogdGV4dCB9KTtcbiAgICB9XG5cbiAgICAvLyBOb2Rlc1xuICAgIGZvciAoY29uc3Qgbm9kZSBvZiBsZXZlbC5ub2Rlcykge1xuICAgICAgY29uc3QgY29udGFpbmVyID0gdGhpcy5hZGQuY29udGFpbmVyKDAsIDApLnNldERlcHRoKDEyKTtcbiAgICAgIGNvbnN0IHBhZEtleSA9IG5vZGUuaXNIdWIgPyAnaHViX3BhZCcgOiAndmlsbGFnZV9wYWQnO1xuICAgICAgY29uc3QgcGFkU3ByaXRlID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgcGFkS2V5KS5zZXRPcmlnaW4oMC41LCAwLjUpO1xuXG4gICAgICBjb25zdCBsZXR0ZXJUZXh0ID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMCwgbm9kZS5sYWJlbCwge1xuICAgICAgICAgIGZvbnRGYW1pbHk6ICdDaGFrcmFQZXRjaCwgc2Fucy1zZXJpZicsXG4gICAgICAgICAgZm9udFNpemU6ICcyMHB4JyxcbiAgICAgICAgICBjb2xvcjogJyNmZmZmZmYnLFxuICAgICAgICAgIHN0cm9rZTogJyMwNjEwMWMnLFxuICAgICAgICAgIHN0cm9rZVRoaWNrbmVzczogNCxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSk7XG5cbiAgICAgIGNvbnN0IG5hbWVUZXh0ID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMzQsIG5vZGUubmFtZS50b1VwcGVyQ2FzZSgpLCB7XG4gICAgICAgICAgZm9udEZhbWlseTogJ1NwYWNlTW9ubywgbW9ub3NwYWNlJyxcbiAgICAgICAgICBmb250U2l6ZTogJzExcHgnLFxuICAgICAgICAgIGNvbG9yOiAnI2NmZThmNScsXG4gICAgICAgICAgYmFja2dyb3VuZENvbG9yOiAncmdiYSg3LCAxNywgMjgsIDAuODIpJyxcbiAgICAgICAgICBwYWRkaW5nOiB7IHg6IDUsIHk6IDIgfSxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUsIDApO1xuXG4gICAgICBjb25zdCBiYWRnZUJnID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICAgIGNvbnN0IGJhZGdlVGV4dCA9IHRoaXMuYWRkXG4gICAgICAgIC50ZXh0KDI0LCAtMjQsICdkPVx1MjIxRScsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiAnU3BhY2VNb25vLCBtb25vc3BhY2UnLFxuICAgICAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUsIDAuNSk7XG5cbiAgICAgIGNvbnN0IHRhZ1RleHQgPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCAtMzksIG5vZGUuaXNIdWIgPyAnSFVCJyA6IG5vZGUuaXNUYXJnZXQgPyAnVEFSR0VUJyA6ICcnLCB7XG4gICAgICAgICAgZm9udEZhbWlseTogJ0NoYWtyYVBldGNoLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgICBmb250U2l6ZTogJzExcHgnLFxuICAgICAgICAgIGNvbG9yOiBub2RlLmlzVGFyZ2V0ID8gJyMzNGQzOTknIDogJyMyMmQzZWUnLFxuICAgICAgICAgIGJhY2tncm91bmRDb2xvcjogJ3JnYmEoNywgMTcsIDI4LCAwLjg4KScsXG4gICAgICAgICAgcGFkZGluZzogeyB4OiA1LCB5OiAxIH0sXG4gICAgICAgIH0pXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjUpO1xuICAgICAgdGFnVGV4dC5zZXRWaXNpYmxlKEJvb2xlYW4obm9kZS5pc0h1YiB8fCBub2RlLmlzVGFyZ2V0KSk7XG5cbiAgICAgIGNvbnRhaW5lci5hZGQoW3BhZFNwcml0ZSwgbGV0dGVyVGV4dCwgbmFtZVRleHQsIGJhZGdlQmcsIGJhZGdlVGV4dCwgdGFnVGV4dF0pO1xuICAgICAgdGhpcy5ub2RlVmlzdWFscy5zZXQobm9kZS5pZCwge1xuICAgICAgICBkZWY6IG5vZGUsXG4gICAgICAgIGNvbnRhaW5lcixcbiAgICAgICAgcGFkU3ByaXRlLFxuICAgICAgICBsZXR0ZXJUZXh0LFxuICAgICAgICBuYW1lVGV4dCxcbiAgICAgICAgYmFkZ2VCZyxcbiAgICAgICAgYmFkZ2VUZXh0LFxuICAgICAgICB0YWdUZXh0LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZXBvc2l0aW9uRW50aXRpZXMoKTogdm9pZCB7XG4gICAgY29uc3QgbGV2ZWwgPSB0aGlzLmN1cnJlbnRMZXZlbDtcbiAgICBjb25zdCBwYWRSYWRpdXMgPSAxMjggKiB0aGlzLm5vZGVTY2FsZTtcblxuICAgIGZvciAoY29uc3QgbnYgb2YgdGhpcy5ub2RlVmlzdWFscy52YWx1ZXMoKSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMudG9TY3JlZW4obnYuZGVmLngsIG52LmRlZi55KTtcbiAgICAgIG52LmNvbnRhaW5lci5zZXRQb3NpdGlvbihwLngsIHAueSk7XG4gICAgICBudi5wYWRTcHJpdGUuc2V0U2NhbGUodGhpcy5ub2RlU2NhbGUpO1xuICAgICAgbnYubmFtZVRleHQuc2V0UG9zaXRpb24oMCwgcGFkUmFkaXVzICsgNik7XG4gICAgICBudi50YWdUZXh0LnNldFBvc2l0aW9uKDAsIC0ocGFkUmFkaXVzICsgMTIpKTtcbiAgICAgIG52LmJhZGdlVGV4dC5zZXRQb3NpdGlvbihwYWRSYWRpdXMgKyA2LCAtKHBhZFJhZGl1cyAtIDQpKTtcbiAgICB9XG5cbiAgICBmb3IgKGNvbnN0IGV2IG9mIHRoaXMuZWRnZVZpc3VhbHMudmFsdWVzKCkpIHtcbiAgICAgIGNvbnN0IG4xID0gbGV2ZWwubm9kZXMuZmluZCgobikgPT4gbi5pZCA9PT0gZXYuZGVmLmZyb20pITtcbiAgICAgIGNvbnN0IG4yID0gbGV2ZWwubm9kZXMuZmluZCgobikgPT4gbi5pZCA9PT0gZXYuZGVmLnRvKSE7XG4gICAgICBjb25zdCBwMSA9IHRoaXMudG9TY3JlZW4objEueCwgbjEueSk7XG4gICAgICBjb25zdCBwMiA9IHRoaXMudG9TY3JlZW4objIueCwgbjIueSk7XG4gICAgICBldi5waWxsQ29udGFpbmVyLnNldFBvc2l0aW9uKChwMS54ICsgcDIueCkgLyAyLCAocDEueSArIHAyLnkpIC8gMik7XG4gICAgfVxuXG4gICAgdGhpcy5zdXBwbHlEcm9uZS5zZXRTY2FsZSh0aGlzLmRyb25lU2NhbGUpO1xuICAgIHRoaXMuaW5zcGVjdGlvbkRyb25lLnNldFNjYWxlKHRoaXMuZHJvbmVTY2FsZSk7XG5cbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ2RpamtzdHJhJyB8fCB0aGlzLnBoYXNlID09PSAndGl0bGUnKSB7XG4gICAgICBjb25zdCBodWIgPSBsZXZlbC5ub2Rlcy5maW5kKChuKSA9PiBuLmlzSHViKSA/PyBsZXZlbC5ub2Rlc1swXTtcbiAgICAgIGNvbnN0IGhwID0gdGhpcy50b1NjcmVlbihodWIueCwgaHViLnkpO1xuICAgICAgdGhpcy5zdXBwbHlEcm9uZS5zZXRQb3NpdGlvbihocC54LCBocC55KTtcbiAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdldWxlcl90cmFjZScgJiYgdGhpcy5ldWxlckN1cnJlbnROb2RlSWQgJiYgdGhpcy5hY3RpdmVGbHlUeXBlID09PSAnbm9uZScpIHtcbiAgICAgIGNvbnN0IGN1ciA9IGxldmVsLm5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IHRoaXMuZXVsZXJDdXJyZW50Tm9kZUlkKTtcbiAgICAgIGlmIChjdXIpIHtcbiAgICAgICAgY29uc3QgY3AgPSB0aGlzLnRvU2NyZWVuKGN1ci54LCBjdXIueSk7XG4gICAgICAgIHRoaXMuaW5zcGVjdGlvbkRyb25lLnNldFBvc2l0aW9uKGNwLngsIGNwLnkpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUG9pbnRlckRvd24ocG9pbnRlcjogUGhhc2VyLklucHV0LlBvaW50ZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ3RpdGxlJyB8fCB0aGlzLnBoYXNlID09PSAnbGV2ZWxfY29tcGxldGUnIHx8IHRoaXMucGhhc2UgPT09ICdzaWduYWxfbG9zcycgfHwgdGhpcy5waGFzZSA9PT0gJ2NhbXBhaWduX2NvbXBsZXRlJykge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuXG4gICAgY29uc3QgcHggPSBwb2ludGVyLng7XG4gICAgY29uc3QgcHkgPSBwb2ludGVyLnk7XG5cbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ2RpamtzdHJhJykge1xuICAgICAgLy8gMS4gQ2hlY2sgbm9kZXMgZmlyc3QgKGdlbmVyb3VzIDQwcHgrIGhpdCByYWRpdXMpXG4gICAgICBjb25zdCBoaXRSYWRpdXMgPSBNYXRoLm1heCgzNiwgMTI4ICogdGhpcy5ub2RlU2NhbGUgKyAxMik7XG4gICAgICBmb3IgKGNvbnN0IG52IG9mIHRoaXMubm9kZVZpc3VhbHMudmFsdWVzKCkpIHtcbiAgICAgICAgY29uc3QgcCA9IHRoaXMudG9TY3JlZW4obnYuZGVmLngsIG52LmRlZi55KTtcbiAgICAgICAgaWYgKFBoYXNlci5NYXRoLkRpc3RhbmNlLkJldHdlZW4ocHgsIHB5LCBwLngsIHAueSkgPD0gaGl0UmFkaXVzKSB7XG4gICAgICAgICAgdGhpcy5vbkRpamtzdHJhTm9kZVRhcChudi5kZWYpO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyAyLiBDaGVjayBjcm9zc3dpbmQtYmxvY2tlZCBlZGdlcyAobWlkcG9pbnQgYmFkZ2Ugb3Igc2VnbWVudCBkaXN0YW5jZSlcbiAgICAgIGNvbnN0IGxldmVsID0gdGhpcy5jdXJyZW50TGV2ZWw7XG4gICAgICBmb3IgKGNvbnN0IGVkZ2Ugb2YgbGV2ZWwuZWRnZXMpIHtcbiAgICAgICAgaWYgKCFpc0VkZ2VCbG9ja2VkKGVkZ2UsIHRoaXMuY2xlYXJlZEVkZ2VJZHMpKSBjb250aW51ZTtcbiAgICAgICAgY29uc3QgbjEgPSBsZXZlbC5ub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSBlZGdlLmZyb20pITtcbiAgICAgICAgY29uc3QgbjIgPSBsZXZlbC5ub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSBlZGdlLnRvKSE7XG4gICAgICAgIGNvbnN0IHAxID0gdGhpcy50b1NjcmVlbihuMS54LCBuMS55KTtcbiAgICAgICAgY29uc3QgcDIgPSB0aGlzLnRvU2NyZWVuKG4yLngsIG4yLnkpO1xuICAgICAgICBjb25zdCBtaWRYID0gKHAxLnggKyBwMi54KSAvIDI7XG4gICAgICAgIGNvbnN0IG1pZFkgPSAocDEueSArIHAyLnkpIC8gMjtcbiAgICAgICAgY29uc3QgZGlzdE1pZCA9IFBoYXNlci5NYXRoLkRpc3RhbmNlLkJldHdlZW4ocHgsIHB5LCBtaWRYLCBtaWRZKTtcbiAgICAgICAgY29uc3QgZGlzdFNlZyA9IHRoaXMucG9pbnRUb1NlZ21lbnREaXN0KHB4LCBweSwgcDEueCwgcDEueSwgcDIueCwgcDIueSk7XG4gICAgICAgIGlmIChkaXN0TWlkIDw9IDQyIHx8IGRpc3RTZWcgPD0gMjIpIHtcbiAgICAgICAgICB0aGlzLm9uQ2xlYXJDcm9zc3dpbmRUYXAoZWRnZSwgbWlkWCwgbWlkWSk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAnZXVsZXJfdHJhY2UnICYmIHRoaXMuYWN0aXZlRmx5VHlwZSA9PT0gJ25vbmUnKSB7XG4gICAgICBjb25zdCBoaXRSYWRpdXMgPSBNYXRoLm1heCgzNiwgMTI4ICogdGhpcy5ub2RlU2NhbGUgKyAxMik7XG4gICAgICBmb3IgKGNvbnN0IG52IG9mIHRoaXMubm9kZVZpc3VhbHMudmFsdWVzKCkpIHtcbiAgICAgICAgY29uc3QgcCA9IHRoaXMudG9TY3JlZW4obnYuZGVmLngsIG52LmRlZi55KTtcbiAgICAgICAgaWYgKFBoYXNlci5NYXRoLkRpc3RhbmNlLkJldHdlZW4ocHgsIHB5LCBwLngsIHAueSkgPD0gaGl0UmFkaXVzKSB7XG4gICAgICAgICAgdGhpcy5vbkV1bGVyTm9kZVRhcChudi5kZWYpO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyBBbHNvIGFsbG93IHRhcHBpbmcgZGlyZWN0bHkgb24gYW4gaW5jaWRlbnQgdW5jcm9zc2VkIGJyaWRnZSFcbiAgICAgIGlmICh0aGlzLmV1bGVyQ3VycmVudE5vZGVJZCkge1xuICAgICAgICBjb25zdCBsZXZlbCA9IHRoaXMuY3VycmVudExldmVsO1xuICAgICAgICBjb25zdCBpbmNpZGVudCA9IGdldEluY2lkZW50VW5jcm9zc2VkRWRnZXMobGV2ZWwsIHRoaXMuZXVsZXJDdXJyZW50Tm9kZUlkLCB0aGlzLmNyb3NzZWRFZGdlSWRzKTtcbiAgICAgICAgZm9yIChjb25zdCBlZGdlIG9mIGluY2lkZW50KSB7XG4gICAgICAgICAgY29uc3QgbjEgPSBsZXZlbC5ub2Rlcy5maW5kKChuKSA9PiBuLmlkID09PSBlZGdlLmZyb20pITtcbiAgICAgICAgICBjb25zdCBuMiA9IGxldmVsLm5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IGVkZ2UudG8pITtcbiAgICAgICAgICBjb25zdCBwMSA9IHRoaXMudG9TY3JlZW4objEueCwgbjEueSk7XG4gICAgICAgICAgY29uc3QgcDIgPSB0aGlzLnRvU2NyZWVuKG4yLngsIG4yLnkpO1xuICAgICAgICAgIGlmICh0aGlzLnBvaW50VG9TZWdtZW50RGlzdChweCwgcHksIHAxLngsIHAxLnksIHAyLngsIHAyLnkpIDw9IDI0KSB7XG4gICAgICAgICAgICBjb25zdCBvdGhlcklkID0gZ2V0RWRnZU90aGVyTm9kZShlZGdlLCB0aGlzLmV1bGVyQ3VycmVudE5vZGVJZCk7XG4gICAgICAgICAgICBpZiAob3RoZXJJZCkge1xuICAgICAgICAgICAgICBjb25zdCB0YXJnZXROb2RlID0gbGV2ZWwubm9kZXMuZmluZCgobikgPT4gbi5pZCA9PT0gb3RoZXJJZCk7XG4gICAgICAgICAgICAgIGlmICh0YXJnZXROb2RlKSB0aGlzLm9uRXVsZXJOb2RlVGFwKHRhcmdldE5vZGUpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcG9pbnRUb1NlZ21lbnREaXN0KHB4OiBudW1iZXIsIHB5OiBudW1iZXIsIHgxOiBudW1iZXIsIHkxOiBudW1iZXIsIHgyOiBudW1iZXIsIHkyOiBudW1iZXIpOiBudW1iZXIge1xuICAgIGNvbnN0IGR4ID0geDIgLSB4MTtcbiAgICBjb25zdCBkeSA9IHkyIC0geTE7XG4gICAgY29uc3QgbGVuU3EgPSBkeCAqIGR4ICsgZHkgKiBkeTtcbiAgICBpZiAobGVuU3EgPT09IDApIHJldHVybiBNYXRoLmh5cG90KHB4IC0geDEsIHB5IC0geTEpO1xuICAgIGNvbnN0IHQgPSBQaGFzZXIuTWF0aC5DbGFtcCgoKHB4IC0geDEpICogZHggKyAocHkgLSB5MSkgKiBkeSkgLyBsZW5TcSwgMCwgMSk7XG4gICAgcmV0dXJuIE1hdGguaHlwb3QocHggLSAoeDEgKyB0ICogZHgpLCBweSAtICh5MSArIHQgKiBkeSkpO1xuICB9XG5cbiAgcHJpdmF0ZSBvbkNsZWFyQ3Jvc3N3aW5kVGFwKGVkZ2U6IEVkZ2VEZWYsIG14OiBudW1iZXIsIG15OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjb3N0ID0gZWRnZS5jcm9zc3dpbmRDb3N0ID8/IDA7XG4gICAgdGhpcy5iYXR0ZXJ5IC09IGNvc3Q7XG4gICAgdGhpcy5jbGVhcmVkRWRnZUlkcy5hZGQoZWRnZS5pZCk7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCd3aW5kX2NsZWFyJyk7XG4gICAgdGhpcy5zcGF3blBvcHVwKG14LCBteSAtIDEyLCBgLSR7Y29zdH0lIEJBVFRFUllgLCAnI2Y1OWUwYicpO1xuXG4gICAgaWYgKHRoaXMuYmF0dGVyeSA8PSAwKSB7XG4gICAgICB0aGlzLmJhdHRlcnkgPSAwO1xuICAgICAgdGhpcy50cmlnZ2VyU2lnbmFsTG9zcygnQmF0dGVyeSBkZXBsZXRlZCB3aGlsZSBjbGVhcmluZyBjcm9zc3dpbmRzISBEcm9uZSB0ZWxlbWV0cnkgbG9zdC4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLmZyb250aWVyID0gY29tcHV0ZUZyb250aWVyKHRoaXMuY3VycmVudExldmVsLCB0aGlzLnNldHRsZWREaXN0YW5jZXMsIHRoaXMuY2xlYXJlZEVkZ2VJZHMpO1xuICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgIHRoaXMuaHVkLnNldFByb21wdChcbiAgICAgICdDUk9TU1dJTkQgQ0xFQVJFRCcsXG4gICAgICBgUm91dGUgJHtlZGdlLmZyb219XHUyMDEzJHtlZGdlLnRvfSAoY29zdCAke2VkZ2Uud2VpZ2h0fSkgaXMgbm93IG9wZW4hIEZyb250aWVyIGRpc3RhbmNlcyB1cGRhdGVkLmAsXG4gICAgICAnc3VjY2VzcydcbiAgICApO1xuICAgIHRoaXMucmVkcmF3R3JhcGgoKTtcbiAgfVxuXG4gIHByaXZhdGUgb25EaWprc3RyYU5vZGVUYXAobm9kZTogTm9kZURlZik6IHZvaWQge1xuICAgIGlmICh0aGlzLnNldHRsZWREaXN0YW5jZXMuaGFzKG5vZGUuaWQpKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3NlbGVjdCcpO1xuICAgICAgdGhpcy5odWQuc2V0UHJvbXB0KFxuICAgICAgICAnQUxSRUFEWSBTRVRUTEVEJyxcbiAgICAgICAgYFZpbGxhZ2UgJHtub2RlLmxhYmVsfSAoJHtub2RlLm5hbWV9KSBpcyBhbHJlYWR5IHNldHRsZWQgYXQgc2hvcnRlc3QgZGlzdGFuY2UgZD0ke3RoaXMuc2V0dGxlZERpc3RhbmNlcy5nZXQobm9kZS5pZCl9LmAsXG4gICAgICAgICdpbmZvJ1xuICAgICAgKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBlbnRyeSA9IHRoaXMuZnJvbnRpZXIuZW50cmllcy5nZXQobm9kZS5pZCk7XG4gICAgaWYgKCFlbnRyeSkge1xuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdlcnJvcicpO1xuICAgICAgdGhpcy5odWQuc2V0UHJvbXB0KFxuICAgICAgICAnVU5SRUFDSEFCTEUgVklMTEFHRScsXG4gICAgICAgIGBWaWxsYWdlICR7bm9kZS5sYWJlbH0gaXMgbm90IHlldCBhZGphY2VudCB0byBhIHNldHRsZWQgbm9kZSB2aWEgYW4gb3BlbiByb3V0ZS4gRXhwYW5kIGNsb3NlciBmcm9udGllciBub2RlcyBvciBjbGVhciBhIGNyb3Nzd2luZCBmaXJzdC5gLFxuICAgICAgICAnd2FybidcbiAgICAgICk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKCF0aGlzLmZyb250aWVyLm9wdGltYWxGcm9udGllcklkcy5oYXMobm9kZS5pZCkpIHtcbiAgICAgIC8vIEVkdWNhdGlvbmFsIERpamtzdHJhIGZlZWRiYWNrICsgc21hbGwgdGVsZW1ldHJ5IHNjYW4gcGVuYWx0eVxuICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdlcnJvcicpO1xuICAgICAgdGhpcy5iYXR0ZXJ5ID0gTWF0aC5tYXgoMCwgdGhpcy5iYXR0ZXJ5IC0gMTApO1xuICAgICAgY29uc3QgYmVzdElkcyA9IEFycmF5LmZyb20odGhpcy5mcm9udGllci5vcHRpbWFsRnJvbnRpZXJJZHMpLmpvaW4oJyBvciAnKTtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnRvU2NyZWVuKG5vZGUueCwgbm9kZS55KTtcbiAgICAgIHRoaXMuc3Bhd25Qb3B1cChwLngsIHAueSAtIDI2LCAnLTEwJSBTQ0FOJywgJyNmNDNmNWUnKTtcbiAgICAgIHRoaXMuY2FtZXJhcy5tYWluLnNoYWtlKDE0MCwgMC4wMDQpO1xuXG4gICAgICBpZiAodGhpcy5iYXR0ZXJ5IDw9IDApIHtcbiAgICAgICAgdGhpcy50cmlnZ2VyU2lnbmFsTG9zcygnQmF0dGVyeSBkZXBsZXRlZCBmcm9tIHJlcGVhdGVkIHN1Ym9wdGltYWwgcm91dGUgc2NhbnMhJyk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgdGhpcy5zeW5jSHVkKCk7XG4gICAgICB0aGlzLmh1ZC5zZXRQcm9tcHQoXG4gICAgICAgICdTVUJPUFRJTUFMIEZST05USUVSIENIT0lDRSAoLTEwJSBCQVRURVJZKScsXG4gICAgICAgIGBWaWxsYWdlICR7bm9kZS5sYWJlbH0gaGFzIGN1bXVsYXRpdmUgY29zdCBkPSR7ZW50cnkuZGlzdGFuY2V9LCBidXQgZnJvbnRpZXIgbm9kZSAke2Jlc3RJZHN9IGlzIGxvd2VyIChkPSR7dGhpcy5mcm9udGllci5taW5EaXN0YW5jZX0pLiBEaWprc3RyYSBhbHdheXMgc2V0dGxlcyB0aGUgbG93ZXN0LWNvc3QgZnJvbnRpZXIgbm9kZSFgLFxuICAgICAgICAnZXJyb3InXG4gICAgICApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFZhbGlkIGdyZWVkeSBEaWprc3RyYSBleHBhbnNpb24hXG4gICAgdGhpcy5zZXR0bGVkRGlzdGFuY2VzLnNldChub2RlLmlkLCBlbnRyeS5kaXN0YW5jZSk7XG4gICAgdGhpcy5wYXJlbnROb2RlTWFwLnNldChub2RlLmlkLCBlbnRyeS5wYXJlbnROb2RlSWQpO1xuICAgIHRoaXMucGFyZW50RWRnZU1hcC5zZXQobm9kZS5pZCwgZW50cnkucGFyZW50RWRnZUlkKTtcbiAgICB0aGlzLnNjb3JlICs9IDUwO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgncmVsYXgnKTtcblxuICAgIGNvbnN0IHAgPSB0aGlzLnRvU2NyZWVuKG5vZGUueCwgbm9kZS55KTtcbiAgICB0aGlzLnNwYXduUG9wdXAocC54LCBwLnkgLSAyOCwgYFNFVFRMRUQgZD0ke2VudHJ5LmRpc3RhbmNlfWAsICcjMzRkMzk5Jyk7XG5cbiAgICAvLyBDaGVjayBpZiBUYXJnZXQgVmlsbGFnZSByZWFjaGVkIVxuICAgIGlmIChub2RlLmlzVGFyZ2V0KSB7XG4gICAgICBjb25zdCBodWIgPSB0aGlzLmN1cnJlbnRMZXZlbC5ub2Rlcy5maW5kKChuKSA9PiBuLmlzSHViKSA/PyB0aGlzLmN1cnJlbnRMZXZlbC5ub2Rlc1swXTtcbiAgICAgIHRoaXMuc2hvcnRlc3RQYXRoTm9kZUlkcyA9IHJlY29uc3RydWN0U2hvcnRlc3RQYXRoKHRoaXMucGFyZW50Tm9kZU1hcCwgaHViLmlkLCBub2RlLmlkKTtcbiAgICAgIHRoaXMuc2hvcnRlc3RQYXRoQ29zdCA9IGVudHJ5LmRpc3RhbmNlO1xuICAgICAgdGhpcy5zY29yZSArPSAxNTA7XG4gICAgICB0aGlzLmJlZ2luRGlqa3N0cmFGbGlnaHQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLmZyb250aWVyID0gY29tcHV0ZUZyb250aWVyKHRoaXMuY3VycmVudExldmVsLCB0aGlzLnNldHRsZWREaXN0YW5jZXMsIHRoaXMuY2xlYXJlZEVkZ2VJZHMpO1xuICAgIHRoaXMuc3luY0h1ZCgpO1xuXG4gICAgaWYgKHRoaXMuZnJvbnRpZXIuZW50cmllcy5zaXplID09PSAwKSB7XG4gICAgICB0aGlzLmh1ZC5zZXRQcm9tcHQoXG4gICAgICAgICdGUk9OVElFUiBCTE9DS0VEIEJZIENST1NTV0lORFMnLFxuICAgICAgICAnQWxsIHJlbWFpbmluZyByb3V0ZXMgYXJlIGJsb2NrZWQgYnkgYW1iZXIgY3Jvc3N3aW5kcyEgVGFwIGEgY3Jvc3N3aW5kIGJhZGdlIHRvIGNsZWFyIGl0IHdpdGggYmF0dGVyeS4nLFxuICAgICAgICAnd2FybidcbiAgICAgICk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IG5leHRCZXN0ID0gQXJyYXkuZnJvbSh0aGlzLmZyb250aWVyLm9wdGltYWxGcm9udGllcklkcykuam9pbignLycpO1xuICAgICAgdGhpcy5odWQuc2V0UHJvbXB0KFxuICAgICAgICBgU0VUVExFRCAke25vZGUubGFiZWx9IChkPSR7ZW50cnkuZGlzdGFuY2V9KWAsXG4gICAgICAgIGBOZWlnaGJvcnMgcmVsYXhlZCEgUGljayB0aGUgbmV4dCBsb3dlc3QtY29zdCBmcm9udGllciB2aWxsYWdlIChsb3dlc3QgZD0ke3RoaXMuZnJvbnRpZXIubWluRGlzdGFuY2V9LCBlLmcuICR7bmV4dEJlc3R9KS5gLFxuICAgICAgICAnc3VjY2VzcydcbiAgICAgICk7XG4gICAgfVxuXG4gICAgdGhpcy5yZWRyYXdHcmFwaCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBiZWdpbkRpamtzdHJhRmxpZ2h0KCk6IHZvaWQge1xuICAgIHRoaXMucGhhc2UgPSAnZGlqa3N0cmFfZmx5JztcbiAgICB0aGlzLmFjdGl2ZUZseVR5cGUgPSAnZGlqa3N0cmEnO1xuICAgIHRoaXMuZmx5UGF0aCA9IHRoaXMuc2hvcnRlc3RQYXRoTm9kZUlkcy5tYXAoKGlkKSA9PiB7XG4gICAgICBjb25zdCBuID0gdGhpcy5jdXJyZW50TGV2ZWwubm9kZXMuZmluZCgobmQpID0+IG5kLmlkID09PSBpZCkhO1xuICAgICAgcmV0dXJuIHRoaXMudG9TY3JlZW4obi54LCBuLnkpO1xuICAgIH0pO1xuICAgIHRoaXMuZmx5U2VnbWVudEluZGV4ID0gMDtcbiAgICB0aGlzLmZseVNlZ21lbnRQcm9ncmVzcyA9IDA7XG4gICAgdGhpcy5mbHlUcmFpbFBvaW50cyA9IHRoaXMuZmx5UGF0aC5sZW5ndGggPiAwID8gW3sgLi4udGhpcy5mbHlQYXRoWzBdIH1dIDogW107XG4gICAgdGhpcy5mbHlDb21wbGV0ZURlbGF5ID0gMDtcblxuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnZHJvbmVfZmx5Jyk7XG4gICAgdGhpcy5zeW5jSHVkKCk7XG4gICAgdGhpcy5odWQuc2V0UHJvbXB0KFxuICAgICAgJ1NIT1JURVNUIFBBVEggTE9DS0VEIFx1MjAxNCBESVNQQVRDSElORyBTVVBQTFkgRFJPTkUnLFxuICAgICAgYE9wdGltYWwgcm91dGUgJHt0aGlzLnNob3J0ZXN0UGF0aE5vZGVJZHMuam9pbignIFx1MjE5MiAnKX0gKHRvdGFsIHdpbmQgY29zdDogJHt0aGlzLnNob3J0ZXN0UGF0aENvc3R9KS4gUHJlcGFyaW5nIFBoYXNlIDIgRXVsZXIgaW5zcGVjdGlvbi4uLmAsXG4gICAgICAnc3VjY2VzcydcbiAgICApO1xuICAgIHRoaXMucmVkcmF3R3JhcGgoKTtcbiAgfVxuXG4gIHByaXZhdGUgZW50ZXJFdWxlckNoZWNrUGhhc2UoKTogdm9pZCB7XG4gICAgdGhpcy5waGFzZSA9ICdldWxlcl9jaGVjayc7XG4gICAgdGhpcy5hY3RpdmVGbHlUeXBlID0gJ25vbmUnO1xuICAgIHRoaXMuZmx5VHJhaWxQb2ludHMgPSBbXTtcbiAgICB0aGlzLnN1cHBseURyb25lLnNldFZpc2libGUoZmFsc2UpO1xuICAgIHRoaXMuaW5zcGVjdGlvbkRyb25lLnNldFZpc2libGUoZmFsc2UpO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgncGhhc2VfY2xlYXInKTtcblxuICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgIHRoaXMuaHVkLnNldEFjdGlvbkJhcignZXVsZXJfY2hlY2snKTtcbiAgICB0aGlzLmh1ZC5zZXRQcm9tcHQoXG4gICAgICAnUEhBU0UgMjogRVVMRVIgQlJJREdFIElOU1BFQ1RJT04gQ0hFQ0snLFxuICAgICAgJ0luc3BlY3QgdGhlIERFRyBiYWRnZXMgb24gZXZlcnkgdmlsbGFnZS4gQ291bnQgT0RELWRlZ3JlZSB2ZXJ0aWNlcyAoYW1iZXIpLiBDYW4gdGhlIGluc3BlY3Rpb24gZHJvbmUgY3Jvc3MgZXZlcnkgYnJpZGdlIGV4YWN0bHkgb25jZT8gKDAgb3IgMiBvZGQgPSBQb3NzaWJsZTsgPjIgb2RkID0gSW1wb3NzaWJsZSknLFxuICAgICAgJ3dhcm4nXG4gICAgKTtcbiAgICB0aGlzLnJlZHJhd0dyYXBoKCk7XG4gIH1cblxuICBwdWJsaWMgc3VibWl0RXVsZXJWZXJkaWN0KGNsYWltZWRQb3NzaWJsZTogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAnZXVsZXJfY2hlY2snKSByZXR1cm47XG5cbiAgICBjb25zdCBvZGRDb3VudCA9IHRoaXMuZXVsZXJJbmZvLm9kZE5vZGVJZHMubGVuZ3RoO1xuICAgIGNvbnN0IG9kZExpc3QgPSB0aGlzLmV1bGVySW5mby5vZGROb2RlSWRzLmpvaW4oJywgJyk7XG5cbiAgICBpZiAoY2xhaW1lZFBvc3NpYmxlICE9PSB0aGlzLmV1bGVySW5mby5pc1Bvc3NpYmxlKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2Vycm9yJyk7XG4gICAgICB0aGlzLmJhdHRlcnkgPSBNYXRoLm1heCgwLCB0aGlzLmJhdHRlcnkgLSAxNSk7XG4gICAgICB0aGlzLmNhbWVyYXMubWFpbi5zaGFrZSgxNjAsIDAuMDA1KTtcblxuICAgICAgaWYgKHRoaXMuYmF0dGVyeSA8PSAwKSB7XG4gICAgICAgIHRoaXMudHJpZ2dlclNpZ25hbExvc3MoJ0JhdHRlcnkgZGVwbGV0ZWQgZnJvbSBmYWlsZWQgRXVsZXIgbmV0d29yayBkaWFnbm9zdGljcyEnKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICB0aGlzLnN5bmNIdWQoKTtcbiAgICAgIGNvbnN0IHJlYXNvbiA9IHRoaXMuZXVsZXJJbmZvLmlzUG9zc2libGVcbiAgICAgICAgPyBgQ2hlY2sgdGhlIGFtYmVyIGJhZGdlcyBhZ2FpbjogdGhlcmUgYXJlICR7b2RkQ291bnR9IG9kZC1kZWdyZWUgdmVydGljZXMgKCR7b2RkTGlzdCB8fCAnbm9uZSd9KS4gMCBvciAyIG9kZCB2ZXJ0aWNlcyBtZWFucyBhbiBFdWxlciB0b3VyIElTIHBvc3NpYmxlIWBcbiAgICAgICAgOiBgQ2hlY2sgdGhlIGFtYmVyIGJhZGdlcyBhZ2FpbjogdGhlcmUgYXJlICR7b2RkQ291bnR9IG9kZC1kZWdyZWUgdmVydGljZXMgKCR7b2RkTGlzdH0pLiBNb3JlIHRoYW4gMiBvZGQgdmVydGljZXMgbWFrZXMgYSBvbmUtc3Ryb2tlIEV1bGVyIHRvdXIgSU1QT1NTSUJMRSFgO1xuICAgICAgdGhpcy5odWQuc2V0UHJvbXB0KCdJTkNPUlJFQ1QgRVVMRVIgUFJPT0YgKC0xNSUgQkFUVEVSWSknLCByZWFzb24sICdlcnJvcicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIENvcnJlY3QgRXVsZXIgdmVyZGljdCFcbiAgICB0aGlzLnNjb3JlICs9IDIwMDtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3BoYXNlX2NsZWFyJyk7XG5cbiAgICBpZiAoIXRoaXMuZXVsZXJJbmZvLmlzUG9zc2libGUpIHtcbiAgICAgIC8vIFByb3ZlbiBpbXBvc3NpYmxlIC0+IExldmVsIENvbXBsZXRlIVxuICAgICAgdGhpcy5jb21wbGV0ZUxldmVsKFxuICAgICAgICBgUHJvdmVuIElNUE9TU0lCTEU6ICR7b2RkQ291bnR9IG9kZC1kZWdyZWUgdmVydGljZXMgKCR7b2RkTGlzdH0pIHByZXZlbnQgYSBvbmUtc3Ryb2tlIEV1bGVyIHRvdXIuYFxuICAgICAgKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBQb3NzaWJsZSEgVHJhbnNpdGlvbiB0byBQaGFzZSAyQjogVHJhY2UgZXZlcnkgYnJpZGdlIG9uY2UhXG4gICAgdGhpcy5waGFzZSA9ICdldWxlcl90cmFjZSc7XG4gICAgdGhpcy5ldWxlckN1cnJlbnROb2RlSWQgPSBudWxsO1xuICAgIHRoaXMuY3Jvc3NlZEVkZ2VJZHMuY2xlYXIoKTtcbiAgICB0aGlzLmV1bGVyU3RlcEhpc3RvcnkgPSBbXTtcbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgICB0aGlzLmh1ZC5zZXRBY3Rpb25CYXIoJ2V1bGVyX3RyYWNlJywgMCwgdGhpcy5jdXJyZW50TGV2ZWwuZWRnZXMubGVuZ3RoKTtcblxuICAgIGlmICh0aGlzLmV1bGVySW5mby5pc0NpcmN1aXQpIHtcbiAgICAgIHRoaXMuaHVkLnNldFByb21wdChcbiAgICAgICAgJ0VVTEVSIENJUkNVSVQgQ09ORklSTUVEICgwIE9ERCBWRVJUSUNFUyknLFxuICAgICAgICAnVGFwIEFOWSB2aWxsYWdlIHRvIGxhdW5jaCB0aGUgaW5zcGVjdGlvbiBkcm9uZSwgdGhlbiBjcm9zcyBldmVyeSBicmlkZ2UgZXhhY3RseSBvbmNlIScsXG4gICAgICAgICdzdWNjZXNzJ1xuICAgICAgKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5odWQuc2V0UHJvbXB0KFxuICAgICAgICBgRVVMRVIgUEFUSCBDT05GSVJNRUQgKDIgT0REIFZFUlRJQ0VTOiAke29kZExpc3R9KWAsXG4gICAgICAgIGBUYXAgYW4gT0RELWRlZ3JlZSB2aWxsYWdlICgke29kZExpc3R9KSB0byBsYXVuY2ggdGhlIGluc3BlY3Rpb24gZHJvbmUsIHRoZW4gY3Jvc3MgZXZlcnkgYnJpZGdlIG9uY2UhYCxcbiAgICAgICAgJ3N1Y2Nlc3MnXG4gICAgICApO1xuICAgIH1cbiAgICB0aGlzLnJlZHJhd0dyYXBoKCk7XG4gIH1cblxuICBwcml2YXRlIG9uRXVsZXJOb2RlVGFwKG5vZGU6IE5vZGVEZWYpOiB2b2lkIHtcbiAgICBjb25zdCBsZXZlbCA9IHRoaXMuY3VycmVudExldmVsO1xuXG4gICAgLy8gTGF1bmNoaW5nIHRoZSBpbnNwZWN0aW9uIGRyb25lIG9uIHRoZSBmaXJzdCB0YXBcbiAgICBpZiAoIXRoaXMuZXVsZXJDdXJyZW50Tm9kZUlkKSB7XG4gICAgICBpZiAoIXRoaXMuZXVsZXJJbmZvLmlzQ2lyY3VpdCAmJiAhdGhpcy5ldWxlckluZm8ub2RkTm9kZUlkcy5pbmNsdWRlcyhub2RlLmlkKSkge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2Vycm9yJyk7XG4gICAgICAgIHRoaXMuaHVkLnNldFByb21wdChcbiAgICAgICAgICAnU1RBUlQgQVQgQU4gT0RELURFR1JFRSBWRVJURVgnLFxuICAgICAgICAgIGBUaGlzIGlzbGFuZCBoYXMgMiBvZGQtZGVncmVlIHZlcnRpY2VzICgke3RoaXMuZXVsZXJJbmZvLm9kZE5vZGVJZHMuam9pbignICYgJyl9KS4gQW4gRXVsZXIgcGF0aCBNVVNUIHN0YXJ0IGF0IG9uZSBvZiB0aGVtIWAsXG4gICAgICAgICAgJ3dhcm4nXG4gICAgICAgICk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgdGhpcy5ldWxlckN1cnJlbnROb2RlSWQgPSBub2RlLmlkO1xuICAgICAgY29uc3QgcCA9IHRoaXMudG9TY3JlZW4obm9kZS54LCBub2RlLnkpO1xuICAgICAgdGhpcy5pbnNwZWN0aW9uRHJvbmVcbiAgICAgICAgLnNldFBvc2l0aW9uKHAueCwgcC55KVxuICAgICAgICAuc2V0Um90YXRpb24oMClcbiAgICAgICAgLnNldFNjYWxlKHRoaXMuZHJvbmVTY2FsZSlcbiAgICAgICAgLnNldFZpc2libGUodHJ1ZSk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3NlbGVjdCcpO1xuICAgICAgdGhpcy5zcGF3blBvcHVwKHAueCwgcC55IC0gMjgsICdMQVVOQ0hFRCcsICcjZjU5ZTBiJyk7XG4gICAgICB0aGlzLmh1ZC5zZXRQcm9tcHQoXG4gICAgICAgIGBJTlNQRUNUSU9OIERST05FIEFUICR7bm9kZS5sYWJlbH0gKCR7bm9kZS5uYW1lfSlgLFxuICAgICAgICAnVGFwIGEgZ2xvd2luZyBhbWJlciBicmlkZ2Ugb3IgY29ubmVjdGVkIHZpbGxhZ2UgdG8gY3Jvc3MgaXQuIENyb3NzIGV2ZXJ5IGJyaWRnZSBleGFjdGx5IG9uY2UhJyxcbiAgICAgICAgJ2luZm8nXG4gICAgICApO1xuICAgICAgdGhpcy5yZWRyYXdHcmFwaCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmIChub2RlLmlkID09PSB0aGlzLmV1bGVyQ3VycmVudE5vZGVJZCkgcmV0dXJuO1xuXG4gICAgLy8gRmluZCBhbiB1bmNyb3NzZWQgZWRnZSBiZXR3ZWVuIGV1bGVyQ3VycmVudE5vZGVJZCBhbmQgbm9kZS5pZFxuICAgIGNvbnN0IGVkZ2UgPSBsZXZlbC5lZGdlcy5maW5kKFxuICAgICAgKGUpID0+XG4gICAgICAgICF0aGlzLmNyb3NzZWRFZGdlSWRzLmhhcyhlLmlkKSAmJlxuICAgICAgICAoKGUuZnJvbSA9PT0gdGhpcy5ldWxlckN1cnJlbnROb2RlSWQgJiYgZS50byA9PT0gbm9kZS5pZCkgfHxcbiAgICAgICAgICAoZS50byA9PT0gdGhpcy5ldWxlckN1cnJlbnROb2RlSWQgJiYgZS5mcm9tID09PSBub2RlLmlkKSlcbiAgICApO1xuXG4gICAgaWYgKCFlZGdlKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2Vycm9yJyk7XG4gICAgICB0aGlzLmh1ZC5zZXRQcm9tcHQoXG4gICAgICAgICdOTyBBVkFJTEFCTEUgQlJJREdFJyxcbiAgICAgICAgYFRoZXJlIGlzIG5vIHVuY3Jvc3NlZCBicmlkZ2UgZGlyZWN0bHkgZnJvbSAke3RoaXMuZXVsZXJDdXJyZW50Tm9kZUlkfSB0byAke25vZGUubGFiZWx9LiBGb2xsb3cgdGhlIHB1bHNpbmcgYW1iZXIgYnJpZGdlcyFgLFxuICAgICAgICAnd2FybidcbiAgICAgICk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gQ3Jvc3MgdGhlIGJyaWRnZSFcbiAgICBjb25zdCBmcm9tTm9kZSA9IGxldmVsLm5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IHRoaXMuZXVsZXJDdXJyZW50Tm9kZUlkKSE7XG4gICAgdGhpcy5jcm9zc2VkRWRnZUlkcy5hZGQoZWRnZS5pZCk7XG4gICAgdGhpcy5ldWxlclN0ZXBIaXN0b3J5LnB1c2goeyBlZGdlSWQ6IGVkZ2UuaWQsIGZyb21Ob2RlOiBmcm9tTm9kZS5pZCB9KTtcbiAgICB0aGlzLmV1bGVyQ3VycmVudE5vZGVJZCA9IG5vZGUuaWQ7XG4gICAgdGhpcy5zY29yZSArPSA0MDtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2JyaWRnZV9jcm9zcycpO1xuXG4gICAgLy8gQW5pbWF0ZSBpbnNwZWN0aW9uIGRyb25lIGZseWluZyBhY3Jvc3MgdGhlIGJyaWRnZVxuICAgIHRoaXMuYWN0aXZlRmx5VHlwZSA9ICdldWxlcic7XG4gICAgdGhpcy5mbHlQYXRoID0gW3RoaXMudG9TY3JlZW4oZnJvbU5vZGUueCwgZnJvbU5vZGUueSksIHRoaXMudG9TY3JlZW4obm9kZS54LCBub2RlLnkpXTtcbiAgICB0aGlzLmZseVNlZ21lbnRJbmRleCA9IDA7XG4gICAgdGhpcy5mbHlTZWdtZW50UHJvZ3Jlc3MgPSAwO1xuICAgIHRoaXMuZmx5Q29tcGxldGVEZWxheSA9IDA7XG5cbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgICB0aGlzLmh1ZC5zZXRBY3Rpb25CYXIoJ2V1bGVyX3RyYWNlJywgdGhpcy5jcm9zc2VkRWRnZUlkcy5zaXplLCBsZXZlbC5lZGdlcy5sZW5ndGgpO1xuICAgIHRoaXMucmVkcmF3R3JhcGgoKTtcbiAgfVxuXG4gIHB1YmxpYyByZXNldEV1bGVyVG91cigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ2V1bGVyX3RyYWNlJykgcmV0dXJuO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnc2VsZWN0Jyk7XG4gICAgdGhpcy5ldWxlckN1cnJlbnROb2RlSWQgPSBudWxsO1xuICAgIHRoaXMuY3Jvc3NlZEVkZ2VJZHMuY2xlYXIoKTtcbiAgICB0aGlzLmV1bGVyU3RlcEhpc3RvcnkgPSBbXTtcbiAgICB0aGlzLmFjdGl2ZUZseVR5cGUgPSAnbm9uZSc7XG4gICAgdGhpcy5pbnNwZWN0aW9uRHJvbmUuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgdGhpcy5zeW5jSHVkKCk7XG4gICAgdGhpcy5odWQuc2V0QWN0aW9uQmFyKCdldWxlcl90cmFjZScsIDAsIHRoaXMuY3VycmVudExldmVsLmVkZ2VzLmxlbmd0aCk7XG4gICAgdGhpcy5odWQuc2V0UHJvbXB0KFxuICAgICAgJ1RPVVIgUkVTRVQnLFxuICAgICAgdGhpcy5ldWxlckluZm8uaXNDaXJjdWl0XG4gICAgICAgID8gJ1RhcCBhbnkgdmlsbGFnZSB0byByZWxhdW5jaCB0aGUgaW5zcGVjdGlvbiBkcm9uZS4nXG4gICAgICAgIDogYFRhcCBhbiBvZGQtZGVncmVlIHZpbGxhZ2UgKCR7dGhpcy5ldWxlckluZm8ub2RkTm9kZUlkcy5qb2luKCcgb3IgJyl9KSB0byByZWxhdW5jaCB0aGUgaW5zcGVjdGlvbiBkcm9uZS5gLFxuICAgICAgJ2luZm8nXG4gICAgKTtcbiAgICB0aGlzLnJlZHJhd0dyYXBoKCk7XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJTaWduYWxMb3NzKHJlYXNvbjogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5waGFzZSA9ICdzaWduYWxfbG9zcyc7XG4gICAgdGhpcy5hY3RpdmVGbHlUeXBlID0gJ25vbmUnO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnc2lnbmFsX2xvc3MnKTtcbiAgICB0aGlzLmNhbWVyYXMubWFpbi5zaGFrZSgyNjAsIDAuMDA4KTtcbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgICB0aGlzLmh1ZC5zaG93TW9kYWwoe1xuICAgICAgZXllYnJvdzogJ0NSSVRJQ0FMIEZBSUxVUkUgXHUyMDE0IDAlIEJBVFRFUlknLFxuICAgICAgdGl0bGU6ICdTSUdOQUwgTE9TUycsXG4gICAgICBib2R5OiBgJHtyZWFzb259IEZ1bGwgbmV0d29yayByZXN0YXJ0IHJlcXVpcmVkIGZvciAke3RoaXMuY3VycmVudExldmVsLm5hbWV9LmAsXG4gICAgICB0b25lOiAnZGFuZ2VyJyxcbiAgICAgIHN0YXRzOiBbXG4gICAgICAgIHsgbGFiZWw6ICdJU0xBTkQnLCB2YWx1ZTogYCR7dGhpcy5sZXZlbEluZGV4ICsgMX0vJHtMRVZFTFMubGVuZ3RofWAgfSxcbiAgICAgICAgeyBsYWJlbDogJ0JBVFRFUlknLCB2YWx1ZTogJzAlJyB9LFxuICAgICAgICB7IGxhYmVsOiAnU0NPUkUnLCB2YWx1ZTogU3RyaW5nKHRoaXMuc2NvcmUpIH0sXG4gICAgICBdLFxuICAgICAgcHJpbWFyeUxhYmVsOiAnUkVTVEFSVCBORVRXT1JLJyxcbiAgICAgIHByaW1hcnlTdHlsZTogJ2RhbmdlcicsXG4gICAgICBvblByaW1hcnk6ICgpID0+IHRoaXMucmVzdGFydEN1cnJlbnRMZXZlbCgpLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBjb21wbGV0ZUxldmVsKGV1bGVyU3VtbWFyeTogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgYmF0dGVyeUJvbnVzID0gTWF0aC5yb3VuZCh0aGlzLmJhdHRlcnkgKiAzKTtcbiAgICB0aGlzLnNjb3JlICs9IGJhdHRlcnlCb251cztcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3BoYXNlX2NsZWFyJyk7XG5cbiAgICBjb25zdCBpc0xhc3QgPSB0aGlzLmxldmVsSW5kZXggKyAxID49IExFVkVMUy5sZW5ndGg7XG4gICAgdGhpcy5waGFzZSA9IGlzTGFzdCA/ICdjYW1wYWlnbl9jb21wbGV0ZScgOiAnbGV2ZWxfY29tcGxldGUnO1xuICAgIHRoaXMuc3luY0h1ZCgpO1xuXG4gICAgdGhpcy5odWQuc2hvd01vZGFsKHtcbiAgICAgIGV5ZWJyb3c6IGlzTGFzdCA/ICdBTEwgQVJDSElQRUxBR08gTkVUV09SS1MgVkVSSUZJRUQnIDogYElTTEFORCAke3RoaXMubGV2ZWxJbmRleCArIDF9IENPTVBMRVRFYCxcbiAgICAgIHRpdGxlOiBpc0xhc3QgPyAnQ0FNUEFJR04gQ09NUExFVEUhJyA6IGAke3RoaXMuY3VycmVudExldmVsLm5hbWV9IENMRUFSRURgLFxuICAgICAgYm9keTogYFNob3J0ZXN0LXBhdGggZGVsaXZlcnkgY29tcGxldGVkIChjb3N0ICR7dGhpcy5zaG9ydGVzdFBhdGhDb3N0fSkuICR7ZXVsZXJTdW1tYXJ5fWAsXG4gICAgICB0b25lOiAnc3VjY2VzcycsXG4gICAgICBzdGF0czogW1xuICAgICAgICB7IGxhYmVsOiAnU0hPUlRFU1QgQ09TVCcsIHZhbHVlOiBTdHJpbmcodGhpcy5zaG9ydGVzdFBhdGhDb3N0KSB9LFxuICAgICAgICB7IGxhYmVsOiAnQkFUVEVSWSBMRUZUJywgdmFsdWU6IGAke01hdGgucm91bmQodGhpcy5iYXR0ZXJ5KX0lYCB9LFxuICAgICAgICB7IGxhYmVsOiAnVE9UQUwgU0NPUkUnLCB2YWx1ZTogU3RyaW5nKHRoaXMuc2NvcmUpIH0sXG4gICAgICBdLFxuICAgICAgcHJpbWFyeUxhYmVsOiBpc0xhc3QgPyAnUExBWSBBR0FJTicgOiAnTkVYVCBJU0xBTkQnLFxuICAgICAgcHJpbWFyeVN0eWxlOiAncHJpbWFyeScsXG4gICAgICBvblByaW1hcnk6ICgpID0+IHRoaXMubmV4dExldmVsKCksXG4gICAgICBzZWNvbmRhcnlMYWJlbDogJ1JFUExBWSBJU0xBTkQnLFxuICAgICAgb25TZWNvbmRhcnk6ICgpID0+IHRoaXMucmVzdGFydEN1cnJlbnRMZXZlbCgpLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3blBvcHVwKHg6IG51bWJlciwgeTogbnVtYmVyLCBsYWJlbDogc3RyaW5nLCBjb2xvcjogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgdGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCh4LCB5LCBsYWJlbCwge1xuICAgICAgICBmb250RmFtaWx5OiAnQ2hha3JhUGV0Y2gsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzE0cHgnLFxuICAgICAgICBjb2xvcixcbiAgICAgICAgc3Ryb2tlOiAnIzA2MTAxYycsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNCxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSwgMC41KVxuICAgICAgLnNldERlcHRoKDMwKTtcbiAgICB0aGlzLnBvcHVwcy5wdXNoKHsgdGV4dCwgZWxhcHNlZDogMCwgZHVyYXRpb246IDAuOTUsIHN0YXJ0WTogeSB9KTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY0h1ZCgpOiB2b2lkIHtcbiAgICBjb25zdCBsZXZlbCA9IHRoaXMuY3VycmVudExldmVsO1xuICAgIGxldCBtZXRyaWNMYWJlbCA9ICdMT1dFU1QgRlJPTlRJRVInO1xuICAgIGxldCBtZXRyaWNWYWx1ZSA9XG4gICAgICB0aGlzLmZyb250aWVyLm1pbkRpc3RhbmNlIDwgSW5maW5pdHkgPyBgZD0ke3RoaXMuZnJvbnRpZXIubWluRGlzdGFuY2V9YCA6ICdCTE9DS0VEJztcblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnZGlqa3N0cmFfZmx5Jykge1xuICAgICAgbWV0cmljTGFiZWwgPSAnU0hPUlRFU1QgQ09TVCc7XG4gICAgICBtZXRyaWNWYWx1ZSA9IFN0cmluZyh0aGlzLnNob3J0ZXN0UGF0aENvc3QpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5waGFzZSA9PT0gJ2V1bGVyX2NoZWNrJykge1xuICAgICAgbWV0cmljTGFiZWwgPSAnQlJJREdFUyc7XG4gICAgICBtZXRyaWNWYWx1ZSA9IFN0cmluZyhsZXZlbC5lZGdlcy5sZW5ndGgpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5waGFzZSA9PT0gJ2V1bGVyX3RyYWNlJykge1xuICAgICAgbWV0cmljTGFiZWwgPSAnQ1JPU1NFRCc7XG4gICAgICBtZXRyaWNWYWx1ZSA9IGAke3RoaXMuY3Jvc3NlZEVkZ2VJZHMuc2l6ZX0vJHtsZXZlbC5lZGdlcy5sZW5ndGh9YDtcbiAgICB9XG5cbiAgICB0aGlzLmh1ZC51cGRhdGVIZWFkZXIoe1xuICAgICAgbGV2ZWxJbmRleDogdGhpcy5sZXZlbEluZGV4LFxuICAgICAgdG90YWxMZXZlbHM6IExFVkVMUy5sZW5ndGgsXG4gICAgICBsZXZlbE5hbWU6IGxldmVsLm5hbWUsXG4gICAgICBwaGFzZTogdGhpcy5waGFzZSxcbiAgICAgIGJhdHRlcnk6IHRoaXMuYmF0dGVyeSxcbiAgICAgIG1ldHJpY0xhYmVsLFxuICAgICAgbWV0cmljVmFsdWUsXG4gICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVkcmF3R3JhcGgoKTogdm9pZCB7XG4gICAgY29uc3QgbGV2ZWwgPSB0aGlzLmN1cnJlbnRMZXZlbDtcbiAgICBjb25zdCBpc0V1bGVyID0gdGhpcy5waGFzZSA9PT0gJ2V1bGVyX2NoZWNrJyB8fCB0aGlzLnBoYXNlID09PSAnZXVsZXJfdHJhY2UnO1xuICAgIGNvbnN0IHB1bHNlID0gMC41ICsgMC41ICogTWF0aC5zaW4odGhpcy5zaW1UaW1lICogNC41KTtcblxuICAgIHRoaXMuZWRnZUdmeC5jbGVhcigpO1xuICAgIHRoaXMubm9kZVJpbmdHZnguY2xlYXIoKTtcblxuICAgIC8vIERyYXcgRWRnZXNcbiAgICBmb3IgKGNvbnN0IGVkZ2Ugb2YgbGV2ZWwuZWRnZXMpIHtcbiAgICAgIGNvbnN0IG4xID0gbGV2ZWwubm9kZXMuZmluZCgobikgPT4gbi5pZCA9PT0gZWRnZS5mcm9tKSE7XG4gICAgICBjb25zdCBuMiA9IGxldmVsLm5vZGVzLmZpbmQoKG4pID0+IG4uaWQgPT09IGVkZ2UudG8pITtcbiAgICAgIGNvbnN0IHAxID0gdGhpcy50b1NjcmVlbihuMS54LCBuMS55KTtcbiAgICAgIGNvbnN0IHAyID0gdGhpcy50b1NjcmVlbihuMi54LCBuMi55KTtcblxuICAgICAgY29uc3QgZXYgPSB0aGlzLmVkZ2VWaXN1YWxzLmdldChlZGdlLmlkKSE7XG4gICAgICBjb25zdCBibG9ja2VkID0gIWlzRXVsZXIgJiYgaXNFZGdlQmxvY2tlZChlZGdlLCB0aGlzLmNsZWFyZWRFZGdlSWRzKTtcblxuICAgICAgbGV0IGxpbmVDb2xvciA9IDB4MmE1ZjdhO1xuICAgICAgbGV0IGdsb3dDb2xvciA9IDB4MTY0ZTYzO1xuICAgICAgbGV0IGxpbmVXaWR0aCA9IDMuNTtcbiAgICAgIGxldCBnbG93QWxwaGEgPSAwLjI1O1xuXG4gICAgICBpZiAoIWlzRXVsZXIpIHtcbiAgICAgICAgY29uc3QgaXNTZXR0bGVkVHJlZSA9XG4gICAgICAgICAgdGhpcy5wYXJlbnRFZGdlTWFwLmdldChlZGdlLmZyb20pID09PSBlZGdlLmlkIHx8XG4gICAgICAgICAgdGhpcy5wYXJlbnRFZGdlTWFwLmdldChlZGdlLnRvKSA9PT0gZWRnZS5pZDtcbiAgICAgICAgY29uc3QgaXNTaG9ydGVzdCA9XG4gICAgICAgICAgdGhpcy5zaG9ydGVzdFBhdGhOb2RlSWRzLmxlbmd0aCA+IDEgJiZcbiAgICAgICAgICB0aGlzLmlzRWRnZUluUGF0aChlZGdlLCB0aGlzLnNob3J0ZXN0UGF0aE5vZGVJZHMpO1xuICAgICAgICBjb25zdCBpc0Zyb250aWVyRWRnZSA9XG4gICAgICAgICAgIWJsb2NrZWQgJiZcbiAgICAgICAgICAoKHRoaXMuc2V0dGxlZERpc3RhbmNlcy5oYXMoZWRnZS5mcm9tKSAmJiB0aGlzLmZyb250aWVyLmVudHJpZXMuaGFzKGVkZ2UudG8pKSB8fFxuICAgICAgICAgICAgKHRoaXMuc2V0dGxlZERpc3RhbmNlcy5oYXMoZWRnZS50bykgJiYgdGhpcy5mcm9udGllci5lbnRyaWVzLmhhcyhlZGdlLmZyb20pKSk7XG5cbiAgICAgICAgaWYgKGJsb2NrZWQpIHtcbiAgICAgICAgICBsaW5lQ29sb3IgPSAweGY0M2Y1ZTtcbiAgICAgICAgICBnbG93Q29sb3IgPSAweGY1OWUwYjtcbiAgICAgICAgICBsaW5lV2lkdGggPSAzO1xuICAgICAgICAgIGdsb3dBbHBoYSA9IDAuMjggKyAwLjE2ICogcHVsc2U7XG4gICAgICAgIH0gZWxzZSBpZiAoaXNTaG9ydGVzdCkge1xuICAgICAgICAgIGxpbmVDb2xvciA9IDB4MzRkMzk5O1xuICAgICAgICAgIGdsb3dDb2xvciA9IDB4MjJkM2VlO1xuICAgICAgICAgIGxpbmVXaWR0aCA9IDU7XG4gICAgICAgICAgZ2xvd0FscGhhID0gMC41O1xuICAgICAgICB9IGVsc2UgaWYgKGlzU2V0dGxlZFRyZWUpIHtcbiAgICAgICAgICBsaW5lQ29sb3IgPSAweDIyZDNlZTtcbiAgICAgICAgICBnbG93Q29sb3IgPSAweDIyZDNlZTtcbiAgICAgICAgICBsaW5lV2lkdGggPSA0O1xuICAgICAgICAgIGdsb3dBbHBoYSA9IDAuMzU7XG4gICAgICAgIH0gZWxzZSBpZiAoaXNGcm9udGllckVkZ2UpIHtcbiAgICAgICAgICBsaW5lQ29sb3IgPSAweDM4YmRmODtcbiAgICAgICAgICBnbG93Q29sb3IgPSAweDIyZDNlZTtcbiAgICAgICAgICBsaW5lV2lkdGggPSAzLjU7XG4gICAgICAgICAgZ2xvd0FscGhhID0gMC4yNSArIDAuMiAqIHB1bHNlO1xuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBpc0Nyb3NzZWQgPSB0aGlzLmNyb3NzZWRFZGdlSWRzLmhhcyhlZGdlLmlkKTtcbiAgICAgICAgY29uc3QgaXNOZXh0VmFsaWQgPVxuICAgICAgICAgIHRoaXMucGhhc2UgPT09ICdldWxlcl90cmFjZScgJiZcbiAgICAgICAgICAhaXNDcm9zc2VkICYmXG4gICAgICAgICAgdGhpcy5ldWxlckN1cnJlbnROb2RlSWQgIT09IG51bGwgJiZcbiAgICAgICAgICAoZWRnZS5mcm9tID09PSB0aGlzLmV1bGVyQ3VycmVudE5vZGVJZCB8fCBlZGdlLnRvID09PSB0aGlzLmV1bGVyQ3VycmVudE5vZGVJZCk7XG5cbiAgICAgICAgaWYgKGlzQ3Jvc3NlZCkge1xuICAgICAgICAgIGxpbmVDb2xvciA9IDB4MzRkMzk5O1xuICAgICAgICAgIGdsb3dDb2xvciA9IDB4MTBiOTgxO1xuICAgICAgICAgIGxpbmVXaWR0aCA9IDU7XG4gICAgICAgICAgZ2xvd0FscGhhID0gMC40NTtcbiAgICAgICAgfSBlbHNlIGlmIChpc05leHRWYWxpZCkge1xuICAgICAgICAgIGxpbmVDb2xvciA9IDB4ZmJiZjI0O1xuICAgICAgICAgIGdsb3dDb2xvciA9IDB4ZjU5ZTBiO1xuICAgICAgICAgIGxpbmVXaWR0aCA9IDQuNTtcbiAgICAgICAgICBnbG93QWxwaGEgPSAwLjMyICsgMC4yNSAqIHB1bHNlO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGxpbmVDb2xvciA9IDB4MzhiZGY4O1xuICAgICAgICAgIGdsb3dDb2xvciA9IDB4MDI4NGM3O1xuICAgICAgICAgIGxpbmVXaWR0aCA9IDMuMjtcbiAgICAgICAgICBnbG93QWxwaGEgPSAwLjI7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgLy8gT3V0ZXIgZ2xvd1xuICAgICAgdGhpcy5lZGdlR2Z4LmxpbmVTdHlsZShsaW5lV2lkdGggKyA3LCBnbG93Q29sb3IsIGdsb3dBbHBoYSk7XG4gICAgICB0aGlzLmVkZ2VHZngubGluZUJldHdlZW4ocDEueCwgcDEueSwgcDIueCwgcDIueSk7XG5cbiAgICAgIGlmIChibG9ja2VkKSB7XG4gICAgICAgIC8vIERhc2hlZCBoYXphcmQgbGluZSArIGFuaW1hdGVkIGNyb3Nzd2luZCBzdHJlYWtzXG4gICAgICAgIHRoaXMuZHJhd0Rhc2hlZExpbmUodGhpcy5lZGdlR2Z4LCBwMS54LCBwMS55LCBwMi54LCBwMi55LCAxMCwgOCwgbGluZUNvbG9yLCBsaW5lV2lkdGgpO1xuICAgICAgICB0aGlzLmRyYXdDcm9zc3dpbmRTdHJlYWtzKHRoaXMuZWRnZUdmeCwgcDEueCwgcDEueSwgcDIueCwgcDIueSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLmVkZ2VHZngubGluZVN0eWxlKGxpbmVXaWR0aCwgbGluZUNvbG9yLCAwLjk1KTtcbiAgICAgICAgdGhpcy5lZGdlR2Z4LmxpbmVCZXR3ZWVuKHAxLngsIHAxLnksIHAyLngsIHAyLnkpO1xuICAgICAgfVxuXG4gICAgICAvLyBVcGRhdGUgbWlkcG9pbnQgcGlsbFxuICAgICAgY29uc3QgaXNDb21wYWN0ID0gdGhpcy5zY2FsZS5oZWlnaHQgPCA0ODAgfHwgdGhpcy5zY2FsZS53aWR0aCA8IDg2MDtcbiAgICAgIGV2LnBpbGxDb250YWluZXIuc2V0U2NhbGUoaXNDb21wYWN0ID8gMC44NCA6IDEpO1xuICAgICAgZXYucGlsbEJnLmNsZWFyKCk7XG4gICAgICBpZiAoIWlzRXVsZXIpIHtcbiAgICAgICAgZXYucGlsbENvbnRhaW5lci5zZXRWaXNpYmxlKHRydWUpO1xuICAgICAgICBpZiAoYmxvY2tlZCkge1xuICAgICAgICAgIGV2LnBpbGxUZXh0LnNldFRleHQoaXNDb21wYWN0ID8gYC0ke2VkZ2UuY3Jvc3N3aW5kQ29zdH0lfHc6JHtlZGdlLndlaWdodH1gIDogYFdJTkQgLSR7ZWRnZS5jcm9zc3dpbmRDb3N0fSUgfCB3OiR7ZWRnZS53ZWlnaHR9YCk7XG4gICAgICAgICAgZXYucGlsbFRleHQuc2V0Q29sb3IoJyNmZWYwOGEnKTtcbiAgICAgICAgICBjb25zdCBwdyA9IE1hdGgubWF4KGlzQ29tcGFjdCA/IDgyIDogMTE4LCBldi5waWxsVGV4dC53aWR0aCArIDE0KTtcbiAgICAgICAgICBldi5waWxsQmcuZmlsbFN0eWxlKDB4NDUxMjFkLCAwLjk0KTtcbiAgICAgICAgICBldi5waWxsQmcubGluZVN0eWxlKDEuOCwgMHhmNTllMGIsIDAuOSk7XG4gICAgICAgICAgZXYucGlsbEJnLmZpbGxSb3VuZGVkUmVjdCgtcHcgLyAyLCAtMTMsIHB3LCAyNiwgNyk7XG4gICAgICAgICAgZXYucGlsbEJnLnN0cm9rZVJvdW5kZWRSZWN0KC1wdyAvIDIsIC0xMywgcHcsIDI2LCA3KTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBldi5waWxsVGV4dC5zZXRUZXh0KFN0cmluZyhlZGdlLndlaWdodCkpO1xuICAgICAgICAgIGV2LnBpbGxUZXh0LnNldENvbG9yKCcjZTJmMWY4Jyk7XG4gICAgICAgICAgZXYucGlsbEJnLmZpbGxTdHlsZSgweDBhMWMyZSwgMC45NCk7XG4gICAgICAgICAgZXYucGlsbEJnLmxpbmVTdHlsZSgxLjUsIGxpbmVDb2xvciwgMC45KTtcbiAgICAgICAgICBldi5waWxsQmcuZmlsbFJvdW5kZWRSZWN0KC0xNSwgLTEyLCAzMCwgMjQsIDYpO1xuICAgICAgICAgIGV2LnBpbGxCZy5zdHJva2VSb3VuZGVkUmVjdCgtMTUsIC0xMiwgMzAsIDI0LCA2KTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgaXNDcm9zc2VkID0gdGhpcy5jcm9zc2VkRWRnZUlkcy5oYXMoZWRnZS5pZCk7XG4gICAgICAgIGV2LnBpbGxDb250YWluZXIuc2V0VmlzaWJsZShpc0Nyb3NzZWQpO1xuICAgICAgICBpZiAoaXNDcm9zc2VkKSB7XG4gICAgICAgICAgZXYucGlsbFRleHQuc2V0VGV4dCgnXHUyNzEzJyk7XG4gICAgICAgICAgZXYucGlsbFRleHQuc2V0Q29sb3IoJyMzNGQzOTknKTtcbiAgICAgICAgICBldi5waWxsQmcuZmlsbFN0eWxlKDB4MDYyOTFlLCAwLjk1KTtcbiAgICAgICAgICBldi5waWxsQmcubGluZVN0eWxlKDEuNSwgMHgzNGQzOTksIDAuOSk7XG4gICAgICAgICAgZXYucGlsbEJnLmZpbGxSb3VuZGVkUmVjdCgtMTIsIC0xMSwgMjQsIDIyLCA2KTtcbiAgICAgICAgICBldi5waWxsQmcuc3Ryb2tlUm91bmRlZFJlY3QoLTEyLCAtMTEsIDI0LCAyMiwgNik7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBEcmF3IE5vZGUgUmluZ3MgJiBCYWRnZXNcbiAgICBjb25zdCBwYWRSYWRpdXMgPSAxMjggKiB0aGlzLm5vZGVTY2FsZTtcbiAgICBmb3IgKGNvbnN0IG52IG9mIHRoaXMubm9kZVZpc3VhbHMudmFsdWVzKCkpIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnRvU2NyZWVuKG52LmRlZi54LCBudi5kZWYueSk7XG4gICAgICBudi5iYWRnZUJnLmNsZWFyKCk7XG5cbiAgICAgIGlmICghaXNFdWxlcikge1xuICAgICAgICBjb25zdCBzZXR0bGVkID0gdGhpcy5zZXR0bGVkRGlzdGFuY2VzLmhhcyhudi5kZWYuaWQpO1xuICAgICAgICBjb25zdCBmcm9udCA9IHRoaXMuZnJvbnRpZXIuZW50cmllcy5nZXQobnYuZGVmLmlkKTtcblxuICAgICAgICBpZiAoc2V0dGxlZCkge1xuICAgICAgICAgIHRoaXMubm9kZVJpbmdHZngubGluZVN0eWxlKDMsIDB4MjJkM2VlLCAwLjkpO1xuICAgICAgICAgIHRoaXMubm9kZVJpbmdHZnguc3Ryb2tlQ2lyY2xlKHAueCwgcC55LCBwYWRSYWRpdXMgKyA0KTtcbiAgICAgICAgfSBlbHNlIGlmIChmcm9udCkge1xuICAgICAgICAgIHRoaXMubm9kZVJpbmdHZngubGluZVN0eWxlKDMuNSwgMHhmYmJmMjQsIDAuNTUgKyAwLjQ1ICogcHVsc2UpO1xuICAgICAgICAgIHRoaXMubm9kZVJpbmdHZnguc3Ryb2tlQ2lyY2xlKHAueCwgcC55LCBwYWRSYWRpdXMgKyA1ICsgcHVsc2UgKiA0KTtcbiAgICAgICAgfVxuXG4gICAgICAgIGlmIChudi5kZWYuaXNUYXJnZXQpIHtcbiAgICAgICAgICB0aGlzLm5vZGVSaW5nR2Z4LmxpbmVTdHlsZSgyLjUsIDB4MzRkMzk5LCAwLjU1ICsgMC40ICogcHVsc2UpO1xuICAgICAgICAgIHRoaXMubm9kZVJpbmdHZnguc3Ryb2tlQ2lyY2xlKHAueCwgcC55LCBwYWRSYWRpdXMgKyAxMSArIHB1bHNlICogMyk7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBkVGV4dCA9IHNldHRsZWRcbiAgICAgICAgICA/IGBkPSR7dGhpcy5zZXR0bGVkRGlzdGFuY2VzLmdldChudi5kZWYuaWQpfWBcbiAgICAgICAgICA6IGZyb250XG4gICAgICAgICAgICA/IGBkPSR7ZnJvbnQuZGlzdGFuY2V9YFxuICAgICAgICAgICAgOiAnZD1cdTIyMUUnO1xuICAgICAgICBudi5iYWRnZVRleHQuc2V0VGV4dChkVGV4dCk7XG4gICAgICAgIG52LmJhZGdlVGV4dC5zZXRDb2xvcihzZXR0bGVkID8gJyM2N2U4ZjknIDogZnJvbnQgPyAnI2ZkZTY4YScgOiAnIzdhOWFiMCcpO1xuXG4gICAgICAgIGNvbnN0IGJ4ID0gbnYuYmFkZ2VUZXh0Lng7XG4gICAgICAgIGNvbnN0IGJ5ID0gbnYuYmFkZ2VUZXh0Lnk7XG4gICAgICAgIGNvbnN0IGJ3ID0gTWF0aC5tYXgoNDIsIG52LmJhZGdlVGV4dC53aWR0aCArIDEyKTtcbiAgICAgICAgbnYuYmFkZ2VCZy5maWxsU3R5bGUoc2V0dGxlZCA/IDB4MGIyYTNjIDogZnJvbnQgPyAweDMzMjIwNyA6IDB4MGIxNjI0LCAwLjk0KTtcbiAgICAgICAgbnYuYmFkZ2VCZy5saW5lU3R5bGUoMS41LCBzZXR0bGVkID8gMHgyMmQzZWUgOiBmcm9udCA/IDB4ZjU5ZTBiIDogMHgzYTU1NmEsIDAuOSk7XG4gICAgICAgIG52LmJhZGdlQmcuZmlsbFJvdW5kZWRSZWN0KGJ4IC0gYncgLyAyLCBieSAtIDExLCBidywgMjIsIDYpO1xuICAgICAgICBudi5iYWRnZUJnLnN0cm9rZVJvdW5kZWRSZWN0KGJ4IC0gYncgLyAyLCBieSAtIDExLCBidywgMjIsIDYpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgZGVnID0gdGhpcy5ldWxlckluZm8uZGVncmVlcy5nZXQobnYuZGVmLmlkKSA/PyAwO1xuICAgICAgICBjb25zdCBpc09kZCA9IGRlZyAlIDIgPT09IDE7XG4gICAgICAgIGNvbnN0IGlzQ3VycmVudCA9IHRoaXMuZXVsZXJDdXJyZW50Tm9kZUlkID09PSBudi5kZWYuaWQ7XG5cbiAgICAgICAgaWYgKGlzQ3VycmVudCkge1xuICAgICAgICAgIHRoaXMubm9kZVJpbmdHZngubGluZVN0eWxlKDQsIDB4ZmJiZjI0LCAwLjk1KTtcbiAgICAgICAgICB0aGlzLm5vZGVSaW5nR2Z4LnN0cm9rZUNpcmNsZShwLngsIHAueSwgcGFkUmFkaXVzICsgNyk7XG4gICAgICAgIH0gZWxzZSBpZiAoaXNPZGQpIHtcbiAgICAgICAgICB0aGlzLm5vZGVSaW5nR2Z4LmxpbmVTdHlsZSgzLCAweGY1OWUwYiwgMC41NSArIDAuMzUgKiBwdWxzZSk7XG4gICAgICAgICAgdGhpcy5ub2RlUmluZ0dmeC5zdHJva2VDaXJjbGUocC54LCBwLnksIHBhZFJhZGl1cyArIDQgKyBwdWxzZSAqIDIpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRoaXMubm9kZVJpbmdHZngubGluZVN0eWxlKDIsIDB4MjJkM2VlLCAwLjU1KTtcbiAgICAgICAgICB0aGlzLm5vZGVSaW5nR2Z4LnN0cm9rZUNpcmNsZShwLngsIHAueSwgcGFkUmFkaXVzICsgMyk7XG4gICAgICAgIH1cblxuICAgICAgICBudi5iYWRnZVRleHQuc2V0VGV4dChgREVHICR7ZGVnfWApO1xuICAgICAgICBudi5iYWRnZVRleHQuc2V0Q29sb3IoaXNPZGQgPyAnI2ZkZTY4YScgOiAnIzY3ZThmOScpO1xuICAgICAgICBjb25zdCBieCA9IG52LmJhZGdlVGV4dC54O1xuICAgICAgICBjb25zdCBieSA9IG52LmJhZGdlVGV4dC55O1xuICAgICAgICBjb25zdCBidyA9IE1hdGgubWF4KDU0LCBudi5iYWRnZVRleHQud2lkdGggKyAxMik7XG4gICAgICAgIG52LmJhZGdlQmcuZmlsbFN0eWxlKGlzT2RkID8gMHgzZDIyMDYgOiAweDA5MjQzNiwgMC45Nik7XG4gICAgICAgIG52LmJhZGdlQmcubGluZVN0eWxlKDEuOCwgaXNPZGQgPyAweGY1OWUwYiA6IDB4MjJkM2VlLCAwLjk1KTtcbiAgICAgICAgbnYuYmFkZ2VCZy5maWxsUm91bmRlZFJlY3QoYnggLSBidyAvIDIsIGJ5IC0gMTEsIGJ3LCAyMiwgNik7XG4gICAgICAgIG52LmJhZGdlQmcuc3Ryb2tlUm91bmRlZFJlY3QoYnggLSBidyAvIDIsIGJ5IC0gMTEsIGJ3LCAyMiwgNik7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gRHJhdyBmbGlnaHQgdHJhaWxcbiAgICB0aGlzLnRyYWlsR2Z4LmNsZWFyKCk7XG4gICAgaWYgKHRoaXMuZmx5VHJhaWxQb2ludHMubGVuZ3RoID49IDIpIHtcbiAgICAgIHRoaXMudHJhaWxHZngubGluZVN0eWxlKDQsIDB4MzRkMzk5LCAwLjgpO1xuICAgICAgdGhpcy50cmFpbEdmeC5iZWdpblBhdGgoKTtcbiAgICAgIHRoaXMudHJhaWxHZngubW92ZVRvKHRoaXMuZmx5VHJhaWxQb2ludHNbMF0ueCwgdGhpcy5mbHlUcmFpbFBvaW50c1swXS55KTtcbiAgICAgIGZvciAobGV0IGkgPSAxOyBpIDwgdGhpcy5mbHlUcmFpbFBvaW50cy5sZW5ndGg7IGkrKykge1xuICAgICAgICB0aGlzLnRyYWlsR2Z4LmxpbmVUbyh0aGlzLmZseVRyYWlsUG9pbnRzW2ldLngsIHRoaXMuZmx5VHJhaWxQb2ludHNbaV0ueSk7XG4gICAgICB9XG4gICAgICB0aGlzLnRyYWlsR2Z4LnN0cm9rZVBhdGgoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdEYXNoZWRMaW5lKFxuICAgIGdmeDogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzLFxuICAgIHgxOiBudW1iZXIsXG4gICAgeTE6IG51bWJlcixcbiAgICB4MjogbnVtYmVyLFxuICAgIHkyOiBudW1iZXIsXG4gICAgZGFzaExlbjogbnVtYmVyLFxuICAgIGdhcExlbjogbnVtYmVyLFxuICAgIGNvbG9yOiBudW1iZXIsXG4gICAgd2lkdGg6IG51bWJlclxuICApOiB2b2lkIHtcbiAgICBjb25zdCBkaXN0ID0gTWF0aC5oeXBvdCh4MiAtIHgxLCB5MiAtIHkxKTtcbiAgICBpZiAoZGlzdCA8PSAxKSByZXR1cm47XG4gICAgY29uc3QgZHggPSAoeDIgLSB4MSkgLyBkaXN0O1xuICAgIGNvbnN0IGR5ID0gKHkyIC0geTEpIC8gZGlzdDtcbiAgICBnZngubGluZVN0eWxlKHdpZHRoLCBjb2xvciwgMC45KTtcbiAgICBmb3IgKGxldCBkID0gMDsgZCA8IGRpc3Q7IGQgKz0gZGFzaExlbiArIGdhcExlbikge1xuICAgICAgY29uc3QgZW5kID0gTWF0aC5taW4oZGlzdCwgZCArIGRhc2hMZW4pO1xuICAgICAgZ2Z4LmxpbmVCZXR3ZWVuKHgxICsgZHggKiBkLCB5MSArIGR5ICogZCwgeDEgKyBkeCAqIGVuZCwgeTEgKyBkeSAqIGVuZCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q3Jvc3N3aW5kU3RyZWFrcyhcbiAgICBnZng6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcyxcbiAgICB4MTogbnVtYmVyLFxuICAgIHkxOiBudW1iZXIsXG4gICAgeDI6IG51bWJlcixcbiAgICB5MjogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IG14ID0gKHgxICsgeDIpIC8gMjtcbiAgICBjb25zdCBteSA9ICh5MSArIHkyKSAvIDI7XG4gICAgY29uc3QgYW5nbGUgPSBNYXRoLmF0YW4yKHkyIC0geTEsIHgyIC0geDEpICsgTWF0aC5QSSAvIDI7XG4gICAgY29uc3QgY29zID0gTWF0aC5jb3MoYW5nbGUpO1xuICAgIGNvbnN0IHNpbiA9IE1hdGguc2luKGFuZ2xlKTtcbiAgICBjb25zdCB0eCA9IE1hdGguY29zKGFuZ2xlIC0gTWF0aC5QSSAvIDIpO1xuICAgIGNvbnN0IHR5ID0gTWF0aC5zaW4oYW5nbGUgLSBNYXRoLlBJIC8gMik7XG5cbiAgICBnZngubGluZVN0eWxlKDIsIDB4ZmJiZjI0LCAwLjcyKTtcbiAgICBmb3IgKGxldCBpID0gLTE7IGkgPD0gMTsgaSsrKSB7XG4gICAgICBjb25zdCBkcmlmdCA9ICgodGhpcy5zaW1UaW1lICogNDIgKyAoaSArIDIpICogMTQpICUgMzYpIC0gMTg7XG4gICAgICBjb25zdCBveCA9IG14ICsgdHggKiAoaSAqIDE4KSArIGNvcyAqIGRyaWZ0O1xuICAgICAgY29uc3Qgb3kgPSBteSArIHR5ICogKGkgKiAxOCkgKyBzaW4gKiBkcmlmdDtcbiAgICAgIGdmeC5saW5lQmV0d2VlbihveCAtIGNvcyAqIDksIG95IC0gc2luICogOSwgb3ggKyBjb3MgKiA5LCBveSArIHNpbiAqIDkpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaXNFZGdlSW5QYXRoKGVkZ2U6IEVkZ2VEZWYsIHBhdGg6IHN0cmluZ1tdKTogYm9vbGVhbiB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwYXRoLmxlbmd0aCAtIDE7IGkrKykge1xuICAgICAgY29uc3QgYSA9IHBhdGhbaV07XG4gICAgICBjb25zdCBiID0gcGF0aFtpICsgMV07XG4gICAgICBpZiAoKGVkZ2UuZnJvbSA9PT0gYSAmJiBlZGdlLnRvID09PSBiKSB8fCAoZWRnZS5mcm9tID09PSBiICYmIGVkZ2UudG8gPT09IGEpKSB7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cblxuICB1cGRhdGUoX3RpbWU6IG51bWJlciwgZGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oZGVsdGEgLyAxMDAwLCAwLjEpO1xuICAgIHRoaXMuc3RlcFNpbXVsYXRpb24oZHQpO1xuICB9XG5cbiAgcHVibGljIHN0ZXBTaW11bGF0aW9uKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnNpbVRpbWUgKz0gZHQ7XG5cbiAgICAvLyBTdWJ0bGUgcmFkYXIgcHVsc2Ugb24gYW1iaWVudCBsYXllclxuICAgIHRoaXMuYW1iaWVudEdmeC5jbGVhcigpO1xuICAgIGNvbnN0IGN4ID0gdGhpcy5zY2FsZS53aWR0aCAvIDI7XG4gICAgY29uc3QgY3kgPSB0aGlzLnNjYWxlLmhlaWdodCAvIDI7XG4gICAgY29uc3QgbWF4UiA9IE1hdGgubWF4KHRoaXMuc2NhbGUud2lkdGgsIHRoaXMuc2NhbGUuaGVpZ2h0KSAqIDAuNTU7XG4gICAgY29uc3QgciA9ICgodGhpcy5zaW1UaW1lICogNzUpICUgbWF4Uik7XG4gICAgY29uc3QgYWxwaGEgPSBNYXRoLm1heCgwLCAwLjEyICogKDEgLSByIC8gbWF4UikpO1xuICAgIHRoaXMuYW1iaWVudEdmeC5saW5lU3R5bGUoMS41LCAweDIyZDNlZSwgYWxwaGEpO1xuICAgIHRoaXMuYW1iaWVudEdmeC5zdHJva2VDaXJjbGUoY3gsIGN5LCByKTtcblxuICAgIC8vIEdlbnRsZSBob3ZlciBib2IgZm9yIGlkbGUgZHJvbmVzXG4gICAgaWYgKHRoaXMuYWN0aXZlRmx5VHlwZSA9PT0gJ25vbmUnKSB7XG4gICAgICBpZiAodGhpcy5zdXBwbHlEcm9uZS52aXNpYmxlKSB7XG4gICAgICAgIHRoaXMuc3VwcGx5RHJvbmUuc2V0U2NhbGUodGhpcy5kcm9uZVNjYWxlICogKDEgKyAwLjA0ICogTWF0aC5zaW4odGhpcy5zaW1UaW1lICogMy44KSkpO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuaW5zcGVjdGlvbkRyb25lLnZpc2libGUpIHtcbiAgICAgICAgdGhpcy5pbnNwZWN0aW9uRHJvbmUuc2V0U2NhbGUodGhpcy5kcm9uZVNjYWxlICogKDEgKyAwLjA0ICogTWF0aC5zaW4odGhpcy5zaW1UaW1lICogNC4yKSkpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnN0ZXBEcm9uZUZsaWdodChkdCk7XG4gICAgfVxuXG4gICAgLy8gRmxvYXRpbmcgcG9wdXBzXG4gICAgZm9yIChsZXQgaSA9IHRoaXMucG9wdXBzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5wb3B1cHNbaV07XG4gICAgICBwLmVsYXBzZWQgKz0gZHQ7XG4gICAgICBjb25zdCB0ID0gcC5lbGFwc2VkIC8gcC5kdXJhdGlvbjtcbiAgICAgIGlmICh0ID49IDEpIHtcbiAgICAgICAgcC50ZXh0LmRlc3Ryb3koKTtcbiAgICAgICAgdGhpcy5wb3B1cHMuc3BsaWNlKGksIDEpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgcC50ZXh0LnkgPSBwLnN0YXJ0WSAtIHQgKiAyODtcbiAgICAgICAgcC50ZXh0LnNldEFscGhhKDEgLSB0ICogdCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy5yZWRyYXdHcmFwaCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzdGVwRHJvbmVGbGlnaHQoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGRyb25lID0gdGhpcy5hY3RpdmVGbHlUeXBlID09PSAnZGlqa3N0cmEnID8gdGhpcy5zdXBwbHlEcm9uZSA6IHRoaXMuaW5zcGVjdGlvbkRyb25lO1xuICAgIGlmICh0aGlzLmZseVNlZ21lbnRJbmRleCA8IHRoaXMuZmx5UGF0aC5sZW5ndGggLSAxKSB7XG4gICAgICBjb25zdCBmcm9tID0gdGhpcy5mbHlQYXRoW3RoaXMuZmx5U2VnbWVudEluZGV4XTtcbiAgICAgIGNvbnN0IHRvID0gdGhpcy5mbHlQYXRoW3RoaXMuZmx5U2VnbWVudEluZGV4ICsgMV07XG4gICAgICBjb25zdCBzcGVlZCA9IHRoaXMuYWN0aXZlRmx5VHlwZSA9PT0gJ2RpamtzdHJhJyA/IDIuNiA6IDQuMjtcbiAgICAgIHRoaXMuZmx5U2VnbWVudFByb2dyZXNzICs9IGR0ICogc3BlZWQ7XG5cbiAgICAgIGNvbnN0IHQgPSBNYXRoLm1pbigxLCB0aGlzLmZseVNlZ21lbnRQcm9ncmVzcyk7XG4gICAgICBjb25zdCB4ID0gUGhhc2VyLk1hdGguTGluZWFyKGZyb20ueCwgdG8ueCwgdCk7XG4gICAgICBjb25zdCB5ID0gUGhhc2VyLk1hdGguTGluZWFyKGZyb20ueSwgdG8ueSwgdCk7XG4gICAgICBjb25zdCBhbmdsZSA9IE1hdGguYXRhbjIodG8ueSAtIGZyb20ueSwgdG8ueCAtIGZyb20ueCkgKyBNYXRoLlBJIC8gMjtcblxuICAgICAgZHJvbmUuc2V0UG9zaXRpb24oeCwgeSkuc2V0Um90YXRpb24oYW5nbGUpO1xuXG4gICAgICBpZiAodGhpcy5hY3RpdmVGbHlUeXBlID09PSAnZGlqa3N0cmEnKSB7XG4gICAgICAgIHRoaXMuZmx5VHJhaWxQb2ludHMucHVzaCh7IHgsIHkgfSk7XG4gICAgICB9XG5cbiAgICAgIGlmICh0aGlzLmZseVNlZ21lbnRQcm9ncmVzcyA+PSAxKSB7XG4gICAgICAgIHRoaXMuZmx5U2VnbWVudFByb2dyZXNzID0gMDtcbiAgICAgICAgdGhpcy5mbHlTZWdtZW50SW5kZXgrKztcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5mbHlDb21wbGV0ZURlbGF5ICs9IGR0O1xuICAgICAgaWYgKHRoaXMuYWN0aXZlRmx5VHlwZSA9PT0gJ2RpamtzdHJhJyAmJiB0aGlzLmZseUNvbXBsZXRlRGVsYXkgPj0gMC40NSkge1xuICAgICAgICB0aGlzLmVudGVyRXVsZXJDaGVja1BoYXNlKCk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMuYWN0aXZlRmx5VHlwZSA9PT0gJ2V1bGVyJyAmJiB0aGlzLmZseUNvbXBsZXRlRGVsYXkgPj0gMC4wNSkge1xuICAgICAgICB0aGlzLmFjdGl2ZUZseVR5cGUgPSAnbm9uZSc7XG4gICAgICAgIHRoaXMuY2hlY2tFdWxlclRvdXJQcm9ncmVzcygpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY2hlY2tFdWxlclRvdXJQcm9ncmVzcygpOiB2b2lkIHtcbiAgICBjb25zdCBsZXZlbCA9IHRoaXMuY3VycmVudExldmVsO1xuICAgIGlmICh0aGlzLmNyb3NzZWRFZGdlSWRzLnNpemUgPT09IGxldmVsLmVkZ2VzLmxlbmd0aCkge1xuICAgICAgdGhpcy5jb21wbGV0ZUxldmVsKFxuICAgICAgICBgT25lLXN0cm9rZSBFdWxlciAke3RoaXMuZXVsZXJJbmZvLmlzQ2lyY3VpdCA/ICdjaXJjdWl0JyA6ICdwYXRoJ30gZmxvd24gYWNyb3NzIGFsbCAke2xldmVsLmVkZ2VzLmxlbmd0aH0gYnJpZGdlcyFgXG4gICAgICApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLmV1bGVyQ3VycmVudE5vZGVJZCkge1xuICAgICAgY29uc3QgcmVtYWluaW5nID0gZ2V0SW5jaWRlbnRVbmNyb3NzZWRFZGdlcyhsZXZlbCwgdGhpcy5ldWxlckN1cnJlbnROb2RlSWQsIHRoaXMuY3Jvc3NlZEVkZ2VJZHMpO1xuICAgICAgaWYgKHJlbWFpbmluZy5sZW5ndGggPT09IDApIHtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdlcnJvcicpO1xuICAgICAgICB0aGlzLmh1ZC5zZXRQcm9tcHQoXG4gICAgICAgICAgJ0RFQUQgRU5EIFJFQUNIRUQnLFxuICAgICAgICAgIGBObyB1bmNyb3NzZWQgYnJpZGdlcyBsZWF2ZSAke3RoaXMuZXVsZXJDdXJyZW50Tm9kZUlkfSwgd2l0aCAke2xldmVsLmVkZ2VzLmxlbmd0aCAtIHRoaXMuY3Jvc3NlZEVkZ2VJZHMuc2l6ZX0gYnJpZGdlcyBzdGlsbCB1bmluc3BlY3RlZC4gVGFwIFJFU0VUIFRPVVIgdG8gdHJ5IGFub3RoZXIgb25lLXN0cm9rZSByb3V0ZSFgLFxuICAgICAgICAgICd3YXJuJ1xuICAgICAgICApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5odWQuc2V0UHJvbXB0KFxuICAgICAgICAgIGBCUklER0VTIElOU1BFQ1RFRDogJHt0aGlzLmNyb3NzZWRFZGdlSWRzLnNpemV9LyR7bGV2ZWwuZWRnZXMubGVuZ3RofWAsXG4gICAgICAgICAgYERyb25lIGF0ICR7dGhpcy5ldWxlckN1cnJlbnROb2RlSWR9LiBUYXAgYSBnbG93aW5nIGFtYmVyIGJyaWRnZSBvciBjb25uZWN0ZWQgdmlsbGFnZSB0byBjb250aW51ZS5gLFxuICAgICAgICAgICdpbmZvJ1xuICAgICAgICApO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBnZXRTdGF0ZVNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICBjb25zdCBsZXZlbCA9IHRoaXMuY3VycmVudExldmVsO1xuICAgIGNvbnN0IHNjcmVlbiA9XG4gICAgICB0aGlzLnBoYXNlID09PSAndGl0bGUnXG4gICAgICAgID8gJ3RpdGxlJ1xuICAgICAgICA6IHRoaXMucGhhc2UgPT09ICdzaWduYWxfbG9zcycgfHwgdGhpcy5waGFzZSA9PT0gJ2NhbXBhaWduX2NvbXBsZXRlJ1xuICAgICAgICAgID8gJ2dhbWVvdmVyJ1xuICAgICAgICAgIDogJ3BsYXlpbmcnO1xuXG4gICAgY29uc3QgYWN0aXZlRHJvbmUgPSB0aGlzLmluc3BlY3Rpb25Ecm9uZS52aXNpYmxlID8gdGhpcy5pbnNwZWN0aW9uRHJvbmUgOiB0aGlzLnN1cHBseURyb25lO1xuICAgIGNvbnN0IGN1cnJlbnROb2RlID1cbiAgICAgIHRoaXMuZXVsZXJDdXJyZW50Tm9kZUlkID8/XG4gICAgICB0aGlzLnNob3J0ZXN0UGF0aE5vZGVJZHNbdGhpcy5zaG9ydGVzdFBhdGhOb2RlSWRzLmxlbmd0aCAtIDFdID8/XG4gICAgICBsZXZlbC5ub2Rlc1swXS5pZDtcblxuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW4sXG4gICAgICBwaGFzZTogdGhpcy5waGFzZSxcbiAgICAgIGxldmVsSW5kZXg6IHRoaXMubGV2ZWxJbmRleCxcbiAgICAgIGxldmVsTmFtZTogbGV2ZWwubmFtZSxcbiAgICAgIHNjb3JlOiB0aGlzLnNjb3JlLFxuICAgICAgYmF0dGVyeTogTWF0aC5yb3VuZCh0aGlzLmJhdHRlcnkpLFxuICAgICAgbGl2ZXM6IHRoaXMuYmF0dGVyeSA+IDAgPyAxIDogMCxcbiAgICAgIHNldHRsZWRDb3VudDogdGhpcy5zZXR0bGVkRGlzdGFuY2VzLnNpemUsXG4gICAgICB0b3RhbE5vZGVzOiBsZXZlbC5ub2Rlcy5sZW5ndGgsXG4gICAgICBjcm9zc2VkQ291bnQ6IHRoaXMuY3Jvc3NlZEVkZ2VJZHMuc2l6ZSxcbiAgICAgIHRvdGFsRWRnZXM6IGxldmVsLmVkZ2VzLmxlbmd0aCxcbiAgICAgIG9kZERlZ3JlZUNvdW50OiB0aGlzLmV1bGVySW5mbyA/IHRoaXMuZXVsZXJJbmZvLm9kZE5vZGVJZHMubGVuZ3RoIDogMCxcbiAgICAgIHBsYXllcjoge1xuICAgICAgICB4OiBNYXRoLnJvdW5kKGFjdGl2ZURyb25lLngpLFxuICAgICAgICB5OiBNYXRoLnJvdW5kKGFjdGl2ZURyb25lLnkpLFxuICAgICAgICBub2RlSWQ6IGN1cnJlbnROb2RlLFxuICAgICAgfSxcbiAgICB9O1xuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBMZXZlbERlZiB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgTEVWRUxTOiBMZXZlbERlZltdID0gW1xuICB7XG4gICAgaWQ6IDEsXG4gICAgbmFtZTogJ1BJTkVDUkVTVCBBVE9MTCcsXG4gICAgc3VidGl0bGU6ICdJbnRyb2R1Y3Rvcnkgc2hvcnRlc3QtcGF0aCByZWxheGF0aW9uICYgMC1vZGQgRXVsZXIgY2lyY3VpdCcsXG4gICAgc3RhcnRCYXR0ZXJ5OiAxMDAsXG4gICAgbm9kZXM6IFtcbiAgICAgIHsgaWQ6ICdBJywgbGFiZWw6ICdBJywgbmFtZTogJ01lZCBIdWInLCB4OiAwLjE2LCB5OiAwLjUwLCBpc0h1YjogdHJ1ZSB9LFxuICAgICAgeyBpZDogJ0InLCBsYWJlbDogJ0InLCBuYW1lOiAnUGluZSBDb3ZlJywgeDogMC4zOCwgeTogMC4yNiB9LFxuICAgICAgeyBpZDogJ0MnLCBsYWJlbDogJ0MnLCBuYW1lOiAnTWlkIFJpZGdlJywgeDogMC40OCwgeTogMC42NCB9LFxuICAgICAgeyBpZDogJ0QnLCBsYWJlbDogJ0QnLCBuYW1lOiAnRWFzdCBCbHVmZicsIHg6IDAuNzAsIHk6IDAuMjggfSxcbiAgICAgIHsgaWQ6ICdFJywgbGFiZWw6ICdFJywgbmFtZTogJ0hhdmVuIEJheScsIHg6IDAuODQsIHk6IDAuNTQsIGlzVGFyZ2V0OiB0cnVlIH0sXG4gICAgXSxcbiAgICBlZGdlczogW1xuICAgICAgeyBpZDogJ2UxJywgZnJvbTogJ0EnLCB0bzogJ0InLCB3ZWlnaHQ6IDIgfSxcbiAgICAgIHsgaWQ6ICdlMicsIGZyb206ICdBJywgdG86ICdDJywgd2VpZ2h0OiA1IH0sXG4gICAgICB7IGlkOiAnZTMnLCBmcm9tOiAnQicsIHRvOiAnQycsIHdlaWdodDogMiB9LFxuICAgICAgeyBpZDogJ2U0JywgZnJvbTogJ0MnLCB0bzogJ0QnLCB3ZWlnaHQ6IDMgfSxcbiAgICAgIHsgaWQ6ICdlNScsIGZyb206ICdDJywgdG86ICdFJywgd2VpZ2h0OiA2LCBjcm9zc3dpbmRDb3N0OiA0NSB9LFxuICAgICAgeyBpZDogJ2U2JywgZnJvbTogJ0QnLCB0bzogJ0UnLCB3ZWlnaHQ6IDIsIGNyb3Nzd2luZENvc3Q6IDM1IH0sXG4gICAgXSxcbiAgICAvLyBEZWdyZWVzOiBBOjIsIEI6MiwgQzo0LCBEOjIsIEU6MiA9PiAwIG9kZCB2ZXJ0aWNlcyAoRXVsZXIgQ2lyY3VpdCBQb3NzaWJsZSEpXG4gICAgLy8gU2hvcnRlc3QgcGF0aCBBLT5CKDIpLT5DKDQpLT5EKDcpLT5FKDkpIGJ5IGNsZWFyaW5nIEQtRSAoMzUlIGJhdHRlcnkpXG4gIH0sXG4gIHtcbiAgICBpZDogMixcbiAgICBuYW1lOiAnS0VTVFJFTCBSSURHRScsXG4gICAgc3VidGl0bGU6ICdDcm9zc3dpbmQgYnlwYXNzICYgMi1vZGQgRXVsZXIgcGF0aCcsXG4gICAgc3RhcnRCYXR0ZXJ5OiA5NSxcbiAgICBub2RlczogW1xuICAgICAgeyBpZDogJ0EnLCBsYWJlbDogJ0EnLCBuYW1lOiAnTWVkIEh1YicsIHg6IDAuMTUsIHk6IDAuNDgsIGlzSHViOiB0cnVlIH0sXG4gICAgICB7IGlkOiAnQicsIGxhYmVsOiAnQicsIG5hbWU6ICdOb3J0aCBDcmFnJywgeDogMC4zNiwgeTogMC4yNCB9LFxuICAgICAgeyBpZDogJ0MnLCBsYWJlbDogJ0MnLCBuYW1lOiAnQmFzaW4nLCB4OiAwLjM4LCB5OiAwLjY4IH0sXG4gICAgICB7IGlkOiAnRCcsIGxhYmVsOiAnRCcsIG5hbWU6ICdXaW5kIFBhc3MnLCB4OiAwLjYyLCB5OiAwLjMwIH0sXG4gICAgICB7IGlkOiAnRScsIGxhYmVsOiAnRScsIG5hbWU6ICdTb3V0aCBEZWxsJywgeDogMC42NCwgeTogMC43MiB9LFxuICAgICAgeyBpZDogJ0YnLCBsYWJlbDogJ0YnLCBuYW1lOiAnS2VzdHJlbCBQZWFrJywgeDogMC44NSwgeTogMC41MCwgaXNUYXJnZXQ6IHRydWUgfSxcbiAgICBdLFxuICAgIGVkZ2VzOiBbXG4gICAgICB7IGlkOiAnZTEnLCBmcm9tOiAnQScsIHRvOiAnQicsIHdlaWdodDogMyB9LFxuICAgICAgeyBpZDogJ2UyJywgZnJvbTogJ0EnLCB0bzogJ0MnLCB3ZWlnaHQ6IDIgfSxcbiAgICAgIHsgaWQ6ICdlMycsIGZyb206ICdCJywgdG86ICdEJywgd2VpZ2h0OiAyLCBjcm9zc3dpbmRDb3N0OiAzNSB9LFxuICAgICAgeyBpZDogJ2U0JywgZnJvbTogJ0MnLCB0bzogJ0QnLCB3ZWlnaHQ6IDQgfSxcbiAgICAgIHsgaWQ6ICdlNScsIGZyb206ICdDJywgdG86ICdFJywgd2VpZ2h0OiAyIH0sXG4gICAgICB7IGlkOiAnZTYnLCBmcm9tOiAnRCcsIHRvOiAnRicsIHdlaWdodDogMyB9LFxuICAgICAgeyBpZDogJ2U3JywgZnJvbTogJ0UnLCB0bzogJ0YnLCB3ZWlnaHQ6IDUsIGNyb3Nzd2luZENvc3Q6IDQ1IH0sXG4gICAgXSxcbiAgICAvLyBEZWdyZWVzOiBBOjIsIEI6MiwgQzozKG9kZCksIEQ6MyhvZGQpLCBFOjIsIEY6MiA9PiAyIG9kZCB2ZXJ0aWNlcyAoRXVsZXIgUGF0aCBQb3NzaWJsZSEpXG4gICAgLy8gU2hvcnRlc3QgcGF0aCBBLT5CKDMpLT5EKDUpLT5GKDgpIGJ5IGNsZWFyaW5nIEItRCAoMzUlIGJhdHRlcnkpXG4gIH0sXG4gIHtcbiAgICBpZDogMyxcbiAgICBuYW1lOiAnU0hBVFRFUlBFQUsgSVNMRVMnLFxuICAgIHN1YnRpdGxlOiAnVGlnaHQgYmF0dGVyeSBidWRnZXQgJiA0LW9kZCBFdWxlciBpbXBvc3NpYmlsaXR5IHByb29mJyxcbiAgICBzdGFydEJhdHRlcnk6IDg1LFxuICAgIG5vZGVzOiBbXG4gICAgICB7IGlkOiAnQScsIGxhYmVsOiAnQScsIG5hbWU6ICdNZWQgSHViJywgeDogMC4xNSwgeTogMC41MCwgaXNIdWI6IHRydWUgfSxcbiAgICAgIHsgaWQ6ICdCJywgbGFiZWw6ICdCJywgbmFtZTogJ1NsYXRlIFBvaW50JywgeDogMC4zNiwgeTogMC4yNCB9LFxuICAgICAgeyBpZDogJ0MnLCBsYWJlbDogJ0MnLCBuYW1lOiAnRHJpZnQgSG9sbG93JywgeDogMC4zOCwgeTogMC43MiB9LFxuICAgICAgeyBpZDogJ0QnLCBsYWJlbDogJ0QnLCBuYW1lOiAnRnJvc3QgU3BpcmUnLCB4OiAwLjYyLCB5OiAwLjI2IH0sXG4gICAgICB7IGlkOiAnRScsIGxhYmVsOiAnRScsIG5hbWU6ICdHYWxlIEFyY2gnLCB4OiAwLjYyLCB5OiAwLjcyIH0sXG4gICAgICB7IGlkOiAnRicsIGxhYmVsOiAnRicsIG5hbWU6ICdTdW1taXQgQ2FtcCcsIHg6IDAuODUsIHk6IDAuNTAsIGlzVGFyZ2V0OiB0cnVlIH0sXG4gICAgXSxcbiAgICBlZGdlczogW1xuICAgICAgeyBpZDogJ2UxJywgZnJvbTogJ0EnLCB0bzogJ0InLCB3ZWlnaHQ6IDIgfSxcbiAgICAgIHsgaWQ6ICdlMicsIGZyb206ICdBJywgdG86ICdDJywgd2VpZ2h0OiA0IH0sXG4gICAgICB7IGlkOiAnZTMnLCBmcm9tOiAnQicsIHRvOiAnQycsIHdlaWdodDogMSB9LFxuICAgICAgeyBpZDogJ2U0JywgZnJvbTogJ0InLCB0bzogJ0QnLCB3ZWlnaHQ6IDYsIGNyb3Nzd2luZENvc3Q6IDQ1IH0sXG4gICAgICB7IGlkOiAnZTUnLCBmcm9tOiAnQycsIHRvOiAnRScsIHdlaWdodDogMyB9LFxuICAgICAgeyBpZDogJ2U2JywgZnJvbTogJ0QnLCB0bzogJ0UnLCB3ZWlnaHQ6IDIgfSxcbiAgICAgIHsgaWQ6ICdlNycsIGZyb206ICdEJywgdG86ICdGJywgd2VpZ2h0OiAyLCBjcm9zc3dpbmRDb3N0OiA0MCB9LFxuICAgICAgeyBpZDogJ2U4JywgZnJvbTogJ0UnLCB0bzogJ0YnLCB3ZWlnaHQ6IDYgfSxcbiAgICBdLFxuICAgIC8vIERlZ3JlZXM6IEE6MiwgQjozKG9kZCksIEM6MyhvZGQpLCBEOjMob2RkKSwgRTozKG9kZCksIEY6MiA9PiA0IG9kZCB2ZXJ0aWNlcyAoRXVsZXIgSU1QT1NTSUJMRSEpXG4gICAgLy8gQ2xlYXJpbmcgYm90aCBCLUQoNDUpICsgRC1GKDQwKSA9IDg1IC0+IFNpZ25hbCBMb3NzISBNdXN0IG9ubHkgY2xlYXIgRC1GICg0MCUpIVxuICB9LFxuICB7XG4gICAgaWQ6IDQsXG4gICAgbmFtZTogJ0NMT1VEU1BJUkUgQ0hBSU4nLFxuICAgIHN1YnRpdGxlOiAnTXVsdGktYnJhbmNoIHJlbGF4YXRpb24gJiA3LXZpbGxhZ2UgRXVsZXIgcGF0aCcsXG4gICAgc3RhcnRCYXR0ZXJ5OiA5MCxcbiAgICBub2RlczogW1xuICAgICAgeyBpZDogJ0EnLCBsYWJlbDogJ0EnLCBuYW1lOiAnTWVkIEh1YicsIHg6IDAuMTMsIHk6IDAuNTAsIGlzSHViOiB0cnVlIH0sXG4gICAgICB7IGlkOiAnQicsIGxhYmVsOiAnQicsIG5hbWU6ICdNaXN0IFNoZWxmJywgeDogMC4zMCwgeTogMC4yNCB9LFxuICAgICAgeyBpZDogJ0MnLCBsYWJlbDogJ0MnLCBuYW1lOiAnQ2VkYXIgQ292ZScsIHg6IDAuMzAsIHk6IDAuNzQgfSxcbiAgICAgIHsgaWQ6ICdEJywgbGFiZWw6ICdEJywgbmFtZTogJ0dyYW5pdGUgUGFzcycsIHg6IDAuNTIsIHk6IDAuMjQgfSxcbiAgICAgIHsgaWQ6ICdFJywgbGFiZWw6ICdFJywgbmFtZTogJ0Nsb3VkIFJlbGF5JywgeDogMC41MiwgeTogMC42NCB9LFxuICAgICAgeyBpZDogJ0YnLCBsYWJlbDogJ0YnLCBuYW1lOiAnU3BpcmUgVGVycmFjZScsIHg6IDAuNzIsIHk6IDAuMzQgfSxcbiAgICAgIHsgaWQ6ICdHJywgbGFiZWw6ICdHJywgbmFtZTogJ091dHBvc3QgNycsIHg6IDAuODcsIHk6IDAuNTYsIGlzVGFyZ2V0OiB0cnVlIH0sXG4gICAgXSxcbiAgICBlZGdlczogW1xuICAgICAgeyBpZDogJ2UxJywgZnJvbTogJ0EnLCB0bzogJ0InLCB3ZWlnaHQ6IDIgfSxcbiAgICAgIHsgaWQ6ICdlMicsIGZyb206ICdBJywgdG86ICdDJywgd2VpZ2h0OiAzIH0sXG4gICAgICB7IGlkOiAnZTMnLCBmcm9tOiAnQicsIHRvOiAnRCcsIHdlaWdodDogNCB9LFxuICAgICAgeyBpZDogJ2U0JywgZnJvbTogJ0MnLCB0bzogJ0UnLCB3ZWlnaHQ6IDIsIGNyb3Nzd2luZENvc3Q6IDM1IH0sXG4gICAgICB7IGlkOiAnZTUnLCBmcm9tOiAnRCcsIHRvOiAnRScsIHdlaWdodDogMiB9LFxuICAgICAgeyBpZDogJ2U2JywgZnJvbTogJ0QnLCB0bzogJ0YnLCB3ZWlnaHQ6IDUsIGNyb3Nzd2luZENvc3Q6IDQ1IH0sXG4gICAgICB7IGlkOiAnZTcnLCBmcm9tOiAnRScsIHRvOiAnRicsIHdlaWdodDogMSB9LFxuICAgICAgeyBpZDogJ2U4JywgZnJvbTogJ0UnLCB0bzogJ0cnLCB3ZWlnaHQ6IDYsIGNyb3Nzd2luZENvc3Q6IDQ1IH0sXG4gICAgICB7IGlkOiAnZTknLCBmcm9tOiAnRicsIHRvOiAnRycsIHdlaWdodDogMiB9LFxuICAgIF0sXG4gICAgLy8gRGVncmVlczogQToyLCBCOjIsIEM6MiwgRDozKG9kZCksIEU6NCwgRjozKG9kZCksIEc6MiA9PiAyIG9kZCB2ZXJ0aWNlcyAoRCwgRikgLT4gRXVsZXIgUGF0aCBQb3NzaWJsZSFcbiAgICAvLyBTaG9ydGVzdCBwYXRoIEEtPkMoMyktPkUoNSktPkYoNiktPkcoOCkgYnkgY2xlYXJpbmcgQy1FICgzNSUgYmF0dGVyeSkuXG4gIH0sXG4gIHtcbiAgICBpZDogNSxcbiAgICBuYW1lOiAnQUVUSEVSIFNVTU1JVCcsXG4gICAgc3VidGl0bGU6ICdHcmFuZCBhcmNoaXBlbGFnbyBkaXNwYXRjaCAmIGZ1bGwgRXVsZXIgY2lyY3VpdCcsXG4gICAgc3RhcnRCYXR0ZXJ5OiA5NSxcbiAgICBub2RlczogW1xuICAgICAgeyBpZDogJ0EnLCBsYWJlbDogJ0EnLCBuYW1lOiAnTWVkIEh1YicsIHg6IDAuMTMsIHk6IDAuNTAsIGlzSHViOiB0cnVlIH0sXG4gICAgICB7IGlkOiAnQicsIGxhYmVsOiAnQicsIG5hbWU6ICdOb3J0aCBXYXRjaCcsIHg6IDAuMzIsIHk6IDAuMjIgfSxcbiAgICAgIHsgaWQ6ICdDJywgbGFiZWw6ICdDJywgbmFtZTogJ1RpZGUgQmFzaW4nLCB4OiAwLjM0LCB5OiAwLjcyIH0sXG4gICAgICB7IGlkOiAnRCcsIGxhYmVsOiAnRCcsIG5hbWU6ICdIaWdoIENvbCcsIHg6IDAuNTgsIHk6IDAuMjIgfSxcbiAgICAgIHsgaWQ6ICdFJywgbGFiZWw6ICdFJywgbmFtZTogJ0VjaG8gTWVzYScsIHg6IDAuNTYsIHk6IDAuNzggfSxcbiAgICAgIHsgaWQ6ICdGJywgbGFiZWw6ICdGJywgbmFtZTogJ0JlYWNvbiBDcmVzdCcsIHg6IDAuNzIsIHk6IDAuNTIgfSxcbiAgICAgIHsgaWQ6ICdHJywgbGFiZWw6ICdHJywgbmFtZTogJ0FldGhlciBDbGluaWMnLCB4OiAwLjg3LCB5OiAwLjM0LCBpc1RhcmdldDogdHJ1ZSB9LFxuICAgIF0sXG4gICAgZWRnZXM6IFtcbiAgICAgIHsgaWQ6ICdlMScsIGZyb206ICdBJywgdG86ICdCJywgd2VpZ2h0OiAyIH0sXG4gICAgICB7IGlkOiAnZTInLCBmcm9tOiAnQScsIHRvOiAnQycsIHdlaWdodDogNCB9LFxuICAgICAgeyBpZDogJ2UzJywgZnJvbTogJ0InLCB0bzogJ0QnLCB3ZWlnaHQ6IDMsIGNyb3Nzd2luZENvc3Q6IDM1IH0sXG4gICAgICB7IGlkOiAnZTQnLCBmcm9tOiAnRCcsIHRvOiAnRycsIHdlaWdodDogNywgY3Jvc3N3aW5kQ29zdDogNDUgfSxcbiAgICAgIHsgaWQ6ICdlNScsIGZyb206ICdHJywgdG86ICdGJywgd2VpZ2h0OiAyIH0sXG4gICAgICB7IGlkOiAnZTYnLCBmcm9tOiAnRicsIHRvOiAnRScsIHdlaWdodDogMiwgY3Jvc3N3aW5kQ29zdDogMzUgfSxcbiAgICAgIHsgaWQ6ICdlNycsIGZyb206ICdFJywgdG86ICdDJywgd2VpZ2h0OiAzIH0sXG4gICAgICB7IGlkOiAnZTgnLCBmcm9tOiAnQycsIHRvOiAnRCcsIHdlaWdodDogNCB9LFxuICAgICAgeyBpZDogJ2U5JywgZnJvbTogJ0QnLCB0bzogJ0YnLCB3ZWlnaHQ6IDIgfSxcbiAgICAgIHsgaWQ6ICdlMTAnLCBmcm9tOiAnQycsIHRvOiAnRicsIHdlaWdodDogNiB9LFxuICAgIF0sXG4gICAgLy8gRGVncmVlczogQToyLCBCOjIsIEM6NCwgRDo0LCBFOjIsIEY6NCwgRzoyID0+IDAgb2RkIHZlcnRpY2VzIChFdWxlciBDaXJjdWl0IFBvc3NpYmxlISlcbiAgICAvLyBTaG9ydGVzdCBwYXRoIEEtPkIoMiktPkQoNSktPkYoNyktPkcoOSkgYnkgY2xlYXJpbmcgQi1EICgzNSUgYmF0dGVyeSkuXG4gIH0sXG5dO1xuIiwgImltcG9ydCB0eXBlIHsgRWRnZURlZiwgRXVsZXJBbmFseXNpcywgRnJvbnRpZXJFbnRyeSwgRnJvbnRpZXJTdGF0ZSwgTGV2ZWxEZWYgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGZ1bmN0aW9uIGdldEVkZ2VPdGhlck5vZGUoZWRnZTogRWRnZURlZiwgbm9kZUlkOiBzdHJpbmcpOiBzdHJpbmcgfCBudWxsIHtcbiAgaWYgKGVkZ2UuZnJvbSA9PT0gbm9kZUlkKSByZXR1cm4gZWRnZS50bztcbiAgaWYgKGVkZ2UudG8gPT09IG5vZGVJZCkgcmV0dXJuIGVkZ2UuZnJvbTtcbiAgcmV0dXJuIG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc0VkZ2VCbG9ja2VkKGVkZ2U6IEVkZ2VEZWYsIGNsZWFyZWRFZGdlSWRzOiBTZXQ8c3RyaW5nPik6IGJvb2xlYW4ge1xuICByZXR1cm4gQm9vbGVhbihlZGdlLmNyb3Nzd2luZENvc3QgJiYgZWRnZS5jcm9zc3dpbmRDb3N0ID4gMCAmJiAhY2xlYXJlZEVkZ2VJZHMuaGFzKGVkZ2UuaWQpKTtcbn1cblxuLyoqXG4gKiBDb21wdXRlcyB0aGUgY3VycmVudCBEaWprc3RyYSBmcm9udGllciBmcm9tIHRoZSBzZXQgb2Ygc2V0dGxlZCBub2RlcyBhbmQgdGhlaXIgZmluYWxpemVkIGRpc3RhbmNlcy5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXB1dGVGcm9udGllcihcbiAgbGV2ZWw6IExldmVsRGVmLFxuICBzZXR0bGVkRGlzdGFuY2VzOiBNYXA8c3RyaW5nLCBudW1iZXI+LFxuICBjbGVhcmVkRWRnZUlkczogU2V0PHN0cmluZz5cbik6IEZyb250aWVyU3RhdGUge1xuICBjb25zdCBlbnRyaWVzID0gbmV3IE1hcDxzdHJpbmcsIEZyb250aWVyRW50cnk+KCk7XG5cbiAgZm9yIChjb25zdCBlZGdlIG9mIGxldmVsLmVkZ2VzKSB7XG4gICAgaWYgKGlzRWRnZUJsb2NrZWQoZWRnZSwgY2xlYXJlZEVkZ2VJZHMpKSBjb250aW51ZTtcblxuICAgIGNvbnN0IGZyb21TZXR0bGVkID0gc2V0dGxlZERpc3RhbmNlcy5oYXMoZWRnZS5mcm9tKTtcbiAgICBjb25zdCB0b1NldHRsZWQgPSBzZXR0bGVkRGlzdGFuY2VzLmhhcyhlZGdlLnRvKTtcblxuICAgIGlmIChmcm9tU2V0dGxlZCAmJiAhdG9TZXR0bGVkKSB7XG4gICAgICBjb25zdCBjYW5kRGlzdCA9IChzZXR0bGVkRGlzdGFuY2VzLmdldChlZGdlLmZyb20pID8/IEluZmluaXR5KSArIGVkZ2Uud2VpZ2h0O1xuICAgICAgY29uc3QgZXhpc3RpbmcgPSBlbnRyaWVzLmdldChlZGdlLnRvKTtcbiAgICAgIGlmICghZXhpc3RpbmcgfHwgY2FuZERpc3QgPCBleGlzdGluZy5kaXN0YW5jZSkge1xuICAgICAgICBlbnRyaWVzLnNldChlZGdlLnRvLCB7XG4gICAgICAgICAgbm9kZUlkOiBlZGdlLnRvLFxuICAgICAgICAgIGRpc3RhbmNlOiBjYW5kRGlzdCxcbiAgICAgICAgICBwYXJlbnROb2RlSWQ6IGVkZ2UuZnJvbSxcbiAgICAgICAgICBwYXJlbnRFZGdlSWQ6IGVkZ2UuaWQsXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodG9TZXR0bGVkICYmICFmcm9tU2V0dGxlZCkge1xuICAgICAgY29uc3QgY2FuZERpc3QgPSAoc2V0dGxlZERpc3RhbmNlcy5nZXQoZWRnZS50bykgPz8gSW5maW5pdHkpICsgZWRnZS53ZWlnaHQ7XG4gICAgICBjb25zdCBleGlzdGluZyA9IGVudHJpZXMuZ2V0KGVkZ2UuZnJvbSk7XG4gICAgICBpZiAoIWV4aXN0aW5nIHx8IGNhbmREaXN0IDwgZXhpc3RpbmcuZGlzdGFuY2UpIHtcbiAgICAgICAgZW50cmllcy5zZXQoZWRnZS5mcm9tLCB7XG4gICAgICAgICAgbm9kZUlkOiBlZGdlLmZyb20sXG4gICAgICAgICAgZGlzdGFuY2U6IGNhbmREaXN0LFxuICAgICAgICAgIHBhcmVudE5vZGVJZDogZWRnZS50byxcbiAgICAgICAgICBwYXJlbnRFZGdlSWQ6IGVkZ2UuaWQsXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGxldCBtaW5EaXN0YW5jZSA9IEluZmluaXR5O1xuICBmb3IgKGNvbnN0IGVudHJ5IG9mIGVudHJpZXMudmFsdWVzKCkpIHtcbiAgICBpZiAoZW50cnkuZGlzdGFuY2UgPCBtaW5EaXN0YW5jZSkge1xuICAgICAgbWluRGlzdGFuY2UgPSBlbnRyeS5kaXN0YW5jZTtcbiAgICB9XG4gIH1cblxuICBjb25zdCBvcHRpbWFsRnJvbnRpZXJJZHMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgaWYgKG1pbkRpc3RhbmNlIDwgSW5maW5pdHkpIHtcbiAgICBmb3IgKGNvbnN0IGVudHJ5IG9mIGVudHJpZXMudmFsdWVzKCkpIHtcbiAgICAgIGlmIChlbnRyeS5kaXN0YW5jZSA9PT0gbWluRGlzdGFuY2UpIHtcbiAgICAgICAgb3B0aW1hbEZyb250aWVySWRzLmFkZChlbnRyeS5ub2RlSWQpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJldHVybiB7IGVudHJpZXMsIG1pbkRpc3RhbmNlLCBvcHRpbWFsRnJvbnRpZXJJZHMgfTtcbn1cblxuLyoqXG4gKiBSZWNvbnN0cnVjdHMgdGhlIHNob3J0ZXN0IHBhdGggZnJvbSBzdGFydElkIHRvIHRhcmdldElkIHVzaW5nIHBhcmVudCBwb2ludGVycy5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlY29uc3RydWN0U2hvcnRlc3RQYXRoKFxuICBwYXJlbnROb2RlTWFwOiBNYXA8c3RyaW5nLCBzdHJpbmc+LFxuICBzdGFydElkOiBzdHJpbmcsXG4gIHRhcmdldElkOiBzdHJpbmdcbik6IHN0cmluZ1tdIHtcbiAgY29uc3QgcGF0aDogc3RyaW5nW10gPSBbXTtcbiAgbGV0IGN1cjogc3RyaW5nIHwgdW5kZWZpbmVkID0gdGFyZ2V0SWQ7XG4gIGNvbnN0IGd1YXJkID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHdoaWxlIChjdXIgJiYgIWd1YXJkLmhhcyhjdXIpKSB7XG4gICAgZ3VhcmQuYWRkKGN1cik7XG4gICAgcGF0aC5wdXNoKGN1cik7XG4gICAgaWYgKGN1ciA9PT0gc3RhcnRJZCkgYnJlYWs7XG4gICAgY3VyID0gcGFyZW50Tm9kZU1hcC5nZXQoY3VyKTtcbiAgfVxuICBwYXRoLnJldmVyc2UoKTtcbiAgcmV0dXJuIHBhdGg7XG59XG5cbi8qKlxuICogQ29tcHV0ZXMgZXhhY3QgdmVydGV4IGRlZ3JlZXMgYW5kIEV1bGVyIGZlYXNpYmlsaXR5IGZvciB0aGUgZnVsbCBpc2xhbmQgYnJpZGdlIG5ldHdvcmsuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBhbmFseXplRXVsZXIobGV2ZWw6IExldmVsRGVmKTogRXVsZXJBbmFseXNpcyB7XG4gIGNvbnN0IGRlZ3JlZXMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBmb3IgKGNvbnN0IG4gb2YgbGV2ZWwubm9kZXMpIHtcbiAgICBkZWdyZWVzLnNldChuLmlkLCAwKTtcbiAgfVxuICBmb3IgKGNvbnN0IGUgb2YgbGV2ZWwuZWRnZXMpIHtcbiAgICBkZWdyZWVzLnNldChlLmZyb20sIChkZWdyZWVzLmdldChlLmZyb20pID8/IDApICsgMSk7XG4gICAgZGVncmVlcy5zZXQoZS50bywgKGRlZ3JlZXMuZ2V0KGUudG8pID8/IDApICsgMSk7XG4gIH1cblxuICBjb25zdCBvZGROb2RlSWRzOiBzdHJpbmdbXSA9IFtdO1xuICBmb3IgKGNvbnN0IG4gb2YgbGV2ZWwubm9kZXMpIHtcbiAgICBpZiAoKGRlZ3JlZXMuZ2V0KG4uaWQpID8/IDApICUgMiA9PT0gMSkge1xuICAgICAgb2RkTm9kZUlkcy5wdXNoKG4uaWQpO1xuICAgIH1cbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZGVncmVlcyxcbiAgICBvZGROb2RlSWRzLFxuICAgIGlzUG9zc2libGU6IG9kZE5vZGVJZHMubGVuZ3RoID09PSAwIHx8IG9kZE5vZGVJZHMubGVuZ3RoID09PSAyLFxuICAgIGlzQ2lyY3VpdDogb2RkTm9kZUlkcy5sZW5ndGggPT09IDAsXG4gIH07XG59XG5cbi8qKlxuICogUmV0dXJucyBhbGwgdW5jcm9zc2VkIGVkZ2VzIGluY2lkZW50IHRvIG5vZGVJZCBkdXJpbmcgUGhhc2UgMkIgRXVsZXIgaW5zcGVjdGlvbi5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdldEluY2lkZW50VW5jcm9zc2VkRWRnZXMoXG4gIGxldmVsOiBMZXZlbERlZixcbiAgbm9kZUlkOiBzdHJpbmcsXG4gIGNyb3NzZWRFZGdlSWRzOiBTZXQ8c3RyaW5nPlxuKTogRWRnZURlZltdIHtcbiAgcmV0dXJuIGxldmVsLmVkZ2VzLmZpbHRlcihcbiAgICAoZSkgPT4gIWNyb3NzZWRFZGdlSWRzLmhhcyhlLmlkKSAmJiAoZS5mcm9tID09PSBub2RlSWQgfHwgZS50byA9PT0gbm9kZUlkKVxuICApO1xufVxuIiwgImltcG9ydCB0eXBlIHsgR2FtZVBoYXNlLCBNb2RhbFN0YXQgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBVaUNhbGxiYWNrcyB7XG4gIG9uU3RhcnQ6ICgpID0+IHZvaWQ7XG4gIG9uUmVzdGFydDogKCkgPT4gdm9pZDtcbiAgb25Ub2dnbGVNdXRlOiAoKSA9PiB2b2lkO1xuICBvbkV1bGVyVmVyZGljdDogKHBvc3NpYmxlOiBib29sZWFuKSA9PiB2b2lkO1xuICBvblJlc2V0VG91cjogKCkgPT4gdm9pZDtcbiAgb25OZXh0TGV2ZWw6ICgpID0+IHZvaWQ7XG4gIG9uUmVwbGF5Q2FtcGFpZ246ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBIdWRDb250cm9sbGVyIHtcbiAgcHJpdmF0ZSBodWRMYXllcjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgdGl0bGVPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBtb2RhbE92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1vZGFsQ2FyZDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbW9kYWxFeWVicm93OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBtb2RhbFRpdGxlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBtb2RhbEJvZHk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1vZGFsU3RhdHM6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1vZGFsQWN0aW9uczogSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBpc2xhbmROdW1FbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaXNsYW5kTmFtZUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBwaGFzZUJhZGdlRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGJhdHRlcnlGaWxsRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGJhdHRlcnlUZXh0RWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1ldHJpY0xhYmVsRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG1ldHJpY1ZhbHVlRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHNjb3JlVmFsdWVFbDogSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBwcm9tcHRCb3hFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcHJvbXB0VGl0bGVFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcHJvbXB0VGV4dEVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBhY3Rpb25CYXJFbDogSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBidG5TdGFydDogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuUmVzdGFydDogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTXV0ZTogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBjYWxsYmFja3M6IFVpQ2FsbGJhY2tzO1xuICBwcml2YXRlIGlzUmVhZHkgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcihjYWxsYmFja3M6IFVpQ2FsbGJhY2tzKSB7XG4gICAgdGhpcy5jYWxsYmFja3MgPSBjYWxsYmFja3M7XG5cbiAgICB0aGlzLmh1ZExheWVyID0gdGhpcy5tdXN0RWwoJ2h1ZC1sYXllcicpO1xuICAgIHRoaXMudGl0bGVPdmVybGF5ID0gdGhpcy5tdXN0RWwoJ3RpdGxlLW92ZXJsYXknKTtcbiAgICB0aGlzLm1vZGFsT3ZlcmxheSA9IHRoaXMubXVzdEVsKCdtb2RhbC1vdmVybGF5Jyk7XG4gICAgdGhpcy5tb2RhbENhcmQgPSB0aGlzLm11c3RFbCgnbW9kYWwtY2FyZCcpO1xuICAgIHRoaXMubW9kYWxFeWVicm93ID0gdGhpcy5tdXN0RWwoJ21vZGFsLWV5ZWJyb3cnKTtcbiAgICB0aGlzLm1vZGFsVGl0bGUgPSB0aGlzLm11c3RFbCgnbW9kYWwtdGl0bGUnKTtcbiAgICB0aGlzLm1vZGFsQm9keSA9IHRoaXMubXVzdEVsKCdtb2RhbC1ib2R5Jyk7XG4gICAgdGhpcy5tb2RhbFN0YXRzID0gdGhpcy5tdXN0RWwoJ21vZGFsLXN0YXRzJyk7XG4gICAgdGhpcy5tb2RhbEFjdGlvbnMgPSB0aGlzLm11c3RFbCgnbW9kYWwtYWN0aW9ucycpO1xuXG4gICAgdGhpcy5pc2xhbmROdW1FbCA9IHRoaXMubXVzdEVsKCdodWQtaXNsYW5kLW51bScpO1xuICAgIHRoaXMuaXNsYW5kTmFtZUVsID0gdGhpcy5tdXN0RWwoJ2h1ZC1pc2xhbmQtbmFtZScpO1xuICAgIHRoaXMucGhhc2VCYWRnZUVsID0gdGhpcy5tdXN0RWwoJ2h1ZC1waGFzZS1iYWRnZScpO1xuICAgIHRoaXMuYmF0dGVyeUZpbGxFbCA9IHRoaXMubXVzdEVsKCdodWQtYmF0dGVyeS1maWxsJyk7XG4gICAgdGhpcy5iYXR0ZXJ5VGV4dEVsID0gdGhpcy5tdXN0RWwoJ2h1ZC1iYXR0ZXJ5LXRleHQnKTtcbiAgICB0aGlzLm1ldHJpY0xhYmVsRWwgPSB0aGlzLm11c3RFbCgnaHVkLW1ldHJpYy1sYWJlbCcpO1xuICAgIHRoaXMubWV0cmljVmFsdWVFbCA9IHRoaXMubXVzdEVsKCdodWQtbWV0cmljLXZhbHVlJyk7XG4gICAgdGhpcy5zY29yZVZhbHVlRWwgPSB0aGlzLm11c3RFbCgnaHVkLXNjb3JlLXZhbHVlJyk7XG5cbiAgICB0aGlzLnByb21wdEJveEVsID0gdGhpcy5tdXN0RWwoJ3Byb21wdC1ib3gnKTtcbiAgICB0aGlzLnByb21wdFRpdGxlRWwgPSB0aGlzLm11c3RFbCgncHJvbXB0LXRpdGxlJyk7XG4gICAgdGhpcy5wcm9tcHRUZXh0RWwgPSB0aGlzLm11c3RFbCgncHJvbXB0LXRleHQnKTtcbiAgICB0aGlzLmFjdGlvbkJhckVsID0gdGhpcy5tdXN0RWwoJ2FjdGlvbi1iYXInKTtcblxuICAgIHRoaXMuYnRuU3RhcnQgPSB0aGlzLm11c3RFbCgnYnRuLXN0YXJ0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5idG5SZXN0YXJ0ID0gdGhpcy5tdXN0RWwoJ2J0bi1yZXN0YXJ0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5idG5NdXRlID0gdGhpcy5tdXN0RWwoJ2J0bi1tdXRlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgICB0aGlzLmJ0blN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgaWYgKCF0aGlzLmlzUmVhZHkpIHJldHVybjtcbiAgICAgIHRoaXMuY2FsbGJhY2tzLm9uU3RhcnQoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuUmVzdGFydC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2FsbGJhY2tzLm9uUmVzdGFydCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5NdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25Ub2dnbGVNdXRlKCk7XG4gICAgfSk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMuaGFuZGxlS2V5RG93bik7XG4gIH1cblxuICBwcml2YXRlIG11c3RFbChpZDogc3RyaW5nKTogSFRNTEVsZW1lbnQge1xuICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoaWQpO1xuICAgIGlmICghZWwpIHRocm93IG5ldyBFcnJvcihgTWlzc2luZyBIVUQgZWxlbWVudCAjJHtpZH1gKTtcbiAgICByZXR1cm4gZWw7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZUtleURvd24gPSAoZTogS2V5Ym9hcmRFdmVudCk6IHZvaWQgPT4ge1xuICAgIGlmIChlLmtleSA9PT0gJ3InIHx8IGUua2V5ID09PSAnUicpIHtcbiAgICAgIGlmICh0aGlzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuY29udGFpbnMoJ2h1ZC1oaWRkZW4nKSkge1xuICAgICAgICB0aGlzLmNhbGxiYWNrcy5vblJlc3RhcnQoKTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnbScgfHwgZS5rZXkgPT09ICdNJykge1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25Ub2dnbGVNdXRlKCk7XG4gICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSB7XG4gICAgICBpZiAoIXRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC5jb250YWlucygnaHVkLWhpZGRlbicpICYmIHRoaXMuaXNSZWFkeSkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuY2FsbGJhY2tzLm9uU3RhcnQoKTtcbiAgICAgIH1cbiAgICB9XG4gIH07XG5cbiAgc2V0UmVhZHkoKTogdm9pZCB7XG4gICAgdGhpcy5pc1JlYWR5ID0gdHJ1ZTtcbiAgICB0aGlzLmJ0blN0YXJ0LmRpc2FibGVkID0gZmFsc2U7XG4gICAgdGhpcy5idG5TdGFydC50ZXh0Q29udGVudCA9ICdTVEFSVCBESVNQQVRDSCc7XG4gIH1cblxuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuYnRuTXV0ZS50ZXh0Q29udGVudCA9IG11dGVkID8gJ1NGWCBPRkYnIDogJ1NGWCBPTic7XG4gIH1cblxuICBzaG93VGl0bGUoKTogdm9pZCB7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnaHVkLWhpZGRlbicpO1xuICAgIHRoaXMuaHVkTGF5ZXIuY2xhc3NMaXN0LmFkZCgnaHVkLWhpZGRlbicpO1xuICAgIHRoaXMubW9kYWxPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2h1ZC1oaWRkZW4nKTtcbiAgfVxuXG4gIHNob3dHYW1lcGxheSgpOiB2b2lkIHtcbiAgICB0aGlzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdodWQtaGlkZGVuJyk7XG4gICAgdGhpcy5odWRMYXllci5jbGFzc0xpc3QucmVtb3ZlKCdodWQtaGlkZGVuJyk7XG4gICAgdGhpcy5tb2RhbE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaHVkLWhpZGRlbicpO1xuICB9XG5cbiAgdXBkYXRlSGVhZGVyKG9wdHM6IHtcbiAgICBsZXZlbEluZGV4OiBudW1iZXI7XG4gICAgdG90YWxMZXZlbHM6IG51bWJlcjtcbiAgICBsZXZlbE5hbWU6IHN0cmluZztcbiAgICBwaGFzZTogR2FtZVBoYXNlO1xuICAgIGJhdHRlcnk6IG51bWJlcjtcbiAgICBtZXRyaWNMYWJlbDogc3RyaW5nO1xuICAgIG1ldHJpY1ZhbHVlOiBzdHJpbmc7XG4gICAgc2NvcmU6IG51bWJlcjtcbiAgfSk6IHZvaWQge1xuICAgIHRoaXMuaXNsYW5kTnVtRWwudGV4dENvbnRlbnQgPSBgSVNMQU5EICR7b3B0cy5sZXZlbEluZGV4ICsgMX0vJHtvcHRzLnRvdGFsTGV2ZWxzfWA7XG4gICAgdGhpcy5pc2xhbmROYW1lRWwudGV4dENvbnRlbnQgPSBvcHRzLmxldmVsTmFtZTtcblxuICAgIGNvbnN0IGlzRXVsZXIgPSBvcHRzLnBoYXNlID09PSAnZXVsZXJfY2hlY2snIHx8IG9wdHMucGhhc2UgPT09ICdldWxlcl90cmFjZSc7XG4gICAgdGhpcy5waGFzZUJhZGdlRWwudGV4dENvbnRlbnQgPSBpc0V1bGVyXG4gICAgICA/ICdQSEFTRSAyOiBFVUxFUiBUT1VSJ1xuICAgICAgOiAnUEhBU0UgMTogRElKS1NUUkEgUk9VVEUnO1xuICAgIHRoaXMucGhhc2VCYWRnZUVsLmNsYXNzTGlzdC50b2dnbGUoJ2V1bGVyJywgaXNFdWxlcik7XG5cbiAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMTAwLCBNYXRoLnJvdW5kKG9wdHMuYmF0dGVyeSkpKTtcbiAgICB0aGlzLmJhdHRlcnlGaWxsRWwuc3R5bGUud2lkdGggPSBgJHtjbGFtcGVkfSVgO1xuICAgIHRoaXMuYmF0dGVyeUZpbGxFbC5jbGFzc0xpc3QudG9nZ2xlKCd3YXJuJywgY2xhbXBlZCA8PSA0NSAmJiBjbGFtcGVkID4gMjApO1xuICAgIHRoaXMuYmF0dGVyeUZpbGxFbC5jbGFzc0xpc3QudG9nZ2xlKCdjcml0aWNhbCcsIGNsYW1wZWQgPD0gMjApO1xuICAgIHRoaXMuYmF0dGVyeVRleHRFbC50ZXh0Q29udGVudCA9IGAke2NsYW1wZWR9JWA7XG5cbiAgICB0aGlzLm1ldHJpY0xhYmVsRWwudGV4dENvbnRlbnQgPSBvcHRzLm1ldHJpY0xhYmVsO1xuICAgIHRoaXMubWV0cmljVmFsdWVFbC50ZXh0Q29udGVudCA9IG9wdHMubWV0cmljVmFsdWU7XG4gICAgdGhpcy5zY29yZVZhbHVlRWwudGV4dENvbnRlbnQgPSBTdHJpbmcob3B0cy5zY29yZSk7XG4gIH1cblxuICBzZXRQcm9tcHQoXG4gICAgdGl0bGU6IHN0cmluZyxcbiAgICB0ZXh0OiBzdHJpbmcsXG4gICAgdG9uZTogJ2luZm8nIHwgJ3dhcm4nIHwgJ2Vycm9yJyB8ICdzdWNjZXNzJyA9ICdpbmZvJ1xuICApOiB2b2lkIHtcbiAgICB0aGlzLnByb21wdFRpdGxlRWwudGV4dENvbnRlbnQgPSB0aXRsZTtcbiAgICB0aGlzLnByb21wdFRleHRFbC50ZXh0Q29udGVudCA9IHRleHQ7XG4gICAgdGhpcy5wcm9tcHRCb3hFbC5jbGFzc0xpc3QucmVtb3ZlKCd3YXJuJywgJ2Vycm9yJywgJ3N1Y2Nlc3MnKTtcbiAgICBpZiAodG9uZSAhPT0gJ2luZm8nKSB7XG4gICAgICB0aGlzLnByb21wdEJveEVsLmNsYXNzTGlzdC5hZGQodG9uZSk7XG4gICAgfVxuICB9XG5cbiAgc2V0QWN0aW9uQmFyKHBoYXNlOiBHYW1lUGhhc2UsIGNyb3NzZWRDb3VudCA9IDAsIHRvdGFsRWRnZXMgPSAwKTogdm9pZCB7XG4gICAgdGhpcy5hY3Rpb25CYXJFbC5pbm5lckhUTUwgPSAnJztcblxuICAgIGlmIChwaGFzZSA9PT0gJ2V1bGVyX2NoZWNrJykge1xuICAgICAgY29uc3QgYnRuUG9zc2libGUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0blBvc3NpYmxlLmNsYXNzTmFtZSA9ICdodWQtYnRuIHByaW1hcnknO1xuICAgICAgYnRuUG9zc2libGUudGV4dENvbnRlbnQgPSAnRVVMRVIgUE9TU0lCTEUgKDAgT1IgMiBPREQpJztcbiAgICAgIGJ0blBvc3NpYmxlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jYWxsYmFja3Mub25FdWxlclZlcmRpY3QodHJ1ZSkpO1xuXG4gICAgICBjb25zdCBidG5JbXBvc3NpYmxlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG5JbXBvc3NpYmxlLmNsYXNzTmFtZSA9ICdodWQtYnRuIGFtYmVyJztcbiAgICAgIGJ0bkltcG9zc2libGUudGV4dENvbnRlbnQgPSAnRVVMRVIgSU1QT1NTSUJMRSAoPjIgT0REKSc7XG4gICAgICBidG5JbXBvc3NpYmxlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jYWxsYmFja3Mub25FdWxlclZlcmRpY3QoZmFsc2UpKTtcblxuICAgICAgdGhpcy5hY3Rpb25CYXJFbC5hcHBlbmQoYnRuUG9zc2libGUsIGJ0bkltcG9zc2libGUpO1xuICAgIH0gZWxzZSBpZiAocGhhc2UgPT09ICdldWxlcl90cmFjZScpIHtcbiAgICAgIGNvbnN0IHBpbGwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIHBpbGwuY2xhc3NOYW1lID0gJ2h1ZC1waWxsJztcbiAgICAgIHBpbGwuaW5uZXJIVE1MID0gYDxzcGFuIGNsYXNzPVwiaHVkLWxhYmVsXCI+QlJJREdFUzwvc3Bhbj48c3BhbiBjbGFzcz1cImh1ZC12YWx1ZVwiPiR7Y3Jvc3NlZENvdW50fS8ke3RvdGFsRWRnZXN9PC9zcGFuPmA7XG5cbiAgICAgIGNvbnN0IGJ0blJlc2V0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG5SZXNldC5jbGFzc05hbWUgPSAnaHVkLWJ0biBhbWJlcic7XG4gICAgICBidG5SZXNldC50ZXh0Q29udGVudCA9ICdSRVNFVCBUT1VSJztcbiAgICAgIGJ0blJlc2V0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jYWxsYmFja3Mub25SZXNldFRvdXIoKSk7XG5cbiAgICAgIHRoaXMuYWN0aW9uQmFyRWwuYXBwZW5kKHBpbGwsIGJ0blJlc2V0KTtcbiAgICB9XG4gIH1cblxuICBzaG93TW9kYWwob3B0czoge1xuICAgIGV5ZWJyb3c6IHN0cmluZztcbiAgICB0aXRsZTogc3RyaW5nO1xuICAgIGJvZHk6IHN0cmluZztcbiAgICB0b25lOiAnc3VjY2VzcycgfCAnZGFuZ2VyJyB8ICdpbmZvJztcbiAgICBzdGF0cz86IE1vZGFsU3RhdFtdO1xuICAgIHByaW1hcnlMYWJlbDogc3RyaW5nO1xuICAgIHByaW1hcnlTdHlsZT86ICdwcmltYXJ5JyB8ICdkYW5nZXInIHwgJ2FtYmVyJztcbiAgICBvblByaW1hcnk6ICgpID0+IHZvaWQ7XG4gICAgc2Vjb25kYXJ5TGFiZWw/OiBzdHJpbmc7XG4gICAgb25TZWNvbmRhcnk/OiAoKSA9PiB2b2lkO1xuICB9KTogdm9pZCB7XG4gICAgdGhpcy5tb2RhbENhcmQuY2xhc3NMaXN0LnJlbW92ZSgnc3VjY2VzcycsICdkYW5nZXInKTtcbiAgICBpZiAob3B0cy50b25lICE9PSAnaW5mbycpIHRoaXMubW9kYWxDYXJkLmNsYXNzTGlzdC5hZGQob3B0cy50b25lKTtcblxuICAgIHRoaXMubW9kYWxFeWVicm93LnRleHRDb250ZW50ID0gb3B0cy5leWVicm93O1xuICAgIHRoaXMubW9kYWxUaXRsZS50ZXh0Q29udGVudCA9IG9wdHMudGl0bGU7XG4gICAgdGhpcy5tb2RhbEJvZHkudGV4dENvbnRlbnQgPSBvcHRzLmJvZHk7XG5cbiAgICB0aGlzLm1vZGFsU3RhdHMuaW5uZXJIVE1MID0gJyc7XG4gICAgaWYgKG9wdHMuc3RhdHMgJiYgb3B0cy5zdGF0cy5sZW5ndGggPiAwKSB7XG4gICAgICB0aGlzLm1vZGFsU3RhdHMuc3R5bGUuZGlzcGxheSA9ICdncmlkJztcbiAgICAgIGZvciAoY29uc3QgcyBvZiBvcHRzLnN0YXRzKSB7XG4gICAgICAgIGNvbnN0IGJveCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICBib3guY2xhc3NOYW1lID0gJ3N0YXQtYm94JztcbiAgICAgICAgYm94LmlubmVySFRNTCA9IGA8ZGl2IGNsYXNzPVwia1wiPiR7cy5sYWJlbH08L2Rpdj48ZGl2IGNsYXNzPVwidlwiPiR7cy52YWx1ZX08L2Rpdj5gO1xuICAgICAgICB0aGlzLm1vZGFsU3RhdHMuYXBwZW5kQ2hpbGQoYm94KTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5tb2RhbFN0YXRzLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgfVxuXG4gICAgdGhpcy5tb2RhbEFjdGlvbnMuaW5uZXJIVE1MID0gJyc7XG4gICAgY29uc3QgcHJpbWFyeUJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgIHByaW1hcnlCdG4uY2xhc3NOYW1lID0gYGh1ZC1idG4gJHtvcHRzLnByaW1hcnlTdHlsZSA/PyAncHJpbWFyeSd9YDtcbiAgICBwcmltYXJ5QnRuLnRleHRDb250ZW50ID0gb3B0cy5wcmltYXJ5TGFiZWw7XG4gICAgcHJpbWFyeUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIG9wdHMub25QcmltYXJ5KTtcbiAgICB0aGlzLm1vZGFsQWN0aW9ucy5hcHBlbmRDaGlsZChwcmltYXJ5QnRuKTtcblxuICAgIGlmIChvcHRzLnNlY29uZGFyeUxhYmVsICYmIG9wdHMub25TZWNvbmRhcnkpIHtcbiAgICAgIGNvbnN0IHNlY0J0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgc2VjQnRuLmNsYXNzTmFtZSA9ICdodWQtYnRuJztcbiAgICAgIHNlY0J0bi50ZXh0Q29udGVudCA9IG9wdHMuc2Vjb25kYXJ5TGFiZWw7XG4gICAgICBzZWNCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBvcHRzLm9uU2Vjb25kYXJ5KTtcbiAgICAgIHRoaXMubW9kYWxBY3Rpb25zLmFwcGVuZENoaWxkKHNlY0J0bik7XG4gICAgfVxuXG4gICAgdGhpcy5tb2RhbE92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnaHVkLWhpZGRlbicpO1xuICB9XG5cbiAgaGlkZU1vZGFsKCk6IHZvaWQge1xuICAgIHRoaXMubW9kYWxPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2h1ZC1oaWRkZW4nKTtcbiAgfVxuXG4gIGRpc3Bvc2UoKTogdm9pZCB7XG4gICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLmhhbmRsZUtleURvd24pO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7OztBQUFBO0FBQUE7QUFBQSxhQUFPLFVBQVUsV0FBVztBQUFBO0FBQUE7OztBQ0E1QixNQUFBQSxpQkFBbUI7OztBQzREbkIsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQsV0FBUyxnQkFBOEM7QUFDckQsV0FBUSxXQUErQztBQUFBLEVBQ3pEO0FBRUEsV0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixRQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxhQUFPLFFBQVEsT0FBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxJQUMzRDtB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QUFBLE1BQ3BCO0FBQUEsTUFDQSxnQkFBZ0IsQ0FBQyxhQUFhLE1BQU0sbUJBQW1CLFFBQVE7QUFBQSxNQUMvRCxhQUFhLE1BQU0sTUFBTSxlQUFlO0FBQUEsTUFDeEMsYUFBYSxNQUFNLE1BQU0sVUFBVTtBQUFBLE1BQ25DLGtCQUFrQixNQUFNLE1BQU0saUJBQWlCO0FBQUEsSUFDakQsQ0FBQztBQUVELFFBQUksU0FBUyxNQUFNLFFBQVEsQ0FBQztBQUM1QixVQUFNLFlBQVksT0FBTyxHQUFHO0FBRTVCLFVBQU0sT0FBTyxJQUFJLGVBQUFFLFFBQU8sS0FBSztBQUFBLE1BQzNCLE1BQU0sZUFBQUEsUUFBTztBQUFBLE1BQ2IsUUFBUTtBQUFBLE1BQ1IsT0FBTyxPQUFPO0FBQUEsTUFDZCxRQUFRLE9BQU87QUFBQSxNQUNmLGlCQUFpQjtBQUFBLE1BQ2pCLE9BQU87QUFBQSxRQUNMLE1BQU0sZUFBQUEsUUFBTyxNQUFNO0FBQUEsUUFDbkIsWUFBWSxlQUFBQSxRQUFPLE1BQU07QUFBQSxNQUMzQjtBQUFBLE1BQ0EsUUFBUTtBQUFBLFFBQ04sV0FBVztBQUFBLFFBQ1gsY0FBYztBQUFBLE1BQ2hCO0FBQUEsTUFDQSxPQUFPLENBQUMsS0FBSztBQUFBLElBQ2YsQ0FBQztBQUdELFNBQUssT0FBTyxLQUFLLGVBQUFBLFFBQU8sS0FBSyxPQUFPLE9BQU8sTUFBTTtBQUMvQyxZQUFNLFNBQVMsS0FBSztBQUNwQixVQUFJLFFBQVE7QUFDVixlQUFPLGlCQUFpQixvQkFBb0IsQ0FBQyxPQUFPO0FBQ2xELGFBQUcsZUFBZTtBQUFBLFFBQ3BCLENBQUM7QUFBQSxNQUNIO0FBQUEsSUFDRixDQUFDO0FBRUQsVUFBTSxTQUFxQjtBQUFBLE1BQ3pCLElBQUksUUFBUTtBQUNWLGVBQU8sTUFBTSxpQkFBaUI7QUFBQSxNQUNoQztBQUFBLE1BQ0EsSUFBSSxTQUFpQjtBQUNuQixjQUFNLFFBQVEsS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNLFdBQVcsSUFBSSxHQUFHLENBQUM7QUFDeEQsY0FBTSxLQUFLLFVBQVU7QUFDckIsaUJBQVMsSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLO0FBQzlCLGdCQUFNLGVBQWUsRUFBRTtBQUFBLFFBQ3pCO0FBQUEsTUFDRjtBQUFBLE1BQ0EsUUFBUTtBQUNOLGFBQUssTUFBTSxNQUFNLFVBQVU7QUFBQSxNQUM3QjtBQUFBLE1BQ0EsU0FBUztBQUNQLGFBQUssTUFBTSxPQUFPLFVBQVU7QUFBQSxNQUM5QjtBQUFBLE1BQ0EsWUFBWTtBQUNWLGNBQU0saUJBQWlCO0FBQUEsTUFDekI7QUFBQSxNQUNBLFdBQVcsT0FBZTtBQUN4QixjQUFNLFdBQVcsS0FBSztBQUFBLE1BQ3hCO0FBQUEsSUFDRjtBQUVBLFdBQU8sT0FBTztBQUFBLEVBQ2hCO0FBRUEsT0FBSyxVQUFVOyIsCiAgIm5hbWVzIjogWyJpbXBvcnRfcGhhc2VyIiwgIlBoYXNlciIsICJwIiwgIlBoYXNlciJdCn0K
