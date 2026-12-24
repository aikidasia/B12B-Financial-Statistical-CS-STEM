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
    let ctx2 = null;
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
      if (ctx2) return ctx2;
      const ctor = options.createContext ?? (() => {
        const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!AudioCtx) throw new Error("AudioContext unavailable");
        return new AudioCtx();
      });
      try {
        ctx2 = ctor();
        masterGain = ctx2.createGain();
        bgmGain = ctx2.createGain();
        sfxGain = ctx2.createGain();
        bgmGain.connect(masterGain);
        sfxGain.connect(masterGain);
        masterGain.connect(ctx2.destination);
        syncGains();
        return ctx2;
      } catch {
        ctx2 = null;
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
        if (fadeMs > 0 && ctx2 && active.gain.gain.linearRampToValueAtTime) {
          const t = ctx2.currentTime;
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
        if (disposed || gen !== bgmGeneration || !buffer || !ctx2 || !bgmGain) {
          return;
        }
        if (ctx2.state === "suspended") {
          pendingBgm = { key, opts };
          return;
        }
        const source = ctx2.createBufferSource();
        const gain = ctx2.createGain();
        const targetVol = clamp01(opts.volume ?? 1);
        source.buffer = buffer;
        source.loop = opts.loop ?? true;
        source.connect(gain);
        gain.connect(bgmGain);
        const fadeMs = Math.max(0, opts.fadeMs ?? 0);
        if (fadeMs > 0 && gain.gain.linearRampToValueAtTime) {
          const t = ctx2.currentTime;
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
        return ctx2;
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
              if (ctx2) {
                try {
                  const buf = await ctx2.decodeAudioData(bytes.slice(0));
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
          if (disposed || muted || !buffer || !ctx2 || !sfxGain) return;
          const source = ctx2.createBufferSource();
          const gain = ctx2.createGain();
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
        const toClose = ctx2;
        ctx2 = null;
        masterGain = null;
        bgmGain = null;
        sfxGain = null;
        void toClose?.close?.().catch(() => {
        });
      }
    };
  }

  // src/conics.ts
  var DEG2RAD = Math.PI / 180;
  var RAD2DEG = 180 / Math.PI;
  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  function normalize(v) {
    const len = Math.hypot(v.x, v.y) || 1;
    return { x: v.x / len, y: v.y / len };
  }
  function dot(a, b) {
    return a.x * b.x + a.y * b.y;
  }
  function toLocal(pt, params2) {
    const rad = params2.angle * DEG2RAD;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const dx = pt.x - params2.h;
    const dy = pt.y - params2.k;
    return {
      x: dx * cos + dy * sin,
      y: -dx * sin + dy * cos
    };
  }
  function toWorld(local, params2) {
    const rad = params2.angle * DEG2RAD;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return {
      x: params2.h + local.x * cos - local.y * sin,
      y: params2.k + local.x * sin + local.y * cos
    };
  }
  function dirToLocal(d, angleDeg) {
    const rad = angleDeg * DEG2RAD;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return {
      x: d.x * cos + d.y * sin,
      y: -d.x * sin + d.y * cos
    };
  }
  function dirToWorld(d, angleDeg) {
    const rad = angleDeg * DEG2RAD;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return {
      x: d.x * cos - d.y * sin,
      y: d.x * sin + d.y * cos
    };
  }
  function computeDerived(params2) {
    if (params2.kind === "ellipse") {
      const major = Math.max(params2.a, params2.b);
      const minor = Math.min(params2.a, params2.b);
      const c2 = Math.sqrt(Math.max(0, major * major - minor * minor));
      const e2 = major > 0 ? c2 / major : 0;
      const isHorizontalMajor = params2.a >= params2.b;
      const f1Local = isHorizontalMajor ? { x: -c2, y: 0 } : { x: 0, y: -c2 };
      const f2Local = isHorizontalMajor ? { x: c2, y: 0 } : { x: 0, y: c2 };
      const v1Local = isHorizontalMajor ? { x: -params2.a, y: 0 } : { x: 0, y: -params2.b };
      const v2Local = isHorizontalMajor ? { x: params2.a, y: 0 } : { x: 0, y: params2.b };
      return {
        c: c2,
        eccentricity: e2,
        foci: [toWorld(f1Local, params2), toWorld(f2Local, params2)],
        vertices: [toWorld(v1Local, params2), toWorld(v2Local, params2)]
      };
    }
    if (params2.kind === "parabola") {
      const f = toWorld({ x: params2.p, y: 0 }, params2);
      const v = toWorld({ x: 0, y: 0 }, params2);
      return {
        c: params2.p,
        eccentricity: 1,
        foci: [f],
        vertices: [v],
        directrixX: -params2.p
      };
    }
    const c = Math.sqrt(params2.a * params2.a + params2.b * params2.b);
    const e = params2.a > 0 ? c / params2.a : 1.5;
    return {
      c,
      eccentricity: e,
      foci: [toWorld({ x: c, y: 0 }, params2), toWorld({ x: -c, y: 0 }, params2)],
      vertices: [toWorld({ x: params2.a, y: 0 }, params2), toWorld({ x: -params2.a, y: 0 }, params2)],
      asymptoteSlope: params2.b / Math.max(0.1, params2.a)
    };
  }
  function fmtSigned(val, varName) {
    const rounded = Math.abs(val) < 0.05 ? 0 : val;
    if (rounded === 0) return varName;
    const sign = rounded > 0 ? "\u2212" : "+";
    return `(${varName} ${sign} ${Math.abs(rounded).toFixed(1)})`;
  }
  function formatStandardEquation(params2) {
    const rotSuffix = Math.abs(params2.angle) >= 0.5 ? `  [\u03B8=${params2.angle.toFixed(0)}\xB0]` : "";
    const xTerm = fmtSigned(params2.h, "x");
    const yTerm = fmtSigned(params2.k, "y");
    if (params2.kind === "ellipse") {
      return `${xTerm}\xB2/${params2.a.toFixed(1)}\xB2 + ${yTerm}\xB2/${params2.b.toFixed(1)}\xB2 = 1${rotSuffix}`;
    }
    if (params2.kind === "parabola") {
      const fourP = (4 * params2.p).toFixed(1);
      return `${yTerm}\xB2 = 4(${params2.p.toFixed(1)})${xTerm}  [4p=${fourP}]${rotSuffix}`;
    }
    return `${xTerm}\xB2/${params2.a.toFixed(1)}\xB2 \u2212 ${yTerm}\xB2/${params2.b.toFixed(1)}\xB2 = 1${rotSuffix}`;
  }
  function distPointToSegment(p, a, b) {
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-8) return dist(p, a);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq));
    return Math.hypot(p.x - (a.x + t * abx), p.y - (a.y + t * aby));
  }
  function minDistPolylineToPoint(pts, target) {
    let best = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = distPointToSegment(target, pts[i], pts[i + 1]);
      if (d < best) best = d;
    }
    return best;
  }
  function traceOpticalRays(params2, level) {
    const rays = [];
    if (params2.kind === "ellipse") {
      const tLocal = toLocal(level.transmitter, params2);
      const a2 = params2.a * params2.a;
      const b2 = params2.b * params2.b;
      const insideVal = tLocal.x * tLocal.x / a2 + tLocal.y * tLocal.y / b2;
      const rayCount = 9;
      for (let i = 0; i < rayCount; i++) {
        const phi = i / rayCount * Math.PI * 2 + 0.22;
        const dLocal = { x: Math.cos(phi), y: Math.sin(phi) };
        const A = dLocal.x * dLocal.x / a2 + dLocal.y * dLocal.y / b2;
        const B = 2 * (tLocal.x * dLocal.x / a2 + tLocal.y * dLocal.y / b2);
        const C = insideVal - 1;
        const disc = B * B - 4 * A * C;
        if (disc < 0 || insideVal >= 0.995) {
          const endW2 = toWorld({ x: tLocal.x + dLocal.x * 12, y: tLocal.y + dLocal.y * 12 }, params2);
          const pts2 = [level.transmitter, endW2];
          const minD2 = minDistPolylineToPoint(pts2, level.receiver);
          rays.push({ points: pts2, hitTarget: false, minDistToTarget: minD2 });
          continue;
        }
        const sqrtD = Math.sqrt(disc);
        const t1 = (-B + sqrtD) / (2 * A);
        const t2 = (-B - sqrtD) / (2 * A);
        const tHit = t1 > 0.01 ? t1 : t2 > 0.01 ? t2 : -1;
        if (tHit <= 0) continue;
        const hitLocal = { x: tLocal.x + tHit * dLocal.x, y: tLocal.y + tHit * dLocal.y };
        const nLocal = normalize({ x: -hitLocal.x / a2, y: -hitLocal.y / b2 });
        const dDotN = dot(dLocal, nLocal);
        const rLocal = normalize({
          x: dLocal.x - 2 * dDotN * nLocal.x,
          y: dLocal.y - 2 * dDotN * nLocal.y
        });
        const A2 = rLocal.x * rLocal.x / a2 + rLocal.y * rLocal.y / b2;
        const B2 = 2 * (hitLocal.x * rLocal.x / a2 + hitLocal.y * rLocal.y / b2);
        const tFar = Math.max(0.5, -B2 / A2);
        const endLocal = {
          x: hitLocal.x + rLocal.x * Math.min(tFar, 14),
          y: hitLocal.y + rLocal.y * Math.min(tFar, 14)
        };
        const hitW = toWorld(hitLocal, params2);
        const endW = toWorld(endLocal, params2);
        const pts = [level.transmitter, hitW, endW];
        const minD = distPointToSegment(level.receiver, hitW, endW);
        rays.push({
          points: pts,
          bouncePoint: hitW,
          hitTarget: minD <= level.tolerance,
          minDistToTarget: minD
        });
      }
      return rays;
    }
    if (params2.kind === "parabola") {
      const inDeg = level.incomingAngleDeg ?? 0;
      const inRad = inDeg * DEG2RAD;
      const rayDirWorld = { x: -Math.cos(inRad), y: -Math.sin(inRad) };
      const perpWorld = { x: -Math.sin(inRad), y: Math.cos(inRad) };
      const dLocal = dirToLocal(rayDirWorld, params2.angle);
      const beamOriginCenter = {
        x: level.receiver.x + Math.cos(inRad) * 9.5,
        y: level.receiver.y + Math.sin(inRad) * 9.5
      };
      const offsets = [-3, -2, -1, 0, 1, 2, 3];
      const fourP = 4 * params2.p;
      const dishHalfSpan = 4.6;
      for (const off of offsets) {
        const startW = {
          x: beamOriginCenter.x + perpWorld.x * off,
          y: beamOriginCenter.y + perpWorld.y * off
        };
        const sLocal = toLocal(startW, params2);
        const A = dLocal.y * dLocal.y;
        const B = 2 * sLocal.y * dLocal.y - fourP * dLocal.x;
        const C = sLocal.y * sLocal.y - fourP * sLocal.x;
        let tHit = -1;
        if (Math.abs(A) < 1e-6) {
          if (Math.abs(B) > 1e-6) {
            tHit = -C / B;
          }
        } else {
          const disc = B * B - 4 * A * C;
          if (disc >= 0) {
            const sq = Math.sqrt(disc);
            const candidates = [(-B - sq) / (2 * A), (-B + sq) / (2 * A)].filter((t) => t > 0.05).sort((u, v) => u - v);
            for (const tc of candidates) {
              const hy = sLocal.y + tc * dLocal.y;
              if (Math.abs(hy) <= dishHalfSpan) {
                tHit = tc;
                break;
              }
            }
          }
        }
        if (tHit <= 0) {
          const endW2 = { x: startW.x + rayDirWorld.x * 16, y: startW.y + rayDirWorld.y * 16 };
          const pts2 = [startW, endW2];
          rays.push({
            points: pts2,
            hitTarget: false,
            minDistToTarget: minDistPolylineToPoint(pts2, level.receiver)
          });
          continue;
        }
        const hitLocal = { x: sLocal.x + tHit * dLocal.x, y: sLocal.y + tHit * dLocal.y };
        if (Math.abs(hitLocal.y) > dishHalfSpan) {
          const endW2 = { x: startW.x + rayDirWorld.x * 16, y: startW.y + rayDirWorld.y * 16 };
          const pts2 = [startW, endW2];
          rays.push({
            points: pts2,
            hitTarget: false,
            minDistToTarget: minDistPolylineToPoint(pts2, level.receiver)
          });
          continue;
        }
        const nLocal = normalize({ x: fourP, y: -2 * hitLocal.y });
        const dDotN = dot(dLocal, nLocal);
        const rLocal = normalize({
          x: dLocal.x - 2 * dDotN * nLocal.x,
          y: dLocal.y - 2 * dDotN * nLocal.y
        });
        const endLocal = {
          x: hitLocal.x + rLocal.x * 11,
          y: hitLocal.y + rLocal.y * 11
        };
        const hitW = toWorld(hitLocal, params2);
        const endW = toWorld(endLocal, params2);
        const pts = [startW, hitW, endW];
        const minD = distPointToSegment(level.receiver, hitW, endW);
        rays.push({
          points: pts,
          bouncePoint: hitW,
          hitTarget: minD <= level.tolerance,
          minDistToTarget: minD
        });
      }
      return rays;
    }
    const derived = computeDerived(params2);
    const f1 = derived.foci[0];
    const anchor = level.gravityAnchor ?? f1;
    const focusErr = dist(f1, anchor);
    const bundleOffsets = [-0.28, -0.14, 0, 0.14, 0.28];
    const periapsisWorld = toWorld({ x: params2.a, y: 0 }, params2);
    const tMax = 1.85;
    const steps = 36;
    const outDirLocal = normalize({ x: params2.a, y: params2.b });
    const inEntryLocal = { x: params2.a * Math.cosh(-tMax), y: params2.b * Math.sinh(-tMax) };
    const inEntryWorld = toWorld(inEntryLocal, params2);
    const entryErr = dist(level.transmitter, inEntryWorld);
    const effectivePerturb = Math.min(1.5, focusErr * 0.55 + Math.max(0, entryErr - 1.2) * 0.25);
    for (const off of bundleOffsets) {
      const pts = [level.transmitter];
      for (let s = 0; s <= steps; s++) {
        const frac = s / steps;
        const t = -tMax + frac * (2 * tMax);
        const lx = params2.a * Math.cosh(t) + off * 0.65;
        const ly = params2.b * Math.sinh(t) + off * 0.35;
        const driftShift = frac > 0.5 ? (frac - 0.5) * effectivePerturb * 1.4 : 0;
        const w = toWorld({ x: lx, y: ly + driftShift }, params2);
        if (s < 5) {
          const blend = s / 5;
          pts.push({
            x: level.transmitter.x * (1 - blend) + w.x * blend,
            y: level.transmitter.y * (1 - blend) + w.y * blend
          });
        } else {
          pts.push(w);
        }
      }
      const last = pts[pts.length - 1];
      const outWorld = dirToWorld(
        normalize({ x: outDirLocal.x, y: outDirLocal.y + effectivePerturb * 0.22 }),
        params2.angle
      );
      pts.push({ x: last.x + outWorld.x * 4.5, y: last.y + outWorld.y * 4.5 });
      const minD = minDistPolylineToPoint(pts, level.receiver);
      const hitTarget = minD <= level.tolerance && focusErr <= level.tolerance * 1.15;
      rays.push({
        points: pts,
        bouncePoint: periapsisWorld,
        hitTarget,
        minDistToTarget: minD,
        isProbe: true
      });
    }
    return rays;
  }
  function evaluateConvergence(params2, level, rays) {
    if (rays.length === 0) {
      return { aligned: false, accuracyPct: 0, avgError: 99 };
    }
    let hitCount = 0;
    let totalErr = 0;
    for (const r of rays) {
      if (r.hitTarget) hitCount++;
      totalErr += r.minDistToTarget;
    }
    const avgErr = totalErr / rays.length;
    const derived = computeDerived(params2);
    let geomErr = avgErr;
    if (params2.kind === "ellipse") {
      const f1 = derived.foci[0];
      const f2 = derived.foci[1];
      const dDirect = (dist(f1, level.transmitter) + dist(f2, level.receiver)) * 0.5;
      const dSwapped = (dist(f2, level.transmitter) + dist(f1, level.receiver)) * 0.5;
      geomErr = Math.min(dDirect, dSwapped);
    } else if (params2.kind === "parabola") {
      const fErr = dist(derived.foci[0], level.receiver);
      const inDeg = level.incomingAngleDeg ?? 0;
      let angDiff = Math.abs((params2.angle - inDeg + 540) % 360 - 180);
      geomErr = fErr + angDiff / 45 * 0.9;
    } else if (params2.kind === "hyperbola") {
      const fErr = level.gravityAnchor ? dist(derived.foci[0], level.gravityAnchor) : 0;
      geomErr = avgErr * 0.65 + fErr * 0.55;
    }
    const accuracyPct = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-geomErr * 0.52))));
    const hitRatio = hitCount / rays.length;
    const aligned = hitRatio >= 0.78 && avgErr <= level.tolerance * 1.05 && geomErr <= level.tolerance * 1.15;
    return { aligned, accuracyPct, avgError: avgErr };
  }

  // src/levels.ts
  var LEVELS = [
    {
      id: 1,
      name: "Whispering Gallery I",
      subtitle: "Acoustic Dome Calibration",
      kind: "ellipse",
      goalText: "Align Focus F\u2081 with Transmitter T and Focus F\u2082 with Receiver R.",
      hintText: "For an ellipse, c = \u221A(a\xB2 \u2212 b\xB2). Match c = 3.0 by setting a = 5.0 and b = 4.0 centered at (0, 0).",
      transmitter: { x: -3, y: 0 },
      receiver: { x: 3, y: 0 },
      initialParams: {
        kind: "ellipse",
        h: 0.6,
        k: -0.5,
        a: 4.2,
        b: 3.8,
        p: 1.5,
        angle: 0
      },
      solutionParams: {
        kind: "ellipse",
        h: 0,
        k: 0,
        a: 5,
        b: 4,
        p: 1.5,
        angle: 0
      },
      driftRate: 0.055,
      driftDelay: 5.5,
      tolerance: 0.42
    },
    {
      id: 2,
      name: "Satellite Dish I",
      subtitle: "Parabolic Signal Collector",
      kind: "parabola",
      goalText: "Face the incoming beam (0\xB0) and place Focus F on Receiver R.",
      hintText: "A parabola opens toward incoming parallel rays. Set vertex at (\u22123.5, 0) with p = 2.0 so Focus F = V + (p, 0) lands on (\u22121.5, 0).",
      transmitter: { x: 7.5, y: 0 },
      receiver: { x: -1.5, y: 0 },
      incomingAngleDeg: 0,
      initialParams: {
        kind: "parabola",
        h: -4.6,
        k: 1.1,
        a: 3,
        b: 2,
        p: 1.2,
        angle: 14
      },
      solutionParams: {
        kind: "parabola",
        h: -3.5,
        k: 0,
        a: 3,
        b: 2,
        p: 2,
        angle: 0
      },
      driftRate: 0.065,
      driftDelay: 5,
      tolerance: 0.42
    },
    {
      id: 3,
      name: "Slingshot Corridor I",
      subtitle: "Hyperbolic Gravity Assist",
      kind: "hyperbola",
      goalText: "Anchor Focus F\u2081 on Gravity Well G and tune e = c/a so the slingshot hits Target R.",
      hintText: "Set center (\u22122.2, 0), a = 1.8, b = 1.8 (c \u2248 2.55, e \u2248 1.41). F\u2081 locks onto G and the outgoing asymptote nails Target R!",
      transmitter: { x: 2.23, y: -4.05 },
      gravityAnchor: { x: 0.35, y: 0 },
      receiver: { x: 2.23, y: 4.05 },
      initialParams: {
        kind: "hyperbola",
        h: -3,
        k: 0.7,
        a: 2.3,
        b: 1.2,
        p: 1.5,
        angle: 0
      },
      solutionParams: {
        kind: "hyperbola",
        h: -2.2,
        k: 0,
        a: 1.8,
        b: 1.8,
        p: 1.5,
        angle: 0
      },
      driftRate: 0.07,
      driftDelay: 5,
      tolerance: 0.5
    },
    {
      id: 4,
      name: "Whispering Dome II",
      subtitle: "Inclined Observatory Vault",
      kind: "ellipse",
      goalText: "Rotate & shift the inclined ellipse so F\u2081 = T and F\u2082 = R before foci drift.",
      hintText: "The midpoint of T and R is (0.5, 0.2) at angle 25\xB0. Distance between foci is 2c = 6.0 (c = 3.0), so tune a \u2248 4.8, b \u2248 3.75.",
      transmitter: { x: 0.5 - 3 * Math.cos(25 * Math.PI / 180), y: 0.2 - 3 * Math.sin(25 * Math.PI / 180) },
      receiver: { x: 0.5 + 3 * Math.cos(25 * Math.PI / 180), y: 0.2 + 3 * Math.sin(25 * Math.PI / 180) },
      initialParams: {
        kind: "ellipse",
        h: -0.6,
        k: -0.8,
        a: 4.2,
        b: 3.4,
        p: 1.5,
        angle: -5
      },
      solutionParams: {
        kind: "ellipse",
        h: 0.5,
        k: 0.2,
        a: 4.8,
        b: 3.75,
        p: 1.5,
        angle: 25
      },
      driftRate: 0.09,
      driftDelay: 4.2,
      tolerance: 0.44
    },
    {
      id: 5,
      name: "Deep-Space Array II",
      subtitle: "Angled Cosmic Receiver",
      kind: "parabola",
      goalText: "Rotate the parabolic reflector to 30\xB0 and focus the cosmic beam onto Receiver R.",
      hintText: "Match dish angle \u03B8 = 30\xB0 to face the incoming rays. Place vertex at (\u22122.8, \u22121.6) with p = 2.2 so Focus F hits R.",
      transmitter: { x: 6.5, y: 3.8 },
      receiver: {
        x: -2.8 + 2.2 * Math.cos(30 * Math.PI / 180),
        y: -1.6 + 2.2 * Math.sin(30 * Math.PI / 180)
      },
      incomingAngleDeg: 30,
      initialParams: {
        kind: "parabola",
        h: -1.5,
        k: -2.6,
        a: 3,
        b: 2,
        p: 1.4,
        angle: 8
      },
      solutionParams: {
        kind: "parabola",
        h: -2.8,
        k: -1.6,
        a: 3,
        b: 2,
        p: 2.2,
        angle: 30
      },
      driftRate: 0.1,
      driftDelay: 4,
      tolerance: 0.44
    },
    {
      id: 6,
      name: "Gravity Assist II",
      subtitle: "High-Eccentricity Slingshot",
      kind: "hyperbola",
      goalText: "Calibrate a tilted hyperbolic slingshot around G to deflect probes into Target R.",
      hintText: "Rotate \u03B8 to \u221215\xB0, center near (\u22122.0, \u22120.3), and tune a = 1.5, b = 2.0 (e = 1.67) to lock F\u2081 on G and hit Target R.",
      transmitter: {
        x: -2 + (2.83 * Math.cos(-15 * Math.PI / 180) - -3.2 * Math.sin(-15 * Math.PI / 180)),
        y: -0.3 + (2.83 * Math.sin(-15 * Math.PI / 180) + -3.2 * Math.cos(-15 * Math.PI / 180))
      },
      gravityAnchor: {
        x: -2 + 2.5 * Math.cos(-15 * Math.PI / 180),
        y: -0.3 + 2.5 * Math.sin(-15 * Math.PI / 180)
      },
      receiver: {
        x: -2 + (2.83 * Math.cos(-15 * Math.PI / 180) - 3.2 * Math.sin(-15 * Math.PI / 180)),
        y: -0.3 + (2.83 * Math.sin(-15 * Math.PI / 180) + 3.2 * Math.cos(-15 * Math.PI / 180))
      },
      initialParams: {
        kind: "hyperbola",
        h: -1.1,
        k: -1,
        a: 2.2,
        b: 1.4,
        p: 1.5,
        angle: 10
      },
      solutionParams: {
        kind: "hyperbola",
        h: -2,
        k: -0.3,
        a: 1.5,
        b: 2,
        p: 1.5,
        angle: -15
      },
      driftRate: 0.11,
      driftDelay: 3.8,
      tolerance: 0.5
    }
  ];

  // src/renderer.ts
  function computeViewport(width, height) {
    const scaleX = width / 16.4;
    const scaleY = height / 11.4;
    const scale = Math.max(22, Math.min(scaleX, scaleY));
    return {
      width,
      height,
      cx: width * 0.5,
      cy: height * 0.52,
      scale
    };
  }
  function worldToScreen(pt, vp2) {
    return {
      x: vp2.cx + pt.x * vp2.scale,
      y: vp2.cy - pt.y * vp2.scale
    };
  }
  function screenToWorld(pt, vp2) {
    return {
      x: (pt.x - vp2.cx) / vp2.scale,
      y: (vp2.cy - pt.y) / vp2.scale
    };
  }
  function getInteractiveHandles(params2, vp2) {
    const derived = computeDerived(params2);
    const handles = [];
    const centerWorld = { x: params2.h, y: params2.k };
    handles.push({
      id: "center",
      world: centerWorld,
      screen: worldToScreen(centerWorld, vp2),
      label: params2.kind === "parabola" ? "V" : "C"
    });
    if (params2.kind === "ellipse") {
      handles.push({
        id: "focus1",
        world: derived.foci[0],
        screen: worldToScreen(derived.foci[0], vp2),
        label: "F\u2081"
      });
      handles.push({
        id: "focus2",
        world: derived.foci[1],
        screen: worldToScreen(derived.foci[1], vp2),
        label: "F\u2082"
      });
      const rimWorld = toWorld({ x: params2.a, y: 0 }, params2);
      handles.push({
        id: "vertex",
        world: rimWorld,
        screen: worldToScreen(rimWorld, vp2),
        label: "a"
      });
    } else if (params2.kind === "parabola") {
      handles.push({
        id: "focus1",
        world: derived.foci[0],
        screen: worldToScreen(derived.foci[0], vp2),
        label: "F"
      });
    } else {
      handles.push({
        id: "focus1",
        world: derived.foci[0],
        screen: worldToScreen(derived.foci[0], vp2),
        label: "F\u2081"
      });
      handles.push({
        id: "vertex",
        world: derived.vertices[0],
        screen: worldToScreen(derived.vertices[0], vp2),
        label: "V\u2081"
      });
    }
    return handles;
  }
  function drawBackground(ctx2, vp2, bgImage2, resonanceGlow2) {
    const grad = ctx2.createRadialGradient(vp2.cx, vp2.cy, vp2.scale * 1.2, vp2.cx, vp2.cy, Math.max(vp2.width, vp2.height) * 0.78);
    grad.addColorStop(0, resonanceGlow2 > 0.05 ? "#0a203e" : "#081528");
    grad.addColorStop(1, "#040912");
    ctx2.fillStyle = grad;
    ctx2.fillRect(0, 0, vp2.width, vp2.height);
    if (bgImage2 && bgImage2.complete && bgImage2.naturalWidth > 0) {
      ctx2.save();
      ctx2.globalAlpha = 0.28 + resonanceGlow2 * 0.1;
      const imgAspect = bgImage2.naturalWidth / bgImage2.naturalHeight;
      const vpAspect = vp2.width / vp2.height;
      let drawW = vp2.width;
      let drawH = vp2.height;
      let ox = 0;
      let oy = 0;
      if (vpAspect > imgAspect) {
        drawH = vp2.width / imgAspect;
        oy = (vp2.height - drawH) * 0.5;
      } else {
        drawW = vp2.height * imgAspect;
        ox = (vp2.width - drawW) * 0.5;
      }
      ctx2.drawImage(bgImage2, ox, oy, drawW, drawH);
      ctx2.restore();
    }
    if (resonanceGlow2 > 0.01) {
      ctx2.save();
      const resGrad = ctx2.createRadialGradient(vp2.cx, vp2.cy, 20, vp2.cx, vp2.cy, Math.max(vp2.width, vp2.height) * 0.65);
      resGrad.addColorStop(0, `rgba(0, 229, 255, ${0.2 * resonanceGlow2})`);
      resGrad.addColorStop(0.55, `rgba(14, 165, 233, ${0.09 * resonanceGlow2})`);
      resGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx2.fillStyle = resGrad;
      ctx2.fillRect(0, 0, vp2.width, vp2.height);
      ctx2.restore();
    }
  }
  function drawGrid(ctx2, vp2) {
    const minX = Math.floor(-vp2.cx / vp2.scale) - 1;
    const maxX = Math.ceil((vp2.width - vp2.cx) / vp2.scale) + 1;
    const minY = Math.floor(-(vp2.height - vp2.cy) / vp2.scale) - 1;
    const maxY = Math.ceil(vp2.cy / vp2.scale) + 1;
    ctx2.save();
    ctx2.strokeStyle = "rgba(56, 189, 248, 0.06)";
    ctx2.lineWidth = 1;
    ctx2.beginPath();
    for (let x = minX; x <= maxX; x += 0.5) {
      if (Math.abs(x - Math.round(x)) < 0.01) continue;
      const sx = vp2.cx + x * vp2.scale;
      ctx2.moveTo(sx, 0);
      ctx2.lineTo(sx, vp2.height);
    }
    for (let y = minY; y <= maxY; y += 0.5) {
      if (Math.abs(y - Math.round(y)) < 0.01) continue;
      const sy = vp2.cy - y * vp2.scale;
      ctx2.moveTo(0, sy);
      ctx2.lineTo(vp2.width, sy);
    }
    ctx2.stroke();
    ctx2.strokeStyle = "rgba(56, 189, 248, 0.14)";
    ctx2.lineWidth = 1;
    ctx2.beginPath();
    for (let x = minX; x <= maxX; x++) {
      if (x === 0) continue;
      const sx = vp2.cx + x * vp2.scale;
      ctx2.moveTo(sx, 0);
      ctx2.lineTo(sx, vp2.height);
    }
    for (let y = minY; y <= maxY; y++) {
      if (y === 0) continue;
      const sy = vp2.cy - y * vp2.scale;
      ctx2.moveTo(0, sy);
      ctx2.lineTo(vp2.width, sy);
    }
    ctx2.stroke();
    ctx2.strokeStyle = "rgba(125, 211, 252, 0.34)";
    ctx2.lineWidth = 1.4;
    ctx2.beginPath();
    ctx2.moveTo(0, vp2.cy);
    ctx2.lineTo(vp2.width, vp2.cy);
    ctx2.moveTo(vp2.cx, 0);
    ctx2.lineTo(vp2.cx, vp2.height);
    ctx2.stroke();
    ctx2.font = '10px "Space Mono", monospace';
    ctx2.fillStyle = "rgba(140, 178, 207, 0.65)";
    ctx2.textAlign = "center";
    ctx2.textBaseline = "top";
    for (let x = minX; x <= maxX; x += 2) {
      if (x === 0) continue;
      const sx = vp2.cx + x * vp2.scale;
      if (sx > 30 && sx < vp2.width - 20) {
        ctx2.fillText(String(x), sx, vp2.cy + 5);
      }
    }
    ctx2.textAlign = "right";
    ctx2.textBaseline = "middle";
    for (let y = minY; y <= maxY; y += 2) {
      if (y === 0) continue;
      const sy = vp2.cy - y * vp2.scale;
      if (sy > 60 && sy < vp2.height - 40) {
        ctx2.fillText(String(y), vp2.cx - 6, sy);
      }
    }
    ctx2.restore();
  }
  function drawIncomingBeamIndicators(ctx2, vp2, level, time) {
    if (level.kind !== "parabola") return;
    const inDeg = level.incomingAngleDeg ?? 0;
    const inRad = inDeg * DEG2RAD;
    const dir = { x: -Math.cos(inRad), y: -Math.sin(inRad) };
    const perp = { x: -Math.sin(inRad), y: Math.cos(inRad) };
    const originCenter = {
      x: level.receiver.x + Math.cos(inRad) * 7.2,
      y: level.receiver.y + Math.sin(inRad) * 7.2
    };
    ctx2.save();
    ctx2.strokeStyle = "rgba(56, 189, 248, 0.32)";
    ctx2.lineWidth = 1.25;
    ctx2.setLineDash([5, 6]);
    const pulse = time * 1.4 % 1;
    for (const off of [-2.4, -1.2, 0, 1.2, 2.4]) {
      const p0 = worldToScreen(
        { x: originCenter.x + perp.x * off, y: originCenter.y + perp.y * off },
        vp2
      );
      const p1 = worldToScreen(
        { x: originCenter.x + perp.x * off + dir.x * 2.2, y: originCenter.y + perp.y * off + dir.y * 2.2 },
        vp2
      );
      ctx2.beginPath();
      ctx2.moveTo(p0.x, p0.y);
      ctx2.lineTo(p1.x, p1.y);
      ctx2.stroke();
      const px = p0.x + (p1.x - p0.x) * pulse;
      const py = p0.y + (p1.y - p0.y) * pulse;
      const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      ctx2.save();
      ctx2.setLineDash([]);
      ctx2.translate(px, py);
      ctx2.rotate(ang);
      ctx2.strokeStyle = "rgba(0, 229, 255, 0.65)";
      ctx2.beginPath();
      ctx2.moveTo(-6, -4);
      ctx2.lineTo(0, 0);
      ctx2.lineTo(-6, 4);
      ctx2.stroke();
      ctx2.restore();
    }
    ctx2.restore();
  }
  function drawConicCurve(ctx2, vp2, params2, resonanceGlow2) {
    const derived = computeDerived(params2);
    ctx2.save();
    if (params2.kind === "parabola" && derived.directrixX !== void 0) {
      const d1 = worldToScreen(toWorld({ x: derived.directrixX, y: -6.5 }, params2), vp2);
      const d2 = worldToScreen(toWorld({ x: derived.directrixX, y: 6.5 }, params2), vp2);
      ctx2.strokeStyle = "rgba(251, 191, 36, 0.34)";
      ctx2.lineWidth = 1.2;
      ctx2.setLineDash([6, 6]);
      ctx2.beginPath();
      ctx2.moveTo(d1.x, d1.y);
      ctx2.lineTo(d2.x, d2.y);
      ctx2.stroke();
      ctx2.setLineDash([]);
      const labelPt = worldToScreen(toWorld({ x: derived.directrixX - 0.35, y: 3.6 }, params2), vp2);
      ctx2.font = '10px "Space Mono", monospace';
      ctx2.fillStyle = "rgba(251, 191, 36, 0.72)";
      ctx2.fillText("DIRECTRIX", labelPt.x, labelPt.y);
    }
    if (params2.kind === "hyperbola") {
      const slope = params2.b / Math.max(0.1, params2.a);
      const span = 8.5;
      ctx2.strokeStyle = "rgba(148, 163, 184, 0.32)";
      ctx2.lineWidth = 1.1;
      ctx2.setLineDash([6, 6]);
      for (const sgn of [-1, 1]) {
        const p1 = worldToScreen(toWorld({ x: -span, y: -sgn * slope * span }, params2), vp2);
        const p2 = worldToScreen(toWorld({ x: span, y: sgn * slope * span }, params2), vp2);
        ctx2.beginPath();
        ctx2.moveTo(p1.x, p1.y);
        ctx2.lineTo(p2.x, p2.y);
        ctx2.stroke();
      }
      ctx2.setLineDash([]);
    }
    const strokePath = (pts, dim = false) => {
      if (pts.length < 2) return;
      ctx2.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx2.moveTo(p.x, p.y);
        else ctx2.lineTo(p.x, p.y);
      });
      ctx2.strokeStyle = dim ? "rgba(56, 189, 248, 0.16)" : resonanceGlow2 > 0.1 ? `rgba(0, 229, 255, ${0.42 + resonanceGlow2 * 0.45})` : "rgba(56, 189, 248, 0.34)";
      ctx2.lineWidth = dim ? 3 : 7 + resonanceGlow2 * 6;
      ctx2.lineCap = "round";
      ctx2.lineJoin = "round";
      ctx2.stroke();
      ctx2.strokeStyle = dim ? "rgba(125, 211, 252, 0.36)" : resonanceGlow2 > 0.1 ? "#e0faff" : "#a5f3fc";
      ctx2.lineWidth = dim ? 1.2 : 2.3 + resonanceGlow2 * 0.9;
      ctx2.stroke();
    };
    if (params2.kind === "ellipse") {
      const pts = [];
      const segs = 128;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs * Math.PI * 2;
        const w = toWorld({ x: params2.a * Math.cos(t), y: params2.b * Math.sin(t) }, params2);
        pts.push(worldToScreen(w, vp2));
      }
      strokePath(pts);
      const m1 = worldToScreen(toWorld({ x: -params2.a, y: 0 }, params2), vp2);
      const m2 = worldToScreen(toWorld({ x: params2.a, y: 0 }, params2), vp2);
      ctx2.strokeStyle = "rgba(56, 189, 248, 0.2)";
      ctx2.lineWidth = 1;
      ctx2.setLineDash([4, 4]);
      ctx2.beginPath();
      ctx2.moveTo(m1.x, m1.y);
      ctx2.lineTo(m2.x, m2.y);
      ctx2.stroke();
      ctx2.setLineDash([]);
    } else if (params2.kind === "parabola") {
      const pts = [];
      const maxY = 4.6;
      const segs = 80;
      for (let i = 0; i <= segs; i++) {
        const y = -maxY + i / segs * (2 * maxY);
        const x = y * y / (4 * params2.p);
        pts.push(worldToScreen(toWorld({ x, y }, params2), vp2));
      }
      strokePath(pts);
      const ax1 = worldToScreen(toWorld({ x: -params2.p, y: 0 }, params2), vp2);
      const ax2 = worldToScreen(toWorld({ x: params2.p + 4.5, y: 0 }, params2), vp2);
      ctx2.strokeStyle = "rgba(56, 189, 248, 0.22)";
      ctx2.lineWidth = 1;
      ctx2.setLineDash([4, 5]);
      ctx2.beginPath();
      ctx2.moveTo(ax1.x, ax1.y);
      ctx2.lineTo(ax2.x, ax2.y);
      ctx2.stroke();
      ctx2.setLineDash([]);
    } else {
      const rightPts = [];
      const leftPts = [];
      const tMax = 1.95;
      const segs = 64;
      for (let i = 0; i <= segs; i++) {
        const t = -tMax + i / segs * (2 * tMax);
        rightPts.push(worldToScreen(toWorld({ x: params2.a * Math.cosh(t), y: params2.b * Math.sinh(t) }, params2), vp2));
        leftPts.push(worldToScreen(toWorld({ x: -params2.a * Math.cosh(t), y: params2.b * Math.sinh(t) }, params2), vp2));
      }
      strokePath(leftPts, true);
      strokePath(rightPts, false);
    }
    ctx2.restore();
  }
  function drawNodesAndTargets(ctx2, vp2, data) {
    const { level, time, resonanceGlow: resonanceGlow2 } = data;
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
    const drawBeacon = (world, color, label, sublabel, isTarget) => {
      const s = worldToScreen(world, vp2);
      ctx2.save();
      const ringR = isTarget ? level.tolerance * vp2.scale : 18 + pulse * 4;
      ctx2.beginPath();
      ctx2.arc(s.x, s.y, ringR, 0, Math.PI * 2);
      ctx2.strokeStyle = isTarget ? resonanceGlow2 > 0.15 ? `rgba(0, 229, 255, ${0.7 + resonanceGlow2 * 0.3})` : "rgba(52, 211, 153, 0.42)" : "rgba(251, 191, 36, 0.36)";
      ctx2.lineWidth = isTarget ? 1.5 : 1.2;
      ctx2.setLineDash(isTarget ? [4, 4] : []);
      ctx2.stroke();
      ctx2.setLineDash([]);
      const g = ctx2.createRadialGradient(s.x, s.y, 2, s.x, s.y, 24);
      g.addColorStop(0, color);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx2.fillStyle = g;
      ctx2.beginPath();
      ctx2.arc(s.x, s.y, 24, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.strokeStyle = "#ffffff";
      ctx2.fillStyle = color;
      ctx2.lineWidth = 2;
      ctx2.beginPath();
      ctx2.arc(s.x, s.y, 6.5, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.stroke();
      ctx2.font = '700 11px "Space Mono", monospace';
      ctx2.textAlign = "center";
      ctx2.fillStyle = "#eaf6ff";
      ctx2.fillText(label, s.x, s.y - 16);
      if (sublabel) {
        ctx2.font = '9.5px "Space Mono", monospace';
        ctx2.fillStyle = "rgba(180, 218, 245, 0.85)";
        ctx2.fillText(sublabel, s.x, s.y + 22);
      }
      ctx2.restore();
    };
    if (level.kind !== "parabola") {
      drawBeacon(
        level.transmitter,
        "#fbbf24",
        "T",
        level.kind === "hyperbola" ? "PROBE LAUNCH" : "TRANSMITTER",
        false
      );
    }
    if (level.gravityAnchor) {
      const s = worldToScreen(level.gravityAnchor, vp2);
      ctx2.save();
      ctx2.strokeStyle = "rgba(192, 132, 252, 0.65)";
      ctx2.lineWidth = 1.8;
      ctx2.beginPath();
      ctx2.ellipse(s.x, s.y, 22, 9, -0.32, 0, Math.PI * 2);
      ctx2.stroke();
      ctx2.restore();
      drawBeacon(level.gravityAnchor, "#a855f7", "G", "GRAVITY WELL", true);
    }
    drawBeacon(
      level.receiver,
      resonanceGlow2 > 0.15 ? "#00e5ff" : "#34d399",
      "R",
      "RECEIVER",
      true
    );
  }
  function drawHandles(ctx2, vp2, data) {
    const handles = getInteractiveHandles(data.params, vp2);
    const pulse = 0.5 + 0.5 * Math.sin(data.time * 5.2);
    for (const h of handles) {
      const isActive = data.dragHandle === h.id || data.hoverHandle === h.id;
      const isFocus = h.id === "focus1" || h.id === "focus2";
      ctx2.save();
      if (isFocus && data.drifting) {
        ctx2.beginPath();
        ctx2.arc(h.screen.x, h.screen.y, 14 + pulse * 6, 0, Math.PI * 2);
        ctx2.strokeStyle = `rgba(251, 191, 36, ${0.4 + pulse * 0.4})`;
        ctx2.lineWidth = 1.6;
        ctx2.stroke();
      }
      ctx2.beginPath();
      ctx2.arc(h.screen.x, h.screen.y, isActive ? 13 : 10, 0, Math.PI * 2);
      ctx2.fillStyle = isFocus ? "rgba(0, 229, 255, 0.22)" : "rgba(148, 163, 184, 0.18)";
      ctx2.fill();
      ctx2.strokeStyle = isActive ? "#ffffff" : isFocus ? "#00e5ff" : "#94a3b8";
      ctx2.lineWidth = isActive ? 2.4 : 1.6;
      ctx2.stroke();
      ctx2.beginPath();
      ctx2.arc(h.screen.x, h.screen.y, isFocus ? 4 : 3, 0, Math.PI * 2);
      ctx2.fillStyle = isFocus ? "#e0faff" : "#cbd5e1";
      ctx2.fill();
      ctx2.font = '11px "Space Mono", monospace';
      ctx2.fillStyle = isFocus ? "#7dd3fc" : "#cbd5e1";
      ctx2.textAlign = "left";
      ctx2.fillText(h.label, h.screen.x + 13, h.screen.y - 8);
      ctx2.restore();
    }
  }
  function drawRays(ctx2, vp2, data) {
    if (!data.rayActive || data.rays.length === 0) return;
    ctx2.save();
    for (const ray of data.rays) {
      const screenPts = ray.points.map((p) => worldToScreen(p, vp2));
      if (screenPts.length < 2) continue;
      const segLens = [];
      let totalLen = 0;
      for (let i = 0; i < screenPts.length - 1; i++) {
        const l = Math.hypot(screenPts[i + 1].x - screenPts[i].x, screenPts[i + 1].y - screenPts[i].y);
        segLens.push(l);
        totalLen += l;
      }
      const drawLen = totalLen * Math.min(1, data.rayProgress);
      let rem = drawLen;
      const clipped = [screenPts[0]];
      for (let i = 0; i < segLens.length; i++) {
        if (rem <= 0) break;
        if (rem >= segLens[i]) {
          clipped.push(screenPts[i + 1]);
          rem -= segLens[i];
        } else {
          const f = rem / Math.max(1e-5, segLens[i]);
          clipped.push({
            x: screenPts[i].x + (screenPts[i + 1].x - screenPts[i].x) * f,
            y: screenPts[i].y + (screenPts[i + 1].y - screenPts[i].y) * f
          });
          rem = 0;
        }
      }
      if (clipped.length < 2) continue;
      const isElectric = ray.hitTarget && data.resonanceGlow > 0.05;
      ctx2.beginPath();
      clipped.forEach((p, idx) => {
        if (idx === 0) ctx2.moveTo(p.x, p.y);
        else ctx2.lineTo(p.x, p.y);
      });
      ctx2.strokeStyle = isElectric ? "rgba(0, 229, 255, 0.62)" : ray.hitTarget ? "rgba(56, 189, 248, 0.48)" : "rgba(251, 146, 60, 0.36)";
      ctx2.lineWidth = isElectric ? 6.5 : 4.2;
      ctx2.lineCap = "round";
      ctx2.lineJoin = "round";
      ctx2.stroke();
      ctx2.strokeStyle = isElectric ? "#ffffff" : ray.hitTarget ? "#bae6fd" : "#fed7aa";
      ctx2.lineWidth = isElectric ? 2.1 : 1.5;
      ctx2.stroke();
      const head = clipped[clipped.length - 1];
      ctx2.beginPath();
      ctx2.arc(head.x, head.y, ray.isProbe ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx2.fillStyle = "#ffffff";
      ctx2.fill();
    }
    ctx2.restore();
  }
  function drawEffects(ctx2, vp2, particles2, rings2) {
    ctx2.save();
    for (const r of rings2) {
      const s = worldToScreen({ x: r.x, y: r.y }, vp2);
      ctx2.beginPath();
      ctx2.arc(s.x, s.y, r.radius * vp2.scale, 0, Math.PI * 2);
      ctx2.strokeStyle = r.color;
      ctx2.globalAlpha = Math.max(0, r.alpha);
      ctx2.lineWidth = 2.6;
      ctx2.stroke();
    }
    ctx2.globalAlpha = 1;
    for (const p of particles2) {
      const s = worldToScreen({ x: p.x, y: p.y }, vp2);
      ctx2.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx2.fillStyle = p.color;
      ctx2.beginPath();
      ctx2.arc(s.x, s.y, p.size, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.restore();
  }
  function renderBlueprintScene(ctx2, vp2, data) {
    drawBackground(ctx2, vp2, data.bgImage, data.resonanceGlow);
    drawGrid(ctx2, vp2);
    drawIncomingBeamIndicators(ctx2, vp2, data.level, data.time);
    drawConicCurve(ctx2, vp2, data.params, data.resonanceGlow);
    drawRays(ctx2, vp2, data);
    drawNodesAndTargets(ctx2, vp2, data);
    drawHandles(ctx2, vp2, data);
    drawEffects(ctx2, vp2, data.particles, data.rings);
  }

  // src/main.ts
  var DEFAULT_SAVE = {
    bestScore: 0,
    completedLevels: []
  };
  var audio = createAudio({
    bgmVolume: 0.36,
    sfxVolume: 0.72,
    muteStorageKey: "focal_point_forge_muted",
    defaultSfxMinGapMs: 45
  });
  var audioLoaded = false;
  var audioUnlocked = false;
  async function initAudio() {
    if (audioLoaded) return;
    audioLoaded = true;
    await audio.load({
      bgm: "assets/audio/observatory_bgm.mp3",
      launch: "assets/audio/sfx_launch.wav",
      reflect: "assets/audio/sfx_reflect.wav",
      resonance: "assets/audio/sfx_resonance.wav",
      miss: "assets/audio/sfx_miss.wav",
      drift: "assets/audio/sfx_drift.wav",
      tick: "assets/audio/sfx_tick.wav",
      clear: "assets/audio/sfx_level_complete.wav"
    });
  }
  function ensureAudioUnlocked() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    audio.unlock();
    initAudio().then(() => {
      if (!audio.isMuted()) {
        audio.playBgm("bgm", { loop: true, volume: 0.36, fadeMs: 600 });
      }
    });
  }
  var canvas = document.getElementById("blueprint-canvas");
  var ctx = canvas.getContext("2d");
  var canvasWrap = document.getElementById("canvas-wrap");
  var hudLevelTag = document.getElementById("hud-level-tag");
  var hudConicBadge = document.getElementById("hud-conic-badge");
  var hudMissionTitle = document.getElementById("hud-mission-title");
  var hudMissionGoal = document.getElementById("hud-mission-goal");
  var hudScore = document.getElementById("hud-score");
  var hudBest = document.getElementById("hud-best");
  var btnMute = document.getElementById("btn-mute");
  var driftPill = document.getElementById("drift-pill");
  var driftText = document.getElementById("drift-text");
  var hintToast = document.getElementById("hint-toast");
  var levelStrip = document.getElementById("level-strip");
  var attemptsLabel = document.getElementById("attempts-label");
  var alignmentPctEl = document.getElementById("alignment-pct");
  var equationTextEl = document.getElementById("equation-text");
  var derivedReadoutsEl = document.getElementById("derived-readouts");
  var controlsListEl = document.getElementById("controls-list");
  var btnLaunch = document.getElementById("btn-launch");
  var btnHint = document.getElementById("btn-hint");
  var btnReset = document.getElementById("btn-reset");
  var titleOverlay = document.getElementById("title-overlay");
  var clearOverlay = document.getElementById("clear-overlay");
  var victoryOverlay = document.getElementById("victory-overlay");
  var btnStart = document.getElementById("btn-start");
  var btnNext = document.getElementById("btn-next");
  var btnReplay = document.getElementById("btn-replay");
  var controlsFootnote = document.getElementById("controls-footnote");
  var clearTitle = document.getElementById("clear-title");
  var clearDesc = document.getElementById("clear-desc");
  var clearAcc = document.getElementById("clear-acc");
  var clearBonus = document.getElementById("clear-bonus");
  var clearEarned = document.getElementById("clear-earned");
  var vicScore = document.getElementById("vic-score");
  var vicBest = document.getElementById("vic-best");
  var vicFirst = document.getElementById("vic-first");
  var bgImage = new Image();
  bgImage.src = "assets/bg_observatory.png";
  var screen = "title";
  var paused = false;
  var levelIndex = 0;
  var score = 0;
  var bestScore = 0;
  var attempts = 0;
  var firstTryCount = 0;
  var completedLevels = /* @__PURE__ */ new Set();
  var params = structuredClone(LEVELS[0].initialParams);
  var activeRays = [];
  var rayActive = false;
  var rayProgress = 0;
  var rayEvaluated = false;
  var reflectSoundPlayed = false;
  var resonanceGlow = 0;
  var levelElapsed = 0;
  var driftAlertCooldown = 0;
  var lastAlignedPct = 0;
  var simTime = 0;
  var dragHandle = null;
  var hoverHandle = null;
  var activePointerId = null;
  var particles = [];
  var rings = [];
  var keysDown = /* @__PURE__ */ new Set();
  var prevGamepadLaunch = false;
  var vp = computeViewport(900, 600);
  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }
  function round1(v) {
    return Math.round(v * 10) / 10;
  }
  function normalizeAngle(deg) {
    let a = ((deg + 180) % 360 + 360) % 360 - 180;
    return Math.round(a);
  }
  function resizeCanvas() {
    const rect = canvasWrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    vp = computeViewport(w, h);
  }
  function getParamDefs(kind) {
    if (kind === "ellipse") {
      return [
        { key: "a", label: "Semi-major a", min: 1.8, max: 6.8, step: 0.1 },
        { key: "b", label: "Semi-minor b", min: 1.2, max: 5.5, step: 0.1 },
        { key: "e", label: "Eccentricity e", min: 0.05, max: 0.92, step: 0.02 },
        { key: "h", label: "Center X (h)", min: -5, max: 5, step: 0.1 },
        { key: "k", label: "Center Y (k)", min: -4, max: 4, step: 0.1 },
        { key: "angle", label: "Angle \u03B8", min: -90, max: 90, step: 1, unit: "\xB0" }
      ];
    }
    if (kind === "parabola") {
      return [
        { key: "p", label: "Focal length p", min: 0.6, max: 3.6, step: 0.1 },
        { key: "h", label: "Vertex X (h)", min: -6, max: 4, step: 0.1 },
        { key: "k", label: "Vertex Y (k)", min: -4, max: 4, step: 0.1 },
        { key: "angle", label: "Dish angle \u03B8", min: -90, max: 90, step: 1, unit: "\xB0" }
      ];
    }
    return [
      { key: "a", label: "Transverse a", min: 0.8, max: 3.8, step: 0.1 },
      { key: "b", label: "Conjugate b", min: 0.8, max: 3.8, step: 0.1 },
      { key: "e", label: "Eccentricity e", min: 1.1, max: 2.8, step: 0.02 },
      { key: "h", label: "Center X (h)", min: -5.5, max: 3.5, step: 0.1 },
      { key: "k", label: "Center Y (k)", min: -3.5, max: 3.5, step: 0.1 },
      { key: "angle", label: "Angle \u03B8", min: -90, max: 90, step: 1, unit: "\xB0" }
    ];
  }
  function getParamValue(key) {
    if (key === "e") {
      return computeDerived(params).eccentricity;
    }
    return params[key];
  }
  function applyParamValue(key, value, playTick = false) {
    if (key === "e") {
      if (params.kind === "ellipse") {
        const e = clamp(value, 0.05, 0.92);
        params.b = clamp(round1(params.a * Math.sqrt(1 - e * e)), 1, params.a - 0.1);
      } else if (params.kind === "hyperbola") {
        const e = clamp(value, 1.1, 2.8);
        params.b = clamp(round1(params.a * Math.sqrt(e * e - 1)), 0.8, 3.8);
      }
    } else if (key === "a") {
      params.a = clamp(round1(value), params.kind === "ellipse" ? 1.8 : 0.8, params.kind === "ellipse" ? 6.8 : 3.8);
      if (params.kind === "ellipse" && params.b >= params.a - 0.1) {
        params.b = Math.max(1.2, round1(params.a - 0.2));
      }
    } else if (key === "b") {
      params.b = clamp(round1(value), params.kind === "ellipse" ? 1.2 : 0.8, params.kind === "ellipse" ? 5.5 : 3.8);
      if (params.kind === "ellipse" && params.b >= params.a - 0.1) {
        params.a = Math.min(6.8, round1(params.b + 0.2));
      }
    } else if (key === "p") {
      params.p = clamp(round1(value), 0.6, 3.6);
    } else if (key === "h") {
      params.h = clamp(round1(value), -6, 5);
    } else if (key === "k") {
      params.k = clamp(round1(value), -4, 4);
    } else if (key === "angle") {
      params.angle = normalizeAngle(value);
    }
    if (rayActive && rayEvaluated) {
      rayActive = false;
      resonanceGlow = 0;
    }
    if (playTick) {
      audio.playSfx("tick", { volume: 0.3, minGapMs: 55 });
    }
    syncConsoleReadouts();
  }
  var sliderInputs = /* @__PURE__ */ new Map();
  var valueSpans = /* @__PURE__ */ new Map();
  function buildParameterControls() {
    controlsListEl.innerHTML = "";
    sliderInputs.clear();
    valueSpans.clear();
    const defs = getParamDefs(params.kind);
    for (const def of defs) {
      const row = document.createElement("div");
      row.className = "param-row";
      const head = document.createElement("div");
      head.className = "param-head";
      const nameSpan = document.createElement("span");
      nameSpan.className = "param-name";
      nameSpan.textContent = def.label;
      const valSpan = document.createElement("span");
      valSpan.className = "param-val";
      head.append(nameSpan, valSpan);
      const inputs = document.createElement("div");
      inputs.className = "param-inputs";
      const minusBtn = document.createElement("button");
      minusBtn.type = "button";
      minusBtn.className = "step-btn";
      minusBtn.textContent = "\u2212";
      minusBtn.setAttribute("aria-label", `Decrease ${def.label}`);
      minusBtn.addEventListener("click", () => {
        ensureAudioUnlocked();
        applyParamValue(def.key, getParamValue(def.key) - def.step, true);
      });
      const slider = document.createElement("input");
      slider.type = "range";
      slider.className = "param-slider";
      slider.min = String(def.min);
      slider.max = String(def.max);
      slider.step = String(def.step);
      slider.addEventListener("input", () => {
        ensureAudioUnlocked();
        applyParamValue(def.key, parseFloat(slider.value), true);
      });
      const plusBtn = document.createElement("button");
      plusBtn.type = "button";
      plusBtn.className = "step-btn";
      plusBtn.textContent = "+";
      plusBtn.setAttribute("aria-label", `Increase ${def.label}`);
      plusBtn.addEventListener("click", () => {
        ensureAudioUnlocked();
        applyParamValue(def.key, getParamValue(def.key) + def.step, true);
      });
      inputs.append(minusBtn, slider, plusBtn);
      row.append(head, inputs);
      controlsListEl.appendChild(row);
      sliderInputs.set(def.key, slider);
      valueSpans.set(def.key, valSpan);
    }
  }
  function buildLevelStrip() {
    levelStrip.innerHTML = "";
    LEVELS.forEach((lvl, idx) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "lvl-chip";
      if (idx === levelIndex) chip.classList.add("active");
      if (completedLevels.has(lvl.id)) chip.classList.add("done");
      const icon = lvl.kind === "ellipse" ? "E" : lvl.kind === "parabola" ? "P" : "H";
      chip.textContent = `${lvl.id}${icon}`;
      chip.title = `${lvl.name} (${lvl.kind})`;
      chip.addEventListener("click", () => {
        ensureAudioUnlocked();
        loadLevel(idx);
      });
      levelStrip.appendChild(chip);
    });
  }
  function syncConsoleReadouts() {
    const level = LEVELS[levelIndex];
    const derived = computeDerived(params);
    equationTextEl.textContent = formatStandardEquation(params);
    const previewRays = traceOpticalRays(params, level);
    const evalPreview = evaluateConvergence(params, level, previewRays);
    lastAlignedPct = evalPreview.accuracyPct;
    alignmentPctEl.textContent = `ALIGN ${evalPreview.accuracyPct}%`;
    if (params.kind === "ellipse") {
      const f1 = derived.foci[0];
      const f2 = derived.foci[1];
      derivedReadoutsEl.innerHTML = `
      <div>c = <strong>${derived.c.toFixed(2)}</strong></div>
      <div>e = <strong>${derived.eccentricity.toFixed(2)}</strong></div>
      <div>F\u2081 <strong>(${f1.x.toFixed(1)}, ${f1.y.toFixed(1)})</strong></div>
      <div>F\u2082 <strong>(${f2.x.toFixed(1)}, ${f2.y.toFixed(1)})</strong></div>
    `;
    } else if (params.kind === "parabola") {
      const f = derived.foci[0];
      derivedReadoutsEl.innerHTML = `
      <div>p = <strong>${params.p.toFixed(2)}</strong></div>
      <div>e = <strong>1.00</strong></div>
      <div>Focus <strong>(${f.x.toFixed(1)}, ${f.y.toFixed(1)})</strong></div>
      <div>Dir x\u2032 = <strong>${(-params.p).toFixed(1)}</strong></div>
    `;
    } else {
      const f1 = derived.foci[0];
      const slope = derived.asymptoteSlope ?? 1;
      derivedReadoutsEl.innerHTML = `
      <div>c = <strong>${derived.c.toFixed(2)}</strong></div>
      <div>e = <strong>${derived.eccentricity.toFixed(2)}</strong></div>
      <div>F\u2081 <strong>(${f1.x.toFixed(1)}, ${f1.y.toFixed(1)})</strong></div>
      <div>m = <strong>\xB1${slope.toFixed(2)}</strong></div>
    `;
    }
    for (const def of getParamDefs(params.kind)) {
      const val = getParamValue(def.key);
      const slider = sliderInputs.get(def.key);
      const span = valueSpans.get(def.key);
      if (slider) slider.value = String(val);
      if (span) {
        span.textContent = def.key === "angle" ? `${Math.round(val)}\xB0` : val.toFixed(def.key === "e" ? 2 : 1);
      }
    }
    attemptsLabel.textContent = attempts === 0 ? "SHOT 1 (BONUS)" : `SHOT ${attempts + 1}`;
    hudScore.textContent = String(score);
    hudBest.textContent = String(bestScore);
  }
  function loadLevel(idx) {
    levelIndex = clamp(idx, 0, LEVELS.length - 1);
    const level = LEVELS[levelIndex];
    params = structuredClone(level.initialParams);
    attempts = 0;
    levelElapsed = 0;
    driftAlertCooldown = 0;
    rayActive = false;
    rayProgress = 0;
    rayEvaluated = false;
    resonanceGlow = 0;
    activeRays = [];
    particles.length = 0;
    rings.length = 0;
    hudLevelTag.textContent = `SECTOR ${level.id} / ${LEVELS.length}`;
    hudConicBadge.textContent = level.kind.toUpperCase();
    hudMissionTitle.textContent = level.name;
    hudMissionGoal.textContent = level.goalText;
    btnLaunch.textContent = level.kind === "hyperbola" ? "Launch Probes [Space]" : "Launch Rays [Space]";
    hintToast.textContent = level.hintText;
    hintToast.classList.remove("visible");
    clearOverlay.classList.add("hidden");
    victoryOverlay.classList.add("hidden");
    if (screen !== "title") {
      screen = "playing";
    }
    buildLevelStrip();
    buildParameterControls();
    syncConsoleReadouts();
  }
  function spawnSparks(world, color, count, speed = 2.6) {
    for (let i = 0; i < count; i++) {
      const ang = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.85);
      particles.push({
        x: world.x,
        y: world.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        color,
        size: 1.8 + Math.random() * 2.2
      });
    }
  }
  function spawnResonanceRing(world, maxRadius, color = "#00e5ff") {
    rings.push({
      x: world.x,
      y: world.y,
      radius: 0.15,
      maxRadius,
      alpha: 0.95,
      color
    });
  }
  function launchTestRays() {
    if (screen !== "playing") return;
    ensureAudioUnlocked();
    const level = LEVELS[levelIndex];
    activeRays = traceOpticalRays(params, level);
    rayActive = true;
    rayProgress = 0;
    rayEvaluated = false;
    reflectSoundPlayed = false;
    attempts++;
    audio.playSfx("launch", { volume: 0.72 });
    spawnSparks(level.kind === "parabola" ? level.receiver : level.transmitter, "#7dd3fc", 8, 1.8);
    syncConsoleReadouts();
  }
  function handleConvergenceResult() {
    const level = LEVELS[levelIndex];
    const result = evaluateConvergence(params, level, activeRays);
    if (result.aligned) {
      resonanceGlow = 1;
      audio.playSfx("resonance", { volume: 0.88 });
      spawnSparks(level.receiver, "#00e5ff", 28, 3.8);
      spawnResonanceRing(level.receiver, 3.8, "#00e5ff");
      spawnResonanceRing(level.receiver, 2.2, "#e0faff");
      navigator.vibrate?.(20);
      const isFirstTry = attempts === 1;
      const basePts = Math.round(500 * (0.7 + 0.3 * (result.accuracyPct / 100)));
      const firstTryBonus = isFirstTry ? 300 : 0;
      const precisionBonus = result.avgError < 0.15 ? 200 : result.avgError < 0.28 ? 100 : 0;
      const earned = basePts + firstTryBonus + precisionBonus;
      score += earned;
      if (isFirstTry) firstTryCount++;
      completedLevels.add(level.id);
      if (score > bestScore) {
        bestScore = score;
        saveState("high_score", bestScore).catch(() => {
        });
      }
      saveState("save_slot_1", {
        bestScore,
        completedLevels: Array.from(completedLevels)
      }).catch(() => {
      });
      syncConsoleReadouts();
      buildLevelStrip();
      setTimeout(() => {
        if (screen !== "playing") return;
        audio.playSfx("clear", { volume: 0.7 });
        if (levelIndex >= LEVELS.length - 1) {
          screen = "gameover";
          vicScore.textContent = String(score);
          vicBest.textContent = String(bestScore);
          vicFirst.textContent = `${firstTryCount}/${LEVELS.length}`;
          victoryOverlay.classList.remove("hidden");
        } else {
          screen = "level_clear";
          clearTitle.textContent = `${level.name.toUpperCase()} LOCKED`;
          clearDesc.textContent = isFirstTry ? "Instant first-try focal convergence! Electric-blue resonance bonus awarded." : "Optical convergence verified at the exact focal point.";
          clearAcc.textContent = `${result.accuracyPct}%`;
          clearBonus.textContent = isFirstTry ? "+300" : "+0";
          clearEarned.textContent = `+${earned}`;
          clearOverlay.classList.remove("hidden");
        }
      }, 950);
    } else {
      audio.playSfx("miss", { volume: 0.55 });
      driftPill.classList.remove("locked");
      driftPill.classList.add("warning");
      driftText.textContent = `MISALIGNED (${result.accuracyPct}%) \u2014 RECALIBRATE`;
    }
  }
  function findHandleAt(screenPt) {
    const handles = getInteractiveHandles(params, vp);
    const hitRadius = window.matchMedia("(pointer: coarse)").matches ? 28 : 20;
    let bestId = null;
    let bestD = hitRadius;
    for (const h of handles) {
      const d = dist(screenPt, h.screen);
      if (d < bestD) {
        bestD = d;
        bestId = h.id;
      }
    }
    return bestId;
  }
  function getCanvasPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  function applyHandleDrag(handleId, worldPt) {
    if (handleId === "center") {
      params.h = clamp(round1(worldPt.x), -6, 5);
      params.k = clamp(round1(worldPt.y), -4, 4);
    } else if (handleId === "focus1" || handleId === "focus2") {
      if (params.kind === "ellipse") {
        const dx = worldPt.x - params.h;
        const dy = worldPt.y - params.k;
        const cNew = clamp(Math.hypot(dx, dy), 0.3, params.a - 0.25);
        let angDeg = Math.atan2(dy, dx) * RAD2DEG;
        if (handleId === "focus1") angDeg += 180;
        params.angle = normalizeAngle(angDeg);
        if (cNew >= params.a - 0.3) {
          params.a = clamp(round1(cNew + 0.5), 1.8, 6.8);
        }
        params.b = clamp(round1(Math.sqrt(Math.max(1.2 * 1.2, params.a * params.a - cNew * cNew))), 1.2, params.a - 0.15);
      } else if (params.kind === "parabola") {
        const dx = worldPt.x - params.h;
        const dy = worldPt.y - params.k;
        params.p = clamp(round1(Math.hypot(dx, dy)), 0.6, 3.6);
        params.angle = normalizeAngle(Math.atan2(dy, dx) * RAD2DEG);
      } else if (params.kind === "hyperbola") {
        const dx = worldPt.x - params.h;
        const dy = worldPt.y - params.k;
        const cNew = clamp(Math.hypot(dx, dy), params.a + 0.25, 5.2);
        params.angle = normalizeAngle(Math.atan2(dy, dx) * RAD2DEG);
        params.b = clamp(round1(Math.sqrt(Math.max(0.64, cNew * cNew - params.a * params.a))), 0.8, 3.8);
      }
    } else if (handleId === "vertex") {
      const dx = worldPt.x - params.h;
      const dy = worldPt.y - params.k;
      const aNew = Math.hypot(dx, dy);
      params.angle = normalizeAngle(Math.atan2(dy, dx) * RAD2DEG);
      if (params.kind === "ellipse") {
        params.a = clamp(round1(aNew), Math.max(1.8, params.b + 0.2), 6.8);
      } else if (params.kind === "hyperbola") {
        params.a = clamp(round1(aNew), 0.8, 3.8);
      }
    }
    if (rayActive && rayEvaluated) {
      rayActive = false;
      resonanceGlow = 0;
    }
    syncConsoleReadouts();
  }
  canvas.addEventListener("pointerdown", (e) => {
    ensureAudioUnlocked();
    if (screen !== "playing") return;
    const pt = getCanvasPointerPos(e);
    const found = findHandleAt(pt);
    if (found) {
      dragHandle = found;
      activePointerId = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
      audio.playSfx("tick", { volume: 0.35 });
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    const pt = getCanvasPointerPos(e);
    if (dragHandle && activePointerId === e.pointerId && screen === "playing") {
      applyHandleDrag(dragHandle, screenToWorld(pt, vp));
    } else if (screen === "playing") {
      hoverHandle = findHandleAt(pt);
      canvas.style.cursor = hoverHandle ? "grab" : "crosshair";
    }
  });
  var releaseDrag = (e) => {
    if (activePointerId === e.pointerId) {
      dragHandle = null;
      activePointerId = null;
      canvas.style.cursor = "crosshair";
    }
  };
  canvas.addEventListener("pointerup", releaseDrag);
  canvas.addEventListener("pointercancel", releaseDrag);
  btnStart.addEventListener("click", () => {
    ensureAudioUnlocked();
    document.body.classList.remove("title-active");
    titleOverlay.classList.add("hidden");
    screen = "playing";
    score = 0;
    firstTryCount = 0;
    resizeCanvas();
    loadLevel(0);
  });
  btnNext.addEventListener("click", () => {
    ensureAudioUnlocked();
    clearOverlay.classList.add("hidden");
    screen = "playing";
    loadLevel(levelIndex + 1);
  });
  btnReplay.addEventListener("click", () => {
    ensureAudioUnlocked();
    victoryOverlay.classList.add("hidden");
    screen = "playing";
    score = 0;
    firstTryCount = 0;
    loadLevel(0);
  });
  btnLaunch.addEventListener("click", () => launchTestRays());
  btnHint.addEventListener("click", () => {
    ensureAudioUnlocked();
    hintToast.classList.toggle("visible");
    audio.playSfx("tick", { volume: 0.3 });
  });
  btnReset.addEventListener("click", () => {
    ensureAudioUnlocked();
    const level = LEVELS[levelIndex];
    params = structuredClone(level.initialParams);
    rayActive = false;
    resonanceGlow = 0;
    audio.playSfx("tick", { volume: 0.35 });
    syncConsoleReadouts();
  });
  btnMute.addEventListener("click", () => {
    ensureAudioUnlocked();
    const muted = audio.toggleMute();
    btnMute.textContent = muted ? "SFX OFF" : "SFX ON";
    if (!muted) {
      audio.playBgm("bgm", { loop: true, volume: 0.36, fadeMs: 300 });
    }
  });
  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "Enter") {
      if (screen === "title") {
        e.preventDefault();
        btnStart.click();
        return;
      }
      if (screen === "level_clear") {
        e.preventDefault();
        btnNext.click();
        return;
      }
      if (screen === "gameover") {
        e.preventDefault();
        btnReplay.click();
        return;
      }
      if (e.code === "Space" && screen === "playing") {
        e.preventDefault();
        launchTestRays();
        return;
      }
    }
    if (e.code === "KeyR" && screen === "playing") {
      btnReset.click();
      return;
    }
    keysDown.add(e.code);
  });
  window.addEventListener("keyup", (e) => {
    keysDown.delete(e.code);
  });
  function pollKeyboardAndGamepad(dt) {
    if (screen !== "playing") return;
    let dx = 0;
    let dy = 0;
    let dAng = 0;
    let dPrim = 0;
    if (keysDown.has("ArrowLeft") || keysDown.has("KeyA")) dx -= 1;
    if (keysDown.has("ArrowRight") || keysDown.has("KeyD")) dx += 1;
    if (keysDown.has("ArrowUp") || keysDown.has("KeyW")) dy += 1;
    if (keysDown.has("ArrowDown") || keysDown.has("KeyS")) dy -= 1;
    if (keysDown.has("KeyQ")) dAng += 1;
    if (keysDown.has("KeyE")) dAng -= 1;
    if (keysDown.has("BracketLeft")) dPrim -= 1;
    if (keysDown.has("BracketRight")) dPrim += 1;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      if (Math.abs(pad.axes[0] || 0) > 0.2) dx += pad.axes[0];
      if (Math.abs(pad.axes[1] || 0) > 0.2) dy -= pad.axes[1];
      if (Math.abs(pad.axes[2] || 0) > 0.25) dAng -= pad.axes[2];
      if (Math.abs(pad.axes[3] || 0) > 0.25) dPrim -= pad.axes[3];
      const launchPressed = Boolean(pad.buttons[0]?.pressed);
      if (launchPressed && !prevGamepadLaunch) {
        launchTestRays();
      }
      prevGamepadLaunch = launchPressed;
    }
    let changed = false;
    if (Math.abs(dx) > 0.01) {
      params.h = clamp(params.h + dx * 2.4 * dt, -6, 5);
      changed = true;
    }
    if (Math.abs(dy) > 0.01) {
      params.k = clamp(params.k + dy * 2.4 * dt, -4, 4);
      changed = true;
    }
    if (Math.abs(dAng) > 0.01) {
      params.angle = normalizeAngle(params.angle + dAng * 42 * dt);
      changed = true;
    }
    if (Math.abs(dPrim) > 0.01) {
      if (params.kind === "parabola") {
        params.p = clamp(params.p + dPrim * 1.4 * dt, 0.6, 3.6);
      } else {
        params.a = clamp(params.a + dPrim * 1.6 * dt, 1, 6.8);
      }
      changed = true;
    }
    if (changed) {
      syncConsoleReadouts();
    }
  }
  var titleDemoLevel = structuredClone(LEVELS[0]);
  var titleDemoParams = structuredClone(LEVELS[0].solutionParams);
  function stepSimulation(dt) {
    if (paused) return;
    simTime += dt;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.radius += (r.maxRadius - r.radius) * Math.min(1, dt * 4.2) + dt * 1.1;
      r.alpha -= dt * 0.95;
      if (r.alpha <= 0) rings.splice(i, 1);
    }
    if (screen === "title") {
      titleDemoParams.angle = Math.sin(simTime * 0.35) * 8;
      const rad = titleDemoParams.angle * DEG2RAD;
      titleDemoLevel.transmitter = { x: -3 * Math.cos(rad), y: -3 * Math.sin(rad) };
      titleDemoLevel.receiver = { x: 3 * Math.cos(rad), y: 3 * Math.sin(rad) };
      activeRays = traceOpticalRays(titleDemoParams, titleDemoLevel);
      rayActive = true;
      rayProgress = simTime * 0.55 % 1.25;
      resonanceGlow = rayProgress > 0.72 ? 0.55 + 0.35 * Math.sin(simTime * 6) : 0.25;
      return;
    }
    pollKeyboardAndGamepad(dt);
    const level = LEVELS[levelIndex];
    const isDrifting = screen === "playing" && !dragHandle && !rayActive && levelElapsed >= level.driftDelay;
    if (screen === "playing") {
      levelElapsed += dt;
      if (driftAlertCooldown > 0) driftAlertCooldown -= dt;
      if (isDrifting) {
        const rate = level.driftRate * dt;
        if (params.kind === "ellipse") {
          params.b = clamp(params.b - rate, 1.2, params.a - 0.15);
        } else if (params.kind === "parabola") {
          params.p = clamp(params.p + rate * 0.9, 0.6, 3.6);
        } else {
          params.b = clamp(params.b + rate, 0.8, 3.8);
        }
        syncConsoleReadouts();
        if (driftAlertCooldown <= 0 && lastAlignedPct < 88) {
          audio.playSfx("drift", { volume: 0.26, minGapMs: 3200 });
          driftAlertCooldown = 4.2;
        }
      }
      if (resonanceGlow > 0.2) {
        driftPill.className = "drift-pill locked";
        driftText.textContent = "ELECTRIC BLUE RESONANCE LOCKED";
      } else if (isDrifting) {
        driftPill.className = "drift-pill warning";
        driftText.textContent = "FOCI DRIFTING \u2014 RECALIBRATE";
      } else {
        driftPill.className = "drift-pill";
        driftText.textContent = lastAlignedPct >= 86 ? "ALIGNMENT OPTIMAL \u2014 READY TO LAUNCH" : "CALIBRATE EQUATION OR DRAG FOCI";
      }
    }
    if (rayActive) {
      rayProgress += dt * 1.35;
      if (!reflectSoundPlayed && rayProgress >= 0.45) {
        reflectSoundPlayed = true;
        audio.playSfx("reflect", { volume: 0.55 });
        for (const r of activeRays) {
          if (r.bouncePoint) {
            spawnSparks(r.bouncePoint, "#7dd3fc", 4, 1.5);
          }
        }
      }
      if (!rayEvaluated && rayProgress >= 1) {
        rayEvaluated = true;
        handleConvergenceResult();
      }
    }
    if (resonanceGlow > 0 && screen === "playing" && !rayActive) {
      resonanceGlow = Math.max(0, resonanceGlow - dt * 0.6);
    }
  }
  function renderFrame() {
    const level = screen === "title" ? titleDemoLevel : LEVELS[levelIndex];
    const activeParams = screen === "title" ? titleDemoParams : params;
    const isDrifting = screen === "playing" && !dragHandle && !rayActive && levelElapsed >= level.driftDelay;
    renderBlueprintScene(ctx, vp, {
      time: simTime,
      params: activeParams,
      level,
      rays: activeRays,
      rayProgress,
      rayActive,
      resonanceGlow,
      drifting: isDrifting,
      dragHandle,
      hoverHandle,
      particles,
      rings,
      bgImage
    });
  }
  var lastFrameMs = performance.now();
  function loop(nowMs) {
    const dt = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) / 1e3));
    lastFrameMs = nowMs;
    stepSimulation(dt);
    renderFrame();
    requestAnimationFrame(loop);
  }
  if (window.matchMedia("(pointer: coarse)").matches) {
    controlsFootnote.textContent = "Drag Foci Handles \xB7 Tune Sliders \xB7 Tap Launch";
  }
  var gameHandle = {
    get state() {
      const level = LEVELS[levelIndex];
      return {
        screen,
        score,
        bestScore,
        lives: 3,
        levelIndex,
        levelId: level.id,
        conicKind: params.kind,
        alignmentPct: lastAlignedPct,
        attempts,
        firstTryCount,
        drifting: screen === "playing" && !dragHandle && !rayActive && levelElapsed >= level.driftDelay,
        resonanceActive: resonanceGlow > 0.2,
        player: {
          x: params.h,
          y: params.k,
          h: params.h,
          k: params.k,
          a: params.a,
          b: params.b,
          p: params.p,
          angle: params.angle
        }
      };
    },
    sim(seconds) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        stepSimulation(dt);
      }
      renderFrame();
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    launch() {
      launchTestRays();
    },
    selectLevel(index) {
      document.body.classList.remove("title-active");
      titleOverlay.classList.add("hidden");
      screen = "playing";
      resizeCanvas();
      loadLevel(index);
    },
    setParams(partial) {
      params = { ...params, ...partial };
      syncConsoleReadouts();
    },
    snapToSolution() {
      params = structuredClone(LEVELS[levelIndex].solutionParams);
      syncConsoleReadouts();
    }
  };
  window.game = gameHandle;
  async function boot() {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    try {
      await document.fonts.ready;
    } catch {
    }
    try {
      const savedHigh = await loadState("high_score", 0);
      const savedSlot = await loadState("save_slot_1", DEFAULT_SAVE);
      bestScore = Math.max(
        Number.isFinite(savedHigh) ? savedHigh : 0,
        Number.isFinite(savedSlot?.bestScore) ? savedSlot.bestScore : 0
      );
      if (Array.isArray(savedSlot?.completedLevels)) {
        completedLevels = new Set(savedSlot.completedLevels.filter((n) => Number.isFinite(n)));
      }
    } catch {
    }
    registerAutoSave(
      () => ({
        high_score: Math.max(bestScore, score),
        save_slot_1: {
          bestScore: Math.max(bestScore, score),
          completedLevels: Array.from(completedLevels)
        }
      }),
      { intervalMs: 12e3 }
    );
    btnMute.textContent = audio.isMuted() ? "SFX OFF" : "SFX ON";
    loadLevel(0);
    screen = "title";
    titleOverlay.classList.remove("hidden");
    requestAnimationFrame(loop);
  }
  boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9jb25pY3MudHMiLCAiLi4vc3JjL2xldmVscy50cyIsICIuLi9zcmMvcmVuZGVyZXIudHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgdHlwZSB7IENvbmljUGFyYW1zLCBMZXZlbENvbmZpZywgUmF5UGF0aCwgVmVjMiB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgREVHMlJBRCA9IE1hdGguUEkgLyAxODA7XG5leHBvcnQgY29uc3QgUkFEMkRFRyA9IDE4MCAvIE1hdGguUEk7XG5cbmV4cG9ydCBmdW5jdGlvbiBkaXN0KGE6IFZlYzIsIGI6IFZlYzIpOiBudW1iZXIge1xuICByZXR1cm4gTWF0aC5oeXBvdChhLnggLSBiLngsIGEueSAtIGIueSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBub3JtYWxpemUodjogVmVjMik6IFZlYzIge1xuICBjb25zdCBsZW4gPSBNYXRoLmh5cG90KHYueCwgdi55KSB8fCAxO1xuICByZXR1cm4geyB4OiB2LnggLyBsZW4sIHk6IHYueSAvIGxlbiB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZG90KGE6IFZlYzIsIGI6IFZlYzIpOiBudW1iZXIge1xuICByZXR1cm4gYS54ICogYi54ICsgYS55ICogYi55O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdG9Mb2NhbChwdDogVmVjMiwgcGFyYW1zOiBDb25pY1BhcmFtcyk6IFZlYzIge1xuICBjb25zdCByYWQgPSBwYXJhbXMuYW5nbGUgKiBERUcyUkFEO1xuICBjb25zdCBjb3MgPSBNYXRoLmNvcyhyYWQpO1xuICBjb25zdCBzaW4gPSBNYXRoLnNpbihyYWQpO1xuICBjb25zdCBkeCA9IHB0LnggLSBwYXJhbXMuaDtcbiAgY29uc3QgZHkgPSBwdC55IC0gcGFyYW1zLms7XG4gIHJldHVybiB7XG4gICAgeDogZHggKiBjb3MgKyBkeSAqIHNpbixcbiAgICB5OiAtZHggKiBzaW4gKyBkeSAqIGNvcyxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHRvV29ybGQobG9jYWw6IFZlYzIsIHBhcmFtczogQ29uaWNQYXJhbXMpOiBWZWMyIHtcbiAgY29uc3QgcmFkID0gcGFyYW1zLmFuZ2xlICogREVHMlJBRDtcbiAgY29uc3QgY29zID0gTWF0aC5jb3MocmFkKTtcbiAgY29uc3Qgc2luID0gTWF0aC5zaW4ocmFkKTtcbiAgcmV0dXJuIHtcbiAgICB4OiBwYXJhbXMuaCArIGxvY2FsLnggKiBjb3MgLSBsb2NhbC55ICogc2luLFxuICAgIHk6IHBhcmFtcy5rICsgbG9jYWwueCAqIHNpbiArIGxvY2FsLnkgKiBjb3MsXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBkaXJUb0xvY2FsKGQ6IFZlYzIsIGFuZ2xlRGVnOiBudW1iZXIpOiBWZWMyIHtcbiAgY29uc3QgcmFkID0gYW5nbGVEZWcgKiBERUcyUkFEO1xuICBjb25zdCBjb3MgPSBNYXRoLmNvcyhyYWQpO1xuICBjb25zdCBzaW4gPSBNYXRoLnNpbihyYWQpO1xuICByZXR1cm4ge1xuICAgIHg6IGQueCAqIGNvcyArIGQueSAqIHNpbixcbiAgICB5OiAtZC54ICogc2luICsgZC55ICogY29zLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZGlyVG9Xb3JsZChkOiBWZWMyLCBhbmdsZURlZzogbnVtYmVyKTogVmVjMiB7XG4gIGNvbnN0IHJhZCA9IGFuZ2xlRGVnICogREVHMlJBRDtcbiAgY29uc3QgY29zID0gTWF0aC5jb3MocmFkKTtcbiAgY29uc3Qgc2luID0gTWF0aC5zaW4ocmFkKTtcbiAgcmV0dXJuIHtcbiAgICB4OiBkLnggKiBjb3MgLSBkLnkgKiBzaW4sXG4gICAgeTogZC54ICogc2luICsgZC55ICogY29zLFxuICB9O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENvbmljRGVyaXZlZCB7XG4gIGM6IG51bWJlcjtcbiAgZWNjZW50cmljaXR5OiBudW1iZXI7XG4gIGZvY2k6IFZlYzJbXTtcbiAgdmVydGljZXM6IFZlYzJbXTtcbiAgZGlyZWN0cml4WD86IG51bWJlcjsgLy8gaW4gbG9jYWwgY29vcmRpbmF0ZXMgZm9yIHBhcmFib2xhXG4gIGFzeW1wdG90ZVNsb3BlPzogbnVtYmVyOyAvLyBiL2EgZm9yIGh5cGVyYm9sYVxufVxuXG5leHBvcnQgZnVuY3Rpb24gY29tcHV0ZURlcml2ZWQocGFyYW1zOiBDb25pY1BhcmFtcyk6IENvbmljRGVyaXZlZCB7XG4gIGlmIChwYXJhbXMua2luZCA9PT0gJ2VsbGlwc2UnKSB7XG4gICAgY29uc3QgbWFqb3IgPSBNYXRoLm1heChwYXJhbXMuYSwgcGFyYW1zLmIpO1xuICAgIGNvbnN0IG1pbm9yID0gTWF0aC5taW4ocGFyYW1zLmEsIHBhcmFtcy5iKTtcbiAgICBjb25zdCBjID0gTWF0aC5zcXJ0KE1hdGgubWF4KDAsIG1ham9yICogbWFqb3IgLSBtaW5vciAqIG1pbm9yKSk7XG4gICAgY29uc3QgZSA9IG1ham9yID4gMCA/IGMgLyBtYWpvciA6IDA7XG4gICAgY29uc3QgaXNIb3Jpem9udGFsTWFqb3IgPSBwYXJhbXMuYSA+PSBwYXJhbXMuYjtcbiAgICBjb25zdCBmMUxvY2FsID0gaXNIb3Jpem9udGFsTWFqb3IgPyB7IHg6IC1jLCB5OiAwIH0gOiB7IHg6IDAsIHk6IC1jIH07XG4gICAgY29uc3QgZjJMb2NhbCA9IGlzSG9yaXpvbnRhbE1ham9yID8geyB4OiBjLCB5OiAwIH0gOiB7IHg6IDAsIHk6IGMgfTtcbiAgICBjb25zdCB2MUxvY2FsID0gaXNIb3Jpem9udGFsTWFqb3IgPyB7IHg6IC1wYXJhbXMuYSwgeTogMCB9IDogeyB4OiAwLCB5OiAtcGFyYW1zLmIgfTtcbiAgICBjb25zdCB2MkxvY2FsID0gaXNIb3Jpem9udGFsTWFqb3IgPyB7IHg6IHBhcmFtcy5hLCB5OiAwIH0gOiB7IHg6IDAsIHk6IHBhcmFtcy5iIH07XG4gICAgcmV0dXJuIHtcbiAgICAgIGMsXG4gICAgICBlY2NlbnRyaWNpdHk6IGUsXG4gICAgICBmb2NpOiBbdG9Xb3JsZChmMUxvY2FsLCBwYXJhbXMpLCB0b1dvcmxkKGYyTG9jYWwsIHBhcmFtcyldLFxuICAgICAgdmVydGljZXM6IFt0b1dvcmxkKHYxTG9jYWwsIHBhcmFtcyksIHRvV29ybGQodjJMb2NhbCwgcGFyYW1zKV0sXG4gICAgfTtcbiAgfVxuXG4gIGlmIChwYXJhbXMua2luZCA9PT0gJ3BhcmFib2xhJykge1xuICAgIGNvbnN0IGYgPSB0b1dvcmxkKHsgeDogcGFyYW1zLnAsIHk6IDAgfSwgcGFyYW1zKTtcbiAgICBjb25zdCB2ID0gdG9Xb3JsZCh7IHg6IDAsIHk6IDAgfSwgcGFyYW1zKTtcbiAgICByZXR1cm4ge1xuICAgICAgYzogcGFyYW1zLnAsXG4gICAgICBlY2NlbnRyaWNpdHk6IDEuMCxcbiAgICAgIGZvY2k6IFtmXSxcbiAgICAgIHZlcnRpY2VzOiBbdl0sXG4gICAgICBkaXJlY3RyaXhYOiAtcGFyYW1zLnAsXG4gICAgfTtcbiAgfVxuXG4gIC8vIEh5cGVyYm9sYTogeFx1MDBCMi9hXHUwMEIyIC0geVx1MDBCMi9iXHUwMEIyID0gMSwgYWN0aXZlIHNsaW5nc2hvdCBicmFuY2ggYXJvdW5kIHJpZ2h0IGZvY3VzIEYxID0gKCtjLCAwKVxuICBjb25zdCBjID0gTWF0aC5zcXJ0KHBhcmFtcy5hICogcGFyYW1zLmEgKyBwYXJhbXMuYiAqIHBhcmFtcy5iKTtcbiAgY29uc3QgZSA9IHBhcmFtcy5hID4gMCA/IGMgLyBwYXJhbXMuYSA6IDEuNTtcbiAgcmV0dXJuIHtcbiAgICBjLFxuICAgIGVjY2VudHJpY2l0eTogZSxcbiAgICBmb2NpOiBbdG9Xb3JsZCh7IHg6IGMsIHk6IDAgfSwgcGFyYW1zKSwgdG9Xb3JsZCh7IHg6IC1jLCB5OiAwIH0sIHBhcmFtcyldLFxuICAgIHZlcnRpY2VzOiBbdG9Xb3JsZCh7IHg6IHBhcmFtcy5hLCB5OiAwIH0sIHBhcmFtcyksIHRvV29ybGQoeyB4OiAtcGFyYW1zLmEsIHk6IDAgfSwgcGFyYW1zKV0sXG4gICAgYXN5bXB0b3RlU2xvcGU6IHBhcmFtcy5iIC8gTWF0aC5tYXgoMC4xLCBwYXJhbXMuYSksXG4gIH07XG59XG5cbmZ1bmN0aW9uIGZtdFNpZ25lZCh2YWw6IG51bWJlciwgdmFyTmFtZTogc3RyaW5nKTogc3RyaW5nIHtcbiAgY29uc3Qgcm91bmRlZCA9IE1hdGguYWJzKHZhbCkgPCAwLjA1ID8gMCA6IHZhbDtcbiAgaWYgKHJvdW5kZWQgPT09IDApIHJldHVybiB2YXJOYW1lO1xuICBjb25zdCBzaWduID0gcm91bmRlZCA+IDAgPyAnXHUyMjEyJyA6ICcrJztcbiAgcmV0dXJuIGAoJHt2YXJOYW1lfSAke3NpZ259ICR7TWF0aC5hYnMocm91bmRlZCkudG9GaXhlZCgxKX0pYDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdFN0YW5kYXJkRXF1YXRpb24ocGFyYW1zOiBDb25pY1BhcmFtcyk6IHN0cmluZyB7XG4gIGNvbnN0IHJvdFN1ZmZpeCA9IE1hdGguYWJzKHBhcmFtcy5hbmdsZSkgPj0gMC41ID8gYCAgW1x1MDNCOD0ke3BhcmFtcy5hbmdsZS50b0ZpeGVkKDApfVx1MDBCMF1gIDogJyc7XG4gIGNvbnN0IHhUZXJtID0gZm10U2lnbmVkKHBhcmFtcy5oLCAneCcpO1xuICBjb25zdCB5VGVybSA9IGZtdFNpZ25lZChwYXJhbXMuaywgJ3knKTtcblxuICBpZiAocGFyYW1zLmtpbmQgPT09ICdlbGxpcHNlJykge1xuICAgIHJldHVybiBgJHt4VGVybX1cdTAwQjIvJHtwYXJhbXMuYS50b0ZpeGVkKDEpfVx1MDBCMiArICR7eVRlcm19XHUwMEIyLyR7cGFyYW1zLmIudG9GaXhlZCgxKX1cdTAwQjIgPSAxJHtyb3RTdWZmaXh9YDtcbiAgfVxuICBpZiAocGFyYW1zLmtpbmQgPT09ICdwYXJhYm9sYScpIHtcbiAgICBjb25zdCBmb3VyUCA9ICg0ICogcGFyYW1zLnApLnRvRml4ZWQoMSk7XG4gICAgcmV0dXJuIGAke3lUZXJtfVx1MDBCMiA9IDQoJHtwYXJhbXMucC50b0ZpeGVkKDEpfSkke3hUZXJtfSAgWzRwPSR7Zm91clB9XSR7cm90U3VmZml4fWA7XG4gIH1cbiAgcmV0dXJuIGAke3hUZXJtfVx1MDBCMi8ke3BhcmFtcy5hLnRvRml4ZWQoMSl9XHUwMEIyIFx1MjIxMiAke3lUZXJtfVx1MDBCMi8ke3BhcmFtcy5iLnRvRml4ZWQoMSl9XHUwMEIyID0gMSR7cm90U3VmZml4fWA7XG59XG5cbmZ1bmN0aW9uIGRpc3RQb2ludFRvU2VnbWVudChwOiBWZWMyLCBhOiBWZWMyLCBiOiBWZWMyKTogbnVtYmVyIHtcbiAgY29uc3QgYWJ4ID0gYi54IC0gYS54O1xuICBjb25zdCBhYnkgPSBiLnkgLSBhLnk7XG4gIGNvbnN0IGxlblNxID0gYWJ4ICogYWJ4ICsgYWJ5ICogYWJ5O1xuICBpZiAobGVuU3EgPCAxZS04KSByZXR1cm4gZGlzdChwLCBhKTtcbiAgY29uc3QgdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsICgocC54IC0gYS54KSAqIGFieCArIChwLnkgLSBhLnkpICogYWJ5KSAvIGxlblNxKSk7XG4gIHJldHVybiBNYXRoLmh5cG90KHAueCAtIChhLnggKyB0ICogYWJ4KSwgcC55IC0gKGEueSArIHQgKiBhYnkpKTtcbn1cblxuZnVuY3Rpb24gbWluRGlzdFBvbHlsaW5lVG9Qb2ludChwdHM6IFZlYzJbXSwgdGFyZ2V0OiBWZWMyKTogbnVtYmVyIHtcbiAgbGV0IGJlc3QgPSBJbmZpbml0eTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBwdHMubGVuZ3RoIC0gMTsgaSsrKSB7XG4gICAgY29uc3QgZCA9IGRpc3RQb2ludFRvU2VnbWVudCh0YXJnZXQsIHB0c1tpXSwgcHRzW2kgKyAxXSk7XG4gICAgaWYgKGQgPCBiZXN0KSBiZXN0ID0gZDtcbiAgfVxuICByZXR1cm4gYmVzdDtcbn1cblxuLyoqXG4gKiBDb21wdXRlIHJlYWwgbWF0aGVtYXRpY2FsIHJheS9wcm9iZSBwYXRocyBmb3IgdGhlIGN1cnJlbnQgY29uaWMgYW5kIGxldmVsLlxuICovXG5leHBvcnQgZnVuY3Rpb24gdHJhY2VPcHRpY2FsUmF5cyhwYXJhbXM6IENvbmljUGFyYW1zLCBsZXZlbDogTGV2ZWxDb25maWcpOiBSYXlQYXRoW10ge1xuICBjb25zdCByYXlzOiBSYXlQYXRoW10gPSBbXTtcblxuICBpZiAocGFyYW1zLmtpbmQgPT09ICdlbGxpcHNlJykge1xuICAgIC8vIEVtaXQgOSByYXlzIGluIGEgMzYwLWRlZ3JlZSBmYW4gZnJvbSBUcmFuc21pdHRlciBULCBpbnRlcnNlY3Qgd2l0aCBlbGxpcHNlLCBhbmQgcmVmbGVjdCBvZmYgaW5uZXIgd2FsbCFcbiAgICBjb25zdCB0TG9jYWwgPSB0b0xvY2FsKGxldmVsLnRyYW5zbWl0dGVyLCBwYXJhbXMpO1xuICAgIGNvbnN0IGEyID0gcGFyYW1zLmEgKiBwYXJhbXMuYTtcbiAgICBjb25zdCBiMiA9IHBhcmFtcy5iICogcGFyYW1zLmI7XG4gICAgY29uc3QgaW5zaWRlVmFsID0gKHRMb2NhbC54ICogdExvY2FsLngpIC8gYTIgKyAodExvY2FsLnkgKiB0TG9jYWwueSkgLyBiMjtcbiAgICBjb25zdCByYXlDb3VudCA9IDk7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHJheUNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IHBoaSA9IChpIC8gcmF5Q291bnQpICogTWF0aC5QSSAqIDIgKyAwLjIyO1xuICAgICAgY29uc3QgZExvY2FsID0geyB4OiBNYXRoLmNvcyhwaGkpLCB5OiBNYXRoLnNpbihwaGkpIH07XG5cbiAgICAgIC8vIFNvbHZlICgoeDAgKyB0KmR4KV4yKS9hMiArICgoeTAgKyB0KmR5KV4yKS9iMiA9IDFcbiAgICAgIGNvbnN0IEEgPSAoZExvY2FsLnggKiBkTG9jYWwueCkgLyBhMiArIChkTG9jYWwueSAqIGRMb2NhbC55KSAvIGIyO1xuICAgICAgY29uc3QgQiA9IDIgKiAoKHRMb2NhbC54ICogZExvY2FsLngpIC8gYTIgKyAodExvY2FsLnkgKiBkTG9jYWwueSkgLyBiMik7XG4gICAgICBjb25zdCBDID0gaW5zaWRlVmFsIC0gMTtcbiAgICAgIGNvbnN0IGRpc2MgPSBCICogQiAtIDQgKiBBICogQztcblxuICAgICAgaWYgKGRpc2MgPCAwIHx8IGluc2lkZVZhbCA+PSAwLjk5NSkge1xuICAgICAgICAvLyBUcmFuc21pdHRlciBpcyBvdXRzaWRlIHRoZSBlbGxpcHNlOiByYXkganVzdCBzaG9vdHMgc3RyYWlnaHQgb3V0XG4gICAgICAgIGNvbnN0IGVuZFcgPSB0b1dvcmxkKHsgeDogdExvY2FsLnggKyBkTG9jYWwueCAqIDEyLCB5OiB0TG9jYWwueSArIGRMb2NhbC55ICogMTIgfSwgcGFyYW1zKTtcbiAgICAgICAgY29uc3QgcHRzID0gW2xldmVsLnRyYW5zbWl0dGVyLCBlbmRXXTtcbiAgICAgICAgY29uc3QgbWluRCA9IG1pbkRpc3RQb2x5bGluZVRvUG9pbnQocHRzLCBsZXZlbC5yZWNlaXZlcik7XG4gICAgICAgIHJheXMucHVzaCh7IHBvaW50czogcHRzLCBoaXRUYXJnZXQ6IGZhbHNlLCBtaW5EaXN0VG9UYXJnZXQ6IG1pbkQgfSk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICBjb25zdCBzcXJ0RCA9IE1hdGguc3FydChkaXNjKTtcbiAgICAgIGNvbnN0IHQxID0gKC1CICsgc3FydEQpIC8gKDIgKiBBKTtcbiAgICAgIGNvbnN0IHQyID0gKC1CIC0gc3FydEQpIC8gKDIgKiBBKTtcbiAgICAgIGNvbnN0IHRIaXQgPSB0MSA+IDAuMDEgPyB0MSA6IHQyID4gMC4wMSA/IHQyIDogLTE7XG4gICAgICBpZiAodEhpdCA8PSAwKSBjb250aW51ZTtcblxuICAgICAgY29uc3QgaGl0TG9jYWwgPSB7IHg6IHRMb2NhbC54ICsgdEhpdCAqIGRMb2NhbC54LCB5OiB0TG9jYWwueSArIHRIaXQgKiBkTG9jYWwueSB9O1xuICAgICAgLy8gT3V0d2FyZCBub3JtYWwgb2YgeF4yL2FeMiArIHleMi9iXjIgLSAxIGlzICh4L2FeMiwgeS9iXjIpOyBpbndhcmQgbm9ybWFsIGlzIG5lZ2F0aXZlXG4gICAgICBjb25zdCBuTG9jYWwgPSBub3JtYWxpemUoeyB4OiAtaGl0TG9jYWwueCAvIGEyLCB5OiAtaGl0TG9jYWwueSAvIGIyIH0pO1xuICAgICAgY29uc3QgZERvdE4gPSBkb3QoZExvY2FsLCBuTG9jYWwpO1xuICAgICAgY29uc3QgckxvY2FsID0gbm9ybWFsaXplKHtcbiAgICAgICAgeDogZExvY2FsLnggLSAyICogZERvdE4gKiBuTG9jYWwueCxcbiAgICAgICAgeTogZExvY2FsLnkgLSAyICogZERvdE4gKiBuTG9jYWwueSxcbiAgICAgIH0pO1xuXG4gICAgICAvLyBFeHRlbmQgcmVmbGVjdGVkIHJheSBhY3Jvc3MgdGhlIGVsbGlwc2UgdG8gdGhlIGZhciB3YWxsIChvciB0aHJvdWdoIHRoZSBmb2N1cylcbiAgICAgIGNvbnN0IEEyID0gKHJMb2NhbC54ICogckxvY2FsLngpIC8gYTIgKyAockxvY2FsLnkgKiByTG9jYWwueSkgLyBiMjtcbiAgICAgIGNvbnN0IEIyID0gMiAqICgoaGl0TG9jYWwueCAqIHJMb2NhbC54KSAvIGEyICsgKGhpdExvY2FsLnkgKiByTG9jYWwueSkgLyBiMik7XG4gICAgICBjb25zdCB0RmFyID0gTWF0aC5tYXgoMC41LCAtQjIgLyBBMik7XG4gICAgICBjb25zdCBlbmRMb2NhbCA9IHtcbiAgICAgICAgeDogaGl0TG9jYWwueCArIHJMb2NhbC54ICogTWF0aC5taW4odEZhciwgMTQpLFxuICAgICAgICB5OiBoaXRMb2NhbC55ICsgckxvY2FsLnkgKiBNYXRoLm1pbih0RmFyLCAxNCksXG4gICAgICB9O1xuXG4gICAgICBjb25zdCBoaXRXID0gdG9Xb3JsZChoaXRMb2NhbCwgcGFyYW1zKTtcbiAgICAgIGNvbnN0IGVuZFcgPSB0b1dvcmxkKGVuZExvY2FsLCBwYXJhbXMpO1xuICAgICAgY29uc3QgcHRzID0gW2xldmVsLnRyYW5zbWl0dGVyLCBoaXRXLCBlbmRXXTtcbiAgICAgIGNvbnN0IG1pbkQgPSBkaXN0UG9pbnRUb1NlZ21lbnQobGV2ZWwucmVjZWl2ZXIsIGhpdFcsIGVuZFcpO1xuICAgICAgcmF5cy5wdXNoKHtcbiAgICAgICAgcG9pbnRzOiBwdHMsXG4gICAgICAgIGJvdW5jZVBvaW50OiBoaXRXLFxuICAgICAgICBoaXRUYXJnZXQ6IG1pbkQgPD0gbGV2ZWwudG9sZXJhbmNlLFxuICAgICAgICBtaW5EaXN0VG9UYXJnZXQ6IG1pbkQsXG4gICAgICB9KTtcbiAgICB9XG4gICAgcmV0dXJuIHJheXM7XG4gIH1cblxuICBpZiAocGFyYW1zLmtpbmQgPT09ICdwYXJhYm9sYScpIHtcbiAgICAvLyA3IHBhcmFsbGVsIGluY29taW5nIHJheXMgYXJyaXZpbmcgZnJvbSBpbmNvbWluZ0FuZ2xlRGVnXG4gICAgY29uc3QgaW5EZWcgPSBsZXZlbC5pbmNvbWluZ0FuZ2xlRGVnID8/IDA7XG4gICAgY29uc3QgaW5SYWQgPSBpbkRlZyAqIERFRzJSQUQ7XG4gICAgLy8gUmF5IHRyYXZlbCBkaXJlY3Rpb24gaXMgb3Bwb3NpdGUgb2YgZGlzaCBmYWNpbmcgZGlyZWN0aW9uXG4gICAgY29uc3QgcmF5RGlyV29ybGQgPSB7IHg6IC1NYXRoLmNvcyhpblJhZCksIHk6IC1NYXRoLnNpbihpblJhZCkgfTtcbiAgICBjb25zdCBwZXJwV29ybGQgPSB7IHg6IC1NYXRoLnNpbihpblJhZCksIHk6IE1hdGguY29zKGluUmFkKSB9O1xuICAgIGNvbnN0IGRMb2NhbCA9IGRpclRvTG9jYWwocmF5RGlyV29ybGQsIHBhcmFtcy5hbmdsZSk7XG5cbiAgICAvLyBDZW50ZXIgdGhlIGluY29taW5nIGJlYW0gYXJvdW5kIHRoZSByZWNlaXZlci9kaXNoIGFyZWFcbiAgICBjb25zdCBiZWFtT3JpZ2luQ2VudGVyID0ge1xuICAgICAgeDogbGV2ZWwucmVjZWl2ZXIueCArIE1hdGguY29zKGluUmFkKSAqIDkuNSxcbiAgICAgIHk6IGxldmVsLnJlY2VpdmVyLnkgKyBNYXRoLnNpbihpblJhZCkgKiA5LjUsXG4gICAgfTtcblxuICAgIGNvbnN0IG9mZnNldHMgPSBbLTMuMCwgLTIuMCwgLTEuMCwgMCwgMS4wLCAyLjAsIDMuMF07XG4gICAgY29uc3QgZm91clAgPSA0ICogcGFyYW1zLnA7XG4gICAgY29uc3QgZGlzaEhhbGZTcGFuID0gNC42OyAvLyBQaHlzaWNhbCBkaXNoIGFwZXJ0dXJlIGluIGxvY2FsIHlcblxuICAgIGZvciAoY29uc3Qgb2ZmIG9mIG9mZnNldHMpIHtcbiAgICAgIGNvbnN0IHN0YXJ0VyA9IHtcbiAgICAgICAgeDogYmVhbU9yaWdpbkNlbnRlci54ICsgcGVycFdvcmxkLnggKiBvZmYsXG4gICAgICAgIHk6IGJlYW1PcmlnaW5DZW50ZXIueSArIHBlcnBXb3JsZC55ICogb2ZmLFxuICAgICAgfTtcbiAgICAgIGNvbnN0IHNMb2NhbCA9IHRvTG9jYWwoc3RhcnRXLCBwYXJhbXMpO1xuXG4gICAgICAvLyBJbnRlcnNlY3QgKHN5ICsgdCpkeSleMiA9IDRwKihzeCArIHQqZHgpXG4gICAgICBjb25zdCBBID0gZExvY2FsLnkgKiBkTG9jYWwueTtcbiAgICAgIGNvbnN0IEIgPSAyICogc0xvY2FsLnkgKiBkTG9jYWwueSAtIGZvdXJQICogZExvY2FsLng7XG4gICAgICBjb25zdCBDID0gc0xvY2FsLnkgKiBzTG9jYWwueSAtIGZvdXJQICogc0xvY2FsLng7XG5cbiAgICAgIGxldCB0SGl0ID0gLTE7XG4gICAgICBpZiAoTWF0aC5hYnMoQSkgPCAxZS02KSB7XG4gICAgICAgIGlmIChNYXRoLmFicyhCKSA+IDFlLTYpIHtcbiAgICAgICAgICB0SGl0ID0gLUMgLyBCO1xuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBkaXNjID0gQiAqIEIgLSA0ICogQSAqIEM7XG4gICAgICAgIGlmIChkaXNjID49IDApIHtcbiAgICAgICAgICBjb25zdCBzcSA9IE1hdGguc3FydChkaXNjKTtcbiAgICAgICAgICBjb25zdCBjYW5kaWRhdGVzID0gWygtQiAtIHNxKSAvICgyICogQSksICgtQiArIHNxKSAvICgyICogQSldXG4gICAgICAgICAgICAuZmlsdGVyKCh0KSA9PiB0ID4gMC4wNSlcbiAgICAgICAgICAgIC5zb3J0KCh1LCB2KSA9PiB1IC0gdik7XG4gICAgICAgICAgZm9yIChjb25zdCB0YyBvZiBjYW5kaWRhdGVzKSB7XG4gICAgICAgICAgICBjb25zdCBoeSA9IHNMb2NhbC55ICsgdGMgKiBkTG9jYWwueTtcbiAgICAgICAgICAgIGlmIChNYXRoLmFicyhoeSkgPD0gZGlzaEhhbGZTcGFuKSB7XG4gICAgICAgICAgICAgIHRIaXQgPSB0YztcbiAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmICh0SGl0IDw9IDApIHtcbiAgICAgICAgY29uc3QgZW5kVyA9IHsgeDogc3RhcnRXLnggKyByYXlEaXJXb3JsZC54ICogMTYsIHk6IHN0YXJ0Vy55ICsgcmF5RGlyV29ybGQueSAqIDE2IH07XG4gICAgICAgIGNvbnN0IHB0cyA9IFtzdGFydFcsIGVuZFddO1xuICAgICAgICByYXlzLnB1c2goe1xuICAgICAgICAgIHBvaW50czogcHRzLFxuICAgICAgICAgIGhpdFRhcmdldDogZmFsc2UsXG4gICAgICAgICAgbWluRGlzdFRvVGFyZ2V0OiBtaW5EaXN0UG9seWxpbmVUb1BvaW50KHB0cywgbGV2ZWwucmVjZWl2ZXIpLFxuICAgICAgICB9KTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IGhpdExvY2FsID0geyB4OiBzTG9jYWwueCArIHRIaXQgKiBkTG9jYWwueCwgeTogc0xvY2FsLnkgKyB0SGl0ICogZExvY2FsLnkgfTtcbiAgICAgIGlmIChNYXRoLmFicyhoaXRMb2NhbC55KSA+IGRpc2hIYWxmU3Bhbikge1xuICAgICAgICBjb25zdCBlbmRXID0geyB4OiBzdGFydFcueCArIHJheURpcldvcmxkLnggKiAxNiwgeTogc3RhcnRXLnkgKyByYXlEaXJXb3JsZC55ICogMTYgfTtcbiAgICAgICAgY29uc3QgcHRzID0gW3N0YXJ0VywgZW5kV107XG4gICAgICAgIHJheXMucHVzaCh7XG4gICAgICAgICAgcG9pbnRzOiBwdHMsXG4gICAgICAgICAgaGl0VGFyZ2V0OiBmYWxzZSxcbiAgICAgICAgICBtaW5EaXN0VG9UYXJnZXQ6IG1pbkRpc3RQb2x5bGluZVRvUG9pbnQocHRzLCBsZXZlbC5yZWNlaXZlciksXG4gICAgICAgIH0pO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gR3JhZGllbnQgb2YgeV4yIC0gNHB4ID0gMCBpcyAoLTRwLCAyeSk7IGlud2FyZCBub3JtYWwgdG93YXJkIGZvY3VzICgreCkgaXMgKCs0cCwgLTJ5KVxuICAgICAgY29uc3QgbkxvY2FsID0gbm9ybWFsaXplKHsgeDogZm91clAsIHk6IC0yICogaGl0TG9jYWwueSB9KTtcbiAgICAgIGNvbnN0IGREb3ROID0gZG90KGRMb2NhbCwgbkxvY2FsKTtcbiAgICAgIGNvbnN0IHJMb2NhbCA9IG5vcm1hbGl6ZSh7XG4gICAgICAgIHg6IGRMb2NhbC54IC0gMiAqIGREb3ROICogbkxvY2FsLngsXG4gICAgICAgIHk6IGRMb2NhbC55IC0gMiAqIGREb3ROICogbkxvY2FsLnksXG4gICAgICB9KTtcblxuICAgICAgY29uc3QgZW5kTG9jYWwgPSB7XG4gICAgICAgIHg6IGhpdExvY2FsLnggKyByTG9jYWwueCAqIDExLFxuICAgICAgICB5OiBoaXRMb2NhbC55ICsgckxvY2FsLnkgKiAxMSxcbiAgICAgIH07XG4gICAgICBjb25zdCBoaXRXID0gdG9Xb3JsZChoaXRMb2NhbCwgcGFyYW1zKTtcbiAgICAgIGNvbnN0IGVuZFcgPSB0b1dvcmxkKGVuZExvY2FsLCBwYXJhbXMpO1xuICAgICAgY29uc3QgcHRzID0gW3N0YXJ0VywgaGl0VywgZW5kV107XG4gICAgICBjb25zdCBtaW5EID0gZGlzdFBvaW50VG9TZWdtZW50KGxldmVsLnJlY2VpdmVyLCBoaXRXLCBlbmRXKTtcbiAgICAgIHJheXMucHVzaCh7XG4gICAgICAgIHBvaW50czogcHRzLFxuICAgICAgICBib3VuY2VQb2ludDogaGl0VyxcbiAgICAgICAgaGl0VGFyZ2V0OiBtaW5EIDw9IGxldmVsLnRvbGVyYW5jZSxcbiAgICAgICAgbWluRGlzdFRvVGFyZ2V0OiBtaW5ELFxuICAgICAgfSk7XG4gICAgfVxuICAgIHJldHVybiByYXlzO1xuICB9XG5cbiAgLy8gSHlwZXJib2xhIChTbGluZ3Nob3QgVHJhamVjdG9yeSk6XG4gIC8vIFByb2JlcyBsYXVuY2ggZnJvbSBUcmFuc21pdHRlciBUIHRvd2FyZCB0aGUgaHlwZXJib2xpYyBicmFuY2ggYXJvdW5kIEYxIChHcmF2aXR5IEFuY2hvciksXG4gIC8vIHN3aW5nIHNtb290aGx5IGFsb25nIHRoZSBoeXBlcmJvbGljIHRyYWplY3RvcnkgKG9yIGRlZmxlY3Qgb2ZmLWNvdXJzZSBpZiBGMSBpc24ndCBhbmNob3JlZCBvbiBHKSxcbiAgLy8gYW5kIGV4aXQgYWxvbmcgdGhlIG91dGdvaW5nIGFzeW1wdG90ZSB0b3dhcmQgVGFyZ2V0IFIhXG4gIGNvbnN0IGRlcml2ZWQgPSBjb21wdXRlRGVyaXZlZChwYXJhbXMpO1xuICBjb25zdCBmMSA9IGRlcml2ZWQuZm9jaVswXTtcbiAgY29uc3QgYW5jaG9yID0gbGV2ZWwuZ3Jhdml0eUFuY2hvciA/PyBmMTtcbiAgY29uc3QgZm9jdXNFcnIgPSBkaXN0KGYxLCBhbmNob3IpO1xuXG4gIC8vIEJ1aWxkIDUgc3RhZ2dlcmVkIHNsaW5nc2hvdCBwcm9iZS9yYXkgdHJhamVjdG9yaWVzXG4gIGNvbnN0IGJ1bmRsZU9mZnNldHMgPSBbLTAuMjgsIC0wLjE0LCAwLCAwLjE0LCAwLjI4XTtcbiAgY29uc3QgcGVyaWFwc2lzV29ybGQgPSB0b1dvcmxkKHsgeDogcGFyYW1zLmEsIHk6IDAgfSwgcGFyYW1zKTtcblxuICAvLyBJbmNvbWluZyAmIG91dGdvaW5nIGFzeW1wdG90ZSB1bml0IGRpcmVjdGlvbnMgaW4gbG9jYWwgc3BhY2UgZm9yIHRoZSBsZWZ0LWZhY2luZyBzbGluZ3Nob3QgYXJvdW5kIHJpZ2h0IGZvY3VzIEYxOlxuICAvLyBBY3R1YWxseSwgbGV0J3MgY2hlY2sgb3VyIExldmVsIDMgJiA2IGdlb21ldHJ5OlxuICAvLyBJbiBMZXZlbCAzOiBUcmFuc21pdHRlciBpcyBhdCAoLTQuMiwgLTQuMiksIEdyYXZpdHkgQW5jaG9yIEcgaXMgYXQgKCsyLjgzLCAwKSwgUmVjZWl2ZXIgaXMgYXQgKC00LjIsICs0LjIpLlxuICAvLyBXYWl0ISBJbiBsb2NhbCBzcGFjZSBmb3IgaHlwZXJib2xhIHheMi9hXjIgLSB5XjIvYl4yID0gMTpcbiAgLy8gUmlnaHQgYnJhbmNoIGhhcyB4ID0gK2EqY29zaCh0KSwgeSA9IGIqc2luaCh0KSBcdTIwMTQgaXQgY3VydmVzIGFyb3VuZCBGMT0oK2MsIDApIGFuZCBvcGVucyB0byB0aGUgUklHSFQgKCt4KSFcbiAgLy8gTGVmdCBicmFuY2ggaGFzIHggPSAtYSpjb3NoKHQpLCB5ID0gYipzaW5oKHQpIFx1MjAxNCBpdCBjdXJ2ZXMgYXJvdW5kIEYyPSgtYywgMCkgYW5kIG9wZW5zIHRvIHRoZSBMRUZUICgteCkhXG4gIC8vIFdhaXQ6IGlmIFRyYW5zbWl0dGVyIGlzIGF0ICgtNC4yLCAtNC4yKSBhbmQgUmVjZWl2ZXIgaXMgYXQgKC00LjIsICs0LjIpLCB0aGV5IGFyZSBvbiB0aGUgTEVGVCBzaWRlICh4IDwgMCksXG4gIC8vIGFuZCBHcmF2aXR5IEFuY2hvciBpcyBhdCAoKzIuODMsIDApIG9uIHRoZSBSSUdIVCFcbiAgLy8gTGV0J3MgY2hlY2s6IGEgaHlwZXJib2xpYyBncmF2aXR5LWFzc2lzdCBvcmJpdCBhcm91bmQgYSBwbGFuZXQgYXQgRjE9KCtjLCAwKSBjdXJ2ZXMgKnRvd2FyZCogRjEsIHNvIHRoZSBwbGFuZXQgaXMgSU5TSURFIHRoZSBjdXJ2ZSFcbiAgLy8gSWYgdGhlIHByb2JlIGNvbWVzIGZyb20gKC00LjIsIC00LjIpIGhlYWRpbmcgdG93YXJkIHRoZSByaWdodCwgc3dpbmdzIGFyb3VuZCBGMT0oKzIuODMsIDApLCBhbmQgZXhpdHMgYmFjayB0b3dhcmQgKC00LjIsICs0LjIpLFxuICAvLyB0aGVuIHRoZSBicmFuY2ggb3BlbnMgdG8gdGhlIExFRlQhIEl0cyB2ZXJ0ZXggaXMgdG8gdGhlIFJJR0hUIG9mIEYxPyBObzogdGhlIHBsYW5ldCBhdCBGMSBpcyBpbnNpZGUgdGhlIHR1cm4sIHNvIHRoZSB2ZXJ0ZXggaXMgdG8gdGhlIFJJR0hUIG9mIEYxP1xuICAvLyBXYWl0OiBpZiB2ZXJ0ZXggaXMgYXQgeCA9ICthIChiZXR3ZWVuIGNlbnRlciAoMCwwKSBhbmQgRjE9KCtjLDApKSwgdGhlbiB4ID0gK2EqY29zaCh0KSBvcGVucyB0byB0aGUgUklHSFQgKCt4KSwgd3JhcHBpbmcgYXJvdW5kIEYxPSgrYywgMCkhXG4gIC8vIFdoZXJlYXMgdGhlIExFRlQgYnJhbmNoIHggPSAtYSpjb3NoKHQpIG9wZW5zIHRvIHRoZSBMRUZUICgteCksIHdyYXBwaW5nIGFyb3VuZCBGMj0oLWMsIDApIVxuICAvLyBBTkQgZm9yIHRoZSBSSUdIVCBicmFuY2ggKHdyYXBwaW5nIGFyb3VuZCBGMT0oK2MsMCkpLCBpdHMgYXN5bXB0b3RlcyBhcmUgeSA9IFx1MDBCMShiL2EpeCwgd2hpY2ggZ28gaW50byB0aGUgK3ggcXVhZHJhbnRzICh4ID4gMCkhXG4gIC8vIEFoYSEhIENhdGNoaW5nIHRoYXQgcmlnaHQgbm93IHNhdmVkIHVzIGEgaHVnZSBnZW9tZXRyaWMgYnVnIVxuICAvLyBMZXQncyB2ZXJpZnk6XG4gIC8vIEZvciB0aGUgUklHSFQgYnJhbmNoIHggPSArYSpjb3NoKHQpLCB5ID0gYipzaW5oKHQpOlxuICAvLyAtIEZvY3VzIEYxID0gKCtjLCAwKSBpcyBJTlNJREUgdGhlIHJpZ2h0IGJyYW5jaCAoc2luY2UgYyA+IGEpLlxuICAvLyAtIEFzIHQgLT4gLVx1MjIxRTogKHgsIHkpIC0+ICgrXHUyMjFFLCAtXHUyMjFFKSBhbG9uZyB5ID0gLShiL2EpeCAoYm90dG9tLXJpZ2h0IHF1YWRyYW50ISkuXG4gIC8vIC0gQXQgdCA9IDA6IHBlcmlhcHNpcyB2ZXJ0ZXggViA9ICgrYSwgMCkuXG4gIC8vIC0gQXMgdCAtPiArXHUyMjFFOiAoeCwgeSkgLT4gKCtcdTIyMUUsICtcdTIyMUUpIGFsb25nIHkgPSArKGIvYSl4ICh0b3AtcmlnaHQgcXVhZHJhbnQhKS5cbiAgLy8gT1IgaWYgYSBwcm9iZSBjb21lcyBmcm9tIHRoZSBMRUZUICgtNC4yLCAtNC4yKSB0b3dhcmQgdGhlIFJJR0hUIGJyYW5jaCdzIGNvbnZleCBzaWRlIChvcHRpY2FsIHJlZmxlY3Rpb24hKSwgaXQgYm91bmNlcyBvZmYgdGhlIGNvbnZleCBzaWRlIVxuICAvLyBXYWl0OiBmb3IgYSAqKkdyYXZpdHkgU2xpbmdzaG90KiogYXJvdW5kIEYxID0gKCtjLCAwKSwgdGhlIHByb2JlIGNvbWVzIGZyb20gYm90dG9tLXJpZ2h0ICgrNC4yLCAtNC4yKSwgc3dpbmdzIGFyb3VuZCBGMSA9ICgrMi44MywgMCkgcGFzdCB2ZXJ0ZXggKCsyLjAsIDApLCBhbmQgZXhpdHMgdG8gdG9wLXJpZ2h0ICgrNC4yLCArNC4yKSFcbiAgLy8gTGV0J3MgY2hlY2sgdGhhdCFcbiAgLy8gQXQgdCA9IC0xLjY6IHggPSAyKmNvc2goLTEuNikgPSA1LjE1LCB5ID0gMipzaW5oKC0xLjYpID0gLTQuNzUuXG4gIC8vIEF0IHQgPSAwOiB4ID0gMi4wLCB5ID0gMCAoY2xvc2VzdCBhcHByb2FjaCB0byBjZW50ZXIsIHdpdGggcGxhbmV0IEYxIGF0ICgyLjgzLCAwKSByaWdodCBpbnNpZGUgdGhlIGJlbmQhKS5cbiAgLy8gQXQgdCA9ICsxLjY6IHggPSA1LjE1LCB5ID0gKzQuNzUuXG4gIC8vIFlFUyEhIFRoYXQncyBhIDEwMCUgZ2VudWluZSBLZXBsZXJpYW4gaHlwZXJib2xpYyBncmF2aXR5IHNsaW5nc2hvdCBhcm91bmQgdGhlIGZvY3VzIEYxID0gKCtjLCAwKSFcbiAgLy8gTGV0J3MgbWFrZSBzdXJlIExldmVsIDMgYW5kIExldmVsIDYgcGxhY2UgVHJhbnNtaXR0ZXIgVCBhbmQgUmVjZWl2ZXIgUiBvbiB0aGUgcmlnaHQtYnJhbmNoIGFzeW1wdG90ZXMgKHggPiAwIGluIGxvY2FsIHNwYWNlKSwgc28gdGhlIHByb2JlIGxpdGVyYWxseSBmbGllcyByaWdodCBhbG9uZyB0aGUgaHlwZXJib2xpYyBicmFuY2ggYXJvdW5kIEYxIVxuXG4gIGNvbnN0IHRNYXggPSAxLjg1O1xuICBjb25zdCBzdGVwcyA9IDM2O1xuXG4gIC8vIENvbXB1dGUgdGhlIG91dGdvaW5nIGFzeW1wdG90ZSBkaXJlY3Rpb24gaW4gd29ybGQgc3BhY2UgKGZvciB0IC0+ICtcdTIyMUU6ICgrYSwgK2IpKVxuICBjb25zdCBvdXREaXJMb2NhbCA9IG5vcm1hbGl6ZSh7IHg6IHBhcmFtcy5hLCB5OiBwYXJhbXMuYiB9KTtcbiAgY29uc3QgaW5FbnRyeUxvY2FsID0geyB4OiBwYXJhbXMuYSAqIE1hdGguY29zaCgtdE1heCksIHk6IHBhcmFtcy5iICogTWF0aC5zaW5oKC10TWF4KSB9O1xuICBjb25zdCBpbkVudHJ5V29ybGQgPSB0b1dvcmxkKGluRW50cnlMb2NhbCwgcGFyYW1zKTtcblxuICAvLyBNZWFzdXJlIGhvdyB3ZWxsIHRoZSBpbmNvbWluZyB0cmFuc21pdHRlciBhbGlnbnMgd2l0aCB0aGUgaW5jb21pbmcgYXN5bXB0b3RlICYgZm9jdXMgRjEgYWxpZ25zIHdpdGggR1xuICBjb25zdCBlbnRyeUVyciA9IGRpc3QobGV2ZWwudHJhbnNtaXR0ZXIsIGluRW50cnlXb3JsZCk7XG4gIGNvbnN0IGVmZmVjdGl2ZVBlcnR1cmIgPSBNYXRoLm1pbigxLjUsIGZvY3VzRXJyICogMC41NSArIE1hdGgubWF4KDAsIGVudHJ5RXJyIC0gMS4yKSAqIDAuMjUpO1xuXG4gIGZvciAoY29uc3Qgb2ZmIG9mIGJ1bmRsZU9mZnNldHMpIHtcbiAgICBjb25zdCBwdHM6IFZlYzJbXSA9IFtsZXZlbC50cmFuc21pdHRlcl07XG5cbiAgICAvLyBJZiBmb2N1cyBpcyBmYXIgZnJvbSBncmF2aXR5IGFuY2hvciwgdGhlIHByb2JlIGRlZmxlY3RzIHBvb3JseTsgb3RoZXJ3aXNlIGl0IGZvbGxvd3MgdGhlIGh5cGVyYm9saWMgYnJhbmNoIVxuICAgIGZvciAobGV0IHMgPSAwOyBzIDw9IHN0ZXBzOyBzKyspIHtcbiAgICAgIGNvbnN0IGZyYWMgPSBzIC8gc3RlcHM7XG4gICAgICBjb25zdCB0ID0gLXRNYXggKyBmcmFjICogKDIgKiB0TWF4KTtcbiAgICAgIGNvbnN0IGx4ID0gcGFyYW1zLmEgKiBNYXRoLmNvc2godCkgKyBvZmYgKiAwLjY1O1xuICAgICAgY29uc3QgbHkgPSBwYXJhbXMuYiAqIE1hdGguc2luaCh0KSArIG9mZiAqIDAuMzU7XG4gICAgICAvLyBBZGQgc2xpZ2h0IGFuZ3VsYXIgZHJpZnQgaWYgZm9jdXMgaXNuJ3QgbG9ja2VkIG9uIGdyYXZpdHkgYW5jaG9yXG4gICAgICBjb25zdCBkcmlmdFNoaWZ0ID0gZnJhYyA+IDAuNSA/IChmcmFjIC0gMC41KSAqIGVmZmVjdGl2ZVBlcnR1cmIgKiAxLjQgOiAwO1xuICAgICAgY29uc3QgdyA9IHRvV29ybGQoeyB4OiBseCwgeTogbHkgKyBkcmlmdFNoaWZ0IH0sIHBhcmFtcyk7XG4gICAgICAvLyBTbW9vdGhseSBibGVuZCBzdGFydCBmcm9tIHRyYW5zbWl0dGVyIGludG8gaHlwZXJib2xpYyBlbnRyeVxuICAgICAgaWYgKHMgPCA1KSB7XG4gICAgICAgIGNvbnN0IGJsZW5kID0gcyAvIDU7XG4gICAgICAgIHB0cy5wdXNoKHtcbiAgICAgICAgICB4OiBsZXZlbC50cmFuc21pdHRlci54ICogKDEgLSBibGVuZCkgKyB3LnggKiBibGVuZCxcbiAgICAgICAgICB5OiBsZXZlbC50cmFuc21pdHRlci55ICogKDEgLSBibGVuZCkgKyB3LnkgKiBibGVuZCxcbiAgICAgICAgfSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBwdHMucHVzaCh3KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBFeHRlbmQgcGFzdCB0TWF4IGFsb25nIG91dGdvaW5nIGFzeW1wdG90ZVxuICAgIGNvbnN0IGxhc3QgPSBwdHNbcHRzLmxlbmd0aCAtIDFdO1xuICAgIGNvbnN0IG91dFdvcmxkID0gZGlyVG9Xb3JsZChcbiAgICAgIG5vcm1hbGl6ZSh7IHg6IG91dERpckxvY2FsLngsIHk6IG91dERpckxvY2FsLnkgKyBlZmZlY3RpdmVQZXJ0dXJiICogMC4yMiB9KSxcbiAgICAgIHBhcmFtcy5hbmdsZSxcbiAgICApO1xuICAgIHB0cy5wdXNoKHsgeDogbGFzdC54ICsgb3V0V29ybGQueCAqIDQuNSwgeTogbGFzdC55ICsgb3V0V29ybGQueSAqIDQuNSB9KTtcblxuICAgIGNvbnN0IG1pbkQgPSBtaW5EaXN0UG9seWxpbmVUb1BvaW50KHB0cywgbGV2ZWwucmVjZWl2ZXIpO1xuICAgIGNvbnN0IGhpdFRhcmdldCA9IG1pbkQgPD0gbGV2ZWwudG9sZXJhbmNlICYmIGZvY3VzRXJyIDw9IGxldmVsLnRvbGVyYW5jZSAqIDEuMTU7XG4gICAgcmF5cy5wdXNoKHtcbiAgICAgIHBvaW50czogcHRzLFxuICAgICAgYm91bmNlUG9pbnQ6IHBlcmlhcHNpc1dvcmxkLFxuICAgICAgaGl0VGFyZ2V0LFxuICAgICAgbWluRGlzdFRvVGFyZ2V0OiBtaW5ELFxuICAgICAgaXNQcm9iZTogdHJ1ZSxcbiAgICB9KTtcbiAgfVxuXG4gIHJldHVybiByYXlzO1xufVxuXG4vKipcbiAqIEV2YWx1YXRlIG92ZXJhbGwgY29udmVyZ2VuY2UgYWNjdXJhY3kgKDAuLjEwMCUpIGFuZCB3aGV0aGVyIGV4YWN0IGNvbnZlcmdlbmNlIGlzIGFjaGlldmVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gZXZhbHVhdGVDb252ZXJnZW5jZShcbiAgcGFyYW1zOiBDb25pY1BhcmFtcyxcbiAgbGV2ZWw6IExldmVsQ29uZmlnLFxuICByYXlzOiBSYXlQYXRoW10sXG4pOiB7IGFsaWduZWQ6IGJvb2xlYW47IGFjY3VyYWN5UGN0OiBudW1iZXI7IGF2Z0Vycm9yOiBudW1iZXIgfSB7XG4gIGlmIChyYXlzLmxlbmd0aCA9PT0gMCkge1xuICAgIHJldHVybiB7IGFsaWduZWQ6IGZhbHNlLCBhY2N1cmFjeVBjdDogMCwgYXZnRXJyb3I6IDk5IH07XG4gIH1cblxuICBsZXQgaGl0Q291bnQgPSAwO1xuICBsZXQgdG90YWxFcnIgPSAwO1xuICBmb3IgKGNvbnN0IHIgb2YgcmF5cykge1xuICAgIGlmIChyLmhpdFRhcmdldCkgaGl0Q291bnQrKztcbiAgICB0b3RhbEVyciArPSByLm1pbkRpc3RUb1RhcmdldDtcbiAgfVxuICBjb25zdCBhdmdFcnIgPSB0b3RhbEVyciAvIHJheXMubGVuZ3RoO1xuICBjb25zdCBkZXJpdmVkID0gY29tcHV0ZURlcml2ZWQocGFyYW1zKTtcblxuICBsZXQgZ2VvbUVyciA9IGF2Z0VycjtcbiAgaWYgKHBhcmFtcy5raW5kID09PSAnZWxsaXBzZScpIHtcbiAgICBjb25zdCBmMSA9IGRlcml2ZWQuZm9jaVswXTtcbiAgICBjb25zdCBmMiA9IGRlcml2ZWQuZm9jaVsxXTtcbiAgICBjb25zdCBkRGlyZWN0ID0gKGRpc3QoZjEsIGxldmVsLnRyYW5zbWl0dGVyKSArIGRpc3QoZjIsIGxldmVsLnJlY2VpdmVyKSkgKiAwLjU7XG4gICAgY29uc3QgZFN3YXBwZWQgPSAoZGlzdChmMiwgbGV2ZWwudHJhbnNtaXR0ZXIpICsgZGlzdChmMSwgbGV2ZWwucmVjZWl2ZXIpKSAqIDAuNTtcbiAgICBnZW9tRXJyID0gTWF0aC5taW4oZERpcmVjdCwgZFN3YXBwZWQpO1xuICB9IGVsc2UgaWYgKHBhcmFtcy5raW5kID09PSAncGFyYWJvbGEnKSB7XG4gICAgY29uc3QgZkVyciA9IGRpc3QoZGVyaXZlZC5mb2NpWzBdLCBsZXZlbC5yZWNlaXZlcik7XG4gICAgY29uc3QgaW5EZWcgPSBsZXZlbC5pbmNvbWluZ0FuZ2xlRGVnID8/IDA7XG4gICAgbGV0IGFuZ0RpZmYgPSBNYXRoLmFicygoKHBhcmFtcy5hbmdsZSAtIGluRGVnICsgNTQwKSAlIDM2MCkgLSAxODApO1xuICAgIGdlb21FcnIgPSBmRXJyICsgKGFuZ0RpZmYgLyA0NSkgKiAwLjk7XG4gIH0gZWxzZSBpZiAocGFyYW1zLmtpbmQgPT09ICdoeXBlcmJvbGEnKSB7XG4gICAgY29uc3QgZkVyciA9IGxldmVsLmdyYXZpdHlBbmNob3IgPyBkaXN0KGRlcml2ZWQuZm9jaVswXSwgbGV2ZWwuZ3Jhdml0eUFuY2hvcikgOiAwO1xuICAgIGdlb21FcnIgPSBhdmdFcnIgKiAwLjY1ICsgZkVyciAqIDAuNTU7XG4gIH1cblxuICBjb25zdCBhY2N1cmFjeVBjdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEwMCwgTWF0aC5yb3VuZCgxMDAgKiBNYXRoLmV4cCgtZ2VvbUVyciAqIDAuNTIpKSkpO1xuICBjb25zdCBoaXRSYXRpbyA9IGhpdENvdW50IC8gcmF5cy5sZW5ndGg7XG4gIGNvbnN0IGFsaWduZWQgPSBoaXRSYXRpbyA+PSAwLjc4ICYmIGF2Z0VyciA8PSBsZXZlbC50b2xlcmFuY2UgKiAxLjA1ICYmIGdlb21FcnIgPD0gbGV2ZWwudG9sZXJhbmNlICogMS4xNTtcblxuICByZXR1cm4geyBhbGlnbmVkLCBhY2N1cmFjeVBjdCwgYXZnRXJyb3I6IGF2Z0VyciB9O1xufVxuIiwgImltcG9ydCB0eXBlIHsgTGV2ZWxDb25maWcgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IExFVkVMUzogTGV2ZWxDb25maWdbXSA9IFtcbiAge1xuICAgIGlkOiAxLFxuICAgIG5hbWU6ICdXaGlzcGVyaW5nIEdhbGxlcnkgSScsXG4gICAgc3VidGl0bGU6ICdBY291c3RpYyBEb21lIENhbGlicmF0aW9uJyxcbiAgICBraW5kOiAnZWxsaXBzZScsXG4gICAgZ29hbFRleHQ6ICdBbGlnbiBGb2N1cyBGXHUyMDgxIHdpdGggVHJhbnNtaXR0ZXIgVCBhbmQgRm9jdXMgRlx1MjA4MiB3aXRoIFJlY2VpdmVyIFIuJyxcbiAgICBoaW50VGV4dDogJ0ZvciBhbiBlbGxpcHNlLCBjID0gXHUyMjFBKGFcdTAwQjIgXHUyMjEyIGJcdTAwQjIpLiBNYXRjaCBjID0gMy4wIGJ5IHNldHRpbmcgYSA9IDUuMCBhbmQgYiA9IDQuMCBjZW50ZXJlZCBhdCAoMCwgMCkuJyxcbiAgICB0cmFuc21pdHRlcjogeyB4OiAtMywgeTogMCB9LFxuICAgIHJlY2VpdmVyOiB7IHg6IDMsIHk6IDAgfSxcbiAgICBpbml0aWFsUGFyYW1zOiB7XG4gICAgICBraW5kOiAnZWxsaXBzZScsXG4gICAgICBoOiAwLjYsXG4gICAgICBrOiAtMC41LFxuICAgICAgYTogNC4yLFxuICAgICAgYjogMy44LFxuICAgICAgcDogMS41LFxuICAgICAgYW5nbGU6IDAsXG4gICAgfSxcbiAgICBzb2x1dGlvblBhcmFtczoge1xuICAgICAga2luZDogJ2VsbGlwc2UnLFxuICAgICAgaDogMCxcbiAgICAgIGs6IDAsXG4gICAgICBhOiA1LjAsXG4gICAgICBiOiA0LjAsXG4gICAgICBwOiAxLjUsXG4gICAgICBhbmdsZTogMCxcbiAgICB9LFxuICAgIGRyaWZ0UmF0ZTogMC4wNTUsXG4gICAgZHJpZnREZWxheTogNS41LFxuICAgIHRvbGVyYW5jZTogMC40MixcbiAgfSxcbiAge1xuICAgIGlkOiAyLFxuICAgIG5hbWU6ICdTYXRlbGxpdGUgRGlzaCBJJyxcbiAgICBzdWJ0aXRsZTogJ1BhcmFib2xpYyBTaWduYWwgQ29sbGVjdG9yJyxcbiAgICBraW5kOiAncGFyYWJvbGEnLFxuICAgIGdvYWxUZXh0OiAnRmFjZSB0aGUgaW5jb21pbmcgYmVhbSAoMFx1MDBCMCkgYW5kIHBsYWNlIEZvY3VzIEYgb24gUmVjZWl2ZXIgUi4nLFxuICAgIGhpbnRUZXh0OiAnQSBwYXJhYm9sYSBvcGVucyB0b3dhcmQgaW5jb21pbmcgcGFyYWxsZWwgcmF5cy4gU2V0IHZlcnRleCBhdCAoXHUyMjEyMy41LCAwKSB3aXRoIHAgPSAyLjAgc28gRm9jdXMgRiA9IFYgKyAocCwgMCkgbGFuZHMgb24gKFx1MjIxMjEuNSwgMCkuJyxcbiAgICB0cmFuc21pdHRlcjogeyB4OiA3LjUsIHk6IDAgfSxcbiAgICByZWNlaXZlcjogeyB4OiAtMS41LCB5OiAwIH0sXG4gICAgaW5jb21pbmdBbmdsZURlZzogMCxcbiAgICBpbml0aWFsUGFyYW1zOiB7XG4gICAgICBraW5kOiAncGFyYWJvbGEnLFxuICAgICAgaDogLTQuNixcbiAgICAgIGs6IDEuMSxcbiAgICAgIGE6IDMsXG4gICAgICBiOiAyLFxuICAgICAgcDogMS4yLFxuICAgICAgYW5nbGU6IDE0LFxuICAgIH0sXG4gICAgc29sdXRpb25QYXJhbXM6IHtcbiAgICAgIGtpbmQ6ICdwYXJhYm9sYScsXG4gICAgICBoOiAtMy41LFxuICAgICAgazogMCxcbiAgICAgIGE6IDMsXG4gICAgICBiOiAyLFxuICAgICAgcDogMi4wLFxuICAgICAgYW5nbGU6IDAsXG4gICAgfSxcbiAgICBkcmlmdFJhdGU6IDAuMDY1LFxuICAgIGRyaWZ0RGVsYXk6IDUuMCxcbiAgICB0b2xlcmFuY2U6IDAuNDIsXG4gIH0sXG4gIHtcbiAgICBpZDogMyxcbiAgICBuYW1lOiAnU2xpbmdzaG90IENvcnJpZG9yIEknLFxuICAgIHN1YnRpdGxlOiAnSHlwZXJib2xpYyBHcmF2aXR5IEFzc2lzdCcsXG4gICAga2luZDogJ2h5cGVyYm9sYScsXG4gICAgZ29hbFRleHQ6ICdBbmNob3IgRm9jdXMgRlx1MjA4MSBvbiBHcmF2aXR5IFdlbGwgRyBhbmQgdHVuZSBlID0gYy9hIHNvIHRoZSBzbGluZ3Nob3QgaGl0cyBUYXJnZXQgUi4nLFxuICAgIGhpbnRUZXh0OiAnU2V0IGNlbnRlciAoXHUyMjEyMi4yLCAwKSwgYSA9IDEuOCwgYiA9IDEuOCAoYyBcdTIyNDggMi41NSwgZSBcdTIyNDggMS40MSkuIEZcdTIwODEgbG9ja3Mgb250byBHIGFuZCB0aGUgb3V0Z29pbmcgYXN5bXB0b3RlIG5haWxzIFRhcmdldCBSIScsXG4gICAgdHJhbnNtaXR0ZXI6IHsgeDogMi4yMywgeTogLTQuMDUgfSxcbiAgICBncmF2aXR5QW5jaG9yOiB7IHg6IDAuMzUsIHk6IDAgfSxcbiAgICByZWNlaXZlcjogeyB4OiAyLjIzLCB5OiA0LjA1IH0sXG4gICAgaW5pdGlhbFBhcmFtczoge1xuICAgICAga2luZDogJ2h5cGVyYm9sYScsXG4gICAgICBoOiAtMy4wLFxuICAgICAgazogMC43LFxuICAgICAgYTogMi4zLFxuICAgICAgYjogMS4yLFxuICAgICAgcDogMS41LFxuICAgICAgYW5nbGU6IDAsXG4gICAgfSxcbiAgICBzb2x1dGlvblBhcmFtczoge1xuICAgICAga2luZDogJ2h5cGVyYm9sYScsXG4gICAgICBoOiAtMi4yLFxuICAgICAgazogMCxcbiAgICAgIGE6IDEuOCxcbiAgICAgIGI6IDEuOCxcbiAgICAgIHA6IDEuNSxcbiAgICAgIGFuZ2xlOiAwLFxuICAgIH0sXG4gICAgZHJpZnRSYXRlOiAwLjA3LFxuICAgIGRyaWZ0RGVsYXk6IDUuMCxcbiAgICB0b2xlcmFuY2U6IDAuNSxcbiAgfSxcbiAge1xuICAgIGlkOiA0LFxuICAgIG5hbWU6ICdXaGlzcGVyaW5nIERvbWUgSUknLFxuICAgIHN1YnRpdGxlOiAnSW5jbGluZWQgT2JzZXJ2YXRvcnkgVmF1bHQnLFxuICAgIGtpbmQ6ICdlbGxpcHNlJyxcbiAgICBnb2FsVGV4dDogJ1JvdGF0ZSAmIHNoaWZ0IHRoZSBpbmNsaW5lZCBlbGxpcHNlIHNvIEZcdTIwODEgPSBUIGFuZCBGXHUyMDgyID0gUiBiZWZvcmUgZm9jaSBkcmlmdC4nLFxuICAgIGhpbnRUZXh0OiAnVGhlIG1pZHBvaW50IG9mIFQgYW5kIFIgaXMgKDAuNSwgMC4yKSBhdCBhbmdsZSAyNVx1MDBCMC4gRGlzdGFuY2UgYmV0d2VlbiBmb2NpIGlzIDJjID0gNi4wIChjID0gMy4wKSwgc28gdHVuZSBhIFx1MjI0OCA0LjgsIGIgXHUyMjQ4IDMuNzUuJyxcbiAgICB0cmFuc21pdHRlcjogeyB4OiAwLjUgLSAzICogTWF0aC5jb3MoKDI1ICogTWF0aC5QSSkgLyAxODApLCB5OiAwLjIgLSAzICogTWF0aC5zaW4oKDI1ICogTWF0aC5QSSkgLyAxODApIH0sXG4gICAgcmVjZWl2ZXI6IHsgeDogMC41ICsgMyAqIE1hdGguY29zKCgyNSAqIE1hdGguUEkpIC8gMTgwKSwgeTogMC4yICsgMyAqIE1hdGguc2luKCgyNSAqIE1hdGguUEkpIC8gMTgwKSB9LFxuICAgIGluaXRpYWxQYXJhbXM6IHtcbiAgICAgIGtpbmQ6ICdlbGxpcHNlJyxcbiAgICAgIGg6IC0wLjYsXG4gICAgICBrOiAtMC44LFxuICAgICAgYTogNC4yLFxuICAgICAgYjogMy40LFxuICAgICAgcDogMS41LFxuICAgICAgYW5nbGU6IC01LFxuICAgIH0sXG4gICAgc29sdXRpb25QYXJhbXM6IHtcbiAgICAgIGtpbmQ6ICdlbGxpcHNlJyxcbiAgICAgIGg6IDAuNSxcbiAgICAgIGs6IDAuMixcbiAgICAgIGE6IDQuOCxcbiAgICAgIGI6IDMuNzUsXG4gICAgICBwOiAxLjUsXG4gICAgICBhbmdsZTogMjUsXG4gICAgfSxcbiAgICBkcmlmdFJhdGU6IDAuMDksXG4gICAgZHJpZnREZWxheTogNC4yLFxuICAgIHRvbGVyYW5jZTogMC40NCxcbiAgfSxcbiAge1xuICAgIGlkOiA1LFxuICAgIG5hbWU6ICdEZWVwLVNwYWNlIEFycmF5IElJJyxcbiAgICBzdWJ0aXRsZTogJ0FuZ2xlZCBDb3NtaWMgUmVjZWl2ZXInLFxuICAgIGtpbmQ6ICdwYXJhYm9sYScsXG4gICAgZ29hbFRleHQ6ICdSb3RhdGUgdGhlIHBhcmFib2xpYyByZWZsZWN0b3IgdG8gMzBcdTAwQjAgYW5kIGZvY3VzIHRoZSBjb3NtaWMgYmVhbSBvbnRvIFJlY2VpdmVyIFIuJyxcbiAgICBoaW50VGV4dDogJ01hdGNoIGRpc2ggYW5nbGUgXHUwM0I4ID0gMzBcdTAwQjAgdG8gZmFjZSB0aGUgaW5jb21pbmcgcmF5cy4gUGxhY2UgdmVydGV4IGF0IChcdTIyMTIyLjgsIFx1MjIxMjEuNikgd2l0aCBwID0gMi4yIHNvIEZvY3VzIEYgaGl0cyBSLicsXG4gICAgdHJhbnNtaXR0ZXI6IHsgeDogNi41LCB5OiAzLjggfSxcbiAgICByZWNlaXZlcjoge1xuICAgICAgeDogLTIuOCArIDIuMiAqIE1hdGguY29zKCgzMCAqIE1hdGguUEkpIC8gMTgwKSxcbiAgICAgIHk6IC0xLjYgKyAyLjIgKiBNYXRoLnNpbigoMzAgKiBNYXRoLlBJKSAvIDE4MCksXG4gICAgfSxcbiAgICBpbmNvbWluZ0FuZ2xlRGVnOiAzMCxcbiAgICBpbml0aWFsUGFyYW1zOiB7XG4gICAgICBraW5kOiAncGFyYWJvbGEnLFxuICAgICAgaDogLTEuNSxcbiAgICAgIGs6IC0yLjYsXG4gICAgICBhOiAzLFxuICAgICAgYjogMixcbiAgICAgIHA6IDEuNCxcbiAgICAgIGFuZ2xlOiA4LFxuICAgIH0sXG4gICAgc29sdXRpb25QYXJhbXM6IHtcbiAgICAgIGtpbmQ6ICdwYXJhYm9sYScsXG4gICAgICBoOiAtMi44LFxuICAgICAgazogLTEuNixcbiAgICAgIGE6IDMsXG4gICAgICBiOiAyLFxuICAgICAgcDogMi4yLFxuICAgICAgYW5nbGU6IDMwLFxuICAgIH0sXG4gICAgZHJpZnRSYXRlOiAwLjEsXG4gICAgZHJpZnREZWxheTogNC4wLFxuICAgIHRvbGVyYW5jZTogMC40NCxcbiAgfSxcbiAge1xuICAgIGlkOiA2LFxuICAgIG5hbWU6ICdHcmF2aXR5IEFzc2lzdCBJSScsXG4gICAgc3VidGl0bGU6ICdIaWdoLUVjY2VudHJpY2l0eSBTbGluZ3Nob3QnLFxuICAgIGtpbmQ6ICdoeXBlcmJvbGEnLFxuICAgIGdvYWxUZXh0OiAnQ2FsaWJyYXRlIGEgdGlsdGVkIGh5cGVyYm9saWMgc2xpbmdzaG90IGFyb3VuZCBHIHRvIGRlZmxlY3QgcHJvYmVzIGludG8gVGFyZ2V0IFIuJyxcbiAgICBoaW50VGV4dDogJ1JvdGF0ZSBcdTAzQjggdG8gXHUyMjEyMTVcdTAwQjAsIGNlbnRlciBuZWFyIChcdTIyMTIyLjAsIFx1MjIxMjAuMyksIGFuZCB0dW5lIGEgPSAxLjUsIGIgPSAyLjAgKGUgPSAxLjY3KSB0byBsb2NrIEZcdTIwODEgb24gRyBhbmQgaGl0IFRhcmdldCBSLicsXG4gICAgdHJhbnNtaXR0ZXI6IHtcbiAgICAgIHg6IC0yLjAgKyAoMi44MyAqIE1hdGguY29zKCgtMTUgKiBNYXRoLlBJKSAvIDE4MCkgLSAoLTMuMjApICogTWF0aC5zaW4oKC0xNSAqIE1hdGguUEkpIC8gMTgwKSksXG4gICAgICB5OiAtMC4zICsgKDIuODMgKiBNYXRoLnNpbigoLTE1ICogTWF0aC5QSSkgLyAxODApICsgKC0zLjIwKSAqIE1hdGguY29zKCgtMTUgKiBNYXRoLlBJKSAvIDE4MCkpLFxuICAgIH0sXG4gICAgZ3Jhdml0eUFuY2hvcjoge1xuICAgICAgeDogLTIuMCArIDIuNSAqIE1hdGguY29zKCgtMTUgKiBNYXRoLlBJKSAvIDE4MCksXG4gICAgICB5OiAtMC4zICsgMi41ICogTWF0aC5zaW4oKC0xNSAqIE1hdGguUEkpIC8gMTgwKSxcbiAgICB9LFxuICAgIHJlY2VpdmVyOiB7XG4gICAgICB4OiAtMi4wICsgKDIuODMgKiBNYXRoLmNvcygoLTE1ICogTWF0aC5QSSkgLyAxODApIC0gKDMuMjApICogTWF0aC5zaW4oKC0xNSAqIE1hdGguUEkpIC8gMTgwKSksXG4gICAgICB5OiAtMC4zICsgKDIuODMgKiBNYXRoLnNpbigoLTE1ICogTWF0aC5QSSkgLyAxODApICsgKDMuMjApICogTWF0aC5jb3MoKC0xNSAqIE1hdGguUEkpIC8gMTgwKSksXG4gICAgfSxcbiAgICBpbml0aWFsUGFyYW1zOiB7XG4gICAgICBraW5kOiAnaHlwZXJib2xhJyxcbiAgICAgIGg6IC0xLjEsXG4gICAgICBrOiAtMS4wLFxuICAgICAgYTogMi4yLFxuICAgICAgYjogMS40LFxuICAgICAgcDogMS41LFxuICAgICAgYW5nbGU6IDEwLFxuICAgIH0sXG4gICAgc29sdXRpb25QYXJhbXM6IHtcbiAgICAgIGtpbmQ6ICdoeXBlcmJvbGEnLFxuICAgICAgaDogLTIuMCxcbiAgICAgIGs6IC0wLjMsXG4gICAgICBhOiAxLjUsXG4gICAgICBiOiAyLjAsXG4gICAgICBwOiAxLjUsXG4gICAgICBhbmdsZTogLTE1LFxuICAgIH0sXG4gICAgZHJpZnRSYXRlOiAwLjExLFxuICAgIGRyaWZ0RGVsYXk6IDMuOCxcbiAgICB0b2xlcmFuY2U6IDAuNSxcbiAgfSxcbl07XG4iLCAiaW1wb3J0IHsgY29tcHV0ZURlcml2ZWQsIERFRzJSQUQsIHRvV29ybGQgfSBmcm9tICcuL2Nvbmljcyc7XG5pbXBvcnQgdHlwZSB7XG4gIENvbmljUGFyYW1zLFxuICBMZXZlbENvbmZpZyxcbiAgUmF5UGF0aCxcbiAgUmVzb25hbmNlUmluZyxcbiAgU3BhcmtQYXJ0aWNsZSxcbiAgVmVjMixcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVmlld3BvcnRUcmFuc2Zvcm0ge1xuICB3aWR0aDogbnVtYmVyO1xuICBoZWlnaHQ6IG51bWJlcjtcbiAgY3g6IG51bWJlcjtcbiAgY3k6IG51bWJlcjtcbiAgc2NhbGU6IG51bWJlcjsgLy8gcGl4ZWxzIHBlciB3b3JsZCB1bml0XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgUmVuZGVyQ29udGV4dERhdGEge1xuICB0aW1lOiBudW1iZXI7XG4gIHBhcmFtczogQ29uaWNQYXJhbXM7XG4gIGxldmVsOiBMZXZlbENvbmZpZztcbiAgcmF5czogUmF5UGF0aFtdO1xuICByYXlQcm9ncmVzczogbnVtYmVyOyAvLyAwLi4xIGFuaW1hdGlvbiBwcm9ncmVzcyBvZiBhY3RpdmUgbGF1bmNoXG4gIHJheUFjdGl2ZTogYm9vbGVhbjtcbiAgcmVzb25hbmNlR2xvdzogbnVtYmVyOyAvLyAwLi4xIGVsZWN0cmljIGJsdWUgcmVzb25hbmNlIGludGVuc2l0eVxuICBkcmlmdGluZzogYm9vbGVhbjtcbiAgZHJhZ0hhbmRsZTogc3RyaW5nIHwgbnVsbDtcbiAgaG92ZXJIYW5kbGU6IHN0cmluZyB8IG51bGw7XG4gIHBhcnRpY2xlczogU3BhcmtQYXJ0aWNsZVtdO1xuICByaW5nczogUmVzb25hbmNlUmluZ1tdO1xuICBiZ0ltYWdlOiBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNvbXB1dGVWaWV3cG9ydCh3aWR0aDogbnVtYmVyLCBoZWlnaHQ6IG51bWJlcik6IFZpZXdwb3J0VHJhbnNmb3JtIHtcbiAgLy8gRml0IHdvcmxkIHggaW4gWy04LjIsIDguMl0sIHkgaW4gWy01LjYsIDUuNl0gY29tZm9ydGFibHlcbiAgY29uc3Qgc2NhbGVYID0gd2lkdGggLyAxNi40O1xuICBjb25zdCBzY2FsZVkgPSBoZWlnaHQgLyAxMS40O1xuICBjb25zdCBzY2FsZSA9IE1hdGgubWF4KDIyLCBNYXRoLm1pbihzY2FsZVgsIHNjYWxlWSkpO1xuICByZXR1cm4ge1xuICAgIHdpZHRoLFxuICAgIGhlaWdodCxcbiAgICBjeDogd2lkdGggKiAwLjUsXG4gICAgY3k6IGhlaWdodCAqIDAuNTIsXG4gICAgc2NhbGUsXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB3b3JsZFRvU2NyZWVuKHB0OiBWZWMyLCB2cDogVmlld3BvcnRUcmFuc2Zvcm0pOiBWZWMyIHtcbiAgcmV0dXJuIHtcbiAgICB4OiB2cC5jeCArIHB0LnggKiB2cC5zY2FsZSxcbiAgICB5OiB2cC5jeSAtIHB0LnkgKiB2cC5zY2FsZSxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNjcmVlblRvV29ybGQocHQ6IFZlYzIsIHZwOiBWaWV3cG9ydFRyYW5zZm9ybSk6IFZlYzIge1xuICByZXR1cm4ge1xuICAgIHg6IChwdC54IC0gdnAuY3gpIC8gdnAuc2NhbGUsXG4gICAgeTogKHZwLmN5IC0gcHQueSkgLyB2cC5zY2FsZSxcbiAgfTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBEcmFnSGFuZGxlUG9pbnQge1xuICBpZDogJ2NlbnRlcicgfCAnZm9jdXMxJyB8ICdmb2N1czInIHwgJ3ZlcnRleCc7XG4gIHdvcmxkOiBWZWMyO1xuICBzY3JlZW46IFZlYzI7XG4gIGxhYmVsOiBzdHJpbmc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRJbnRlcmFjdGl2ZUhhbmRsZXMocGFyYW1zOiBDb25pY1BhcmFtcywgdnA6IFZpZXdwb3J0VHJhbnNmb3JtKTogRHJhZ0hhbmRsZVBvaW50W10ge1xuICBjb25zdCBkZXJpdmVkID0gY29tcHV0ZURlcml2ZWQocGFyYW1zKTtcbiAgY29uc3QgaGFuZGxlczogRHJhZ0hhbmRsZVBvaW50W10gPSBbXTtcblxuICBjb25zdCBjZW50ZXJXb3JsZCA9IHsgeDogcGFyYW1zLmgsIHk6IHBhcmFtcy5rIH07XG4gIGhhbmRsZXMucHVzaCh7XG4gICAgaWQ6ICdjZW50ZXInLFxuICAgIHdvcmxkOiBjZW50ZXJXb3JsZCxcbiAgICBzY3JlZW46IHdvcmxkVG9TY3JlZW4oY2VudGVyV29ybGQsIHZwKSxcbiAgICBsYWJlbDogcGFyYW1zLmtpbmQgPT09ICdwYXJhYm9sYScgPyAnVicgOiAnQycsXG4gIH0pO1xuXG4gIGlmIChwYXJhbXMua2luZCA9PT0gJ2VsbGlwc2UnKSB7XG4gICAgaGFuZGxlcy5wdXNoKHtcbiAgICAgIGlkOiAnZm9jdXMxJyxcbiAgICAgIHdvcmxkOiBkZXJpdmVkLmZvY2lbMF0sXG4gICAgICBzY3JlZW46IHdvcmxkVG9TY3JlZW4oZGVyaXZlZC5mb2NpWzBdLCB2cCksXG4gICAgICBsYWJlbDogJ0ZcdTIwODEnLFxuICAgIH0pO1xuICAgIGhhbmRsZXMucHVzaCh7XG4gICAgICBpZDogJ2ZvY3VzMicsXG4gICAgICB3b3JsZDogZGVyaXZlZC5mb2NpWzFdLFxuICAgICAgc2NyZWVuOiB3b3JsZFRvU2NyZWVuKGRlcml2ZWQuZm9jaVsxXSwgdnApLFxuICAgICAgbGFiZWw6ICdGXHUyMDgyJyxcbiAgICB9KTtcbiAgICBjb25zdCByaW1Xb3JsZCA9IHRvV29ybGQoeyB4OiBwYXJhbXMuYSwgeTogMCB9LCBwYXJhbXMpO1xuICAgIGhhbmRsZXMucHVzaCh7XG4gICAgICBpZDogJ3ZlcnRleCcsXG4gICAgICB3b3JsZDogcmltV29ybGQsXG4gICAgICBzY3JlZW46IHdvcmxkVG9TY3JlZW4ocmltV29ybGQsIHZwKSxcbiAgICAgIGxhYmVsOiAnYScsXG4gICAgfSk7XG4gIH0gZWxzZSBpZiAocGFyYW1zLmtpbmQgPT09ICdwYXJhYm9sYScpIHtcbiAgICBoYW5kbGVzLnB1c2goe1xuICAgICAgaWQ6ICdmb2N1czEnLFxuICAgICAgd29ybGQ6IGRlcml2ZWQuZm9jaVswXSxcbiAgICAgIHNjcmVlbjogd29ybGRUb1NjcmVlbihkZXJpdmVkLmZvY2lbMF0sIHZwKSxcbiAgICAgIGxhYmVsOiAnRicsXG4gICAgfSk7XG4gIH0gZWxzZSB7XG4gICAgaGFuZGxlcy5wdXNoKHtcbiAgICAgIGlkOiAnZm9jdXMxJyxcbiAgICAgIHdvcmxkOiBkZXJpdmVkLmZvY2lbMF0sXG4gICAgICBzY3JlZW46IHdvcmxkVG9TY3JlZW4oZGVyaXZlZC5mb2NpWzBdLCB2cCksXG4gICAgICBsYWJlbDogJ0ZcdTIwODEnLFxuICAgIH0pO1xuICAgIGhhbmRsZXMucHVzaCh7XG4gICAgICBpZDogJ3ZlcnRleCcsXG4gICAgICB3b3JsZDogZGVyaXZlZC52ZXJ0aWNlc1swXSxcbiAgICAgIHNjcmVlbjogd29ybGRUb1NjcmVlbihkZXJpdmVkLnZlcnRpY2VzWzBdLCB2cCksXG4gICAgICBsYWJlbDogJ1ZcdTIwODEnLFxuICAgIH0pO1xuICB9XG5cbiAgcmV0dXJuIGhhbmRsZXM7XG59XG5cbmZ1bmN0aW9uIGRyYXdCYWNrZ3JvdW5kKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCB2cDogVmlld3BvcnRUcmFuc2Zvcm0sIGJnSW1hZ2U6IEhUTUxJbWFnZUVsZW1lbnQgfCBudWxsLCByZXNvbmFuY2VHbG93OiBudW1iZXIpOiB2b2lkIHtcbiAgLy8gQmFzZSBkZWVwIG9ic2VydmF0b3J5IG5hdnkgZ3JhZGllbnRcbiAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudCh2cC5jeCwgdnAuY3ksIHZwLnNjYWxlICogMS4yLCB2cC5jeCwgdnAuY3ksIE1hdGgubWF4KHZwLndpZHRoLCB2cC5oZWlnaHQpICogMC43OCk7XG4gIGdyYWQuYWRkQ29sb3JTdG9wKDAsIHJlc29uYW5jZUdsb3cgPiAwLjA1ID8gJyMwYTIwM2UnIDogJyMwODE1MjgnKTtcbiAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJyMwNDA5MTInKTtcbiAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gIGN0eC5maWxsUmVjdCgwLCAwLCB2cC53aWR0aCwgdnAuaGVpZ2h0KTtcblxuICAvLyBTdWJ0bGUgZ2VuZXJhdGVkIG9ic2VydmF0b3J5IGJsdWVwcmludCB0ZXh0dXJlXG4gIGlmIChiZ0ltYWdlICYmIGJnSW1hZ2UuY29tcGxldGUgJiYgYmdJbWFnZS5uYXR1cmFsV2lkdGggPiAwKSB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZ2xvYmFsQWxwaGEgPSAwLjI4ICsgcmVzb25hbmNlR2xvdyAqIDAuMTtcbiAgICBjb25zdCBpbWdBc3BlY3QgPSBiZ0ltYWdlLm5hdHVyYWxXaWR0aCAvIGJnSW1hZ2UubmF0dXJhbEhlaWdodDtcbiAgICBjb25zdCB2cEFzcGVjdCA9IHZwLndpZHRoIC8gdnAuaGVpZ2h0O1xuICAgIGxldCBkcmF3VyA9IHZwLndpZHRoO1xuICAgIGxldCBkcmF3SCA9IHZwLmhlaWdodDtcbiAgICBsZXQgb3ggPSAwO1xuICAgIGxldCBveSA9IDA7XG4gICAgaWYgKHZwQXNwZWN0ID4gaW1nQXNwZWN0KSB7XG4gICAgICBkcmF3SCA9IHZwLndpZHRoIC8gaW1nQXNwZWN0O1xuICAgICAgb3kgPSAodnAuaGVpZ2h0IC0gZHJhd0gpICogMC41O1xuICAgIH0gZWxzZSB7XG4gICAgICBkcmF3VyA9IHZwLmhlaWdodCAqIGltZ0FzcGVjdDtcbiAgICAgIG94ID0gKHZwLndpZHRoIC0gZHJhd1cpICogMC41O1xuICAgIH1cbiAgICBjdHguZHJhd0ltYWdlKGJnSW1hZ2UsIG94LCBveSwgZHJhd1csIGRyYXdIKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgLy8gRWxlY3RyaWMgYmx1ZSBhbWJpZW50IGJsb29tIHdoZW4gcmVzb25hbmNlIGlzIGFjdGl2ZVxuICBpZiAocmVzb25hbmNlR2xvdyA+IDAuMDEpIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGNvbnN0IHJlc0dyYWQgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQodnAuY3gsIHZwLmN5LCAyMCwgdnAuY3gsIHZwLmN5LCBNYXRoLm1heCh2cC53aWR0aCwgdnAuaGVpZ2h0KSAqIDAuNjUpO1xuICAgIHJlc0dyYWQuYWRkQ29sb3JTdG9wKDAsIGByZ2JhKDAsIDIyOSwgMjU1LCAkezAuMiAqIHJlc29uYW5jZUdsb3d9KWApO1xuICAgIHJlc0dyYWQuYWRkQ29sb3JTdG9wKDAuNTUsIGByZ2JhKDE0LCAxNjUsIDIzMywgJHswLjA5ICogcmVzb25hbmNlR2xvd30pYCk7XG4gICAgcmVzR3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMCwgMCwgMCwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gcmVzR3JhZDtcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdnAud2lkdGgsIHZwLmhlaWdodCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxufVxuXG5mdW5jdGlvbiBkcmF3R3JpZChjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgdnA6IFZpZXdwb3J0VHJhbnNmb3JtKTogdm9pZCB7XG4gIGNvbnN0IG1pblggPSBNYXRoLmZsb29yKC12cC5jeCAvIHZwLnNjYWxlKSAtIDE7XG4gIGNvbnN0IG1heFggPSBNYXRoLmNlaWwoKHZwLndpZHRoIC0gdnAuY3gpIC8gdnAuc2NhbGUpICsgMTtcbiAgY29uc3QgbWluWSA9IE1hdGguZmxvb3IoLSh2cC5oZWlnaHQgLSB2cC5jeSkgLyB2cC5zY2FsZSkgLSAxO1xuICBjb25zdCBtYXhZID0gTWF0aC5jZWlsKHZwLmN5IC8gdnAuc2NhbGUpICsgMTtcblxuICBjdHguc2F2ZSgpO1xuXG4gIC8vIE1pbm9yIGhhbGYtdW5pdCBibHVlcHJpbnQgbGluZXNcbiAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjA2KSc7XG4gIGN0eC5saW5lV2lkdGggPSAxO1xuICBjdHguYmVnaW5QYXRoKCk7XG4gIGZvciAobGV0IHggPSBtaW5YOyB4IDw9IG1heFg7IHggKz0gMC41KSB7XG4gICAgaWYgKE1hdGguYWJzKHggLSBNYXRoLnJvdW5kKHgpKSA8IDAuMDEpIGNvbnRpbnVlO1xuICAgIGNvbnN0IHN4ID0gdnAuY3ggKyB4ICogdnAuc2NhbGU7XG4gICAgY3R4Lm1vdmVUbyhzeCwgMCk7XG4gICAgY3R4LmxpbmVUbyhzeCwgdnAuaGVpZ2h0KTtcbiAgfVxuICBmb3IgKGxldCB5ID0gbWluWTsgeSA8PSBtYXhZOyB5ICs9IDAuNSkge1xuICAgIGlmIChNYXRoLmFicyh5IC0gTWF0aC5yb3VuZCh5KSkgPCAwLjAxKSBjb250aW51ZTtcbiAgICBjb25zdCBzeSA9IHZwLmN5IC0geSAqIHZwLnNjYWxlO1xuICAgIGN0eC5tb3ZlVG8oMCwgc3kpO1xuICAgIGN0eC5saW5lVG8odnAud2lkdGgsIHN5KTtcbiAgfVxuICBjdHguc3Ryb2tlKCk7XG5cbiAgLy8gTWFqb3IgMS11bml0IGdyaWQgbGluZXNcbiAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjE0KSc7XG4gIGN0eC5saW5lV2lkdGggPSAxO1xuICBjdHguYmVnaW5QYXRoKCk7XG4gIGZvciAobGV0IHggPSBtaW5YOyB4IDw9IG1heFg7IHgrKykge1xuICAgIGlmICh4ID09PSAwKSBjb250aW51ZTtcbiAgICBjb25zdCBzeCA9IHZwLmN4ICsgeCAqIHZwLnNjYWxlO1xuICAgIGN0eC5tb3ZlVG8oc3gsIDApO1xuICAgIGN0eC5saW5lVG8oc3gsIHZwLmhlaWdodCk7XG4gIH1cbiAgZm9yIChsZXQgeSA9IG1pblk7IHkgPD0gbWF4WTsgeSsrKSB7XG4gICAgaWYgKHkgPT09IDApIGNvbnRpbnVlO1xuICAgIGNvbnN0IHN5ID0gdnAuY3kgLSB5ICogdnAuc2NhbGU7XG4gICAgY3R4Lm1vdmVUbygwLCBzeSk7XG4gICAgY3R4LmxpbmVUbyh2cC53aWR0aCwgc3kpO1xuICB9XG4gIGN0eC5zdHJva2UoKTtcblxuICAvLyBQcmluY2lwYWwgYXhlcyAoeD0wLCB5PTApXG4gIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDEyNSwgMjExLCAyNTIsIDAuMzQpJztcbiAgY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgY3R4LmJlZ2luUGF0aCgpO1xuICBjdHgubW92ZVRvKDAsIHZwLmN5KTtcbiAgY3R4LmxpbmVUbyh2cC53aWR0aCwgdnAuY3kpO1xuICBjdHgubW92ZVRvKHZwLmN4LCAwKTtcbiAgY3R4LmxpbmVUbyh2cC5jeCwgdnAuaGVpZ2h0KTtcbiAgY3R4LnN0cm9rZSgpO1xuXG4gIC8vIEF4aXMgdGljayBsYWJlbHNcbiAgY3R4LmZvbnQgPSAnMTBweCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJztcbiAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE0MCwgMTc4LCAyMDcsIDAuNjUpJztcbiAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gIGZvciAobGV0IHggPSBtaW5YOyB4IDw9IG1heFg7IHggKz0gMikge1xuICAgIGlmICh4ID09PSAwKSBjb250aW51ZTtcbiAgICBjb25zdCBzeCA9IHZwLmN4ICsgeCAqIHZwLnNjYWxlO1xuICAgIGlmIChzeCA+IDMwICYmIHN4IDwgdnAud2lkdGggLSAyMCkge1xuICAgICAgY3R4LmZpbGxUZXh0KFN0cmluZyh4KSwgc3gsIHZwLmN5ICsgNSk7XG4gICAgfVxuICB9XG4gIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gIGZvciAobGV0IHkgPSBtaW5ZOyB5IDw9IG1heFk7IHkgKz0gMikge1xuICAgIGlmICh5ID09PSAwKSBjb250aW51ZTtcbiAgICBjb25zdCBzeSA9IHZwLmN5IC0geSAqIHZwLnNjYWxlO1xuICAgIGlmIChzeSA+IDYwICYmIHN5IDwgdnAuaGVpZ2h0IC0gNDApIHtcbiAgICAgIGN0eC5maWxsVGV4dChTdHJpbmcoeSksIHZwLmN4IC0gNiwgc3kpO1xuICAgIH1cbiAgfVxuXG4gIGN0eC5yZXN0b3JlKCk7XG59XG5cbmZ1bmN0aW9uIGRyYXdJbmNvbWluZ0JlYW1JbmRpY2F0b3JzKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCB2cDogVmlld3BvcnRUcmFuc2Zvcm0sIGxldmVsOiBMZXZlbENvbmZpZywgdGltZTogbnVtYmVyKTogdm9pZCB7XG4gIGlmIChsZXZlbC5raW5kICE9PSAncGFyYWJvbGEnKSByZXR1cm47XG4gIGNvbnN0IGluRGVnID0gbGV2ZWwuaW5jb21pbmdBbmdsZURlZyA/PyAwO1xuICBjb25zdCBpblJhZCA9IGluRGVnICogREVHMlJBRDtcbiAgY29uc3QgZGlyID0geyB4OiAtTWF0aC5jb3MoaW5SYWQpLCB5OiAtTWF0aC5zaW4oaW5SYWQpIH07XG4gIGNvbnN0IHBlcnAgPSB7IHg6IC1NYXRoLnNpbihpblJhZCksIHk6IE1hdGguY29zKGluUmFkKSB9O1xuICBjb25zdCBvcmlnaW5DZW50ZXIgPSB7XG4gICAgeDogbGV2ZWwucmVjZWl2ZXIueCArIE1hdGguY29zKGluUmFkKSAqIDcuMixcbiAgICB5OiBsZXZlbC5yZWNlaXZlci55ICsgTWF0aC5zaW4oaW5SYWQpICogNy4yLFxuICB9O1xuXG4gIGN0eC5zYXZlKCk7XG4gIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDU2LCAxODksIDI0OCwgMC4zMiknO1xuICBjdHgubGluZVdpZHRoID0gMS4yNTtcbiAgY3R4LnNldExpbmVEYXNoKFs1LCA2XSk7XG4gIGNvbnN0IHB1bHNlID0gKHRpbWUgKiAxLjQpICUgMTtcblxuICBmb3IgKGNvbnN0IG9mZiBvZiBbLTIuNCwgLTEuMiwgMCwgMS4yLCAyLjRdKSB7XG4gICAgY29uc3QgcDAgPSB3b3JsZFRvU2NyZWVuKFxuICAgICAgeyB4OiBvcmlnaW5DZW50ZXIueCArIHBlcnAueCAqIG9mZiwgeTogb3JpZ2luQ2VudGVyLnkgKyBwZXJwLnkgKiBvZmYgfSxcbiAgICAgIHZwLFxuICAgICk7XG4gICAgY29uc3QgcDEgPSB3b3JsZFRvU2NyZWVuKFxuICAgICAgeyB4OiBvcmlnaW5DZW50ZXIueCArIHBlcnAueCAqIG9mZiArIGRpci54ICogMi4yLCB5OiBvcmlnaW5DZW50ZXIueSArIHBlcnAueSAqIG9mZiArIGRpci55ICogMi4yIH0sXG4gICAgICB2cCxcbiAgICApO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHAwLngsIHAwLnkpO1xuICAgIGN0eC5saW5lVG8ocDEueCwgcDEueSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQW5pbWF0ZWQgY2hldnJvbiBhbG9uZyBpbmNvbWluZyBkaXJlY3Rpb25cbiAgICBjb25zdCBweCA9IHAwLnggKyAocDEueCAtIHAwLngpICogcHVsc2U7XG4gICAgY29uc3QgcHkgPSBwMC55ICsgKHAxLnkgLSBwMC55KSAqIHB1bHNlO1xuICAgIGNvbnN0IGFuZyA9IE1hdGguYXRhbjIocDEueSAtIHAwLnksIHAxLnggLSBwMC54KTtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG4gICAgY3R4LnRyYW5zbGF0ZShweCwgcHkpO1xuICAgIGN0eC5yb3RhdGUoYW5nKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgwLCAyMjksIDI1NSwgMC42NSknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKC02LCAtNCk7XG4gICAgY3R4LmxpbmVUbygwLCAwKTtcbiAgICBjdHgubGluZVRvKC02LCA0KTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuICBjdHgucmVzdG9yZSgpO1xufVxuXG5mdW5jdGlvbiBkcmF3Q29uaWNDdXJ2ZShcbiAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gIHZwOiBWaWV3cG9ydFRyYW5zZm9ybSxcbiAgcGFyYW1zOiBDb25pY1BhcmFtcyxcbiAgcmVzb25hbmNlR2xvdzogbnVtYmVyLFxuKTogdm9pZCB7XG4gIGNvbnN0IGRlcml2ZWQgPSBjb21wdXRlRGVyaXZlZChwYXJhbXMpO1xuXG4gIGN0eC5zYXZlKCk7XG5cbiAgLy8gSGVscGVyIGdlb21ldHJpYyBsaW5lcyAoZGlyZWN0cml4IC8gYXN5bXB0b3RlcyAvIGF4ZXMpXG4gIGlmIChwYXJhbXMua2luZCA9PT0gJ3BhcmFib2xhJyAmJiBkZXJpdmVkLmRpcmVjdHJpeFggIT09IHVuZGVmaW5lZCkge1xuICAgIGNvbnN0IGQxID0gd29ybGRUb1NjcmVlbih0b1dvcmxkKHsgeDogZGVyaXZlZC5kaXJlY3RyaXhYLCB5OiAtNi41IH0sIHBhcmFtcyksIHZwKTtcbiAgICBjb25zdCBkMiA9IHdvcmxkVG9TY3JlZW4odG9Xb3JsZCh7IHg6IGRlcml2ZWQuZGlyZWN0cml4WCwgeTogNi41IH0sIHBhcmFtcyksIHZwKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNTEsIDE5MSwgMzYsIDAuMzQpJztcbiAgICBjdHgubGluZVdpZHRoID0gMS4yO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbNiwgNl0pO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGQxLngsIGQxLnkpO1xuICAgIGN0eC5saW5lVG8oZDIueCwgZDIueSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG5cbiAgICBjb25zdCBsYWJlbFB0ID0gd29ybGRUb1NjcmVlbih0b1dvcmxkKHsgeDogZGVyaXZlZC5kaXJlY3RyaXhYIC0gMC4zNSwgeTogMy42IH0sIHBhcmFtcyksIHZwKTtcbiAgICBjdHguZm9udCA9ICcxMHB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTEsIDE5MSwgMzYsIDAuNzIpJztcbiAgICBjdHguZmlsbFRleHQoJ0RJUkVDVFJJWCcsIGxhYmVsUHQueCwgbGFiZWxQdC55KTtcbiAgfVxuXG4gIGlmIChwYXJhbXMua2luZCA9PT0gJ2h5cGVyYm9sYScpIHtcbiAgICBjb25zdCBzbG9wZSA9IHBhcmFtcy5iIC8gTWF0aC5tYXgoMC4xLCBwYXJhbXMuYSk7XG4gICAgY29uc3Qgc3BhbiA9IDguNTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjMyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuMTtcbiAgICBjdHguc2V0TGluZURhc2goWzYsIDZdKTtcbiAgICBmb3IgKGNvbnN0IHNnbiBvZiBbLTEsIDFdKSB7XG4gICAgICBjb25zdCBwMSA9IHdvcmxkVG9TY3JlZW4odG9Xb3JsZCh7IHg6IC1zcGFuLCB5OiAtc2duICogc2xvcGUgKiBzcGFuIH0sIHBhcmFtcyksIHZwKTtcbiAgICAgIGNvbnN0IHAyID0gd29ybGRUb1NjcmVlbih0b1dvcmxkKHsgeDogc3BhbiwgeTogc2duICogc2xvcGUgKiBzcGFuIH0sIHBhcmFtcyksIHZwKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocDEueCwgcDEueSk7XG4gICAgICBjdHgubGluZVRvKHAyLngsIHAyLnkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgICBjdHguc2V0TGluZURhc2goW10pO1xuICB9XG5cbiAgLy8gQnVpbGQgY3VydmUgcGF0aCBwb2ludHNcbiAgY29uc3Qgc3Ryb2tlUGF0aCA9IChwdHM6IFZlYzJbXSwgZGltID0gZmFsc2UpID0+IHtcbiAgICBpZiAocHRzLmxlbmd0aCA8IDIpIHJldHVybjtcbiAgICAvLyBPdXRlciBlbGVjdHJpYyBnbG93IHBhc3NcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgcHRzLmZvckVhY2goKHAsIGlkeCkgPT4ge1xuICAgICAgaWYgKGlkeCA9PT0gMCkgY3R4Lm1vdmVUbyhwLngsIHAueSk7XG4gICAgICBlbHNlIGN0eC5saW5lVG8ocC54LCBwLnkpO1xuICAgIH0pO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGRpbVxuICAgICAgPyAncmdiYSg1NiwgMTg5LCAyNDgsIDAuMTYpJ1xuICAgICAgOiByZXNvbmFuY2VHbG93ID4gMC4xXG4gICAgICAgID8gYHJnYmEoMCwgMjI5LCAyNTUsICR7MC40MiArIHJlc29uYW5jZUdsb3cgKiAwLjQ1fSlgXG4gICAgICAgIDogJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjM0KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IGRpbSA/IDMgOiA3ICsgcmVzb25hbmNlR2xvdyAqIDY7XG4gICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuICAgIGN0eC5saW5lSm9pbiA9ICdyb3VuZCc7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQ3Jpc3AgbHVtaW5vdXMgY29yZVxuICAgIGN0eC5zdHJva2VTdHlsZSA9IGRpbVxuICAgICAgPyAncmdiYSgxMjUsIDIxMSwgMjUyLCAwLjM2KSdcbiAgICAgIDogcmVzb25hbmNlR2xvdyA+IDAuMVxuICAgICAgICA/ICcjZTBmYWZmJ1xuICAgICAgICA6ICcjYTVmM2ZjJztcbiAgICBjdHgubGluZVdpZHRoID0gZGltID8gMS4yIDogMi4zICsgcmVzb25hbmNlR2xvdyAqIDAuOTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gIH07XG5cbiAgaWYgKHBhcmFtcy5raW5kID09PSAnZWxsaXBzZScpIHtcbiAgICBjb25zdCBwdHM6IFZlYzJbXSA9IFtdO1xuICAgIGNvbnN0IHNlZ3MgPSAxMjg7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPD0gc2VnczsgaSsrKSB7XG4gICAgICBjb25zdCB0ID0gKGkgLyBzZWdzKSAqIE1hdGguUEkgKiAyO1xuICAgICAgY29uc3QgdyA9IHRvV29ybGQoeyB4OiBwYXJhbXMuYSAqIE1hdGguY29zKHQpLCB5OiBwYXJhbXMuYiAqIE1hdGguc2luKHQpIH0sIHBhcmFtcyk7XG4gICAgICBwdHMucHVzaCh3b3JsZFRvU2NyZWVuKHcsIHZwKSk7XG4gICAgfVxuICAgIHN0cm9rZVBhdGgocHRzKTtcblxuICAgIC8vIFN1YnRsZSBtYWpvci9taW5vciBheGVzXG4gICAgY29uc3QgbTEgPSB3b3JsZFRvU2NyZWVuKHRvV29ybGQoeyB4OiAtcGFyYW1zLmEsIHk6IDAgfSwgcGFyYW1zKSwgdnApO1xuICAgIGNvbnN0IG0yID0gd29ybGRUb1NjcmVlbih0b1dvcmxkKHsgeDogcGFyYW1zLmEsIHk6IDAgfSwgcGFyYW1zKSwgdnApO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDU2LCAxODksIDI0OCwgMC4yKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LnNldExpbmVEYXNoKFs0LCA0XSk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8obTEueCwgbTEueSk7XG4gICAgY3R4LmxpbmVUbyhtMi54LCBtMi55KTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFtdKTtcbiAgfSBlbHNlIGlmIChwYXJhbXMua2luZCA9PT0gJ3BhcmFib2xhJykge1xuICAgIGNvbnN0IHB0czogVmVjMltdID0gW107XG4gICAgY29uc3QgbWF4WSA9IDQuNjtcbiAgICBjb25zdCBzZWdzID0gODA7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPD0gc2VnczsgaSsrKSB7XG4gICAgICBjb25zdCB5ID0gLW1heFkgKyAoaSAvIHNlZ3MpICogKDIgKiBtYXhZKTtcbiAgICAgIGNvbnN0IHggPSAoeSAqIHkpIC8gKDQgKiBwYXJhbXMucCk7XG4gICAgICBwdHMucHVzaCh3b3JsZFRvU2NyZWVuKHRvV29ybGQoeyB4LCB5IH0sIHBhcmFtcyksIHZwKSk7XG4gICAgfVxuICAgIHN0cm9rZVBhdGgocHRzKTtcblxuICAgIC8vIEF4aXMgb2Ygc3ltbWV0cnlcbiAgICBjb25zdCBheDEgPSB3b3JsZFRvU2NyZWVuKHRvV29ybGQoeyB4OiAtcGFyYW1zLnAsIHk6IDAgfSwgcGFyYW1zKSwgdnApO1xuICAgIGNvbnN0IGF4MiA9IHdvcmxkVG9TY3JlZW4odG9Xb3JsZCh7IHg6IHBhcmFtcy5wICsgNC41LCB5OiAwIH0sIHBhcmFtcyksIHZwKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSg1NiwgMTg5LCAyNDgsIDAuMjIpJztcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBjdHguc2V0TGluZURhc2goWzQsIDVdKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhheDEueCwgYXgxLnkpO1xuICAgIGN0eC5saW5lVG8oYXgyLngsIGF4Mi55KTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFtdKTtcbiAgfSBlbHNlIHtcbiAgICAvLyBBY3RpdmUgcmlnaHQgYnJhbmNoIChhcm91bmQgRjEpXG4gICAgY29uc3QgcmlnaHRQdHM6IFZlYzJbXSA9IFtdO1xuICAgIGNvbnN0IGxlZnRQdHM6IFZlYzJbXSA9IFtdO1xuICAgIGNvbnN0IHRNYXggPSAxLjk1O1xuICAgIGNvbnN0IHNlZ3MgPSA2NDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8PSBzZWdzOyBpKyspIHtcbiAgICAgIGNvbnN0IHQgPSAtdE1heCArIChpIC8gc2VncykgKiAoMiAqIHRNYXgpO1xuICAgICAgcmlnaHRQdHMucHVzaCh3b3JsZFRvU2NyZWVuKHRvV29ybGQoeyB4OiBwYXJhbXMuYSAqIE1hdGguY29zaCh0KSwgeTogcGFyYW1zLmIgKiBNYXRoLnNpbmgodCkgfSwgcGFyYW1zKSwgdnApKTtcbiAgICAgIGxlZnRQdHMucHVzaCh3b3JsZFRvU2NyZWVuKHRvV29ybGQoeyB4OiAtcGFyYW1zLmEgKiBNYXRoLmNvc2godCksIHk6IHBhcmFtcy5iICogTWF0aC5zaW5oKHQpIH0sIHBhcmFtcyksIHZwKSk7XG4gICAgfVxuICAgIHN0cm9rZVBhdGgobGVmdFB0cywgdHJ1ZSk7XG4gICAgc3Ryb2tlUGF0aChyaWdodFB0cywgZmFsc2UpO1xuICB9XG5cbiAgY3R4LnJlc3RvcmUoKTtcbn1cblxuZnVuY3Rpb24gZHJhd05vZGVzQW5kVGFyZ2V0cyhcbiAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gIHZwOiBWaWV3cG9ydFRyYW5zZm9ybSxcbiAgZGF0YTogUmVuZGVyQ29udGV4dERhdGEsXG4pOiB2b2lkIHtcbiAgY29uc3QgeyBsZXZlbCwgdGltZSwgcmVzb25hbmNlR2xvdyB9ID0gZGF0YTtcbiAgY29uc3QgcHVsc2UgPSAwLjUgKyAwLjUgKiBNYXRoLnNpbih0aW1lICogNC4yKTtcblxuICBjb25zdCBkcmF3QmVhY29uID0gKFxuICAgIHdvcmxkOiBWZWMyLFxuICAgIGNvbG9yOiBzdHJpbmcsXG4gICAgbGFiZWw6IHN0cmluZyxcbiAgICBzdWJsYWJlbDogc3RyaW5nLFxuICAgIGlzVGFyZ2V0OiBib29sZWFuLFxuICApID0+IHtcbiAgICBjb25zdCBzID0gd29ybGRUb1NjcmVlbih3b3JsZCwgdnApO1xuICAgIGN0eC5zYXZlKCk7XG5cbiAgICAvLyBPdXRlciB0YXJnZXQgdG9sZXJhbmNlIHJpbmdcbiAgICBjb25zdCByaW5nUiA9IGlzVGFyZ2V0ID8gbGV2ZWwudG9sZXJhbmNlICogdnAuc2NhbGUgOiAxOCArIHB1bHNlICogNDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhzLngsIHMueSwgcmluZ1IsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc1RhcmdldFxuICAgICAgPyByZXNvbmFuY2VHbG93ID4gMC4xNVxuICAgICAgICA/IGByZ2JhKDAsIDIyOSwgMjU1LCAkezAuNyArIHJlc29uYW5jZUdsb3cgKiAwLjN9KWBcbiAgICAgICAgOiAncmdiYSg1MiwgMjExLCAxNTMsIDAuNDIpJ1xuICAgICAgOiAncmdiYSgyNTEsIDE5MSwgMzYsIDAuMzYpJztcbiAgICBjdHgubGluZVdpZHRoID0gaXNUYXJnZXQgPyAxLjUgOiAxLjI7XG4gICAgY3R4LnNldExpbmVEYXNoKGlzVGFyZ2V0ID8gWzQsIDRdIDogW10pO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguc2V0TGluZURhc2goW10pO1xuXG4gICAgLy8gR2xvdyBoYWxvXG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChzLngsIHMueSwgMiwgcy54LCBzLnksIDI0KTtcbiAgICBnLmFkZENvbG9yU3RvcCgwLCBjb2xvcik7XG4gICAgZy5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMCwwLDAsMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhzLngsIHMueSwgMjQsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gQ29yZSBjcm9zc2hhaXIgZGlhbW9uZC9jaXJjbGVcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2ZmZmZmZic7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGNvbG9yO1xuICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHMueCwgcy55LCA2LjUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIENyaXNwIHRleHQgYmFkZ2VcbiAgICBjdHguZm9udCA9ICc3MDAgMTFweCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjZWFmNmZmJztcbiAgICBjdHguZmlsbFRleHQobGFiZWwsIHMueCwgcy55IC0gMTYpO1xuICAgIGlmIChzdWJsYWJlbCkge1xuICAgICAgY3R4LmZvbnQgPSAnOS41cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTgwLCAyMTgsIDI0NSwgMC44NSknO1xuICAgICAgY3R4LmZpbGxUZXh0KHN1YmxhYmVsLCBzLngsIHMueSArIDIyKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9O1xuXG4gIGlmIChsZXZlbC5raW5kICE9PSAncGFyYWJvbGEnKSB7XG4gICAgZHJhd0JlYWNvbihcbiAgICAgIGxldmVsLnRyYW5zbWl0dGVyLFxuICAgICAgJyNmYmJmMjQnLFxuICAgICAgJ1QnLFxuICAgICAgbGV2ZWwua2luZCA9PT0gJ2h5cGVyYm9sYScgPyAnUFJPQkUgTEFVTkNIJyA6ICdUUkFOU01JVFRFUicsXG4gICAgICBmYWxzZSxcbiAgICApO1xuICB9XG5cbiAgaWYgKGxldmVsLmdyYXZpdHlBbmNob3IpIHtcbiAgICBjb25zdCBzID0gd29ybGRUb1NjcmVlbihsZXZlbC5ncmF2aXR5QW5jaG9yLCB2cCk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICAvLyBTdHlsaXplZCBvYnNlcnZhdG9yeSBwbGFuZXQgLyBncmF2aXR5IHdlbGwgcmluZ1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE5MiwgMTMyLCAyNTIsIDAuNjUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMS44O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZShzLngsIHMueSwgMjIsIDksIC0wLjMyLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgZHJhd0JlYWNvbihsZXZlbC5ncmF2aXR5QW5jaG9yLCAnI2E4NTVmNycsICdHJywgJ0dSQVZJVFkgV0VMTCcsIHRydWUpO1xuICB9XG5cbiAgZHJhd0JlYWNvbihcbiAgICBsZXZlbC5yZWNlaXZlcixcbiAgICByZXNvbmFuY2VHbG93ID4gMC4xNSA/ICcjMDBlNWZmJyA6ICcjMzRkMzk5JyxcbiAgICAnUicsXG4gICAgJ1JFQ0VJVkVSJyxcbiAgICB0cnVlLFxuICApO1xufVxuXG5mdW5jdGlvbiBkcmF3SGFuZGxlcyhcbiAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gIHZwOiBWaWV3cG9ydFRyYW5zZm9ybSxcbiAgZGF0YTogUmVuZGVyQ29udGV4dERhdGEsXG4pOiB2b2lkIHtcbiAgY29uc3QgaGFuZGxlcyA9IGdldEludGVyYWN0aXZlSGFuZGxlcyhkYXRhLnBhcmFtcywgdnApO1xuICBjb25zdCBwdWxzZSA9IDAuNSArIDAuNSAqIE1hdGguc2luKGRhdGEudGltZSAqIDUuMik7XG5cbiAgZm9yIChjb25zdCBoIG9mIGhhbmRsZXMpIHtcbiAgICBjb25zdCBpc0FjdGl2ZSA9IGRhdGEuZHJhZ0hhbmRsZSA9PT0gaC5pZCB8fCBkYXRhLmhvdmVySGFuZGxlID09PSBoLmlkO1xuICAgIGNvbnN0IGlzRm9jdXMgPSBoLmlkID09PSAnZm9jdXMxJyB8fCBoLmlkID09PSAnZm9jdXMyJztcbiAgICBjdHguc2F2ZSgpO1xuXG4gICAgLy8gRHJpZnQgd2FybmluZyBoYWxvIG9uIGZvY2lcbiAgICBpZiAoaXNGb2N1cyAmJiBkYXRhLmRyaWZ0aW5nKSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGguc2NyZWVuLngsIGguc2NyZWVuLnksIDE0ICsgcHVsc2UgKiA2LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgyNTEsIDE5MSwgMzYsICR7MC40ICsgcHVsc2UgKiAwLjR9KWA7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS42O1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIEhhbmRsZSBvdXRlciByaW5nXG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoaC5zY3JlZW4ueCwgaC5zY3JlZW4ueSwgaXNBY3RpdmUgPyAxMyA6IDEwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGlzRm9jdXNcbiAgICAgID8gJ3JnYmEoMCwgMjI5LCAyNTUsIDAuMjIpJ1xuICAgICAgOiAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjE4KSc7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc0FjdGl2ZSA/ICcjZmZmZmZmJyA6IGlzRm9jdXMgPyAnIzAwZTVmZicgOiAnIzk0YTNiOCc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IGlzQWN0aXZlID8gMi40IDogMS42O1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIElubmVyIGRvdFxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKGguc2NyZWVuLngsIGguc2NyZWVuLnksIGlzRm9jdXMgPyA0IDogMywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBpc0ZvY3VzID8gJyNlMGZhZmYnIDogJyNjYmQ1ZTEnO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBMYWJlbFxuICAgIGN0eC5mb250ID0gJzExcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGlzRm9jdXMgPyAnIzdkZDNmYycgOiAnI2NiZDVlMSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICBjdHguZmlsbFRleHQoaC5sYWJlbCwgaC5zY3JlZW4ueCArIDEzLCBoLnNjcmVlbi55IC0gOCk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG59XG5cbmZ1bmN0aW9uIGRyYXdSYXlzKFxuICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgdnA6IFZpZXdwb3J0VHJhbnNmb3JtLFxuICBkYXRhOiBSZW5kZXJDb250ZXh0RGF0YSxcbik6IHZvaWQge1xuICBpZiAoIWRhdGEucmF5QWN0aXZlIHx8IGRhdGEucmF5cy5sZW5ndGggPT09IDApIHJldHVybjtcblxuICBjdHguc2F2ZSgpO1xuICBmb3IgKGNvbnN0IHJheSBvZiBkYXRhLnJheXMpIHtcbiAgICBjb25zdCBzY3JlZW5QdHMgPSByYXkucG9pbnRzLm1hcCgocCkgPT4gd29ybGRUb1NjcmVlbihwLCB2cCkpO1xuICAgIGlmIChzY3JlZW5QdHMubGVuZ3RoIDwgMikgY29udGludWU7XG5cbiAgICAvLyBDb21wdXRlIHRvdGFsIHBvbHlsaW5lIGxlbmd0aFxuICAgIGNvbnN0IHNlZ0xlbnM6IG51bWJlcltdID0gW107XG4gICAgbGV0IHRvdGFsTGVuID0gMDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHNjcmVlblB0cy5sZW5ndGggLSAxOyBpKyspIHtcbiAgICAgIGNvbnN0IGwgPSBNYXRoLmh5cG90KHNjcmVlblB0c1tpICsgMV0ueCAtIHNjcmVlblB0c1tpXS54LCBzY3JlZW5QdHNbaSArIDFdLnkgLSBzY3JlZW5QdHNbaV0ueSk7XG4gICAgICBzZWdMZW5zLnB1c2gobCk7XG4gICAgICB0b3RhbExlbiArPSBsO1xuICAgIH1cblxuICAgIGNvbnN0IGRyYXdMZW4gPSB0b3RhbExlbiAqIE1hdGgubWluKDEsIGRhdGEucmF5UHJvZ3Jlc3MpO1xuICAgIGxldCByZW0gPSBkcmF3TGVuO1xuICAgIGNvbnN0IGNsaXBwZWQ6IFZlYzJbXSA9IFtzY3JlZW5QdHNbMF1dO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc2VnTGVucy5sZW5ndGg7IGkrKykge1xuICAgICAgaWYgKHJlbSA8PSAwKSBicmVhaztcbiAgICAgIGlmIChyZW0gPj0gc2VnTGVuc1tpXSkge1xuICAgICAgICBjbGlwcGVkLnB1c2goc2NyZWVuUHRzW2kgKyAxXSk7XG4gICAgICAgIHJlbSAtPSBzZWdMZW5zW2ldO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgZiA9IHJlbSAvIE1hdGgubWF4KDFlLTUsIHNlZ0xlbnNbaV0pO1xuICAgICAgICBjbGlwcGVkLnB1c2goe1xuICAgICAgICAgIHg6IHNjcmVlblB0c1tpXS54ICsgKHNjcmVlblB0c1tpICsgMV0ueCAtIHNjcmVlblB0c1tpXS54KSAqIGYsXG4gICAgICAgICAgeTogc2NyZWVuUHRzW2ldLnkgKyAoc2NyZWVuUHRzW2kgKyAxXS55IC0gc2NyZWVuUHRzW2ldLnkpICogZixcbiAgICAgICAgfSk7XG4gICAgICAgIHJlbSA9IDA7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKGNsaXBwZWQubGVuZ3RoIDwgMikgY29udGludWU7XG5cbiAgICBjb25zdCBpc0VsZWN0cmljID0gcmF5LmhpdFRhcmdldCAmJiBkYXRhLnJlc29uYW5jZUdsb3cgPiAwLjA1O1xuICAgIC8vIE91dGVyIGx1bWlub3VzIGJlYW1cbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY2xpcHBlZC5mb3JFYWNoKChwLCBpZHgpID0+IHtcbiAgICAgIGlmIChpZHggPT09IDApIGN0eC5tb3ZlVG8ocC54LCBwLnkpO1xuICAgICAgZWxzZSBjdHgubGluZVRvKHAueCwgcC55KTtcbiAgICB9KTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc0VsZWN0cmljXG4gICAgICA/ICdyZ2JhKDAsIDIyOSwgMjU1LCAwLjYyKSdcbiAgICAgIDogcmF5LmhpdFRhcmdldFxuICAgICAgICA/ICdyZ2JhKDU2LCAxODksIDI0OCwgMC40OCknXG4gICAgICAgIDogJ3JnYmEoMjUxLCAxNDYsIDYwLCAwLjM2KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IGlzRWxlY3RyaWMgPyA2LjUgOiA0LjI7XG4gICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuICAgIGN0eC5saW5lSm9pbiA9ICdyb3VuZCc7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQnJpZ2h0IGNvcmUgYmVhbVxuICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzRWxlY3RyaWNcbiAgICAgID8gJyNmZmZmZmYnXG4gICAgICA6IHJheS5oaXRUYXJnZXRcbiAgICAgICAgPyAnI2JhZTZmZCdcbiAgICAgICAgOiAnI2ZlZDdhYSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IGlzRWxlY3RyaWMgPyAyLjEgOiAxLjU7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gTGVhZGluZyBwaG90b24gLyBvcmJpdGFsIHByb2JlIGhlYWRcbiAgICBjb25zdCBoZWFkID0gY2xpcHBlZFtjbGlwcGVkLmxlbmd0aCAtIDFdO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKGhlYWQueCwgaGVhZC55LCByYXkuaXNQcm9iZSA/IDQuNSA6IDMuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmZmZmZic7XG4gICAgY3R4LmZpbGwoKTtcbiAgfVxuICBjdHgucmVzdG9yZSgpO1xufVxuXG5mdW5jdGlvbiBkcmF3RWZmZWN0cyhcbiAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gIHZwOiBWaWV3cG9ydFRyYW5zZm9ybSxcbiAgcGFydGljbGVzOiBTcGFya1BhcnRpY2xlW10sXG4gIHJpbmdzOiBSZXNvbmFuY2VSaW5nW10sXG4pOiB2b2lkIHtcbiAgY3R4LnNhdmUoKTtcbiAgZm9yIChjb25zdCByIG9mIHJpbmdzKSB7XG4gICAgY29uc3QgcyA9IHdvcmxkVG9TY3JlZW4oeyB4OiByLngsIHk6IHIueSB9LCB2cCk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMocy54LCBzLnksIHIucmFkaXVzICogdnAuc2NhbGUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSByLmNvbG9yO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IE1hdGgubWF4KDAsIHIuYWxwaGEpO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjY7XG4gICAgY3R4LnN0cm9rZSgpO1xuICB9XG4gIGN0eC5nbG9iYWxBbHBoYSA9IDE7XG5cbiAgZm9yIChjb25zdCBwIG9mIHBhcnRpY2xlcykge1xuICAgIGNvbnN0IHMgPSB3b3JsZFRvU2NyZWVuKHsgeDogcC54LCB5OiBwLnkgfSwgdnApO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IE1hdGgubWF4KDAsIHAubGlmZSAvIHAubWF4TGlmZSk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHAuY29sb3I7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMocy54LCBzLnksIHAuc2l6ZSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gIH1cbiAgY3R4LnJlc3RvcmUoKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlckJsdWVwcmludFNjZW5lKFxuICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgdnA6IFZpZXdwb3J0VHJhbnNmb3JtLFxuICBkYXRhOiBSZW5kZXJDb250ZXh0RGF0YSxcbik6IHZvaWQge1xuICBkcmF3QmFja2dyb3VuZChjdHgsIHZwLCBkYXRhLmJnSW1hZ2UsIGRhdGEucmVzb25hbmNlR2xvdyk7XG4gIGRyYXdHcmlkKGN0eCwgdnApO1xuICBkcmF3SW5jb21pbmdCZWFtSW5kaWNhdG9ycyhjdHgsIHZwLCBkYXRhLmxldmVsLCBkYXRhLnRpbWUpO1xuICBkcmF3Q29uaWNDdXJ2ZShjdHgsIHZwLCBkYXRhLnBhcmFtcywgZGF0YS5yZXNvbmFuY2VHbG93KTtcbiAgZHJhd1JheXMoY3R4LCB2cCwgZGF0YSk7XG4gIGRyYXdOb2Rlc0FuZFRhcmdldHMoY3R4LCB2cCwgZGF0YSk7XG4gIGRyYXdIYW5kbGVzKGN0eCwgdnAsIGRhdGEpO1xuICBkcmF3RWZmZWN0cyhjdHgsIHZwLCBkYXRhLnBhcnRpY2xlcywgZGF0YS5yaW5ncyk7XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8gfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcbmltcG9ydCB7IGxvYWRTdGF0ZSwgcmVnaXN0ZXJBdXRvU2F2ZSwgc2F2ZVN0YXRlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQge1xuICBjb21wdXRlRGVyaXZlZCxcbiAgREVHMlJBRCxcbiAgZGlzdCxcbiAgZXZhbHVhdGVDb252ZXJnZW5jZSxcbiAgZm9ybWF0U3RhbmRhcmRFcXVhdGlvbixcbiAgUkFEMkRFRyxcbiAgdHJhY2VPcHRpY2FsUmF5cyxcbn0gZnJvbSAnLi9jb25pY3MnO1xuaW1wb3J0IHsgTEVWRUxTIH0gZnJvbSAnLi9sZXZlbHMnO1xuaW1wb3J0IHtcbiAgY29tcHV0ZVZpZXdwb3J0LFxuICBnZXRJbnRlcmFjdGl2ZUhhbmRsZXMsXG4gIHJlbmRlckJsdWVwcmludFNjZW5lLFxuICBzY3JlZW5Ub1dvcmxkLFxuICB0eXBlIFZpZXdwb3J0VHJhbnNmb3JtLFxufSBmcm9tICcuL3JlbmRlcmVyJztcbmltcG9ydCB0eXBlIHtcbiAgQ29uaWNQYXJhbXMsXG4gIEdhbWVIYW5kbGUsXG4gIEdhbWVTdGF0ZVNuYXBzaG90LFxuICBSYXlQYXRoLFxuICBSZXNvbmFuY2VSaW5nLFxuICBTcGFya1BhcnRpY2xlLFxufSBmcm9tICcuL3R5cGVzJztcblxuaW50ZXJmYWNlIFBlcnNpc3RlZERhdGEge1xuICBiZXN0U2NvcmU6IG51bWJlcjtcbiAgY29tcGxldGVkTGV2ZWxzOiBudW1iZXJbXTtcbn1cblxuY29uc3QgREVGQVVMVF9TQVZFOiBQZXJzaXN0ZWREYXRhID0ge1xuICBiZXN0U2NvcmU6IDAsXG4gIGNvbXBsZXRlZExldmVsczogW10sXG59O1xuXG4vLyBBdWRpbyBzZXR1cFxuY29uc3QgYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gIGJnbVZvbHVtZTogMC4zNixcbiAgc2Z4Vm9sdW1lOiAwLjcyLFxuICBtdXRlU3RvcmFnZUtleTogJ2ZvY2FsX3BvaW50X2ZvcmdlX211dGVkJyxcbiAgZGVmYXVsdFNmeE1pbkdhcE1zOiA0NSxcbn0pO1xuXG5sZXQgYXVkaW9Mb2FkZWQgPSBmYWxzZTtcbmxldCBhdWRpb1VubG9ja2VkID0gZmFsc2U7XG5cbmFzeW5jIGZ1bmN0aW9uIGluaXRBdWRpbygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGF1ZGlvTG9hZGVkKSByZXR1cm47XG4gIGF1ZGlvTG9hZGVkID0gdHJ1ZTtcbiAgYXdhaXQgYXVkaW8ubG9hZCh7XG4gICAgYmdtOiAnYXNzZXRzL2F1ZGlvL29ic2VydmF0b3J5X2JnbS5tcDMnLFxuICAgIGxhdW5jaDogJ2Fzc2V0cy9hdWRpby9zZnhfbGF1bmNoLndhdicsXG4gICAgcmVmbGVjdDogJ2Fzc2V0cy9hdWRpby9zZnhfcmVmbGVjdC53YXYnLFxuICAgIHJlc29uYW5jZTogJ2Fzc2V0cy9hdWRpby9zZnhfcmVzb25hbmNlLndhdicsXG4gICAgbWlzczogJ2Fzc2V0cy9hdWRpby9zZnhfbWlzcy53YXYnLFxuICAgIGRyaWZ0OiAnYXNzZXRzL2F1ZGlvL3NmeF9kcmlmdC53YXYnLFxuICAgIHRpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X3RpY2sud2F2JyxcbiAgICBjbGVhcjogJ2Fzc2V0cy9hdWRpby9zZnhfbGV2ZWxfY29tcGxldGUud2F2JyxcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIGVuc3VyZUF1ZGlvVW5sb2NrZWQoKTogdm9pZCB7XG4gIGlmIChhdWRpb1VubG9ja2VkKSByZXR1cm47XG4gIGF1ZGlvVW5sb2NrZWQgPSB0cnVlO1xuICBhdWRpby51bmxvY2soKTtcbiAgaW5pdEF1ZGlvKCkudGhlbigoKSA9PiB7XG4gICAgaWYgKCFhdWRpby5pc011dGVkKCkpIHtcbiAgICAgIGF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjM2LCBmYWRlTXM6IDYwMCB9KTtcbiAgICB9XG4gIH0pO1xufVxuXG4vLyBET00gRWxlbWVudHNcbmNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdibHVlcHJpbnQtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG5jb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKSE7XG5jb25zdCBjYW52YXNXcmFwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NhbnZhcy13cmFwJykgYXMgSFRNTERpdkVsZW1lbnQ7XG5cbmNvbnN0IGh1ZExldmVsVGFnID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1sZXZlbC10YWcnKSE7XG5jb25zdCBodWRDb25pY0JhZGdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1jb25pYy1iYWRnZScpITtcbmNvbnN0IGh1ZE1pc3Npb25UaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtbWlzc2lvbi10aXRsZScpITtcbmNvbnN0IGh1ZE1pc3Npb25Hb2FsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1taXNzaW9uLWdvYWwnKSE7XG5jb25zdCBodWRTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2NvcmUnKSE7XG5jb25zdCBodWRCZXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1iZXN0JykhO1xuY29uc3QgYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG5jb25zdCBkcmlmdFBpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZHJpZnQtcGlsbCcpITtcbmNvbnN0IGRyaWZ0VGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkcmlmdC10ZXh0JykhO1xuY29uc3QgaGludFRvYXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2hpbnQtdG9hc3QnKSE7XG5cbmNvbnN0IGxldmVsU3RyaXAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGV2ZWwtc3RyaXAnKSE7XG5jb25zdCBhdHRlbXB0c0xhYmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2F0dGVtcHRzLWxhYmVsJykhO1xuY29uc3QgYWxpZ25tZW50UGN0RWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYWxpZ25tZW50LXBjdCcpITtcbmNvbnN0IGVxdWF0aW9uVGV4dEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VxdWF0aW9uLXRleHQnKSE7XG5jb25zdCBkZXJpdmVkUmVhZG91dHNFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkZXJpdmVkLXJlYWRvdXRzJykhO1xuY29uc3QgY29udHJvbHNMaXN0RWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY29udHJvbHMtbGlzdCcpITtcblxuY29uc3QgYnRuTGF1bmNoID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1sYXVuY2gnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbmNvbnN0IGJ0bkhpbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhpbnQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbmNvbnN0IGJ0blJlc2V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXNldCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG5jb25zdCB0aXRsZU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtb3ZlcmxheScpITtcbmNvbnN0IGNsZWFyT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbGVhci1vdmVybGF5JykhO1xuY29uc3QgdmljdG9yeU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmljdG9yeS1vdmVybGF5JykhO1xuXG5jb25zdCBidG5TdGFydCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbmNvbnN0IGJ0bk5leHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW5leHQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbmNvbnN0IGJ0blJlcGxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVwbGF5JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5jb25zdCBjb250cm9sc0Zvb3Rub3RlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvbnRyb2xzLWZvb3Rub3RlJykhO1xuXG5jb25zdCBjbGVhclRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NsZWFyLXRpdGxlJykhO1xuY29uc3QgY2xlYXJEZXNjID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NsZWFyLWRlc2MnKSE7XG5jb25zdCBjbGVhckFjYyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbGVhci1hY2MnKSE7XG5jb25zdCBjbGVhckJvbnVzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NsZWFyLWJvbnVzJykhO1xuY29uc3QgY2xlYXJFYXJuZWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2xlYXItZWFybmVkJykhO1xuXG5jb25zdCB2aWNTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2aWMtc2NvcmUnKSE7XG5jb25zdCB2aWNCZXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZpYy1iZXN0JykhO1xuY29uc3QgdmljRmlyc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmljLWZpcnN0JykhO1xuXG4vLyBCYWNrZ3JvdW5kIG9ic2VydmF0b3J5IHRleHR1cmVcbmNvbnN0IGJnSW1hZ2UgPSBuZXcgSW1hZ2UoKTtcbmJnSW1hZ2Uuc3JjID0gJ2Fzc2V0cy9iZ19vYnNlcnZhdG9yeS5wbmcnO1xuXG4vLyBHYW1lIHN0YXRlXG5sZXQgc2NyZWVuOiBHYW1lU3RhdGVTbmFwc2hvdFsnc2NyZWVuJ10gPSAndGl0bGUnO1xubGV0IHBhdXNlZCA9IGZhbHNlO1xubGV0IGxldmVsSW5kZXggPSAwO1xubGV0IHNjb3JlID0gMDtcbmxldCBiZXN0U2NvcmUgPSAwO1xubGV0IGF0dGVtcHRzID0gMDtcbmxldCBmaXJzdFRyeUNvdW50ID0gMDtcbmxldCBjb21wbGV0ZWRMZXZlbHMgPSBuZXcgU2V0PG51bWJlcj4oKTtcblxubGV0IHBhcmFtczogQ29uaWNQYXJhbXMgPSBzdHJ1Y3R1cmVkQ2xvbmUoTEVWRUxTWzBdLmluaXRpYWxQYXJhbXMpO1xubGV0IGFjdGl2ZVJheXM6IFJheVBhdGhbXSA9IFtdO1xubGV0IHJheUFjdGl2ZSA9IGZhbHNlO1xubGV0IHJheVByb2dyZXNzID0gMDtcbmxldCByYXlFdmFsdWF0ZWQgPSBmYWxzZTtcbmxldCByZWZsZWN0U291bmRQbGF5ZWQgPSBmYWxzZTtcbmxldCByZXNvbmFuY2VHbG93ID0gMDtcbmxldCBsZXZlbEVsYXBzZWQgPSAwO1xubGV0IGRyaWZ0QWxlcnRDb29sZG93biA9IDA7XG5sZXQgbGFzdEFsaWduZWRQY3QgPSAwO1xubGV0IHNpbVRpbWUgPSAwO1xuXG5sZXQgZHJhZ0hhbmRsZTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG5sZXQgaG92ZXJIYW5kbGU6IHN0cmluZyB8IG51bGwgPSBudWxsO1xubGV0IGFjdGl2ZVBvaW50ZXJJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG5cbmNvbnN0IHBhcnRpY2xlczogU3BhcmtQYXJ0aWNsZVtdID0gW107XG5jb25zdCByaW5nczogUmVzb25hbmNlUmluZ1tdID0gW107XG5jb25zdCBrZXlzRG93biA9IG5ldyBTZXQ8c3RyaW5nPigpO1xubGV0IHByZXZHYW1lcGFkTGF1bmNoID0gZmFsc2U7XG5cbmxldCB2cDogVmlld3BvcnRUcmFuc2Zvcm0gPSBjb21wdXRlVmlld3BvcnQoOTAwLCA2MDApO1xuXG5mdW5jdGlvbiBjbGFtcCh2OiBudW1iZXIsIGxvOiBudW1iZXIsIGhpOiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTWF0aC5tYXgobG8sIE1hdGgubWluKGhpLCB2KSk7XG59XG5cbmZ1bmN0aW9uIHJvdW5kMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTWF0aC5yb3VuZCh2ICogMTApIC8gMTA7XG59XG5cbmZ1bmN0aW9uIG5vcm1hbGl6ZUFuZ2xlKGRlZzogbnVtYmVyKTogbnVtYmVyIHtcbiAgbGV0IGEgPSAoKGRlZyArIDE4MCkgJSAzNjAgKyAzNjApICUgMzYwIC0gMTgwO1xuICByZXR1cm4gTWF0aC5yb3VuZChhKTtcbn1cblxuZnVuY3Rpb24gcmVzaXplQ2FudmFzKCk6IHZvaWQge1xuICBjb25zdCByZWN0ID0gY2FudmFzV3JhcC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gIGNvbnN0IHcgPSBNYXRoLm1heCgzMDAsIE1hdGguZmxvb3IocmVjdC53aWR0aCkpO1xuICBjb25zdCBoID0gTWF0aC5tYXgoMjQwLCBNYXRoLmZsb29yKHJlY3QuaGVpZ2h0KSk7XG4gIGNhbnZhcy53aWR0aCA9IE1hdGguZmxvb3IodyAqIGRwcik7XG4gIGNhbnZhcy5oZWlnaHQgPSBNYXRoLmZsb29yKGggKiBkcHIpO1xuICBjdHguc2V0VHJhbnNmb3JtKGRwciwgMCwgMCwgZHByLCAwLCAwKTtcbiAgdnAgPSBjb21wdXRlVmlld3BvcnQodywgaCk7XG59XG5cbmludGVyZmFjZSBQYXJhbURlZiB7XG4gIGtleTogJ2EnIHwgJ2InIHwgJ2UnIHwgJ3AnIHwgJ2gnIHwgJ2snIHwgJ2FuZ2xlJztcbiAgbGFiZWw6IHN0cmluZztcbiAgbWluOiBudW1iZXI7XG4gIG1heDogbnVtYmVyO1xuICBzdGVwOiBudW1iZXI7XG4gIHVuaXQ/OiBzdHJpbmc7XG59XG5cbmZ1bmN0aW9uIGdldFBhcmFtRGVmcyhraW5kOiBDb25pY1BhcmFtc1sna2luZCddKTogUGFyYW1EZWZbXSB7XG4gIGlmIChraW5kID09PSAnZWxsaXBzZScpIHtcbiAgICByZXR1cm4gW1xuICAgICAgeyBrZXk6ICdhJywgbGFiZWw6ICdTZW1pLW1ham9yIGEnLCBtaW46IDEuOCwgbWF4OiA2LjgsIHN0ZXA6IDAuMSB9LFxuICAgICAgeyBrZXk6ICdiJywgbGFiZWw6ICdTZW1pLW1pbm9yIGInLCBtaW46IDEuMiwgbWF4OiA1LjUsIHN0ZXA6IDAuMSB9LFxuICAgICAgeyBrZXk6ICdlJywgbGFiZWw6ICdFY2NlbnRyaWNpdHkgZScsIG1pbjogMC4wNSwgbWF4OiAwLjkyLCBzdGVwOiAwLjAyIH0sXG4gICAgICB7IGtleTogJ2gnLCBsYWJlbDogJ0NlbnRlciBYIChoKScsIG1pbjogLTUuMCwgbWF4OiA1LjAsIHN0ZXA6IDAuMSB9LFxuICAgICAgeyBrZXk6ICdrJywgbGFiZWw6ICdDZW50ZXIgWSAoayknLCBtaW46IC00LjAsIG1heDogNC4wLCBzdGVwOiAwLjEgfSxcbiAgICAgIHsga2V5OiAnYW5nbGUnLCBsYWJlbDogJ0FuZ2xlIFx1MDNCOCcsIG1pbjogLTkwLCBtYXg6IDkwLCBzdGVwOiAxLCB1bml0OiAnXHUwMEIwJyB9LFxuICAgIF07XG4gIH1cbiAgaWYgKGtpbmQgPT09ICdwYXJhYm9sYScpIHtcbiAgICByZXR1cm4gW1xuICAgICAgeyBrZXk6ICdwJywgbGFiZWw6ICdGb2NhbCBsZW5ndGggcCcsIG1pbjogMC42LCBtYXg6IDMuNiwgc3RlcDogMC4xIH0sXG4gICAgICB7IGtleTogJ2gnLCBsYWJlbDogJ1ZlcnRleCBYIChoKScsIG1pbjogLTYuMCwgbWF4OiA0LjAsIHN0ZXA6IDAuMSB9LFxuICAgICAgeyBrZXk6ICdrJywgbGFiZWw6ICdWZXJ0ZXggWSAoayknLCBtaW46IC00LjAsIG1heDogNC4wLCBzdGVwOiAwLjEgfSxcbiAgICAgIHsga2V5OiAnYW5nbGUnLCBsYWJlbDogJ0Rpc2ggYW5nbGUgXHUwM0I4JywgbWluOiAtOTAsIG1heDogOTAsIHN0ZXA6IDEsIHVuaXQ6ICdcdTAwQjAnIH0sXG4gICAgXTtcbiAgfVxuICByZXR1cm4gW1xuICAgIHsga2V5OiAnYScsIGxhYmVsOiAnVHJhbnN2ZXJzZSBhJywgbWluOiAwLjgsIG1heDogMy44LCBzdGVwOiAwLjEgfSxcbiAgICB7IGtleTogJ2InLCBsYWJlbDogJ0Nvbmp1Z2F0ZSBiJywgbWluOiAwLjgsIG1heDogMy44LCBzdGVwOiAwLjEgfSxcbiAgICB7IGtleTogJ2UnLCBsYWJlbDogJ0VjY2VudHJpY2l0eSBlJywgbWluOiAxLjEsIG1heDogMi44LCBzdGVwOiAwLjAyIH0sXG4gICAgeyBrZXk6ICdoJywgbGFiZWw6ICdDZW50ZXIgWCAoaCknLCBtaW46IC01LjUsIG1heDogMy41LCBzdGVwOiAwLjEgfSxcbiAgICB7IGtleTogJ2snLCBsYWJlbDogJ0NlbnRlciBZIChrKScsIG1pbjogLTMuNSwgbWF4OiAzLjUsIHN0ZXA6IDAuMSB9LFxuICAgIHsga2V5OiAnYW5nbGUnLCBsYWJlbDogJ0FuZ2xlIFx1MDNCOCcsIG1pbjogLTkwLCBtYXg6IDkwLCBzdGVwOiAxLCB1bml0OiAnXHUwMEIwJyB9LFxuICBdO1xufVxuXG5mdW5jdGlvbiBnZXRQYXJhbVZhbHVlKGtleTogUGFyYW1EZWZbJ2tleSddKTogbnVtYmVyIHtcbiAgaWYgKGtleSA9PT0gJ2UnKSB7XG4gICAgcmV0dXJuIGNvbXB1dGVEZXJpdmVkKHBhcmFtcykuZWNjZW50cmljaXR5O1xuICB9XG4gIHJldHVybiBwYXJhbXNba2V5XTtcbn1cblxuZnVuY3Rpb24gYXBwbHlQYXJhbVZhbHVlKGtleTogUGFyYW1EZWZbJ2tleSddLCB2YWx1ZTogbnVtYmVyLCBwbGF5VGljayA9IGZhbHNlKTogdm9pZCB7XG4gIGlmIChrZXkgPT09ICdlJykge1xuICAgIGlmIChwYXJhbXMua2luZCA9PT0gJ2VsbGlwc2UnKSB7XG4gICAgICBjb25zdCBlID0gY2xhbXAodmFsdWUsIDAuMDUsIDAuOTIpO1xuICAgICAgcGFyYW1zLmIgPSBjbGFtcChyb3VuZDEocGFyYW1zLmEgKiBNYXRoLnNxcnQoMSAtIGUgKiBlKSksIDEuMCwgcGFyYW1zLmEgLSAwLjEpO1xuICAgIH0gZWxzZSBpZiAocGFyYW1zLmtpbmQgPT09ICdoeXBlcmJvbGEnKSB7XG4gICAgICBjb25zdCBlID0gY2xhbXAodmFsdWUsIDEuMSwgMi44KTtcbiAgICAgIHBhcmFtcy5iID0gY2xhbXAocm91bmQxKHBhcmFtcy5hICogTWF0aC5zcXJ0KGUgKiBlIC0gMSkpLCAwLjgsIDMuOCk7XG4gICAgfVxuICB9IGVsc2UgaWYgKGtleSA9PT0gJ2EnKSB7XG4gICAgcGFyYW1zLmEgPSBjbGFtcChyb3VuZDEodmFsdWUpLCBwYXJhbXMua2luZCA9PT0gJ2VsbGlwc2UnID8gMS44IDogMC44LCBwYXJhbXMua2luZCA9PT0gJ2VsbGlwc2UnID8gNi44IDogMy44KTtcbiAgICBpZiAocGFyYW1zLmtpbmQgPT09ICdlbGxpcHNlJyAmJiBwYXJhbXMuYiA+PSBwYXJhbXMuYSAtIDAuMSkge1xuICAgICAgcGFyYW1zLmIgPSBNYXRoLm1heCgxLjIsIHJvdW5kMShwYXJhbXMuYSAtIDAuMikpO1xuICAgIH1cbiAgfSBlbHNlIGlmIChrZXkgPT09ICdiJykge1xuICAgIHBhcmFtcy5iID0gY2xhbXAocm91bmQxKHZhbHVlKSwgcGFyYW1zLmtpbmQgPT09ICdlbGxpcHNlJyA/IDEuMiA6IDAuOCwgcGFyYW1zLmtpbmQgPT09ICdlbGxpcHNlJyA/IDUuNSA6IDMuOCk7XG4gICAgaWYgKHBhcmFtcy5raW5kID09PSAnZWxsaXBzZScgJiYgcGFyYW1zLmIgPj0gcGFyYW1zLmEgLSAwLjEpIHtcbiAgICAgIHBhcmFtcy5hID0gTWF0aC5taW4oNi44LCByb3VuZDEocGFyYW1zLmIgKyAwLjIpKTtcbiAgICB9XG4gIH0gZWxzZSBpZiAoa2V5ID09PSAncCcpIHtcbiAgICBwYXJhbXMucCA9IGNsYW1wKHJvdW5kMSh2YWx1ZSksIDAuNiwgMy42KTtcbiAgfSBlbHNlIGlmIChrZXkgPT09ICdoJykge1xuICAgIHBhcmFtcy5oID0gY2xhbXAocm91bmQxKHZhbHVlKSwgLTYuMCwgNS4wKTtcbiAgfSBlbHNlIGlmIChrZXkgPT09ICdrJykge1xuICAgIHBhcmFtcy5rID0gY2xhbXAocm91bmQxKHZhbHVlKSwgLTQuMCwgNC4wKTtcbiAgfSBlbHNlIGlmIChrZXkgPT09ICdhbmdsZScpIHtcbiAgICBwYXJhbXMuYW5nbGUgPSBub3JtYWxpemVBbmdsZSh2YWx1ZSk7XG4gIH1cblxuICAvLyBDaGFuZ2luZyBwYXJhbWV0ZXJzIGNsZWFycyBzdGFsZSBsYXVuY2ggdHJhY2Ugc28gcGxheWVyIHRlc3RzIGZyZXNoIGFsaWdubWVudFxuICBpZiAocmF5QWN0aXZlICYmIHJheUV2YWx1YXRlZCkge1xuICAgIHJheUFjdGl2ZSA9IGZhbHNlO1xuICAgIHJlc29uYW5jZUdsb3cgPSAwO1xuICB9XG5cbiAgaWYgKHBsYXlUaWNrKSB7XG4gICAgYXVkaW8ucGxheVNmeCgndGljaycsIHsgdm9sdW1lOiAwLjMsIG1pbkdhcE1zOiA1NSB9KTtcbiAgfVxuICBzeW5jQ29uc29sZVJlYWRvdXRzKCk7XG59XG5cbmNvbnN0IHNsaWRlcklucHV0cyA9IG5ldyBNYXA8c3RyaW5nLCBIVE1MSW5wdXRFbGVtZW50PigpO1xuY29uc3QgdmFsdWVTcGFucyA9IG5ldyBNYXA8c3RyaW5nLCBIVE1MU3BhbkVsZW1lbnQ+KCk7XG5cbmZ1bmN0aW9uIGJ1aWxkUGFyYW1ldGVyQ29udHJvbHMoKTogdm9pZCB7XG4gIGNvbnRyb2xzTGlzdEVsLmlubmVySFRNTCA9ICcnO1xuICBzbGlkZXJJbnB1dHMuY2xlYXIoKTtcbiAgdmFsdWVTcGFucy5jbGVhcigpO1xuXG4gIGNvbnN0IGRlZnMgPSBnZXRQYXJhbURlZnMocGFyYW1zLmtpbmQpO1xuICBmb3IgKGNvbnN0IGRlZiBvZiBkZWZzKSB7XG4gICAgY29uc3Qgcm93ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgcm93LmNsYXNzTmFtZSA9ICdwYXJhbS1yb3cnO1xuXG4gICAgY29uc3QgaGVhZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGhlYWQuY2xhc3NOYW1lID0gJ3BhcmFtLWhlYWQnO1xuICAgIGNvbnN0IG5hbWVTcGFuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIG5hbWVTcGFuLmNsYXNzTmFtZSA9ICdwYXJhbS1uYW1lJztcbiAgICBuYW1lU3Bhbi50ZXh0Q29udGVudCA9IGRlZi5sYWJlbDtcbiAgICBjb25zdCB2YWxTcGFuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIHZhbFNwYW4uY2xhc3NOYW1lID0gJ3BhcmFtLXZhbCc7XG4gICAgaGVhZC5hcHBlbmQobmFtZVNwYW4sIHZhbFNwYW4pO1xuXG4gICAgY29uc3QgaW5wdXRzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgaW5wdXRzLmNsYXNzTmFtZSA9ICdwYXJhbS1pbnB1dHMnO1xuXG4gICAgY29uc3QgbWludXNCdG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICBtaW51c0J0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgbWludXNCdG4uY2xhc3NOYW1lID0gJ3N0ZXAtYnRuJztcbiAgICBtaW51c0J0bi50ZXh0Q29udGVudCA9ICdcdTIyMTInO1xuICAgIG1pbnVzQnRuLnNldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcsIGBEZWNyZWFzZSAke2RlZi5sYWJlbH1gKTtcbiAgICBtaW51c0J0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGVuc3VyZUF1ZGlvVW5sb2NrZWQoKTtcbiAgICAgIGFwcGx5UGFyYW1WYWx1ZShkZWYua2V5LCBnZXRQYXJhbVZhbHVlKGRlZi5rZXkpIC0gZGVmLnN0ZXAsIHRydWUpO1xuICAgIH0pO1xuXG4gICAgY29uc3Qgc2xpZGVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnaW5wdXQnKTtcbiAgICBzbGlkZXIudHlwZSA9ICdyYW5nZSc7XG4gICAgc2xpZGVyLmNsYXNzTmFtZSA9ICdwYXJhbS1zbGlkZXInO1xuICAgIHNsaWRlci5taW4gPSBTdHJpbmcoZGVmLm1pbik7XG4gICAgc2xpZGVyLm1heCA9IFN0cmluZyhkZWYubWF4KTtcbiAgICBzbGlkZXIuc3RlcCA9IFN0cmluZyhkZWYuc3RlcCk7XG4gICAgc2xpZGVyLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgZW5zdXJlQXVkaW9VbmxvY2tlZCgpO1xuICAgICAgYXBwbHlQYXJhbVZhbHVlKGRlZi5rZXksIHBhcnNlRmxvYXQoc2xpZGVyLnZhbHVlKSwgdHJ1ZSk7XG4gICAgfSk7XG5cbiAgICBjb25zdCBwbHVzQnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgcGx1c0J0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgcGx1c0J0bi5jbGFzc05hbWUgPSAnc3RlcC1idG4nO1xuICAgIHBsdXNCdG4udGV4dENvbnRlbnQgPSAnKyc7XG4gICAgcGx1c0J0bi5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCBgSW5jcmVhc2UgJHtkZWYubGFiZWx9YCk7XG4gICAgcGx1c0J0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGVuc3VyZUF1ZGlvVW5sb2NrZWQoKTtcbiAgICAgIGFwcGx5UGFyYW1WYWx1ZShkZWYua2V5LCBnZXRQYXJhbVZhbHVlKGRlZi5rZXkpICsgZGVmLnN0ZXAsIHRydWUpO1xuICAgIH0pO1xuXG4gICAgaW5wdXRzLmFwcGVuZChtaW51c0J0biwgc2xpZGVyLCBwbHVzQnRuKTtcbiAgICByb3cuYXBwZW5kKGhlYWQsIGlucHV0cyk7XG4gICAgY29udHJvbHNMaXN0RWwuYXBwZW5kQ2hpbGQocm93KTtcblxuICAgIHNsaWRlcklucHV0cy5zZXQoZGVmLmtleSwgc2xpZGVyKTtcbiAgICB2YWx1ZVNwYW5zLnNldChkZWYua2V5LCB2YWxTcGFuKTtcbiAgfVxufVxuXG5mdW5jdGlvbiBidWlsZExldmVsU3RyaXAoKTogdm9pZCB7XG4gIGxldmVsU3RyaXAuaW5uZXJIVE1MID0gJyc7XG4gIExFVkVMUy5mb3JFYWNoKChsdmwsIGlkeCkgPT4ge1xuICAgIGNvbnN0IGNoaXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICBjaGlwLnR5cGUgPSAnYnV0dG9uJztcbiAgICBjaGlwLmNsYXNzTmFtZSA9ICdsdmwtY2hpcCc7XG4gICAgaWYgKGlkeCA9PT0gbGV2ZWxJbmRleCkgY2hpcC5jbGFzc0xpc3QuYWRkKCdhY3RpdmUnKTtcbiAgICBpZiAoY29tcGxldGVkTGV2ZWxzLmhhcyhsdmwuaWQpKSBjaGlwLmNsYXNzTGlzdC5hZGQoJ2RvbmUnKTtcbiAgICBjb25zdCBpY29uID0gbHZsLmtpbmQgPT09ICdlbGxpcHNlJyA/ICdFJyA6IGx2bC5raW5kID09PSAncGFyYWJvbGEnID8gJ1AnIDogJ0gnO1xuICAgIGNoaXAudGV4dENvbnRlbnQgPSBgJHtsdmwuaWR9JHtpY29ufWA7XG4gICAgY2hpcC50aXRsZSA9IGAke2x2bC5uYW1lfSAoJHtsdmwua2luZH0pYDtcbiAgICBjaGlwLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgZW5zdXJlQXVkaW9VbmxvY2tlZCgpO1xuICAgICAgbG9hZExldmVsKGlkeCk7XG4gICAgfSk7XG4gICAgbGV2ZWxTdHJpcC5hcHBlbmRDaGlsZChjaGlwKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHN5bmNDb25zb2xlUmVhZG91dHMoKTogdm9pZCB7XG4gIGNvbnN0IGxldmVsID0gTEVWRUxTW2xldmVsSW5kZXhdO1xuICBjb25zdCBkZXJpdmVkID0gY29tcHV0ZURlcml2ZWQocGFyYW1zKTtcbiAgZXF1YXRpb25UZXh0RWwudGV4dENvbnRlbnQgPSBmb3JtYXRTdGFuZGFyZEVxdWF0aW9uKHBhcmFtcyk7XG5cbiAgY29uc3QgcHJldmlld1JheXMgPSB0cmFjZU9wdGljYWxSYXlzKHBhcmFtcywgbGV2ZWwpO1xuICBjb25zdCBldmFsUHJldmlldyA9IGV2YWx1YXRlQ29udmVyZ2VuY2UocGFyYW1zLCBsZXZlbCwgcHJldmlld1JheXMpO1xuICBsYXN0QWxpZ25lZFBjdCA9IGV2YWxQcmV2aWV3LmFjY3VyYWN5UGN0O1xuICBhbGlnbm1lbnRQY3RFbC50ZXh0Q29udGVudCA9IGBBTElHTiAke2V2YWxQcmV2aWV3LmFjY3VyYWN5UGN0fSVgO1xuXG4gIGlmIChwYXJhbXMua2luZCA9PT0gJ2VsbGlwc2UnKSB7XG4gICAgY29uc3QgZjEgPSBkZXJpdmVkLmZvY2lbMF07XG4gICAgY29uc3QgZjIgPSBkZXJpdmVkLmZvY2lbMV07XG4gICAgZGVyaXZlZFJlYWRvdXRzRWwuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdj5jID0gPHN0cm9uZz4ke2Rlcml2ZWQuYy50b0ZpeGVkKDIpfTwvc3Ryb25nPjwvZGl2PlxuICAgICAgPGRpdj5lID0gPHN0cm9uZz4ke2Rlcml2ZWQuZWNjZW50cmljaXR5LnRvRml4ZWQoMil9PC9zdHJvbmc+PC9kaXY+XG4gICAgICA8ZGl2PkZcdTIwODEgPHN0cm9uZz4oJHtmMS54LnRvRml4ZWQoMSl9LCAke2YxLnkudG9GaXhlZCgxKX0pPC9zdHJvbmc+PC9kaXY+XG4gICAgICA8ZGl2PkZcdTIwODIgPHN0cm9uZz4oJHtmMi54LnRvRml4ZWQoMSl9LCAke2YyLnkudG9GaXhlZCgxKX0pPC9zdHJvbmc+PC9kaXY+XG4gICAgYDtcbiAgfSBlbHNlIGlmIChwYXJhbXMua2luZCA9PT0gJ3BhcmFib2xhJykge1xuICAgIGNvbnN0IGYgPSBkZXJpdmVkLmZvY2lbMF07XG4gICAgZGVyaXZlZFJlYWRvdXRzRWwuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdj5wID0gPHN0cm9uZz4ke3BhcmFtcy5wLnRvRml4ZWQoMil9PC9zdHJvbmc+PC9kaXY+XG4gICAgICA8ZGl2PmUgPSA8c3Ryb25nPjEuMDA8L3N0cm9uZz48L2Rpdj5cbiAgICAgIDxkaXY+Rm9jdXMgPHN0cm9uZz4oJHtmLngudG9GaXhlZCgxKX0sICR7Zi55LnRvRml4ZWQoMSl9KTwvc3Ryb25nPjwvZGl2PlxuICAgICAgPGRpdj5EaXIgeFx1MjAzMiA9IDxzdHJvbmc+JHsoLXBhcmFtcy5wKS50b0ZpeGVkKDEpfTwvc3Ryb25nPjwvZGl2PlxuICAgIGA7XG4gIH0gZWxzZSB7XG4gICAgY29uc3QgZjEgPSBkZXJpdmVkLmZvY2lbMF07XG4gICAgY29uc3Qgc2xvcGUgPSBkZXJpdmVkLmFzeW1wdG90ZVNsb3BlID8/IDE7XG4gICAgZGVyaXZlZFJlYWRvdXRzRWwuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdj5jID0gPHN0cm9uZz4ke2Rlcml2ZWQuYy50b0ZpeGVkKDIpfTwvc3Ryb25nPjwvZGl2PlxuICAgICAgPGRpdj5lID0gPHN0cm9uZz4ke2Rlcml2ZWQuZWNjZW50cmljaXR5LnRvRml4ZWQoMil9PC9zdHJvbmc+PC9kaXY+XG4gICAgICA8ZGl2PkZcdTIwODEgPHN0cm9uZz4oJHtmMS54LnRvRml4ZWQoMSl9LCAke2YxLnkudG9GaXhlZCgxKX0pPC9zdHJvbmc+PC9kaXY+XG4gICAgICA8ZGl2Pm0gPSA8c3Ryb25nPlx1MDBCMSR7c2xvcGUudG9GaXhlZCgyKX08L3N0cm9uZz48L2Rpdj5cbiAgICBgO1xuICB9XG5cbiAgZm9yIChjb25zdCBkZWYgb2YgZ2V0UGFyYW1EZWZzKHBhcmFtcy5raW5kKSkge1xuICAgIGNvbnN0IHZhbCA9IGdldFBhcmFtVmFsdWUoZGVmLmtleSk7XG4gICAgY29uc3Qgc2xpZGVyID0gc2xpZGVySW5wdXRzLmdldChkZWYua2V5KTtcbiAgICBjb25zdCBzcGFuID0gdmFsdWVTcGFucy5nZXQoZGVmLmtleSk7XG4gICAgaWYgKHNsaWRlcikgc2xpZGVyLnZhbHVlID0gU3RyaW5nKHZhbCk7XG4gICAgaWYgKHNwYW4pIHtcbiAgICAgIHNwYW4udGV4dENvbnRlbnQgPSBkZWYua2V5ID09PSAnYW5nbGUnID8gYCR7TWF0aC5yb3VuZCh2YWwpfVx1MDBCMGAgOiB2YWwudG9GaXhlZChkZWYua2V5ID09PSAnZScgPyAyIDogMSk7XG4gICAgfVxuICB9XG5cbiAgYXR0ZW1wdHNMYWJlbC50ZXh0Q29udGVudCA9IGF0dGVtcHRzID09PSAwID8gJ1NIT1QgMSAoQk9OVVMpJyA6IGBTSE9UICR7YXR0ZW1wdHMgKyAxfWA7XG4gIGh1ZFNjb3JlLnRleHRDb250ZW50ID0gU3RyaW5nKHNjb3JlKTtcbiAgaHVkQmVzdC50ZXh0Q29udGVudCA9IFN0cmluZyhiZXN0U2NvcmUpO1xufVxuXG5mdW5jdGlvbiBsb2FkTGV2ZWwoaWR4OiBudW1iZXIpOiB2b2lkIHtcbiAgbGV2ZWxJbmRleCA9IGNsYW1wKGlkeCwgMCwgTEVWRUxTLmxlbmd0aCAtIDEpO1xuICBjb25zdCBsZXZlbCA9IExFVkVMU1tsZXZlbEluZGV4XTtcbiAgcGFyYW1zID0gc3RydWN0dXJlZENsb25lKGxldmVsLmluaXRpYWxQYXJhbXMpO1xuICBhdHRlbXB0cyA9IDA7XG4gIGxldmVsRWxhcHNlZCA9IDA7XG4gIGRyaWZ0QWxlcnRDb29sZG93biA9IDA7XG4gIHJheUFjdGl2ZSA9IGZhbHNlO1xuICByYXlQcm9ncmVzcyA9IDA7XG4gIHJheUV2YWx1YXRlZCA9IGZhbHNlO1xuICByZXNvbmFuY2VHbG93ID0gMDtcbiAgYWN0aXZlUmF5cyA9IFtdO1xuICBwYXJ0aWNsZXMubGVuZ3RoID0gMDtcbiAgcmluZ3MubGVuZ3RoID0gMDtcblxuICBodWRMZXZlbFRhZy50ZXh0Q29udGVudCA9IGBTRUNUT1IgJHtsZXZlbC5pZH0gLyAke0xFVkVMUy5sZW5ndGh9YDtcbiAgaHVkQ29uaWNCYWRnZS50ZXh0Q29udGVudCA9IGxldmVsLmtpbmQudG9VcHBlckNhc2UoKTtcbiAgaHVkTWlzc2lvblRpdGxlLnRleHRDb250ZW50ID0gbGV2ZWwubmFtZTtcbiAgaHVkTWlzc2lvbkdvYWwudGV4dENvbnRlbnQgPSBsZXZlbC5nb2FsVGV4dDtcbiAgYnRuTGF1bmNoLnRleHRDb250ZW50ID0gbGV2ZWwua2luZCA9PT0gJ2h5cGVyYm9sYScgPyAnTGF1bmNoIFByb2JlcyBbU3BhY2VdJyA6ICdMYXVuY2ggUmF5cyBbU3BhY2VdJztcblxuICBoaW50VG9hc3QudGV4dENvbnRlbnQgPSBsZXZlbC5oaW50VGV4dDtcbiAgaGludFRvYXN0LmNsYXNzTGlzdC5yZW1vdmUoJ3Zpc2libGUnKTtcblxuICBjbGVhck92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gIHZpY3RvcnlPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICBpZiAoc2NyZWVuICE9PSAndGl0bGUnKSB7XG4gICAgc2NyZWVuID0gJ3BsYXlpbmcnO1xuICB9XG5cbiAgYnVpbGRMZXZlbFN0cmlwKCk7XG4gIGJ1aWxkUGFyYW1ldGVyQ29udHJvbHMoKTtcbiAgc3luY0NvbnNvbGVSZWFkb3V0cygpO1xufVxuXG5mdW5jdGlvbiBzcGF3blNwYXJrcyh3b3JsZDogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9LCBjb2xvcjogc3RyaW5nLCBjb3VudDogbnVtYmVyLCBzcGVlZCA9IDIuNik6IHZvaWQge1xuICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICBjb25zdCBhbmcgPSAoTWF0aC5QSSAqIDIgKiBpKSAvIGNvdW50ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMC40O1xuICAgIGNvbnN0IHNwZCA9IHNwZWVkICogKDAuNDUgKyBNYXRoLnJhbmRvbSgpICogMC44NSk7XG4gICAgcGFydGljbGVzLnB1c2goe1xuICAgICAgeDogd29ybGQueCxcbiAgICAgIHk6IHdvcmxkLnksXG4gICAgICB2eDogTWF0aC5jb3MoYW5nKSAqIHNwZCxcbiAgICAgIHZ5OiBNYXRoLnNpbihhbmcpICogc3BkLFxuICAgICAgbGlmZTogMC40NSArIE1hdGgucmFuZG9tKCkgKiAwLjQsXG4gICAgICBtYXhMaWZlOiAwLjg1LFxuICAgICAgY29sb3IsXG4gICAgICBzaXplOiAxLjggKyBNYXRoLnJhbmRvbSgpICogMi4yLFxuICAgIH0pO1xuICB9XG59XG5cbmZ1bmN0aW9uIHNwYXduUmVzb25hbmNlUmluZyh3b3JsZDogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9LCBtYXhSYWRpdXM6IG51bWJlciwgY29sb3IgPSAnIzAwZTVmZicpOiB2b2lkIHtcbiAgcmluZ3MucHVzaCh7XG4gICAgeDogd29ybGQueCxcbiAgICB5OiB3b3JsZC55LFxuICAgIHJhZGl1czogMC4xNSxcbiAgICBtYXhSYWRpdXMsXG4gICAgYWxwaGE6IDAuOTUsXG4gICAgY29sb3IsXG4gIH0pO1xufVxuXG5mdW5jdGlvbiBsYXVuY2hUZXN0UmF5cygpOiB2b2lkIHtcbiAgaWYgKHNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gIGVuc3VyZUF1ZGlvVW5sb2NrZWQoKTtcblxuICBjb25zdCBsZXZlbCA9IExFVkVMU1tsZXZlbEluZGV4XTtcbiAgYWN0aXZlUmF5cyA9IHRyYWNlT3B0aWNhbFJheXMocGFyYW1zLCBsZXZlbCk7XG4gIHJheUFjdGl2ZSA9IHRydWU7XG4gIHJheVByb2dyZXNzID0gMDtcbiAgcmF5RXZhbHVhdGVkID0gZmFsc2U7XG4gIHJlZmxlY3RTb3VuZFBsYXllZCA9IGZhbHNlO1xuICBhdHRlbXB0cysrO1xuXG4gIGF1ZGlvLnBsYXlTZngoJ2xhdW5jaCcsIHsgdm9sdW1lOiAwLjcyIH0pO1xuICBzcGF3blNwYXJrcyhsZXZlbC5raW5kID09PSAncGFyYWJvbGEnID8gbGV2ZWwucmVjZWl2ZXIgOiBsZXZlbC50cmFuc21pdHRlciwgJyM3ZGQzZmMnLCA4LCAxLjgpO1xuICBzeW5jQ29uc29sZVJlYWRvdXRzKCk7XG59XG5cbmZ1bmN0aW9uIGhhbmRsZUNvbnZlcmdlbmNlUmVzdWx0KCk6IHZvaWQge1xuICBjb25zdCBsZXZlbCA9IExFVkVMU1tsZXZlbEluZGV4XTtcbiAgY29uc3QgcmVzdWx0ID0gZXZhbHVhdGVDb252ZXJnZW5jZShwYXJhbXMsIGxldmVsLCBhY3RpdmVSYXlzKTtcblxuICBpZiAocmVzdWx0LmFsaWduZWQpIHtcbiAgICByZXNvbmFuY2VHbG93ID0gMS4wO1xuICAgIGF1ZGlvLnBsYXlTZngoJ3Jlc29uYW5jZScsIHsgdm9sdW1lOiAwLjg4IH0pO1xuICAgIHNwYXduU3BhcmtzKGxldmVsLnJlY2VpdmVyLCAnIzAwZTVmZicsIDI4LCAzLjgpO1xuICAgIHNwYXduUmVzb25hbmNlUmluZyhsZXZlbC5yZWNlaXZlciwgMy44LCAnIzAwZTVmZicpO1xuICAgIHNwYXduUmVzb25hbmNlUmluZyhsZXZlbC5yZWNlaXZlciwgMi4yLCAnI2UwZmFmZicpO1xuICAgIG5hdmlnYXRvci52aWJyYXRlPy4oMjApO1xuXG4gICAgY29uc3QgaXNGaXJzdFRyeSA9IGF0dGVtcHRzID09PSAxO1xuICAgIGNvbnN0IGJhc2VQdHMgPSBNYXRoLnJvdW5kKDUwMCAqICgwLjcgKyAwLjMgKiAocmVzdWx0LmFjY3VyYWN5UGN0IC8gMTAwKSkpO1xuICAgIGNvbnN0IGZpcnN0VHJ5Qm9udXMgPSBpc0ZpcnN0VHJ5ID8gMzAwIDogMDtcbiAgICBjb25zdCBwcmVjaXNpb25Cb251cyA9IHJlc3VsdC5hdmdFcnJvciA8IDAuMTUgPyAyMDAgOiByZXN1bHQuYXZnRXJyb3IgPCAwLjI4ID8gMTAwIDogMDtcbiAgICBjb25zdCBlYXJuZWQgPSBiYXNlUHRzICsgZmlyc3RUcnlCb251cyArIHByZWNpc2lvbkJvbnVzO1xuXG4gICAgc2NvcmUgKz0gZWFybmVkO1xuICAgIGlmIChpc0ZpcnN0VHJ5KSBmaXJzdFRyeUNvdW50Kys7XG4gICAgY29tcGxldGVkTGV2ZWxzLmFkZChsZXZlbC5pZCk7XG5cbiAgICBpZiAoc2NvcmUgPiBiZXN0U2NvcmUpIHtcbiAgICAgIGJlc3RTY29yZSA9IHNjb3JlO1xuICAgICAgc2F2ZVN0YXRlKCdoaWdoX3Njb3JlJywgYmVzdFNjb3JlKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfVxuICAgIHNhdmVTdGF0ZSgnc2F2ZV9zbG90XzEnLCB7XG4gICAgICBiZXN0U2NvcmUsXG4gICAgICBjb21wbGV0ZWRMZXZlbHM6IEFycmF5LmZyb20oY29tcGxldGVkTGV2ZWxzKSxcbiAgICB9KS5jYXRjaCgoKSA9PiB7fSk7XG5cbiAgICBzeW5jQ29uc29sZVJlYWRvdXRzKCk7XG4gICAgYnVpbGRMZXZlbFN0cmlwKCk7XG5cbiAgICAvLyBCcmllZiBjZWxlYnJhdGlvbiBiZWF0IGJlZm9yZSBzaG93aW5nIENsZWFyIG1vZGFsXG4gICAgc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgIGF1ZGlvLnBsYXlTZngoJ2NsZWFyJywgeyB2b2x1bWU6IDAuNyB9KTtcbiAgICAgIGlmIChsZXZlbEluZGV4ID49IExFVkVMUy5sZW5ndGggLSAxKSB7XG4gICAgICAgIHNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgICAgIHZpY1Njb3JlLnRleHRDb250ZW50ID0gU3RyaW5nKHNjb3JlKTtcbiAgICAgICAgdmljQmVzdC50ZXh0Q29udGVudCA9IFN0cmluZyhiZXN0U2NvcmUpO1xuICAgICAgICB2aWNGaXJzdC50ZXh0Q29udGVudCA9IGAke2ZpcnN0VHJ5Q291bnR9LyR7TEVWRUxTLmxlbmd0aH1gO1xuICAgICAgICB2aWN0b3J5T3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHNjcmVlbiA9ICdsZXZlbF9jbGVhcic7XG4gICAgICAgIGNsZWFyVGl0bGUudGV4dENvbnRlbnQgPSBgJHtsZXZlbC5uYW1lLnRvVXBwZXJDYXNlKCl9IExPQ0tFRGA7XG4gICAgICAgIGNsZWFyRGVzYy50ZXh0Q29udGVudCA9IGlzRmlyc3RUcnlcbiAgICAgICAgICA/ICdJbnN0YW50IGZpcnN0LXRyeSBmb2NhbCBjb252ZXJnZW5jZSEgRWxlY3RyaWMtYmx1ZSByZXNvbmFuY2UgYm9udXMgYXdhcmRlZC4nXG4gICAgICAgICAgOiAnT3B0aWNhbCBjb252ZXJnZW5jZSB2ZXJpZmllZCBhdCB0aGUgZXhhY3QgZm9jYWwgcG9pbnQuJztcbiAgICAgICAgY2xlYXJBY2MudGV4dENvbnRlbnQgPSBgJHtyZXN1bHQuYWNjdXJhY3lQY3R9JWA7XG4gICAgICAgIGNsZWFyQm9udXMudGV4dENvbnRlbnQgPSBpc0ZpcnN0VHJ5ID8gJyszMDAnIDogJyswJztcbiAgICAgICAgY2xlYXJFYXJuZWQudGV4dENvbnRlbnQgPSBgKyR7ZWFybmVkfWA7XG4gICAgICAgIGNsZWFyT3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgIH1cbiAgICB9LCA5NTApO1xuICB9IGVsc2Uge1xuICAgIGF1ZGlvLnBsYXlTZngoJ21pc3MnLCB7IHZvbHVtZTogMC41NSB9KTtcbiAgICBkcmlmdFBpbGwuY2xhc3NMaXN0LnJlbW92ZSgnbG9ja2VkJyk7XG4gICAgZHJpZnRQaWxsLmNsYXNzTGlzdC5hZGQoJ3dhcm5pbmcnKTtcbiAgICBkcmlmdFRleHQudGV4dENvbnRlbnQgPSBgTUlTQUxJR05FRCAoJHtyZXN1bHQuYWNjdXJhY3lQY3R9JSkgXHUyMDE0IFJFQ0FMSUJSQVRFYDtcbiAgfVxufVxuXG4vLyBEaXJlY3QgQ2FudmFzIFBvaW50ZXIgRHJhZ2dpbmcgKE1vdXNlICsgVG91Y2gpXG5mdW5jdGlvbiBmaW5kSGFuZGxlQXQoc2NyZWVuUHQ6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSk6IHN0cmluZyB8IG51bGwge1xuICBjb25zdCBoYW5kbGVzID0gZ2V0SW50ZXJhY3RpdmVIYW5kbGVzKHBhcmFtcywgdnApO1xuICBjb25zdCBoaXRSYWRpdXMgPSB3aW5kb3cubWF0Y2hNZWRpYSgnKHBvaW50ZXI6IGNvYXJzZSknKS5tYXRjaGVzID8gMjggOiAyMDtcbiAgbGV0IGJlc3RJZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZXN0RCA9IGhpdFJhZGl1cztcbiAgZm9yIChjb25zdCBoIG9mIGhhbmRsZXMpIHtcbiAgICBjb25zdCBkID0gZGlzdChzY3JlZW5QdCwgaC5zY3JlZW4pO1xuICAgIGlmIChkIDwgYmVzdEQpIHtcbiAgICAgIGJlc3REID0gZDtcbiAgICAgIGJlc3RJZCA9IGguaWQ7XG4gICAgfVxuICB9XG4gIHJldHVybiBiZXN0SWQ7XG59XG5cbmZ1bmN0aW9uIGdldENhbnZhc1BvaW50ZXJQb3MoZTogUG9pbnRlckV2ZW50KTogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHtcbiAgY29uc3QgcmVjdCA9IGNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgcmV0dXJuIHsgeDogZS5jbGllbnRYIC0gcmVjdC5sZWZ0LCB5OiBlLmNsaWVudFkgLSByZWN0LnRvcCB9O1xufVxuXG5mdW5jdGlvbiBhcHBseUhhbmRsZURyYWcoaGFuZGxlSWQ6IHN0cmluZywgd29ybGRQdDogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9KTogdm9pZCB7XG4gIGlmIChoYW5kbGVJZCA9PT0gJ2NlbnRlcicpIHtcbiAgICBwYXJhbXMuaCA9IGNsYW1wKHJvdW5kMSh3b3JsZFB0LngpLCAtNi4wLCA1LjApO1xuICAgIHBhcmFtcy5rID0gY2xhbXAocm91bmQxKHdvcmxkUHQueSksIC00LjAsIDQuMCk7XG4gIH0gZWxzZSBpZiAoaGFuZGxlSWQgPT09ICdmb2N1czEnIHx8IGhhbmRsZUlkID09PSAnZm9jdXMyJykge1xuICAgIGlmIChwYXJhbXMua2luZCA9PT0gJ2VsbGlwc2UnKSB7XG4gICAgICBjb25zdCBkeCA9IHdvcmxkUHQueCAtIHBhcmFtcy5oO1xuICAgICAgY29uc3QgZHkgPSB3b3JsZFB0LnkgLSBwYXJhbXMuaztcbiAgICAgIGNvbnN0IGNOZXcgPSBjbGFtcChNYXRoLmh5cG90KGR4LCBkeSksIDAuMywgcGFyYW1zLmEgLSAwLjI1KTtcbiAgICAgIGxldCBhbmdEZWcgPSBNYXRoLmF0YW4yKGR5LCBkeCkgKiBSQUQyREVHO1xuICAgICAgaWYgKGhhbmRsZUlkID09PSAnZm9jdXMxJykgYW5nRGVnICs9IDE4MDtcbiAgICAgIHBhcmFtcy5hbmdsZSA9IG5vcm1hbGl6ZUFuZ2xlKGFuZ0RlZyk7XG4gICAgICBpZiAoY05ldyA+PSBwYXJhbXMuYSAtIDAuMykge1xuICAgICAgICBwYXJhbXMuYSA9IGNsYW1wKHJvdW5kMShjTmV3ICsgMC41KSwgMS44LCA2LjgpO1xuICAgICAgfVxuICAgICAgcGFyYW1zLmIgPSBjbGFtcChyb3VuZDEoTWF0aC5zcXJ0KE1hdGgubWF4KDEuMiAqIDEuMiwgcGFyYW1zLmEgKiBwYXJhbXMuYSAtIGNOZXcgKiBjTmV3KSkpLCAxLjIsIHBhcmFtcy5hIC0gMC4xNSk7XG4gICAgfSBlbHNlIGlmIChwYXJhbXMua2luZCA9PT0gJ3BhcmFib2xhJykge1xuICAgICAgY29uc3QgZHggPSB3b3JsZFB0LnggLSBwYXJhbXMuaDtcbiAgICAgIGNvbnN0IGR5ID0gd29ybGRQdC55IC0gcGFyYW1zLms7XG4gICAgICBwYXJhbXMucCA9IGNsYW1wKHJvdW5kMShNYXRoLmh5cG90KGR4LCBkeSkpLCAwLjYsIDMuNik7XG4gICAgICBwYXJhbXMuYW5nbGUgPSBub3JtYWxpemVBbmdsZShNYXRoLmF0YW4yKGR5LCBkeCkgKiBSQUQyREVHKTtcbiAgICB9IGVsc2UgaWYgKHBhcmFtcy5raW5kID09PSAnaHlwZXJib2xhJykge1xuICAgICAgY29uc3QgZHggPSB3b3JsZFB0LnggLSBwYXJhbXMuaDtcbiAgICAgIGNvbnN0IGR5ID0gd29ybGRQdC55IC0gcGFyYW1zLms7XG4gICAgICBjb25zdCBjTmV3ID0gY2xhbXAoTWF0aC5oeXBvdChkeCwgZHkpLCBwYXJhbXMuYSArIDAuMjUsIDUuMik7XG4gICAgICBwYXJhbXMuYW5nbGUgPSBub3JtYWxpemVBbmdsZShNYXRoLmF0YW4yKGR5LCBkeCkgKiBSQUQyREVHKTtcbiAgICAgIHBhcmFtcy5iID0gY2xhbXAocm91bmQxKE1hdGguc3FydChNYXRoLm1heCgwLjY0LCBjTmV3ICogY05ldyAtIHBhcmFtcy5hICogcGFyYW1zLmEpKSksIDAuOCwgMy44KTtcbiAgICB9XG4gIH0gZWxzZSBpZiAoaGFuZGxlSWQgPT09ICd2ZXJ0ZXgnKSB7XG4gICAgY29uc3QgZHggPSB3b3JsZFB0LnggLSBwYXJhbXMuaDtcbiAgICBjb25zdCBkeSA9IHdvcmxkUHQueSAtIHBhcmFtcy5rO1xuICAgIGNvbnN0IGFOZXcgPSBNYXRoLmh5cG90KGR4LCBkeSk7XG4gICAgcGFyYW1zLmFuZ2xlID0gbm9ybWFsaXplQW5nbGUoTWF0aC5hdGFuMihkeSwgZHgpICogUkFEMkRFRyk7XG4gICAgaWYgKHBhcmFtcy5raW5kID09PSAnZWxsaXBzZScpIHtcbiAgICAgIHBhcmFtcy5hID0gY2xhbXAocm91bmQxKGFOZXcpLCBNYXRoLm1heCgxLjgsIHBhcmFtcy5iICsgMC4yKSwgNi44KTtcbiAgICB9IGVsc2UgaWYgKHBhcmFtcy5raW5kID09PSAnaHlwZXJib2xhJykge1xuICAgICAgcGFyYW1zLmEgPSBjbGFtcChyb3VuZDEoYU5ldyksIDAuOCwgMy44KTtcbiAgICB9XG4gIH1cblxuICBpZiAocmF5QWN0aXZlICYmIHJheUV2YWx1YXRlZCkge1xuICAgIHJheUFjdGl2ZSA9IGZhbHNlO1xuICAgIHJlc29uYW5jZUdsb3cgPSAwO1xuICB9XG4gIHN5bmNDb25zb2xlUmVhZG91dHMoKTtcbn1cblxuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgZW5zdXJlQXVkaW9VbmxvY2tlZCgpO1xuICBpZiAoc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgY29uc3QgcHQgPSBnZXRDYW52YXNQb2ludGVyUG9zKGUpO1xuICBjb25zdCBmb3VuZCA9IGZpbmRIYW5kbGVBdChwdCk7XG4gIGlmIChmb3VuZCkge1xuICAgIGRyYWdIYW5kbGUgPSBmb3VuZDtcbiAgICBhY3RpdmVQb2ludGVySWQgPSBlLnBvaW50ZXJJZDtcbiAgICBjYW52YXMuc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICAgIGF1ZGlvLnBsYXlTZngoJ3RpY2snLCB7IHZvbHVtZTogMC4zNSB9KTtcbiAgfVxufSk7XG5cbmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gIGNvbnN0IHB0ID0gZ2V0Q2FudmFzUG9pbnRlclBvcyhlKTtcbiAgaWYgKGRyYWdIYW5kbGUgJiYgYWN0aXZlUG9pbnRlcklkID09PSBlLnBvaW50ZXJJZCAmJiBzY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgIGFwcGx5SGFuZGxlRHJhZyhkcmFnSGFuZGxlLCBzY3JlZW5Ub1dvcmxkKHB0LCB2cCkpO1xuICB9IGVsc2UgaWYgKHNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgaG92ZXJIYW5kbGUgPSBmaW5kSGFuZGxlQXQocHQpO1xuICAgIGNhbnZhcy5zdHlsZS5jdXJzb3IgPSBob3ZlckhhbmRsZSA/ICdncmFiJyA6ICdjcm9zc2hhaXInO1xuICB9XG59KTtcblxuY29uc3QgcmVsZWFzZURyYWcgPSAoZTogUG9pbnRlckV2ZW50KSA9PiB7XG4gIGlmIChhY3RpdmVQb2ludGVySWQgPT09IGUucG9pbnRlcklkKSB7XG4gICAgZHJhZ0hhbmRsZSA9IG51bGw7XG4gICAgYWN0aXZlUG9pbnRlcklkID0gbnVsbDtcbiAgICBjYW52YXMuc3R5bGUuY3Vyc29yID0gJ2Nyb3NzaGFpcic7XG4gIH1cbn07XG5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgcmVsZWFzZURyYWcpO1xuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCByZWxlYXNlRHJhZyk7XG5cbi8vIEJ1dHRvbnMgJiBPdmVybGF5c1xuYnRuU3RhcnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gIGVuc3VyZUF1ZGlvVW5sb2NrZWQoKTtcbiAgZG9jdW1lbnQuYm9keS5jbGFzc0xpc3QucmVtb3ZlKCd0aXRsZS1hY3RpdmUnKTtcbiAgdGl0bGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICBzY3JlZW4gPSAncGxheWluZyc7XG4gIHNjb3JlID0gMDtcbiAgZmlyc3RUcnlDb3VudCA9IDA7XG4gIHJlc2l6ZUNhbnZhcygpO1xuICBsb2FkTGV2ZWwoMCk7XG59KTtcblxuYnRuTmV4dC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgZW5zdXJlQXVkaW9VbmxvY2tlZCgpO1xuICBjbGVhck92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gIHNjcmVlbiA9ICdwbGF5aW5nJztcbiAgbG9hZExldmVsKGxldmVsSW5kZXggKyAxKTtcbn0pO1xuXG5idG5SZXBsYXkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gIGVuc3VyZUF1ZGlvVW5sb2NrZWQoKTtcbiAgdmljdG9yeU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gIHNjcmVlbiA9ICdwbGF5aW5nJztcbiAgc2NvcmUgPSAwO1xuICBmaXJzdFRyeUNvdW50ID0gMDtcbiAgbG9hZExldmVsKDApO1xufSk7XG5cbmJ0bkxhdW5jaC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IGxhdW5jaFRlc3RSYXlzKCkpO1xuXG5idG5IaW50LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICBlbnN1cmVBdWRpb1VubG9ja2VkKCk7XG4gIGhpbnRUb2FzdC5jbGFzc0xpc3QudG9nZ2xlKCd2aXNpYmxlJyk7XG4gIGF1ZGlvLnBsYXlTZngoJ3RpY2snLCB7IHZvbHVtZTogMC4zIH0pO1xufSk7XG5cbmJ0blJlc2V0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICBlbnN1cmVBdWRpb1VubG9ja2VkKCk7XG4gIGNvbnN0IGxldmVsID0gTEVWRUxTW2xldmVsSW5kZXhdO1xuICBwYXJhbXMgPSBzdHJ1Y3R1cmVkQ2xvbmUobGV2ZWwuaW5pdGlhbFBhcmFtcyk7XG4gIHJheUFjdGl2ZSA9IGZhbHNlO1xuICByZXNvbmFuY2VHbG93ID0gMDtcbiAgYXVkaW8ucGxheVNmeCgndGljaycsIHsgdm9sdW1lOiAwLjM1IH0pO1xuICBzeW5jQ29uc29sZVJlYWRvdXRzKCk7XG59KTtcblxuYnRuTXV0ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgZW5zdXJlQXVkaW9VbmxvY2tlZCgpO1xuICBjb25zdCBtdXRlZCA9IGF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgYnRuTXV0ZS50ZXh0Q29udGVudCA9IG11dGVkID8gJ1NGWCBPRkYnIDogJ1NGWCBPTic7XG4gIGlmICghbXV0ZWQpIHtcbiAgICBhdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4zNiwgZmFkZU1zOiAzMDAgfSk7XG4gIH1cbn0pO1xuXG4vLyBLZXlib2FyZCBjb250cm9sc1xud2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICBpZiAoZS5jb2RlID09PSAnU3BhY2UnIHx8IGUuY29kZSA9PT0gJ0VudGVyJykge1xuICAgIGlmIChzY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGJ0blN0YXJ0LmNsaWNrKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChzY3JlZW4gPT09ICdsZXZlbF9jbGVhcicpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGJ0bk5leHQuY2xpY2soKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHNjcmVlbiA9PT0gJ2dhbWVvdmVyJykge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgYnRuUmVwbGF5LmNsaWNrKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChlLmNvZGUgPT09ICdTcGFjZScgJiYgc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGxhdW5jaFRlc3RSYXlzKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICB9XG4gIGlmIChlLmNvZGUgPT09ICdLZXlSJyAmJiBzY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgIGJ0blJlc2V0LmNsaWNrKCk7XG4gICAgcmV0dXJuO1xuICB9XG4gIGtleXNEb3duLmFkZChlLmNvZGUpO1xufSk7XG5cbndpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXl1cCcsIChlKSA9PiB7XG4gIGtleXNEb3duLmRlbGV0ZShlLmNvZGUpO1xufSk7XG5cbmZ1bmN0aW9uIHBvbGxLZXlib2FyZEFuZEdhbWVwYWQoZHQ6IG51bWJlcik6IHZvaWQge1xuICBpZiAoc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgbGV0IGR4ID0gMDtcbiAgbGV0IGR5ID0gMDtcbiAgbGV0IGRBbmcgPSAwO1xuICBsZXQgZFByaW0gPSAwO1xuXG4gIGlmIChrZXlzRG93bi5oYXMoJ0Fycm93TGVmdCcpIHx8IGtleXNEb3duLmhhcygnS2V5QScpKSBkeCAtPSAxO1xuICBpZiAoa2V5c0Rvd24uaGFzKCdBcnJvd1JpZ2h0JykgfHwga2V5c0Rvd24uaGFzKCdLZXlEJykpIGR4ICs9IDE7XG4gIGlmIChrZXlzRG93bi5oYXMoJ0Fycm93VXAnKSB8fCBrZXlzRG93bi5oYXMoJ0tleVcnKSkgZHkgKz0gMTtcbiAgaWYgKGtleXNEb3duLmhhcygnQXJyb3dEb3duJykgfHwga2V5c0Rvd24uaGFzKCdLZXlTJykpIGR5IC09IDE7XG4gIGlmIChrZXlzRG93bi5oYXMoJ0tleVEnKSkgZEFuZyArPSAxO1xuICBpZiAoa2V5c0Rvd24uaGFzKCdLZXlFJykpIGRBbmcgLT0gMTtcbiAgaWYgKGtleXNEb3duLmhhcygnQnJhY2tldExlZnQnKSkgZFByaW0gLT0gMTtcbiAgaWYgKGtleXNEb3duLmhhcygnQnJhY2tldFJpZ2h0JykpIGRQcmltICs9IDE7XG5cbiAgLy8gSGFyZHdhcmUgR2FtZXBhZCBBUEkgc3VwcG9ydFxuICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzID8gbmF2aWdhdG9yLmdldEdhbWVwYWRzKCkgOiBbXTtcbiAgZm9yIChjb25zdCBwYWQgb2YgcGFkcykge1xuICAgIGlmICghcGFkKSBjb250aW51ZTtcbiAgICBpZiAoTWF0aC5hYnMocGFkLmF4ZXNbMF0gfHwgMCkgPiAwLjIpIGR4ICs9IHBhZC5heGVzWzBdO1xuICAgIGlmIChNYXRoLmFicyhwYWQuYXhlc1sxXSB8fCAwKSA+IDAuMikgZHkgLT0gcGFkLmF4ZXNbMV07XG4gICAgaWYgKE1hdGguYWJzKHBhZC5heGVzWzJdIHx8IDApID4gMC4yNSkgZEFuZyAtPSBwYWQuYXhlc1syXTtcbiAgICBpZiAoTWF0aC5hYnMocGFkLmF4ZXNbM10gfHwgMCkgPiAwLjI1KSBkUHJpbSAtPSBwYWQuYXhlc1szXTtcbiAgICBjb25zdCBsYXVuY2hQcmVzc2VkID0gQm9vbGVhbihwYWQuYnV0dG9uc1swXT8ucHJlc3NlZCk7XG4gICAgaWYgKGxhdW5jaFByZXNzZWQgJiYgIXByZXZHYW1lcGFkTGF1bmNoKSB7XG4gICAgICBsYXVuY2hUZXN0UmF5cygpO1xuICAgIH1cbiAgICBwcmV2R2FtZXBhZExhdW5jaCA9IGxhdW5jaFByZXNzZWQ7XG4gIH1cblxuICBsZXQgY2hhbmdlZCA9IGZhbHNlO1xuICBpZiAoTWF0aC5hYnMoZHgpID4gMC4wMSkge1xuICAgIHBhcmFtcy5oID0gY2xhbXAocGFyYW1zLmggKyBkeCAqIDIuNCAqIGR0LCAtNi4wLCA1LjApO1xuICAgIGNoYW5nZWQgPSB0cnVlO1xuICB9XG4gIGlmIChNYXRoLmFicyhkeSkgPiAwLjAxKSB7XG4gICAgcGFyYW1zLmsgPSBjbGFtcChwYXJhbXMuayArIGR5ICogMi40ICogZHQsIC00LjAsIDQuMCk7XG4gICAgY2hhbmdlZCA9IHRydWU7XG4gIH1cbiAgaWYgKE1hdGguYWJzKGRBbmcpID4gMC4wMSkge1xuICAgIHBhcmFtcy5hbmdsZSA9IG5vcm1hbGl6ZUFuZ2xlKHBhcmFtcy5hbmdsZSArIGRBbmcgKiA0MiAqIGR0KTtcbiAgICBjaGFuZ2VkID0gdHJ1ZTtcbiAgfVxuICBpZiAoTWF0aC5hYnMoZFByaW0pID4gMC4wMSkge1xuICAgIGlmIChwYXJhbXMua2luZCA9PT0gJ3BhcmFib2xhJykge1xuICAgICAgcGFyYW1zLnAgPSBjbGFtcChwYXJhbXMucCArIGRQcmltICogMS40ICogZHQsIDAuNiwgMy42KTtcbiAgICB9IGVsc2Uge1xuICAgICAgcGFyYW1zLmEgPSBjbGFtcChwYXJhbXMuYSArIGRQcmltICogMS42ICogZHQsIDEuMCwgNi44KTtcbiAgICB9XG4gICAgY2hhbmdlZCA9IHRydWU7XG4gIH1cblxuICBpZiAoY2hhbmdlZCkge1xuICAgIHN5bmNDb25zb2xlUmVhZG91dHMoKTtcbiAgfVxufVxuXG4vLyBEZW1vIGFuaW1hdGlvbiBwYXJhbWV0ZXJzIGZvciBUaXRsZSBTY3JlZW4gKGxpdmUgYW5pbWF0ZWQgd2hpc3BlcmluZyBnYWxsZXJ5ISlcbmNvbnN0IHRpdGxlRGVtb0xldmVsID0gc3RydWN0dXJlZENsb25lKExFVkVMU1swXSk7XG5jb25zdCB0aXRsZURlbW9QYXJhbXM6IENvbmljUGFyYW1zID0gc3RydWN0dXJlZENsb25lKExFVkVMU1swXS5zb2x1dGlvblBhcmFtcyk7XG5cbmZ1bmN0aW9uIHN0ZXBTaW11bGF0aW9uKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgaWYgKHBhdXNlZCkgcmV0dXJuO1xuICBzaW1UaW1lICs9IGR0O1xuXG4gIC8vIFVwZGF0ZSBwYXJ0aWNsZXMgJiByZXNvbmFuY2UgcmluZ3NcbiAgZm9yIChsZXQgaSA9IHBhcnRpY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgIGNvbnN0IHAgPSBwYXJ0aWNsZXNbaV07XG4gICAgcC54ICs9IHAudnggKiBkdDtcbiAgICBwLnkgKz0gcC52eSAqIGR0O1xuICAgIHAudnggKj0gMC45NDtcbiAgICBwLnZ5ICo9IDAuOTQ7XG4gICAgcC5saWZlIC09IGR0O1xuICAgIGlmIChwLmxpZmUgPD0gMCkgcGFydGljbGVzLnNwbGljZShpLCAxKTtcbiAgfVxuICBmb3IgKGxldCBpID0gcmluZ3MubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICBjb25zdCByID0gcmluZ3NbaV07XG4gICAgci5yYWRpdXMgKz0gKHIubWF4UmFkaXVzIC0gci5yYWRpdXMpICogTWF0aC5taW4oMSwgZHQgKiA0LjIpICsgZHQgKiAxLjE7XG4gICAgci5hbHBoYSAtPSBkdCAqIDAuOTU7XG4gICAgaWYgKHIuYWxwaGEgPD0gMCkgcmluZ3Muc3BsaWNlKGksIDEpO1xuICB9XG5cbiAgaWYgKHNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgIC8vIEdlbnRsZSBhbmltYXRlZCB3aGlzcGVyaW5nIGdhbGxlcnkgZGVtbyBiZWhpbmQgdGl0bGUgb3ZlcmxheVxuICAgIHRpdGxlRGVtb1BhcmFtcy5hbmdsZSA9IE1hdGguc2luKHNpbVRpbWUgKiAwLjM1KSAqIDg7XG4gICAgY29uc3QgcmFkID0gdGl0bGVEZW1vUGFyYW1zLmFuZ2xlICogREVHMlJBRDtcbiAgICB0aXRsZURlbW9MZXZlbC50cmFuc21pdHRlciA9IHsgeDogLTMgKiBNYXRoLmNvcyhyYWQpLCB5OiAtMyAqIE1hdGguc2luKHJhZCkgfTtcbiAgICB0aXRsZURlbW9MZXZlbC5yZWNlaXZlciA9IHsgeDogMyAqIE1hdGguY29zKHJhZCksIHk6IDMgKiBNYXRoLnNpbihyYWQpIH07XG4gICAgYWN0aXZlUmF5cyA9IHRyYWNlT3B0aWNhbFJheXModGl0bGVEZW1vUGFyYW1zLCB0aXRsZURlbW9MZXZlbCk7XG4gICAgcmF5QWN0aXZlID0gdHJ1ZTtcbiAgICByYXlQcm9ncmVzcyA9IChzaW1UaW1lICogMC41NSkgJSAxLjI1O1xuICAgIHJlc29uYW5jZUdsb3cgPSByYXlQcm9ncmVzcyA+IDAuNzIgPyAwLjU1ICsgMC4zNSAqIE1hdGguc2luKHNpbVRpbWUgKiA2KSA6IDAuMjU7XG4gICAgcmV0dXJuO1xuICB9XG5cbiAgcG9sbEtleWJvYXJkQW5kR2FtZXBhZChkdCk7XG5cbiAgY29uc3QgbGV2ZWwgPSBMRVZFTFNbbGV2ZWxJbmRleF07XG4gIGNvbnN0IGlzRHJpZnRpbmcgPVxuICAgIHNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmXG4gICAgIWRyYWdIYW5kbGUgJiZcbiAgICAhcmF5QWN0aXZlICYmXG4gICAgbGV2ZWxFbGFwc2VkID49IGxldmVsLmRyaWZ0RGVsYXk7XG5cbiAgaWYgKHNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgbGV2ZWxFbGFwc2VkICs9IGR0O1xuICAgIGlmIChkcmlmdEFsZXJ0Q29vbGRvd24gPiAwKSBkcmlmdEFsZXJ0Q29vbGRvd24gLT0gZHQ7XG5cbiAgICAvLyBGb2NpIERyaWZ0IG1lY2hhbmljOiBzbG93bHkgcHVsbHMgZm9jaSBhcGFydCBzbyBwbGF5ZXIgbXVzdCByZWNhbGlicmF0ZVxuICAgIGlmIChpc0RyaWZ0aW5nKSB7XG4gICAgICBjb25zdCByYXRlID0gbGV2ZWwuZHJpZnRSYXRlICogZHQ7XG4gICAgICBpZiAocGFyYW1zLmtpbmQgPT09ICdlbGxpcHNlJykge1xuICAgICAgICAvLyBTbG93bHkgc2hyaW5rcyBiIHNvIGZvY2kgZHJpZnQgb3V0d2FyZCAoYyA9IHNxcnQoYV4yIC0gYl4yKSBncm93cylcbiAgICAgICAgcGFyYW1zLmIgPSBjbGFtcChwYXJhbXMuYiAtIHJhdGUsIDEuMiwgcGFyYW1zLmEgLSAwLjE1KTtcbiAgICAgIH0gZWxzZSBpZiAocGFyYW1zLmtpbmQgPT09ICdwYXJhYm9sYScpIHtcbiAgICAgICAgLy8gRm9jYWwgZGlzdGFuY2UgcCBzbG93bHkgZXhwYW5kc1xuICAgICAgICBwYXJhbXMucCA9IGNsYW1wKHBhcmFtcy5wICsgcmF0ZSAqIDAuOSwgMC42LCAzLjYpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gSHlwZXJib2xhIGIgZ3Jvd3Mgc28gZm9jaSBjID0gc3FydChhXjIrYl4yKSBkcmlmdCBhcGFydFxuICAgICAgICBwYXJhbXMuYiA9IGNsYW1wKHBhcmFtcy5iICsgcmF0ZSwgMC44LCAzLjgpO1xuICAgICAgfVxuICAgICAgc3luY0NvbnNvbGVSZWFkb3V0cygpO1xuXG4gICAgICBpZiAoZHJpZnRBbGVydENvb2xkb3duIDw9IDAgJiYgbGFzdEFsaWduZWRQY3QgPCA4OCkge1xuICAgICAgICBhdWRpby5wbGF5U2Z4KCdkcmlmdCcsIHsgdm9sdW1lOiAwLjI2LCBtaW5HYXBNczogMzIwMCB9KTtcbiAgICAgICAgZHJpZnRBbGVydENvb2xkb3duID0gNC4yO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBkcmlmdCBzdGF0dXMgcGlsbFxuICAgIGlmIChyZXNvbmFuY2VHbG93ID4gMC4yKSB7XG4gICAgICBkcmlmdFBpbGwuY2xhc3NOYW1lID0gJ2RyaWZ0LXBpbGwgbG9ja2VkJztcbiAgICAgIGRyaWZ0VGV4dC50ZXh0Q29udGVudCA9ICdFTEVDVFJJQyBCTFVFIFJFU09OQU5DRSBMT0NLRUQnO1xuICAgIH0gZWxzZSBpZiAoaXNEcmlmdGluZykge1xuICAgICAgZHJpZnRQaWxsLmNsYXNzTmFtZSA9ICdkcmlmdC1waWxsIHdhcm5pbmcnO1xuICAgICAgZHJpZnRUZXh0LnRleHRDb250ZW50ID0gJ0ZPQ0kgRFJJRlRJTkcgXHUyMDE0IFJFQ0FMSUJSQVRFJztcbiAgICB9IGVsc2Uge1xuICAgICAgZHJpZnRQaWxsLmNsYXNzTmFtZSA9ICdkcmlmdC1waWxsJztcbiAgICAgIGRyaWZ0VGV4dC50ZXh0Q29udGVudCA9XG4gICAgICAgIGxhc3RBbGlnbmVkUGN0ID49IDg2ID8gJ0FMSUdOTUVOVCBPUFRJTUFMIFx1MjAxNCBSRUFEWSBUTyBMQVVOQ0gnIDogJ0NBTElCUkFURSBFUVVBVElPTiBPUiBEUkFHIEZPQ0knO1xuICAgIH1cbiAgfVxuXG4gIC8vIEFkdmFuY2UgbGF1bmNoZWQgcmF5cyAvIHByb2Jlc1xuICBpZiAocmF5QWN0aXZlKSB7XG4gICAgcmF5UHJvZ3Jlc3MgKz0gZHQgKiAxLjM1O1xuICAgIGlmICghcmVmbGVjdFNvdW5kUGxheWVkICYmIHJheVByb2dyZXNzID49IDAuNDUpIHtcbiAgICAgIHJlZmxlY3RTb3VuZFBsYXllZCA9IHRydWU7XG4gICAgICBhdWRpby5wbGF5U2Z4KCdyZWZsZWN0JywgeyB2b2x1bWU6IDAuNTUgfSk7XG4gICAgICBmb3IgKGNvbnN0IHIgb2YgYWN0aXZlUmF5cykge1xuICAgICAgICBpZiAoci5ib3VuY2VQb2ludCkge1xuICAgICAgICAgIHNwYXduU3BhcmtzKHIuYm91bmNlUG9pbnQsICcjN2RkM2ZjJywgNCwgMS41KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgICBpZiAoIXJheUV2YWx1YXRlZCAmJiByYXlQcm9ncmVzcyA+PSAxLjApIHtcbiAgICAgIHJheUV2YWx1YXRlZCA9IHRydWU7XG4gICAgICBoYW5kbGVDb252ZXJnZW5jZVJlc3VsdCgpO1xuICAgIH1cbiAgfVxuXG4gIGlmIChyZXNvbmFuY2VHbG93ID4gMCAmJiBzY3JlZW4gPT09ICdwbGF5aW5nJyAmJiAhcmF5QWN0aXZlKSB7XG4gICAgcmVzb25hbmNlR2xvdyA9IE1hdGgubWF4KDAsIHJlc29uYW5jZUdsb3cgLSBkdCAqIDAuNik7XG4gIH1cbn1cblxuZnVuY3Rpb24gcmVuZGVyRnJhbWUoKTogdm9pZCB7XG4gIGNvbnN0IGxldmVsID0gc2NyZWVuID09PSAndGl0bGUnID8gdGl0bGVEZW1vTGV2ZWwgOiBMRVZFTFNbbGV2ZWxJbmRleF07XG4gIGNvbnN0IGFjdGl2ZVBhcmFtcyA9IHNjcmVlbiA9PT0gJ3RpdGxlJyA/IHRpdGxlRGVtb1BhcmFtcyA6IHBhcmFtcztcbiAgY29uc3QgaXNEcmlmdGluZyA9XG4gICAgc2NyZWVuID09PSAncGxheWluZycgJiZcbiAgICAhZHJhZ0hhbmRsZSAmJlxuICAgICFyYXlBY3RpdmUgJiZcbiAgICBsZXZlbEVsYXBzZWQgPj0gbGV2ZWwuZHJpZnREZWxheTtcblxuICByZW5kZXJCbHVlcHJpbnRTY2VuZShjdHgsIHZwLCB7XG4gICAgdGltZTogc2ltVGltZSxcbiAgICBwYXJhbXM6IGFjdGl2ZVBhcmFtcyxcbiAgICBsZXZlbCxcbiAgICByYXlzOiBhY3RpdmVSYXlzLFxuICAgIHJheVByb2dyZXNzLFxuICAgIHJheUFjdGl2ZSxcbiAgICByZXNvbmFuY2VHbG93LFxuICAgIGRyaWZ0aW5nOiBpc0RyaWZ0aW5nLFxuICAgIGRyYWdIYW5kbGUsXG4gICAgaG92ZXJIYW5kbGUsXG4gICAgcGFydGljbGVzLFxuICAgIHJpbmdzLFxuICAgIGJnSW1hZ2UsXG4gIH0pO1xufVxuXG4vLyBNYWluIHJlcXVlc3RBbmltYXRpb25GcmFtZSBsb29wXG5sZXQgbGFzdEZyYW1lTXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbmZ1bmN0aW9uIGxvb3Aobm93TXM6IG51bWJlcik6IHZvaWQge1xuICBjb25zdCBkdCA9IE1hdGgubWluKDAuMDUsIE1hdGgubWF4KDAsIChub3dNcyAtIGxhc3RGcmFtZU1zKSAvIDEwMDApKTtcbiAgbGFzdEZyYW1lTXMgPSBub3dNcztcbiAgc3RlcFNpbXVsYXRpb24oZHQpO1xuICByZW5kZXJGcmFtZSgpO1xuICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUobG9vcCk7XG59XG5cbi8vIERldmljZS1hd2FyZSBjb250cm9sIGhpbnQgY29weVxuaWYgKHdpbmRvdy5tYXRjaE1lZGlhKCcocG9pbnRlcjogY29hcnNlKScpLm1hdGNoZXMpIHtcbiAgY29udHJvbHNGb290bm90ZS50ZXh0Q29udGVudCA9ICdEcmFnIEZvY2kgSGFuZGxlcyBcdTAwQjcgVHVuZSBTbGlkZXJzIFx1MDBCNyBUYXAgTGF1bmNoJztcbn1cblxuLy8gRXhwb3NlIHdpbmRvdy5nYW1lIGhhbmRsZSBmb3IgZGV0ZXJtaW5pc3RpYyB0ZXN0aW5nICYgZGVidWdnaW5nXG5jb25zdCBnYW1lSGFuZGxlOiBHYW1lSGFuZGxlID0ge1xuICBnZXQgc3RhdGUoKTogR2FtZVN0YXRlU25hcHNob3Qge1xuICAgIGNvbnN0IGxldmVsID0gTEVWRUxTW2xldmVsSW5kZXhdO1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW4sXG4gICAgICBzY29yZSxcbiAgICAgIGJlc3RTY29yZSxcbiAgICAgIGxpdmVzOiAzLFxuICAgICAgbGV2ZWxJbmRleCxcbiAgICAgIGxldmVsSWQ6IGxldmVsLmlkLFxuICAgICAgY29uaWNLaW5kOiBwYXJhbXMua2luZCxcbiAgICAgIGFsaWdubWVudFBjdDogbGFzdEFsaWduZWRQY3QsXG4gICAgICBhdHRlbXB0cyxcbiAgICAgIGZpcnN0VHJ5Q291bnQsXG4gICAgICBkcmlmdGluZzogc2NyZWVuID09PSAncGxheWluZycgJiYgIWRyYWdIYW5kbGUgJiYgIXJheUFjdGl2ZSAmJiBsZXZlbEVsYXBzZWQgPj0gbGV2ZWwuZHJpZnREZWxheSxcbiAgICAgIHJlc29uYW5jZUFjdGl2ZTogcmVzb25hbmNlR2xvdyA+IDAuMixcbiAgICAgIHBsYXllcjoge1xuICAgICAgICB4OiBwYXJhbXMuaCxcbiAgICAgICAgeTogcGFyYW1zLmssXG4gICAgICAgIGg6IHBhcmFtcy5oLFxuICAgICAgICBrOiBwYXJhbXMuayxcbiAgICAgICAgYTogcGFyYW1zLmEsXG4gICAgICAgIGI6IHBhcmFtcy5iLFxuICAgICAgICBwOiBwYXJhbXMucCxcbiAgICAgICAgYW5nbGU6IHBhcmFtcy5hbmdsZSxcbiAgICAgIH0sXG4gICAgfTtcbiAgfSxcbiAgc2ltKHNlY29uZHM6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5yb3VuZChzZWNvbmRzICogNjApKTtcbiAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgIHN0ZXBTaW11bGF0aW9uKGR0KTtcbiAgICB9XG4gICAgcmVuZGVyRnJhbWUoKTtcbiAgfSxcbiAgcGF1c2UoKTogdm9pZCB7XG4gICAgcGF1c2VkID0gdHJ1ZTtcbiAgfSxcbiAgcmVzdW1lKCk6IHZvaWQge1xuICAgIHBhdXNlZCA9IGZhbHNlO1xuICB9LFxuICBsYXVuY2goKTogdm9pZCB7XG4gICAgbGF1bmNoVGVzdFJheXMoKTtcbiAgfSxcbiAgc2VsZWN0TGV2ZWwoaW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIGRvY3VtZW50LmJvZHkuY2xhc3NMaXN0LnJlbW92ZSgndGl0bGUtYWN0aXZlJyk7XG4gICAgdGl0bGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICByZXNpemVDYW52YXMoKTtcbiAgICBsb2FkTGV2ZWwoaW5kZXgpO1xuICB9LFxuICBzZXRQYXJhbXMocGFydGlhbDogUGFydGlhbDxDb25pY1BhcmFtcz4pOiB2b2lkIHtcbiAgICBwYXJhbXMgPSB7IC4uLnBhcmFtcywgLi4ucGFydGlhbCB9O1xuICAgIHN5bmNDb25zb2xlUmVhZG91dHMoKTtcbiAgfSxcbiAgc25hcFRvU29sdXRpb24oKTogdm9pZCB7XG4gICAgcGFyYW1zID0gc3RydWN0dXJlZENsb25lKExFVkVMU1tsZXZlbEluZGV4XS5zb2x1dGlvblBhcmFtcyk7XG4gICAgc3luY0NvbnNvbGVSZWFkb3V0cygpO1xuICB9LFxufTtcblxud2luZG93LmdhbWUgPSBnYW1lSGFuZGxlO1xuXG4vLyBIeWRyYXRlIHBlcnNpc3RlbnQgc2F2ZSBkYXRhICYgYm9vdFxuYXN5bmMgZnVuY3Rpb24gYm9vdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgcmVzaXplQ2FudmFzKCk7XG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCByZXNpemVDYW52YXMpO1xuXG4gIHRyeSB7XG4gICAgYXdhaXQgZG9jdW1lbnQuZm9udHMucmVhZHk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBmb250IHJlYWRpbmVzcyBlcnJvcnNcbiAgfVxuXG4gIHRyeSB7XG4gICAgY29uc3Qgc2F2ZWRIaWdoID0gYXdhaXQgbG9hZFN0YXRlPG51bWJlcj4oJ2hpZ2hfc2NvcmUnLCAwKTtcbiAgICBjb25zdCBzYXZlZFNsb3QgPSBhd2FpdCBsb2FkU3RhdGU8UGVyc2lzdGVkRGF0YT4oJ3NhdmVfc2xvdF8xJywgREVGQVVMVF9TQVZFKTtcbiAgICBiZXN0U2NvcmUgPSBNYXRoLm1heChcbiAgICAgIE51bWJlci5pc0Zpbml0ZShzYXZlZEhpZ2gpID8gc2F2ZWRIaWdoIDogMCxcbiAgICAgIE51bWJlci5pc0Zpbml0ZShzYXZlZFNsb3Q/LmJlc3RTY29yZSkgPyBzYXZlZFNsb3QuYmVzdFNjb3JlIDogMCxcbiAgICApO1xuICAgIGlmIChBcnJheS5pc0FycmF5KHNhdmVkU2xvdD8uY29tcGxldGVkTGV2ZWxzKSkge1xuICAgICAgY29tcGxldGVkTGV2ZWxzID0gbmV3IFNldChzYXZlZFNsb3QuY29tcGxldGVkTGV2ZWxzLmZpbHRlcigobikgPT4gTnVtYmVyLmlzRmluaXRlKG4pKSk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBVc2UgZGVmYXVsdHNcbiAgfVxuXG4gIHJlZ2lzdGVyQXV0b1NhdmUoXG4gICAgKCkgPT4gKHtcbiAgICAgIGhpZ2hfc2NvcmU6IE1hdGgubWF4KGJlc3RTY29yZSwgc2NvcmUpLFxuICAgICAgc2F2ZV9zbG90XzE6IHtcbiAgICAgICAgYmVzdFNjb3JlOiBNYXRoLm1heChiZXN0U2NvcmUsIHNjb3JlKSxcbiAgICAgICAgY29tcGxldGVkTGV2ZWxzOiBBcnJheS5mcm9tKGNvbXBsZXRlZExldmVscyksXG4gICAgICB9LFxuICAgIH0pLFxuICAgIHsgaW50ZXJ2YWxNczogMTIwMDAgfSxcbiAgKTtcblxuICBidG5NdXRlLnRleHRDb250ZW50ID0gYXVkaW8uaXNNdXRlZCgpID8gJ1NGWCBPRkYnIDogJ1NGWCBPTic7XG4gIGxvYWRMZXZlbCgwKTtcbiAgLy8gS2VlcCB0aXRsZSBzY3JlZW4gYWN0aXZlIG9uIGJvb3RcbiAgc2NyZWVuID0gJ3RpdGxlJztcbiAgdGl0bGVPdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuXG4gIHJlcXVlc3RBbmltYXRpb25GcmFtZShsb29wKTtcbn1cblxuYm9vdCgpO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7QUE0REEsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQsV0FBUyxnQkFBOEM7QUFDckQsV0FBUSxXQUErQztBQUFBLEVBQ3pEO0FBRUEsV0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixRQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxhQUFPLFFBQVEsT0FBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxJQUMzRDtBQUNBLFdBQU8sSUFBSSxRQUFXLENBQUMsU0FBUyxXQUFXO0FBQ3pDLFVBQUksVUFBVTtBQUNkLFlBQU0sUUFBUSxXQUFXLE1BQU07QUFDN0IsWUFBSSxRQUFTO0FBQ2Isa0JBQVU7QUFDVix5QkFBaUIsSUFBSSxPQUFPO0FBQzVCLGdCQUFRO0FBQUEsVUFDTjtBQUFBLFFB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QztBQUN6RCxZQUFNLFlBQVksTUFBTSxVQUF5QixlQUFlLFlBQVk7QUFDNUUsa0JBQVksS0FBSztBQUFBLFFBQ2YsT0FBTyxTQUFTLFNBQVMsSUFBSSxZQUFZO0FBQUEsUUFDekMsT0FBTyxTQUFTLFdBQVcsU0FBUyxJQUFJLFVBQVUsWUFBWTtBQUFBLE1BQ2hFO0FBQ0EsVUFBSSxNQUFNLFFBQVEsV0FBVyxlQUFlLEdBQUc7QUFDN0MsMEJBQWtCLElBQUksSUFBSSxVQUFVLGdCQUFnQixPQUFPLENBQUMsTUFBTSxPQUFPLFNBQVMsQ0FBQyxDQUFDLENBQUM7QUFBQSxNQUN2RjtBQUFBLElBQ0YsUUFBUTtBQUFBLElBRVI7QUFFQTtBQUFBLE1BQ0UsT0FBTztBQUFBLFFBQ0wsWUFBWSxLQUFLLElBQUksV0FBVyxLQUFLO0FBQUEsUUFDckMsYUFBYTtBQUFBLFVBQ1gsV0FBVyxLQUFLLElBQUksV0FBVyxLQUFLO0FBQUEsVUFDcEMsaUJBQWlCLE1BQU0sS0FBSyxlQUFlO0FBQUEsUUFDN0M7QUFBQSxNQUNGO0FBQUEsTUFDQSxFQUFFLFlBQVksS0FBTTtBQUFBLElBQ3RCO0FBRUEsWUFBUSxjQUFjLE1BQU0sUUFBUSxJQUFJLFlBQVk7QUFDcEQsY0FBVSxDQUFDO0FBRVgsYUFBUztBQUNULGlCQUFhLFVBQVUsT0FBTyxRQUFRO0FBRXRDLDBCQUFzQixJQUFJO0FBQUEsRUFDNUI7QUFFQSxPQUFLOyIsCiAgIm5hbWVzIjogWyJjdHgiLCAicGFyYW1zIiwgImMiLCAiZSIsICJlbmRXIiwgInB0cyIsICJtaW5EIiwgInZwIiwgInBhcmFtcyIsICJjdHgiLCAiYmdJbWFnZSIsICJyZXNvbmFuY2VHbG93IiwgInBhcnRpY2xlcyIsICJyaW5ncyJdCn0K
