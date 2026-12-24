// src/main.ts
import * as THREE6 from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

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

// src/physics.ts
var ROOF_TIERS = [
  {
    id: 0,
    name: "Dark Shingle",
    albedo: 0.16,
    cost: 0,
    colorHex: "#353a42",
    desc: "Absorbs 84% of solar radiation"
  },
  {
    id: 1,
    name: "Ceramic Tile",
    albedo: 0.56,
    cost: 3200,
    colorHex: "#c6734d",
    desc: "Reflects 56% of solar heat"
  },
  {
    id: 2,
    name: "Cool-Roof Coat",
    albedo: 0.88,
    cost: 6200,
    colorHex: "#edf3f8",
    desc: "Reflects 88% of tropical sun"
  }
];
var INSULATION_TIERS = [
  {
    id: 0,
    name: "R-11 Basic",
    rValueWall: 11,
    rValueRoof: 15,
    cost: 0,
    thicknessVisual: 0.16,
    desc: "Baseline tropical frame wall"
  },
  {
    id: 1,
    name: "R-21 Mineral",
    rValueWall: 21,
    rValueRoof: 30,
    cost: 3600,
    thicknessVisual: 0.24,
    desc: "Cuts conductive heat flow ~48%"
  },
  {
    id: 2,
    name: "R-38 Passive",
    rValueWall: 38,
    rValueRoof: 54,
    cost: 7e3,
    thicknessVisual: 0.34,
    desc: "Passive-house thermal envelope"
  }
];
var PCM_COST = 4200;
var STARTING_BUDGET = 19e3;
var COMFORT_TARGET_C = 24;
var BREACH_TEMP_C = 26.2;
var HOURS_PER_REAL_SEC = 0.45;
var AREA_ROOF = 72;
var AREA_WALL_SOUTH = 20;
var AREA_WALL_NORTH = 22;
var AREA_WALL_WEST = 16;
var AREA_WALL_EAST = 16;
var AREA_WIN_SOUTH = 9.5;
var AREA_WIN_WEST = 6.2;
var WIN_HEIGHT = 2;
var WIN_SHGC = 0.62;
function rToSI(rImperial) {
  return rImperial * 0.17611;
}
function createInitialDesign() {
  return {
    overhangDepth: 0.45,
    overhangAngle: 8,
    roofTier: 0,
    insulationTier: 0,
    pcmEnabled: false,
    louverOpenness: 0.35,
    houseOrientation: 25
  };
}
function createInitialSimState() {
  return {
    day: 1,
    maxDays: 3,
    sandbox: false,
    timeOfDay: 7.5,
    // Start at 07:30 AM crisp morning light
    simSpeed: 1,
    outdoorTemp: 25.5,
    indoorTemp: 23.8,
    pcmCharge: 0.12,
    solarIrradiance: 320,
    sunElevationDeg: 24,
    sunAzimuthDeg: 95,
    sunDir: [0.9, 0.4, 0.1],
    windSpeed: 3.6,
    acPowerKw: 0,
    totalKwh: 0,
    baselineKwh: 0,
    peakIndoorTemp: 23.8,
    comfortBreachSeconds: 0,
    budget: STARTING_BUDGET,
    spent: 0,
    efficiencyScore: 100,
    stars: 3,
    surfaces: {
      roof: 29,
      wallSouth: 26,
      wallWest: 25,
      wallEast: 28,
      wallNorth: 25,
      windowSouth: 26,
      windowWest: 25,
      floor: 23.8,
      indoor: 23.8
    },
    flows: {
      roofRadiationW: 0,
      windowRadiationW: 0,
      conductionW: 0,
      convectionW: 0,
      pcmFlowW: 0,
      acCoolingW: 0,
      netHeatW: 0,
      windowShadeFactor: 0.25
    },
    heatwave: {
      active: false,
      warning: false,
      countdownHours: 0,
      intensityC: 0,
      label: ""
    },
    alarms: []
  };
}
var HEATWAVE_SCHEDULE = [
  {
    day: 1,
    startHour: 13,
    endHour: 16.5,
    peakBoostC: 6.5,
    solarBoost: 1.22,
    label: "AFTERNOON SOLAR SURGE"
  },
  {
    day: 2,
    startHour: 11.5,
    endHour: 17,
    peakBoostC: 9.5,
    solarBoost: 1.32,
    label: "TROPICAL HEATWAVE"
  },
  {
    day: 3,
    startHour: 10.5,
    endHour: 17.5,
    peakBoostC: 11.8,
    solarBoost: 1.42,
    label: "EXTREME THERMAL DOME"
  }
];
function evaluateHeatwave(day, hour) {
  const schedIndex = Math.min(day - 1, HEATWAVE_SCHEDULE.length - 1);
  const sched = HEATWAVE_SCHEDULE[schedIndex];
  const warnStart = sched.startHour - 2.2;
  if (hour >= sched.startHour && hour <= sched.endHour) {
    const progress = (hour - sched.startHour) / (sched.endHour - sched.startHour);
    const envelope = Math.sin(progress * Math.PI);
    const boost = sched.peakBoostC * (0.45 + 0.55 * envelope);
    return {
      info: {
        active: true,
        warning: false,
        countdownHours: Math.max(0, sched.endHour - hour),
        intensityC: boost,
        label: sched.label
      },
      solarMult: 1 + (sched.solarBoost - 1) * (0.4 + 0.6 * envelope)
    };
  }
  if (hour >= warnStart && hour < sched.startHour) {
    return {
      info: {
        active: false,
        warning: true,
        countdownHours: sched.startHour - hour,
        intensityC: 0,
        label: sched.label
      },
      solarMult: 1
    };
  }
  return {
    info: {
      active: false,
      warning: false,
      countdownHours: 0,
      intensityC: 0,
      label: ""
    },
    solarMult: 1
  };
}
function computeWindowShading(sunElevRad, cosIncidence, overhangDepth, overhangAngleDeg) {
  if (sunElevRad <= 0.02 || cosIncidence <= 0.02) return 1;
  const tiltRad = overhangAngleDeg * Math.PI / 180;
  const horizontalReach = overhangDepth * Math.cos(tiltRad);
  const verticalDrop = overhangDepth * Math.sin(tiltRad);
  const effectiveProfileTan = Math.tan(sunElevRad) / Math.max(0.25, cosIncidence);
  const shadowHeight = verticalDrop + horizontalReach * effectiveProfileTan;
  return Math.max(0, Math.min(1, shadowHeight / WIN_HEIGHT));
}
function stepSimulation(state, design, dtRealSec) {
  const result = {
    dayCompleted: false,
    challengeCompleted: false,
    heatwaveStarted: false,
    heatwaveWarningStarted: false,
    newCriticalAlarm: false
  };
  if (state.simSpeed <= 0 || dtRealSec <= 0) return result;
  const prevHeatwaveActive = state.heatwave.active;
  const prevHeatwaveWarn = state.heatwave.warning;
  const prevCriticalCount = state.alarms.filter((a) => a.severity === "critical").length;
  const dtHours = dtRealSec * HOURS_PER_REAL_SEC * state.simSpeed;
  state.timeOfDay += dtHours;
  if (state.timeOfDay >= 24) {
    state.timeOfDay -= 24;
    state.day += 1;
    result.dayCompleted = true;
    if (!state.sandbox && state.day > state.maxDays) {
      state.day = state.maxDays;
      state.timeOfDay = 24;
      state.simSpeed = 0;
      result.challengeCompleted = true;
      return result;
    } else {
      state.budget += 2500;
    }
  }
  const h = state.timeOfDay;
  const hw = evaluateHeatwave(state.day, h);
  state.heatwave = hw.info;
  if (hw.info.active && !prevHeatwaveActive) result.heatwaveStarted = true;
  if (hw.info.warning && !prevHeatwaveWarn) result.heatwaveWarningStarted = true;
  const daylightPhase = (h - 6) / 13;
  const isDay = daylightPhase > 0 && daylightPhase < 1;
  const sunElevRad = isDay ? Math.sin(daylightPhase * Math.PI) * (72 * Math.PI / 180) : -0.15;
  state.sunElevationDeg = sunElevRad * 180 / Math.PI;
  const sunAzDeg = isDay ? 82 + daylightPhase * 196 : h < 6 ? 70 : 290;
  state.sunAzimuthDeg = sunAzDeg;
  const azRad = sunAzDeg * Math.PI / 180;
  const cosEl = Math.cos(Math.max(0, sunElevRad));
  const sx = Math.sin(azRad) * cosEl;
  const sy = Math.sin(sunElevRad);
  const sz = -Math.cos(azRad) * cosEl;
  state.sunDir = [sx, sy, sz];
  const rawSolar = isDay ? Math.pow(Math.sin(daylightPhase * Math.PI), 0.85) * 960 * hw.solarMult : 0;
  state.solarIrradiance = rawSolar;
  const diurnal = -Math.cos((h - 4.5) / 24 * Math.PI * 2);
  const baseOutdoor = 27.6 + 5.8 * diurnal;
  state.outdoorTemp = baseOutdoor + hw.info.intensityC;
  const breezeBase = 3.2 + 1.4 * Math.sin((h + 3) / 24 * Math.PI * 2);
  state.windSpeed = Math.max(1.2, breezeBase * (hw.info.active ? 0.65 : 1));
  const rotRad = design.houseOrientation * Math.PI / 180;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const rotateNormal = (nx, nz) => [
    nx * cosR + nz * sinR,
    -nx * sinR + nz * cosR
  ];
  const [nSX, nSZ] = rotateNormal(0, 1);
  const [nNX, nNZ] = rotateNormal(0, -1);
  const [nWX, nWZ] = rotateNormal(-1, 0);
  const [nEX, nEZ] = rotateNormal(1, 0);
  const dotSun = (nx, nz) => Math.max(0, nx * sx + nz * sz);
  const incSouth = dotSun(nSX, nSZ);
  const incNorth = dotSun(nNX, nNZ);
  const incWest = dotSun(nWX, nWZ);
  const incEast = dotSun(nEX, nEZ);
  const incRoof = Math.max(0, sy);
  const roofTier = ROOF_TIERS[design.roofTier] ?? ROOF_TIERS[0];
  const insTier = INSULATION_TIERS[design.insulationTier] ?? INSULATION_TIERS[0];
  const rRoofSI = rToSI(insTier.rValueRoof);
  const rWallSI = rToSI(insTier.rValueWall);
  const hOut = 18;
  const wallAbsorptivity = 0.48;
  const roofAbsorptivity = 1 - roofTier.albedo;
  const targetRoofTemp = state.outdoorTemp + rawSolar * incRoof * roofAbsorptivity / hOut;
  const targetWallS = state.outdoorTemp + rawSolar * incSouth * wallAbsorptivity / hOut;
  const targetWallW = state.outdoorTemp + rawSolar * incWest * wallAbsorptivity / hOut;
  const targetWallE = state.outdoorTemp + rawSolar * incEast * wallAbsorptivity / hOut;
  const targetWallN = state.outdoorTemp + rawSolar * incNorth * wallAbsorptivity / hOut;
  const surfAlpha = Math.min(1, dtHours * 2.5);
  state.surfaces.roof += (targetRoofTemp - state.surfaces.roof) * surfAlpha;
  state.surfaces.wallSouth += (targetWallS - state.surfaces.wallSouth) * surfAlpha;
  state.surfaces.wallWest += (targetWallW - state.surfaces.wallWest) * surfAlpha;
  state.surfaces.wallEast += (targetWallE - state.surfaces.wallEast) * surfAlpha;
  state.surfaces.wallNorth += (targetWallN - state.surfaces.wallNorth) * surfAlpha;
  const roofAbsorbedW = rawSolar * incRoof * AREA_ROOF * roofAbsorptivity;
  const shadeSouth = computeWindowShading(sunElevRad, incSouth, design.overhangDepth, design.overhangAngle);
  const shadeWest = computeWindowShading(sunElevRad, incWest, design.overhangDepth, design.overhangAngle);
  const winGainSouthW = rawSolar * incSouth * AREA_WIN_SOUTH * WIN_SHGC * (1 - shadeSouth) + rawSolar * 0.08 * AREA_WIN_SOUTH * 0.25;
  const winGainWestW = rawSolar * incWest * AREA_WIN_WEST * WIN_SHGC * (1 - shadeWest) + rawSolar * 0.08 * AREA_WIN_WEST * 0.25;
  const totalWinRadW = winGainSouthW + winGainWestW;
  state.surfaces.windowSouth += (state.outdoorTemp + winGainSouthW / AREA_WIN_SOUTH * 0.045 - state.surfaces.windowSouth) * surfAlpha;
  state.surfaces.windowWest += (state.outdoorTemp + winGainWestW / AREA_WIN_WEST * 0.045 - state.surfaces.windowWest) * surfAlpha;
  const sunlitWeight = incSouth + incWest;
  const avgShade = sunlitWeight > 0.05 ? (shadeSouth * incSouth + shadeWest * incWest) / sunlitWeight : 1;
  const tIn = state.indoorTemp;
  const qCondRoof = AREA_ROOF * (state.surfaces.roof - tIn) / rRoofSI;
  const qCondWalls = (AREA_WALL_SOUTH * (state.surfaces.wallSouth - tIn) + AREA_WALL_WEST * (state.surfaces.wallWest - tIn) + AREA_WALL_EAST * (state.surfaces.wallEast - tIn) + AREA_WALL_NORTH * (state.surfaces.wallNorth - tIn)) / rWallSI;
  const qCondWindows = (AREA_WIN_SOUTH + AREA_WIN_WEST) * 2.1 * (state.outdoorTemp - tIn);
  const totalCondW = qCondRoof + qCondWalls + qCondWindows;
  const windAlign = 0.65 + 0.35 * Math.abs(Math.cos(rotRad - 0.35));
  const airFlowFactor = design.louverOpenness * state.windSpeed * windAlign * 145;
  const totalConvW = airFlowFactor * (state.outdoorTemp - tIn);
  const internalLoadW = 240;
  let pcmFlowW = 0;
  if (design.pcmEnabled) {
    const pcmMeltTemp = 23.8;
    const dTPcm = tIn - pcmMeltTemp;
    if (dTPcm > 0.05 && state.pcmCharge < 1) {
      const absorb = Math.min(2600, dTPcm * 1350);
      pcmFlowW = -absorb;
      state.pcmCharge = Math.min(1, state.pcmCharge + absorb * dtHours / 14e3);
    } else if (dTPcm < -0.15 && state.pcmCharge > 0) {
      const release = Math.min(1600, -dTPcm * 900);
      pcmFlowW = release;
      state.pcmCharge = Math.max(0, state.pcmCharge - release * dtHours / 14e3);
    }
  } else {
    state.pcmCharge = Math.max(0, state.pcmCharge - dtHours * 0.2);
  }
  const preAcLoadW = totalWinRadW + totalCondW + totalConvW + internalLoadW + pcmFlowW;
  let acThermalW = 0;
  if (tIn > COMFORT_TARGET_C - 0.1 || tIn > COMFORT_TARGET_C - 0.4 && preAcLoadW > 400) {
    const tempErr = Math.max(0, tIn - COMFORT_TARGET_C);
    const demandW = Math.max(0, preAcLoadW) + tempErr * 1600;
    acThermalW = Math.min(3600, Math.max(0, demandW));
  }
  const acElecKw = acThermalW / 3200;
  state.acPowerKw = acElecKw;
  state.totalKwh += acElecKw * dtHours;
  const baselineDemandW = Math.max(0, rawSolar * incRoof * 0.84 * AREA_ROOF / (hOut * rToSI(15)) + rawSolar * (incSouth * AREA_WIN_SOUTH + incWest * AREA_WIN_WEST) * 0.45 + (AREA_WALL_SOUTH + AREA_WALL_WEST + AREA_WALL_EAST + AREA_WALL_NORTH) * Math.max(0, state.outdoorTemp - 24) / rToSI(11) + 300);
  state.baselineKwh += Math.min(4800, baselineDemandW) / 3e3 * dtHours;
  const interiorCapacitanceWhPerK = design.pcmEnabled ? 1150 : 780;
  const netHeatW = preAcLoadW - acThermalW;
  state.indoorTemp += netHeatW * dtHours / interiorCapacitanceWhPerK;
  state.indoorTemp = Math.max(18, Math.min(42, state.indoorTemp));
  state.surfaces.indoor = state.indoorTemp;
  state.surfaces.floor += (state.indoorTemp - 0.6 - state.surfaces.floor) * surfAlpha;
  if (state.indoorTemp > state.peakIndoorTemp) {
    state.peakIndoorTemp = state.indoorTemp;
  }
  if (state.indoorTemp > BREACH_TEMP_C) {
    state.comfortBreachSeconds += dtRealSec * state.simSpeed;
  }
  state.flows = {
    roofRadiationW: roofAbsorbedW,
    windowRadiationW: totalWinRadW,
    conductionW: totalCondW,
    convectionW: totalConvW,
    pcmFlowW,
    acCoolingW: acThermalW,
    netHeatW,
    windowShadeFactor: avgShade
  };
  const kwhRatio = state.baselineKwh > 0.25 ? state.totalKwh / state.baselineKwh : 0.25;
  const energyScore = Math.max(0, Math.min(100, (1.12 - kwhRatio) * 100));
  const comfortPenalty = Math.min(35, state.comfortBreachSeconds * 1.4);
  state.efficiencyScore = Math.round(Math.max(0, Math.min(100, energyScore - comfortPenalty)));
  state.stars = state.efficiencyScore >= 76 ? 3 : state.efficiencyScore >= 48 ? 2 : 1;
  const alarms = [];
  if (state.surfaces.roof > 45) {
    alarms.push({
      id: "roof",
      label: "ROOF OVERHEAT",
      hint: "Apply Cool-Roof Coat or R-38",
      severity: state.surfaces.roof > 54 ? "critical" : "warn",
      localPos: [0, 4.15, 0]
    });
  }
  if (winGainSouthW > 1150) {
    alarms.push({
      id: "window_south",
      label: "SOUTH SOLAR GAIN",
      hint: "Extend overhang or tilt angle",
      severity: winGainSouthW > 1900 ? "critical" : "warn",
      localPos: [0.3, 1.85, 3.15]
    });
  }
  if (winGainWestW > 950) {
    alarms.push({
      id: "window_west",
      label: "WEST WINDOW GLARE",
      hint: "Rotate house or deepen shade",
      severity: winGainWestW > 1550 ? "critical" : "warn",
      localPos: [-4.25, 1.85, 0.2]
    });
  }
  if (totalConvW > 900 && design.louverOpenness > 0.25) {
    alarms.push({
      id: "louvers",
      label: "HOT AIR INFILTRATION",
      hint: "Close louvers during hot peak!",
      severity: totalConvW > 1600 ? "critical" : "warn",
      localPos: [4.25, 2.55, -0.4]
    });
  }
  if (qCondWalls > 850) {
    alarms.push({
      id: "wall",
      label: "WALL CONDUCTION",
      hint: "Upgrade Wall Insulation R-Value",
      severity: qCondWalls > 1350 ? "critical" : "warn",
      localPos: [-4.15, 1.6, -2.1]
    });
  }
  if (state.indoorTemp > BREACH_TEMP_C) {
    alarms.push({
      id: "indoor",
      label: `INTERIOR ${state.indoorTemp.toFixed(1)}\xB0C`,
      hint: "Thermal comfort threshold breached",
      severity: "critical",
      localPos: [0.2, 2.3, 0.2]
    });
  }
  state.alarms = alarms;
  const newCritCount = alarms.filter((a) => a.severity === "critical").length;
  if (newCritCount > prevCriticalCount) {
    result.newCriticalAlarm = true;
  }
  return result;
}

// src/houseBuilder.ts
import * as THREE2 from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// src/thermalMaterial.ts
import * as THREE from "three";
function createThermalStandardMaterial(params, initialTemp = 25) {
  const material = new THREE.MeshStandardMaterial(params);
  const uniforms = {
    uThermalBlend: { value: 0 },
    uSurfaceTemp: { value: initialTemp },
    uTime: { value: 0 }
  };
  material.customProgramCacheKey = () => "solar-shade-thermal-v1";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uThermalBlend = uniforms.uThermalBlend;
    shader.uniforms.uSurfaceTemp = uniforms.uSurfaceTemp;
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
        varying vec3 vThermalWorldPos;`
    ).replace(
      "#include <worldpos_vertex>",
      `#include <worldpos_vertex>
        vThermalWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
        uniform float uThermalBlend;
        uniform float uSurfaceTemp;
        uniform float uTime;
        varying vec3 vThermalWorldPos;

        vec3 ironbowRamp(float t) {
          // t in [0..1] maps 19\xB0C -> 52\xB0C
          vec3 c0 = vec3(0.08, 0.14, 0.56); // 19\xB0C deep indigo-blue
          vec3 c1 = vec3(0.02, 0.56, 0.86); // 24\xB0C cool cyan
          vec3 c2 = vec3(0.10, 0.85, 0.64); // 28\xB0C comfort teal
          vec3 c3 = vec3(0.98, 0.82, 0.16); // 35\xB0C warm yellow
          vec3 c4 = vec3(0.98, 0.30, 0.12); // 43\xB0C hot orange-red
          vec3 c5 = vec3(1.00, 0.10, 0.58); // 52\xB0C+ magenta hot
          if (t < 0.20) return mix(c0, c1, t / 0.20);
          if (t < 0.40) return mix(c1, c2, (t - 0.20) / 0.20);
          if (t < 0.65) return mix(c2, c3, (t - 0.40) / 0.25);
          if (t < 0.85) return mix(c3, c4, (t - 0.65) / 0.20);
          return mix(c4, c5, clamp((t - 0.85) / 0.15, 0.0, 1.0));
        }`
    ).replace(
      "#include <dithering_fragment>",
      `if (uThermalBlend > 0.001) {
          // Subtle spatial gradient so surfaces feel like live IR imagery
          float spatialVar = sin(vThermalWorldPos.x * 0.65 + vThermalWorldPos.z * 0.55) * 0.8
                           + (vThermalWorldPos.y * 0.35);
          float localTemp = uSurfaceTemp + spatialVar;
          float normT = clamp((localTemp - 19.0) / 33.0, 0.0, 1.0);
          vec3 irCol = ironbowRamp(normT);
          // Crisp isotherm contour bands every 4\xB0C
          float iso = abs(fract(localTemp * 0.25) - 0.5);
          float line = 1.0 - smoothstep(0.02, 0.07, iso);
          irCol = mix(irCol, vec3(1.0, 1.0, 1.0), line * 0.16);
          // Preserve subtle directional shading depth in thermal view
          float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
          irCol *= (0.76 + 0.32 * clamp(lum, 0.0, 1.0));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, irCol, uThermalBlend);
        }
        #include <dithering_fragment>`
    );
  };
  return { material, uniforms };
}

// src/houseBuilder.ts
function makeCompassLabel(text, color) {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 128, 128);
  ctx.beginPath();
  ctx.arc(64, 64, 48, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(9, 20, 36, 0.85)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.font = "bold 54px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 64, 67);
  const tex = new THREE2.CanvasTexture(canvas);
  tex.colorSpace = THREE2.SRGBColorSpace;
  const mat = new THREE2.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE2.Sprite(mat);
  sprite.scale.set(1.15, 1.15, 1.15);
  return sprite;
}
async function buildHouseScene(textureLoader) {
  const root = new THREE2.Group();
  const houseGroup = new THREE2.Group();
  root.add(houseGroup);
  const loadTex = (url, rx, ry) => {
    const tex = textureLoader.load(url);
    tex.colorSpace = THREE2.SRGBColorSpace;
    tex.wrapS = THREE2.RepeatWrapping;
    tex.wrapT = THREE2.RepeatWrapping;
    tex.repeat.set(rx, ry);
    tex.anisotropy = 4;
    return tex;
  };
  const stuccoTex = loadTex("assets/textures/stucco_wall.jpg", 2.5, 1.5);
  const roofTex = loadTex("assets/textures/roof_shingle.jpg", 4.5, 3.5);
  const woodTex = loadTex("assets/textures/wood_floor.jpg", 3.5, 3);
  const blueprintMat = new THREE2.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uThermalBlend: { value: 0 }
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uThermalBlend;
      varying vec3 vWorld;
      void main() {
        float dist = length(vWorld.xz);
        float fade = 1.0 - smoothstep(13.0, 26.0, dist);
        vec2 gMinor = abs(fract(vWorld.xz - 0.5) - 0.5) / fwidth(vWorld.xz);
        float minorLine = 1.0 - min(min(gMinor.x, gMinor.y), 1.0);
        vec2 gMajor = abs(fract(vWorld.xz * 0.25 - 0.5) - 0.5) / fwidth(vWorld.xz * 0.25);
        float majorLine = 1.0 - min(min(gMajor.x, gMajor.y), 1.0);

        // Turntable compass ring at r = 7.6m
        float ring = 1.0 - smoothstep(0.03, 0.08, abs(dist - 7.6));

        vec3 baseCol = mix(vec3(0.04, 0.09, 0.16), vec3(0.03, 0.05, 0.11), uThermalBlend);
        vec3 lineCol = mix(vec3(0.18, 0.72, 0.94), vec3(0.95, 0.25, 0.65), uThermalBlend * 0.55);

        vec3 col = baseCol;
        col = mix(col, lineCol, minorLine * 0.16);
        col = mix(col, lineCol, majorLine * 0.36);
        col = mix(col, vec3(0.32, 0.90, 1.0), ring * 0.65);

        gl_FragColor = vec4(col, fade * 0.96);
      }
    `
  });
  const gridPlane = new THREE2.Mesh(new THREE2.PlaneGeometry(56, 56), blueprintMat);
  gridPlane.rotation.x = -Math.PI / 2;
  gridPlane.position.y = -0.02;
  root.add(gridPlane);
  const basePad = new THREE2.Mesh(
    new THREE2.CylinderGeometry(7.55, 7.75, 0.18, 48),
    new THREE2.MeshStandardMaterial({
      color: "#132236",
      roughness: 0.75,
      metalness: 0.18
    })
  );
  basePad.position.y = -0.11;
  basePad.receiveShadow = true;
  root.add(basePad);
  const compassPoints = [
    ["N", 0, -8.5, "#42cef5"],
    ["S", 0, 8.5, "#ffbe3b"],
    ["E", 8.5, 0, "#93b3cc"],
    ["W", -8.5, 0, "#ff8c42"]
  ];
  for (const [label, cx, cz, color] of compassPoints) {
    const sp = makeCompassLabel(label, color);
    sp.position.set(cx, 0.55, cz);
    root.add(sp);
  }
  const arcPts = [];
  const sunArcRadius = 19.5;
  for (let i = 0; i <= 48; i++) {
    const p = i / 48;
    const elev = Math.sin(p * Math.PI) * (72 * Math.PI / 180);
    const az = (82 + p * 196) * Math.PI / 180;
    const cosE = Math.cos(elev);
    arcPts.push(
      new THREE2.Vector3(
        Math.sin(az) * cosE * sunArcRadius,
        Math.sin(elev) * sunArcRadius,
        -Math.cos(az) * cosE * sunArcRadius
      )
    );
  }
  const sunArcGeo = new THREE2.BufferGeometry().setFromPoints(arcPts);
  const sunArcMat = new THREE2.LineDashedMaterial({
    color: "#ffbe3b",
    dashSize: 0.65,
    gapSize: 0.4,
    transparent: true,
    opacity: 0.48
  });
  const sunArcLine = new THREE2.Line(sunArcGeo, sunArcMat);
  sunArcLine.computeLineDistances();
  root.add(sunArcLine);
  const sunOrb = new THREE2.Mesh(
    new THREE2.SphereGeometry(0.55, 24, 24),
    new THREE2.MeshBasicMaterial({ color: "#ffe57f", toneMapped: false })
  );
  const sunHalo = new THREE2.Mesh(
    new THREE2.SphereGeometry(0.95, 20, 20),
    new THREE2.MeshBasicMaterial({
      color: "#ffae33",
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      toneMapped: false
    })
  );
  sunOrb.add(sunHalo);
  root.add(sunOrb);
  const thermalMats = {
    roof: createThermalStandardMaterial(
      { map: roofTex, color: "#353a42", roughness: 0.72, metalness: 0.12 },
      30
    ),
    wallSouth: createThermalStandardMaterial(
      { map: stuccoTex, color: "#f3eee4", roughness: 0.82, metalness: 0.02 },
      26
    ),
    wallWest: createThermalStandardMaterial(
      { map: stuccoTex, color: "#f3eee4", roughness: 0.82, metalness: 0.02 },
      26
    ),
    wallEast: createThermalStandardMaterial(
      { map: stuccoTex, color: "#f0ebe0", roughness: 0.82, metalness: 0.02 },
      26
    ),
    wallNorth: createThermalStandardMaterial(
      { map: stuccoTex, color: "#ece6da", roughness: 0.82, metalness: 0.02 },
      25
    ),
    floor: createThermalStandardMaterial(
      { map: woodTex, color: "#e5c9a4", roughness: 0.65, metalness: 0.04 },
      24
    ),
    windowSouth: createThermalStandardMaterial(
      {
        color: "#6ec4e8",
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.52
      },
      26
    ),
    windowWest: createThermalStandardMaterial(
      {
        color: "#6ec4e8",
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.52
      },
      26
    )
  };
  const trimMat = new THREE2.MeshStandardMaterial({
    color: "#232c38",
    roughness: 0.42,
    metalness: 0.55
  });
  const concretePlinthMat = new THREE2.MeshStandardMaterial({
    color: "#8c959e",
    roughness: 0.88,
    metalness: 0.05
  });
  const insulationMat = new THREE2.MeshStandardMaterial({
    color: "#f2c14e",
    // warm mineral wool insulation cutaway highlight
    roughness: 0.9,
    metalness: 0
  });
  const pcmMat = new THREE2.MeshStandardMaterial({
    color: "#22c4f0",
    emissive: "#0c7ca8",
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.2
  });
  const louverMat = new THREE2.MeshStandardMaterial({
    color: "#b8824c",
    roughness: 0.55,
    metalness: 0.15
  });
  const foundation = new THREE2.Mesh(
    new THREE2.BoxGeometry(9.2, 0.32, 7.2),
    concretePlinthMat
  );
  foundation.position.set(0, 0.16, 0);
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  houseGroup.add(foundation);
  const floorMesh = new THREE2.Mesh(
    new THREE2.BoxGeometry(8, 0.1, 6),
    thermalMats.floor.material
  );
  floorMesh.position.set(0, 0.36, 0);
  floorMesh.receiveShadow = true;
  houseGroup.add(floorMesh);
  const dividerWall = new THREE2.Mesh(
    new THREE2.BoxGeometry(0.18, 2.75, 2.5),
    thermalMats.wallNorth.material
  );
  dividerWall.position.set(-0.6, 1.78, -1.65);
  dividerWall.castShadow = true;
  dividerWall.receiveShadow = true;
  houseGroup.add(dividerWall);
  const wallNorthLower = new THREE2.Mesh(
    new THREE2.BoxGeometry(8.2, 2.15, 0.24),
    thermalMats.wallNorth.material
  );
  wallNorthLower.position.set(0, 1.44, -3);
  wallNorthLower.castShadow = true;
  wallNorthLower.receiveShadow = true;
  houseGroup.add(wallNorthLower);
  const wallNorthTop = new THREE2.Mesh(
    new THREE2.BoxGeometry(8.2, 0.35, 0.24),
    thermalMats.wallNorth.material
  );
  wallNorthTop.position.set(0, 3.18, -3);
  wallNorthTop.castShadow = true;
  houseGroup.add(wallNorthTop);
  const wallWestSill = new THREE2.Mesh(
    new THREE2.BoxGeometry(0.24, 0.65, 6),
    thermalMats.wallWest.material
  );
  wallWestSill.position.set(-4, 0.72, 0);
  wallWestSill.castShadow = true;
  wallWestSill.receiveShadow = true;
  houseGroup.add(wallWestSill);
  const wallWestLintel = new THREE2.Mesh(
    new THREE2.BoxGeometry(0.24, 0.55, 6),
    thermalMats.wallWest.material
  );
  wallWestLintel.position.set(-4, 3.08, 0);
  wallWestLintel.castShadow = true;
  houseGroup.add(wallWestLintel);
  const wallWestPierN = new THREE2.Mesh(
    new THREE2.BoxGeometry(0.24, 1.85, 1.35),
    thermalMats.wallWest.material
  );
  wallWestPierN.position.set(-4, 1.92, -2.32);
  wallWestPierN.castShadow = true;
  houseGroup.add(wallWestPierN);
  const wallWestPierS = new THREE2.Mesh(
    new THREE2.BoxGeometry(0.24, 1.85, 1.25),
    thermalMats.wallWest.material
  );
  wallWestPierS.position.set(-4, 1.92, 2.38);
  wallWestPierS.castShadow = true;
  houseGroup.add(wallWestPierS);
  const winWest = new THREE2.Mesh(
    new THREE2.BoxGeometry(0.06, 1.82, 3.4),
    thermalMats.windowWest.material
  );
  winWest.position.set(-4, 1.92, 0.05);
  houseGroup.add(winWest);
  const wallSouthSill = new THREE2.Mesh(
    new THREE2.BoxGeometry(5.1, 0.65, 0.24),
    thermalMats.wallSouth.material
  );
  wallSouthSill.position.set(-1.55, 0.72, 3);
  wallSouthSill.castShadow = true;
  wallSouthSill.receiveShadow = true;
  houseGroup.add(wallSouthSill);
  const wallSouthLintel = new THREE2.Mesh(
    new THREE2.BoxGeometry(5.1, 0.55, 0.24),
    thermalMats.wallSouth.material
  );
  wallSouthLintel.position.set(-1.55, 3.08, 3);
  wallSouthLintel.castShadow = true;
  houseGroup.add(wallSouthLintel);
  const wallSouthCorner = new THREE2.Mesh(
    new THREE2.BoxGeometry(0.65, 1.85, 0.24),
    thermalMats.wallSouth.material
  );
  wallSouthCorner.position.set(-3.78, 1.92, 3);
  wallSouthCorner.castShadow = true;
  houseGroup.add(wallSouthCorner);
  const winSouth = new THREE2.Mesh(
    new THREE2.BoxGeometry(4.35, 1.82, 0.06),
    thermalMats.windowSouth.material
  );
  winSouth.position.set(-1.25, 1.92, 3);
  houseGroup.add(winSouth);
  const mullionS = new THREE2.Mesh(new THREE2.BoxGeometry(0.08, 1.85, 0.14), trimMat);
  mullionS.position.set(-1.25, 1.92, 3);
  houseGroup.add(mullionS);
  const mullionW = new THREE2.Mesh(new THREE2.BoxGeometry(0.14, 1.85, 0.08), trimMat);
  mullionW.position.set(-4, 1.92, 0.05);
  houseGroup.add(mullionW);
  const wallEastSill = new THREE2.Mesh(
    new THREE2.BoxGeometry(0.24, 0.95, 3.5),
    thermalMats.wallEast.material
  );
  wallEastSill.position.set(4, 0.88, -1.35);
  wallEastSill.castShadow = true;
  houseGroup.add(wallEastSill);
  const wallEastTop = new THREE2.Mesh(
    new THREE2.BoxGeometry(0.24, 0.45, 3.5),
    thermalMats.wallEast.material
  );
  wallEastTop.position.set(4, 3.12, -1.35);
  wallEastTop.castShadow = true;
  houseGroup.add(wallEastTop);
  const cornerPost = new THREE2.Mesh(new THREE2.BoxGeometry(0.18, 2.95, 0.18), trimMat);
  cornerPost.position.set(4, 1.88, 3);
  cornerPost.castShadow = true;
  houseGroup.add(cornerPost);
  const insulationCutSouth = new THREE2.Mesh(
    new THREE2.BoxGeometry(0.12, 2.9, 0.22),
    insulationMat
  );
  insulationCutSouth.position.set(1.04, 1.86, 3);
  houseGroup.add(insulationCutSouth);
  const insulationCutEast = new THREE2.Mesh(
    new THREE2.BoxGeometry(0.22, 2.9, 0.12),
    insulationMat
  );
  insulationCutEast.position.set(4, 1.86, 0.44);
  houseGroup.add(insulationCutEast);
  const pcmSlabGroup = new THREE2.Group();
  const pcmFloorBand = new THREE2.Mesh(new THREE2.BoxGeometry(7.9, 0.08, 0.18), pcmMat);
  pcmFloorBand.position.set(0, 0.34, 3.02);
  pcmSlabGroup.add(pcmFloorBand);
  const pcmWallPanel = new THREE2.Mesh(new THREE2.BoxGeometry(6.8, 1.7, 0.1), pcmMat);
  pcmWallPanel.position.set(0.2, 1.45, -2.84);
  pcmSlabGroup.add(pcmWallPanel);
  pcmSlabGroup.visible = false;
  houseGroup.add(pcmSlabGroup);
  const eastLouvers = [];
  const slatGeoE = new THREE2.BoxGeometry(0.22, 0.04, 3.2);
  for (let i = 0; i < 8; i++) {
    const slat = new THREE2.Mesh(slatGeoE, louverMat);
    slat.position.set(4, 1.46 + i * 0.19, -1.35);
    slat.castShadow = true;
    houseGroup.add(slat);
    eastLouvers.push(slat);
  }
  const northLouvers = [];
  const slatGeoN = new THREE2.BoxGeometry(7.6, 0.04, 0.22);
  for (let i = 0; i < 3; i++) {
    const slat = new THREE2.Mesh(slatGeoN, louverMat);
    slat.position.set(0, 2.62 + i * 0.15, -3);
    houseGroup.add(slat);
    northLouvers.push(slat);
  }
  const roofMain = new THREE2.Mesh(
    new THREE2.BoxGeometry(8.5, 0.24, 6.4),
    thermalMats.roof.material
  );
  roofMain.position.set(0, 3.48, 0);
  roofMain.castShadow = true;
  roofMain.receiveShadow = true;
  houseGroup.add(roofMain);
  const roofInsLayer = new THREE2.Mesh(
    new THREE2.BoxGeometry(8.2, 0.12, 6.1),
    insulationMat
  );
  roofInsLayer.position.set(0, 3.33, 0);
  houseGroup.add(roofInsLayer);
  const overhangSouthPivot = new THREE2.Group();
  overhangSouthPivot.position.set(0, 3.48, 3.18);
  const overhangSouthMesh = new THREE2.Mesh(
    new THREE2.BoxGeometry(8.5, 0.14, 1),
    thermalMats.roof.material
  );
  overhangSouthMesh.position.set(0, 0, 0.5);
  overhangSouthMesh.castShadow = true;
  overhangSouthMesh.receiveShadow = true;
  overhangSouthPivot.add(overhangSouthMesh);
  houseGroup.add(overhangSouthPivot);
  const overhangWestPivot = new THREE2.Group();
  overhangWestPivot.position.set(-4.22, 3.48, 0);
  const overhangWestMesh = new THREE2.Mesh(
    new THREE2.BoxGeometry(1, 0.14, 6.4),
    thermalMats.roof.material
  );
  overhangWestMesh.position.set(-0.5, 0, 0);
  overhangWestMesh.castShadow = true;
  overhangWestMesh.receiveShadow = true;
  overhangWestPivot.add(overhangWestMesh);
  houseGroup.add(overhangWestPivot);
  const gltfLoader = new GLTFLoader();
  const loadGlb = async (path) => {
    const gltf = await gltfLoader.loadAsync(path);
    gltf.scene.traverse((obj) => {
      if (obj instanceof THREE2.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    return gltf.scene;
  };
  try {
    const [living, acUnit, palm1, plant] = await Promise.all([
      loadGlb("assets/models/interior_living.glb"),
      loadGlb("assets/models/ac_unit.glb"),
      loadGlb("assets/models/tropical_palm.glb"),
      loadGlb("assets/models/indoor_plant.glb")
    ]);
    living.position.set(1.4, 0.41, 0.65);
    living.rotation.y = -Math.PI * 0.2;
    houseGroup.add(living);
    plant.position.set(-2.9, 0.41, 1.9);
    houseGroup.add(plant);
    acUnit.position.set(4.55, 0, -2.1);
    acUnit.rotation.y = Math.PI * 0.5;
    houseGroup.add(acUnit);
    palm1.position.set(-6.4, 0, -4.8);
    palm1.scale.setScalar(1.05);
    root.add(palm1);
    const palm2 = palm1.clone();
    palm2.position.set(6.8, 0, -4.2);
    palm2.rotation.y = 2.1;
    palm2.scale.setScalar(0.88);
    root.add(palm2);
  } catch (err) {
    console.warn("GLB prop load fallback:", err);
  }
  const allThermalEntries = Object.entries(
    thermalMats
  );
  const updateFromState = (state, design, thermalBlend, elapsed) => {
    const targetRotY = design.houseOrientation * Math.PI / 180;
    houseGroup.rotation.y = targetRotY;
    const roofCfg = ROOF_TIERS[design.roofTier] ?? ROOF_TIERS[0];
    thermalMats.roof.material.color.set(roofCfg.colorHex);
    overhangSouthMesh.scale.z = design.overhangDepth;
    overhangSouthMesh.position.z = design.overhangDepth * 0.5;
    overhangSouthPivot.rotation.x = design.overhangAngle * Math.PI / 180;
    overhangWestMesh.scale.x = design.overhangDepth;
    overhangWestMesh.position.x = -design.overhangDepth * 0.5;
    overhangWestPivot.rotation.z = design.overhangAngle * Math.PI / 180;
    const slatAngle = (1 - design.louverOpenness) * (Math.PI * 0.44);
    for (const slat of eastLouvers) {
      slat.rotation.z = slatAngle;
    }
    for (const slat of northLouvers) {
      slat.rotation.x = slatAngle;
    }
    const insCfg = INSULATION_TIERS[design.insulationTier] ?? INSULATION_TIERS[0];
    const thickScale = insCfg.thicknessVisual / 0.16;
    insulationCutSouth.scale.x = thickScale;
    insulationCutEast.scale.z = thickScale;
    roofInsLayer.scale.y = thickScale;
    roofInsLayer.position.y = 3.35 - (thickScale - 1) * 0.05;
    pcmSlabGroup.visible = design.pcmEnabled;
    if (design.pcmEnabled) {
      pcmMat.emissiveIntensity = 0.25 + state.pcmCharge * 0.85;
      pcmMat.color.setHSL(0.54 - state.pcmCharge * 0.14, 0.85, 0.54);
    }
    const [sx, sy, sz] = state.sunDir;
    sunOrb.position.set(sx * sunArcRadius, Math.max(-1.2, sy * sunArcRadius), sz * sunArcRadius);
    sunOrb.visible = state.sunElevationDeg > -4;
    blueprintMat.uniforms.uTime.value = elapsed;
    blueprintMat.uniforms.uThermalBlend.value = thermalBlend;
    const tempMap = {
      roof: state.surfaces.roof,
      wallSouth: state.surfaces.wallSouth,
      wallWest: state.surfaces.wallWest,
      wallEast: state.surfaces.wallEast,
      wallNorth: state.surfaces.wallNorth,
      floor: state.surfaces.floor,
      windowSouth: state.surfaces.windowSouth,
      windowWest: state.surfaces.windowWest
    };
    for (const [key, entry] of allThermalEntries) {
      entry.uniforms.uThermalBlend.value = thermalBlend;
      entry.uniforms.uSurfaceTemp.value = tempMap[key];
      entry.uniforms.uTime.value = elapsed;
    }
  };
  const getWorldPoint = (localPos, target) => {
    target.set(localPos[0], localPos[1], localPos[2]);
    houseGroup.updateWorldMatrix(true, false);
    return target.applyMatrix4(houseGroup.matrixWorld);
  };
  return {
    root,
    houseGroup,
    sunOrb,
    sunArcLine,
    updateFromState,
    getWorldPoint
  };
}

// src/heatFlows.ts
import * as THREE3 from "three";
var HeatFlowVisualizer = class {
  worldGroup = new THREE3.Group();
  houseLocalGroup = new THREE3.Group();
  radArrows = [];
  condArrows = [];
  convArrows = [];
  radMat;
  condMat;
  convMat;
  tmpStart = new THREE3.Vector3();
  tmpEnd = new THREE3.Vector3();
  tmpDir = new THREE3.Vector3();
  upVec = new THREE3.Vector3(0, 1, 0);
  constructor() {
    this.radMat = new THREE3.MeshBasicMaterial({
      color: "#ffd23f",
      transparent: true,
      opacity: 0.9,
      toneMapped: false
    });
    this.condMat = new THREE3.MeshBasicMaterial({
      color: "#ff3b5c",
      transparent: true,
      opacity: 0.9,
      toneMapped: false
    });
    this.convMat = new THREE3.MeshBasicMaterial({
      color: "#38f0b8",
      transparent: true,
      opacity: 0.9,
      toneMapped: false
    });
    const shaftGeo = new THREE3.CylinderGeometry(0.065, 0.065, 0.92, 8);
    const headGeo = new THREE3.ConeGeometry(0.175, 0.42, 10);
    const makeArrow = (mat, lane, phase) => {
      const group = new THREE3.Group();
      const shaft = new THREE3.Mesh(shaftGeo, mat);
      shaft.position.y = -0.22;
      const head = new THREE3.Mesh(headGeo, mat);
      head.position.y = 0.42;
      group.add(shaft, head);
      return { group, shaft, head, lane, phase };
    };
    for (let i = 0; i < 8; i++) {
      const a = makeArrow(this.radMat, i, i * 0.27 % 1);
      this.worldGroup.add(a.group);
      this.radArrows.push(a);
    }
    for (let i = 0; i < 8; i++) {
      const a = makeArrow(this.condMat, i, i * 0.31 % 1);
      this.houseLocalGroup.add(a.group);
      this.condArrows.push(a);
    }
    for (let i = 0; i < 9; i++) {
      const a = makeArrow(this.convMat, i, i * 0.33 % 1);
      this.houseLocalGroup.add(a.group);
      this.convArrows.push(a);
    }
  }
  orientArrow(group, pos, dir, scale) {
    group.position.copy(pos);
    this.tmpDir.copy(dir).normalize();
    group.quaternion.setFromUnitVectors(this.upVec, this.tmpDir);
    group.scale.setScalar(scale);
  }
  update(state, design, dt, thermalBlend) {
    const boost = 1 + thermalBlend * 0.18;
    const solarStrength = Math.min(1, state.solarIrradiance / 850);
    const showRad = state.sunElevationDeg > 4 && solarStrength > 0.05;
    const radSpeed = 0.45 + solarStrength * 0.9;
    const radScale = (0.55 + solarStrength * 0.65) * boost;
    const [sx, sy, sz] = state.sunDir;
    const sunVec = new THREE3.Vector3(sx, Math.max(0.18, sy), sz).normalize();
    const downDir = sunVec.clone().negate();
    const radTargets = [
      [-2.4, 3.6, -1.2],
      [0, 3.6, -0.4],
      [2.2, 3.6, -1],
      [-1.5, 3.6, 1.4],
      [1.2, 3.6, 1.3],
      [-2, 1.9, 2.8],
      [0.4, 1.9, 2.8],
      [-3.8, 1.9, 0.2]
    ];
    this.radMat.opacity = 0.35 + solarStrength * 0.55;
    for (let i = 0; i < this.radArrows.length; i++) {
      const arrow = this.radArrows[i];
      arrow.group.visible = showRad;
      if (!showRad) continue;
      arrow.phase = (arrow.phase + dt * radSpeed) % 1;
      const [tx, ty, tz] = radTargets[i];
      this.tmpEnd.set(tx, ty, tz);
      this.tmpStart.copy(this.tmpEnd).addScaledVector(sunVec, 4.4);
      const pos = this.tmpStart.lerp(this.tmpEnd, arrow.phase);
      const isWinRay = i >= 5;
      const winMult = isWinRay ? Math.max(0.25, 1 - state.flows.windowShadeFactor * 0.75) : 1;
      this.orientArrow(arrow.group, pos, downDir, radScale * winMult);
    }
    const condNorm = Math.min(1, Math.abs(state.flows.conductionW) / 2600);
    const showCond = condNorm > 0.06;
    const condInward = state.flows.conductionW >= 0;
    const condSpeed = 0.35 + condNorm * 0.85;
    const condScale = (0.48 + condNorm * 0.72) * boost;
    this.condMat.color.set(condInward ? "#ff4757" : "#42cef5");
    this.condMat.opacity = 0.28 + condNorm * 0.65;
    const condPaths = [
      // Roof conduction (4 points)
      [[-2.2, 3.8, -1.2], [-2.2, 2.4, -1.2]],
      [[0.2, 3.8, -0.6], [0.2, 2.4, -0.6]],
      [[2.2, 3.8, -1.2], [2.2, 2.4, -1.2]],
      [[-0.8, 3.8, 1.2], [-0.8, 2.4, 1.2]],
      // West & South wall conduction (4 points)
      [[-4.5, 2.1, -1.2], [-3.2, 2.1, -1.2]],
      [[-4.5, 1.6, 1.3], [-3.2, 1.6, 1.3]],
      [[-2.2, 1.4, 3.5], [-2.2, 1.4, 2.2]],
      [[0.2, 1.5, -3.5], [0.2, 1.5, -2.2]]
    ];
    for (let i = 0; i < this.condArrows.length; i++) {
      const arrow = this.condArrows[i];
      arrow.group.visible = showCond;
      if (!showCond) continue;
      arrow.phase = (arrow.phase + dt * condSpeed) % 1;
      const [p0, p1] = condPaths[i];
      if (condInward) {
        this.tmpStart.set(p0[0], p0[1], p0[2]);
        this.tmpEnd.set(p1[0], p1[1], p1[2]);
      } else {
        this.tmpStart.set(p1[0], p1[1], p1[2]);
        this.tmpEnd.set(p0[0], p0[1], p0[2]);
      }
      this.tmpDir.subVectors(this.tmpEnd, this.tmpStart);
      const pos = this.tmpStart.clone().lerp(this.tmpEnd, arrow.phase);
      this.orientArrow(arrow.group, pos, this.tmpDir, condScale);
    }
    const showConv = design.louverOpenness > 0.05;
    const convStrength = design.louverOpenness * Math.min(1, state.windSpeed / 4.2);
    const isCoolingBreeze = state.outdoorTemp <= state.indoorTemp + 0.3;
    const convSpeed = 0.4 + convStrength * 0.95;
    const convScale = (0.5 + convStrength * 0.65) * boost;
    this.convMat.color.set(isCoolingBreeze ? "#38e8b0" : "#ff8c2e");
    this.convMat.opacity = 0.35 + convStrength * 0.55;
    for (let i = 0; i < this.convArrows.length; i++) {
      const arrow = this.convArrows[i];
      arrow.group.visible = showConv;
      if (!showConv) continue;
      arrow.phase = (arrow.phase + dt * convSpeed) % 1;
      const lane = i % 3;
      const u = arrow.phase;
      const zStart = -2.2 + lane * 0.9;
      const xEnd = -2.2 + lane * 1.8;
      const p0x = 4.9, p0y = 1.85 + (lane - 1) * 0.25, p0z = zStart;
      const p1x = 0.8, p1y = 1.65 + (lane - 1) * 0.15, p1z = 0.4 - lane * 0.4;
      const p2x = xEnd, p2y = 2.85, p2z = -3.7;
      const omt = 1 - u;
      const px = omt * omt * p0x + 2 * omt * u * p1x + u * u * p2x;
      const py = omt * omt * p0y + 2 * omt * u * p1y + u * u * p2y;
      const pz = omt * omt * p0z + 2 * omt * u * p1z + u * u * p2z;
      const tx = 2 * omt * (p1x - p0x) + 2 * u * (p2x - p1x);
      const ty = 2 * omt * (p1y - p0y) + 2 * u * (p2y - p1y);
      const tz = 2 * omt * (p1z - p0z) + 2 * u * (p2z - p1z);
      this.tmpStart.set(px, py, pz);
      this.tmpDir.set(tx, ty, tz);
      this.orientArrow(arrow.group, this.tmpStart, this.tmpDir, convScale);
    }
  }
};

// src/hud.ts
import * as THREE4 from "three";
var BlueprintHud = class {
  constructor(cb) {
    this.cb = cb;
    this.buildTierButtons();
    this.bindEvents();
  }
  cb;
  titleOverlay = document.getElementById("title-overlay");
  btnStart = document.getElementById("btn-start");
  hudRoot = document.getElementById("hud");
  summaryOverlay = document.getElementById("summary-overlay");
  irReticle = document.getElementById("ir-reticle");
  irLegend = document.getElementById("ir-legend");
  alarmLayer = document.getElementById("alarm-layer");
  controlPanel = document.getElementById("control-panel");
  lblDay = document.getElementById("lbl-day");
  valClock = document.getElementById("val-clock");
  valOutdoor = document.getElementById("val-outdoor");
  valIndoor = document.getElementById("val-indoor");
  valKwh = document.getElementById("val-kwh");
  valBudget = document.getElementById("val-budget");
  valScore = document.getElementById("val-score");
  btnThermal = document.getElementById("btn-thermal");
  btnSpeed = document.getElementById("btn-speed");
  btnMute = document.getElementById("btn-mute");
  btnToggleDrawer = document.getElementById("btn-toggle-drawer");
  heatwaveBanner = document.getElementById("heatwave-banner");
  valSolarWm2 = document.getElementById("val-solar-wm2");
  valFlowRad = document.getElementById("val-flow-rad");
  valFlowCond = document.getElementById("val-flow-cond");
  valFlowConv = document.getElementById("val-flow-conv");
  valFlowAc = document.getElementById("val-flow-ac");
  rngDepth = document.getElementById("rng-overhang-depth");
  valDepth = document.getElementById("val-overhang-depth");
  rngAngle = document.getElementById("rng-overhang-angle");
  valAngle = document.getElementById("val-overhang-angle");
  rngLouvers = document.getElementById("rng-louvers");
  valLouvers = document.getElementById("val-louvers");
  rngOrient = document.getElementById("rng-orient");
  valOrient = document.getElementById("val-orient");
  valAlbedo = document.getElementById("val-albedo");
  valRval = document.getElementById("val-rval");
  valPcmCharge = document.getElementById("val-pcm-charge");
  roofGrid = document.getElementById("roof-tier-grid");
  insGrid = document.getElementById("ins-tier-grid");
  btnPcm = document.getElementById("btn-pcm");
  lblPcmCost = document.getElementById("lbl-pcm-cost");
  roofButtons = [];
  insButtons = [];
  alarmElements = /* @__PURE__ */ new Map();
  projVec = new THREE4.Vector3();
  buildTierButtons() {
    this.roofGrid.innerHTML = "";
    this.roofButtons = ROOF_TIERS.map((tier) => {
      const btn = document.createElement("button");
      btn.className = "tier-btn";
      btn.innerHTML = `<span>${tier.name}</span><span class="tier-cost">${tier.cost === 0 ? "OWNED" : "$" + tier.cost.toLocaleString()}</span>`;
      btn.title = tier.desc;
      btn.addEventListener("click", () => this.cb.onPurchaseRoof(tier.id));
      this.roofGrid.appendChild(btn);
      return btn;
    });
    this.insGrid.innerHTML = "";
    this.insButtons = INSULATION_TIERS.map((tier) => {
      const btn = document.createElement("button");
      btn.className = "tier-btn";
      btn.innerHTML = `<span>${tier.name}</span><span class="tier-cost">${tier.cost === 0 ? "OWNED" : "$" + tier.cost.toLocaleString()}</span>`;
      btn.title = tier.desc;
      btn.addEventListener("click", () => this.cb.onPurchaseInsulation(tier.id));
      this.insGrid.appendChild(btn);
      return btn;
    });
  }
  bindEvents() {
    this.btnStart.addEventListener("click", () => {
      if (this.btnStart.dataset.gate === "loading") return;
      this.cb.onStart();
    });
    document.getElementById("btn-sandbox").addEventListener("click", () => {
      this.cb.onContinueSandbox();
    });
    document.getElementById("btn-restart").addEventListener("click", () => {
      this.cb.onRestart();
    });
    this.btnThermal.addEventListener("click", () => this.cb.onCycleThermal());
    this.btnSpeed.addEventListener("click", () => this.cb.onCycleSpeed());
    this.btnMute.addEventListener("click", () => this.cb.onToggleMute());
    this.btnPcm.addEventListener("click", () => this.cb.onTogglePcm());
    this.btnToggleDrawer.addEventListener("click", () => {
      this.controlPanel.classList.toggle("collapsed");
      const open = !this.controlPanel.classList.contains("collapsed");
      this.btnToggleDrawer.classList.toggle("active", open);
    });
    this.rngDepth.addEventListener("input", () => {
      this.cb.onDesignChange({ overhangDepth: parseFloat(this.rngDepth.value) }, true);
    });
    this.rngAngle.addEventListener("input", () => {
      this.cb.onDesignChange({ overhangAngle: parseFloat(this.rngAngle.value) }, true);
    });
    this.rngLouvers.addEventListener("input", () => {
      this.cb.onDesignChange({ louverOpenness: parseFloat(this.rngLouvers.value) / 100 }, true);
    });
    this.rngOrient.addEventListener("input", () => {
      this.cb.onDesignChange({ houseOrientation: parseFloat(this.rngOrient.value) }, true);
    });
  }
  setReady() {
    this.btnStart.dataset.gate = "ready";
    this.btnStart.textContent = "START SIMULATION";
  }
  setScreen(screen) {
    this.titleOverlay.classList.toggle("hidden", screen !== "title");
    this.hudRoot.classList.toggle("hidden", screen !== "playing");
    this.summaryOverlay.classList.toggle("visible", screen === "summary");
    if (screen === "playing" && window.innerHeight <= 460) {
      this.controlPanel.classList.add("collapsed");
      this.btnToggleDrawer.classList.remove("active");
    }
    if (screen !== "playing") {
      this.alarmLayer.innerHTML = "";
      this.alarmElements.clear();
    }
  }
  setMuteState(muted) {
    this.btnMute.textContent = muted ? "MUTED" : "SFX ON";
    this.btnMute.classList.toggle("active", !muted);
  }
  syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, budget) {
    this.rngDepth.value = design.overhangDepth.toFixed(2);
    this.valDepth.textContent = `${design.overhangDepth.toFixed(2)} m`;
    this.rngAngle.value = String(Math.round(design.overhangAngle));
    this.valAngle.textContent = `${Math.round(design.overhangAngle)}\xB0`;
    this.rngLouvers.value = String(Math.round(design.louverOpenness * 100));
    this.valLouvers.textContent = `${Math.round(design.louverOpenness * 100)}%`;
    this.rngOrient.value = String(Math.round(design.houseOrientation));
    this.valOrient.textContent = `${Math.round(design.houseOrientation)}\xB0`;
    const roofCfg = ROOF_TIERS[design.roofTier] ?? ROOF_TIERS[0];
    this.valAlbedo.textContent = `ALB ${roofCfg.albedo.toFixed(2)}`;
    const insCfg = INSULATION_TIERS[design.insulationTier] ?? INSULATION_TIERS[0];
    this.valRval.textContent = `R-${insCfg.rValueWall}`;
    this.roofButtons.forEach((btn, idx) => {
      const tier = ROOF_TIERS[idx];
      const owned = idx <= ownedRoofMax;
      const active = design.roofTier === idx;
      btn.classList.toggle("owned", owned);
      btn.classList.toggle("active-tier", active);
      btn.disabled = !owned && budget < tier.cost;
      const costSpan = btn.querySelector(".tier-cost");
      costSpan.textContent = active ? "ACTIVE" : owned ? "OWNED" : `$${tier.cost.toLocaleString()}`;
    });
    this.insButtons.forEach((btn, idx) => {
      const tier = INSULATION_TIERS[idx];
      const owned = idx <= ownedInsMax;
      const active = design.insulationTier === idx;
      btn.classList.toggle("owned", owned);
      btn.classList.toggle("active-tier", active);
      btn.disabled = !owned && budget < tier.cost;
      const costSpan = btn.querySelector(".tier-cost");
      costSpan.textContent = active ? "ACTIVE" : owned ? "OWNED" : `$${tier.cost.toLocaleString()}`;
    });
    this.btnPcm.classList.toggle("active", design.pcmEnabled);
    this.btnPcm.disabled = !pcmOwned && budget < PCM_COST;
    this.lblPcmCost.textContent = pcmOwned ? design.pcmEnabled ? "ACTIVE" : "OFF" : `$${PCM_COST.toLocaleString()}`;
  }
  updateTelemetry(state, design, thermalMode) {
    this.lblDay.textContent = state.sandbox ? `DAY ${state.day} (SANDBOX)` : `DAY ${state.day} / ${state.maxDays}`;
    const hrs = Math.floor(state.timeOfDay) % 24;
    const mins = Math.floor((state.timeOfDay - Math.floor(state.timeOfDay)) * 60);
    this.valClock.textContent = `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
    this.valOutdoor.textContent = `${state.outdoorTemp.toFixed(1)}\xB0C`;
    this.valOutdoor.className = `metric-val ${state.outdoorTemp > 36 ? "hot" : state.outdoorTemp > 29 ? "warm" : "cyan"}`;
    this.valIndoor.textContent = `${state.indoorTemp.toFixed(1)}\xB0C`;
    this.valIndoor.className = `metric-val ${state.indoorTemp > 26.2 ? "hot" : state.indoorTemp > 24.6 ? "warm" : "cool"}`;
    this.valKwh.textContent = `${state.totalKwh.toFixed(1)} kWh`;
    this.valBudget.textContent = `$${Math.round(state.budget).toLocaleString()}`;
    this.valScore.textContent = `${state.efficiencyScore}%`;
    const modeLabel = thermalMode === "arch" ? "IR: ARCH" : thermalMode === "hybrid" ? "IR: HYBRID" : "IR: THERMAL";
    this.btnThermal.textContent = modeLabel;
    this.btnThermal.classList.toggle("ir-active", thermalMode !== "arch");
    this.irReticle.classList.toggle("active", thermalMode === "ir");
    this.irLegend.classList.toggle("visible", thermalMode !== "arch");
    this.btnSpeed.textContent = state.simSpeed === 0 ? "PAUSED" : state.simSpeed === 2 ? "2x" : "1x";
    this.btnSpeed.classList.toggle("active", state.simSpeed > 0);
    if (state.heatwave.active) {
      this.heatwaveBanner.className = "active";
      this.heatwaveBanner.textContent = `HEATWAVE ACTIVE: ${state.heatwave.label} (+${state.heatwave.intensityC.toFixed(1)}\xB0C) \xB7 ${state.heatwave.countdownHours.toFixed(1)}h LEFT`;
    } else if (state.heatwave.warning) {
      this.heatwaveBanner.className = "warning";
      this.heatwaveBanner.textContent = `HEATWAVE WARNING: ${state.heatwave.label} IN ${state.heatwave.countdownHours.toFixed(1)}h`;
    } else {
      this.heatwaveBanner.className = "";
    }
    this.valSolarWm2.textContent = `${Math.round(state.solarIrradiance)} W/m\xB2`;
    const totalRad = state.flows.windowRadiationW + state.flows.roofRadiationW * 0.18;
    this.valFlowRad.textContent = `+${Math.round(totalRad)} W`;
    const condSign = state.flows.conductionW >= 0 ? "+" : "";
    this.valFlowCond.textContent = `${condSign}${Math.round(state.flows.conductionW)} W`;
    const convSign = state.flows.convectionW >= 0 ? "+" : "";
    this.valFlowConv.textContent = `${convSign}${Math.round(state.flows.convectionW)} W`;
    this.valFlowConv.style.color = state.flows.convectionW <= 0 ? "#38e8b0" : "#ff8c2e";
    this.valFlowAc.textContent = `-${Math.round(state.flows.acCoolingW)} W`;
    this.valPcmCharge.textContent = design.pcmEnabled ? `${Math.round((1 - state.pcmCharge) * 100)}% COOL CAP` : "OFF";
  }
  updateAlarmPins(state, camera, getWorldPoint) {
    const activeIds = new Set(state.alarms.map((a) => a.id));
    for (const [id, el] of this.alarmElements.entries()) {
      if (!activeIds.has(id)) {
        el.remove();
        this.alarmElements.delete(id);
      }
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (const alarm of state.alarms) {
      let el = this.alarmElements.get(alarm.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "alarm-pin";
        el.innerHTML = `<span class="alarm-icon">!</span><div><div class="alarm-title"></div><span class="alarm-hint"></span></div>`;
        this.alarmLayer.appendChild(el);
        this.alarmElements.set(alarm.id, el);
      }
      el.classList.toggle("critical", alarm.severity === "critical");
      el.querySelector(".alarm-title").textContent = alarm.label;
      el.querySelector(".alarm-hint").textContent = alarm.hint;
      getWorldPoint(alarm.localPos, this.projVec);
      this.projVec.project(camera);
      if (this.projVec.z > 1) {
        el.style.display = "none";
      } else {
        const sx = (this.projVec.x * 0.5 + 0.5) * w;
        const sy = (-this.projVec.y * 0.5 + 0.5) * h;
        const clampedX = Math.max(90, Math.min(w - 90, sx));
        const clampedY = Math.max(88, Math.min(h - 36, sy));
        el.style.display = "flex";
        el.style.left = `${clampedX}px`;
        el.style.top = `${clampedY}px`;
      }
    }
  }
  showSummary(state) {
    const savedPct = state.baselineKwh > 0.1 ? Math.max(0, Math.round((1 - state.totalKwh / state.baselineKwh) * 100)) : 0;
    document.getElementById("sum-title").textContent = state.stars === 3 ? "NET-ZERO PASSIVE MASTER" : state.stars === 2 ? "PASSIVE HOUSE CERTIFIED" : "THERMAL AUDIT COMPLETE";
    document.getElementById("sum-stars").textContent = "\u2605".repeat(state.stars) + "\u2606".repeat(3 - state.stars);
    document.getElementById("sum-kwh").textContent = `${state.totalKwh.toFixed(1)} kWh`;
    document.getElementById("sum-saved").textContent = `${savedPct}%`;
    document.getElementById("sum-peak").textContent = `${state.peakIndoorTemp.toFixed(1)}\xB0C`;
    document.getElementById("sum-score").textContent = `${state.efficiencyScore}%`;
    this.setScreen("summary");
  }
};

// src/shaderWarmup.ts
import * as THREE5 from "three";
async function warmupShaders({
  renderer,
  scene,
  camera
}) {
  const saved = [];
  const liveLights = /* @__PURE__ */ new Set();
  scene.traverseVisible((obj) => {
    if (obj instanceof THREE5.Light) liveLights.add(obj);
  });
  try {
    scene.traverse((obj) => {
      if (obj instanceof THREE5.Light) {
        if (obj.visible && !liveLights.has(obj)) {
          saved.push({ obj, visible: obj.visible, frustumCulled: obj.frustumCulled });
          obj.visible = false;
        }
        return;
      }
      if (obj instanceof THREE5.Camera) return;
      if (!obj.visible || obj.frustumCulled) {
        saved.push({ obj, visible: obj.visible, frustumCulled: obj.frustumCulled });
        obj.visible = true;
        obj.frustumCulled = false;
      }
    });
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
  } finally {
    for (const entry of saved) {
      entry.obj.visible = entry.visible;
      entry.obj.frustumCulled = entry.frustumCulled;
    }
  }
}

// src/main.ts
async function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  const renderer = new THREE6.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE6.SRGBColorSpace;
  renderer.toneMapping = THREE6.AgXToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE6.PCFShadowMap;
  const scene = new THREE6.Scene();
  scene.fog = new THREE6.FogExp2("#0c1a2e", 0.015);
  const camera = new THREE6.PerspectiveCamera(
    44,
    window.innerWidth / window.innerHeight,
    0.1,
    180
  );
  camera.position.set(10.8, 7.6, 11.4);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.target.set(0.2, 1.5, 0);
  controls.minDistance = 6.5;
  controls.maxDistance = 24;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.minPolarAngle = 0.22;
  const skyUniforms = {
    uZenith: { value: new THREE6.Color("#132c54") },
    uHorizon: { value: new THREE6.Color("#4778a8") },
    uGround: { value: new THREE6.Color("#091424") }
  };
  const skyMat = new THREE6.ShaderMaterial({
    side: THREE6.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(mat3(modelMatrix) * position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, -1.0, 1.0);
        vec3 col = h >= 0.0
          ? mix(uHorizon, uZenith, pow(max(h, 1e-4), 0.55))
          : mix(uHorizon, uGround, pow(max(-h, 1e-4), 0.45));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const skyDome = new THREE6.Mesh(new THREE6.SphereGeometry(85, 32, 20), skyMat);
  scene.add(skyDome);
  const hemiLight = new THREE6.HemisphereLight("#b8dcff", "#28384c", 1.25);
  scene.add(hemiLight);
  const sunLight = new THREE6.DirectionalLight("#fff2d6", 2.6);
  sunLight.position.set(10, 14, 8);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 42;
  const sBounds = 11.5;
  sunLight.shadow.camera.left = -sBounds;
  sunLight.shadow.camera.right = sBounds;
  sunLight.shadow.camera.top = sBounds;
  sunLight.shadow.camera.bottom = -sBounds;
  sunLight.shadow.bias = -5e-4;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);
  const rimLight = new THREE6.DirectionalLight("#62c4f5", 0.65);
  rimLight.position.set(-10, 8, -10);
  scene.add(rimLight);
  const textureLoader = new THREE6.TextureLoader();
  const houseRig = await buildHouseScene(textureLoader);
  scene.add(houseRig.root);
  const heatFlows = new HeatFlowVisualizer();
  scene.add(heatFlows.worldGroup);
  houseRig.houseGroup.add(heatFlows.houseLocalGroup);
  const audio = createAudio({
    bgmVolume: 0.34,
    sfxVolume: 0.62,
    defaultSfxMinGapMs: 70
  });
  const audioLoadPromise = audio.load({
    bgm: "assets/audio/bgm_blueprint.mp3",
    click: "assets/audio/sfx_click.wav",
    upgrade: "assets/audio/sfx_upgrade.wav",
    thermal: "assets/audio/sfx_thermal.wav",
    alarm: "assets/audio/sfx_alarm.wav",
    heatwave: "assets/audio/sfx_heatwave.wav",
    complete: "assets/audio/sfx_complete.wav"
  });
  let audioStarted = false;
  const ensureAudioStarted = () => {
    audio.unlock();
    if (!audioStarted) {
      audioStarted = true;
      audioLoadPromise.then(() => {
        audio.playBgm("bgm", { loop: true, fadeMs: 600 });
      });
    }
  };
  let screen = "title";
  let thermalMode = "arch";
  let thermalBlendCurrent = 0;
  let thermalBlendTarget = 0;
  let design = createInitialDesign();
  let simState = createInitialSimState();
  let ownedRoofMax = 0;
  let ownedInsMax = 0;
  let pcmOwned = false;
  let lastSpeed = 1;
  const setThermalMode = (mode, playSound = true) => {
    thermalMode = mode;
    thermalBlendTarget = mode === "arch" ? 0 : mode === "hybrid" ? 0.56 : 1;
    if (playSound && audioStarted) audio.playSfx("thermal", { rate: 1 });
  };
  const resetRun = () => {
    design = createInitialDesign();
    simState = createInitialSimState();
    ownedRoofMax = 0;
    ownedInsMax = 0;
    pcmOwned = false;
    lastSpeed = 1;
    setThermalMode("arch", false);
    hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    hud.updateTelemetry(simState, design, thermalMode);
  };
  const frameGameplayCamera = () => {
    camera.position.set(9.8, 7.6, 11.4);
    controls.target.set(1.1, 1.5, 0);
    controls.update();
  };
  const hud = new BlueprintHud({
    onStart: () => {
      ensureAudioStarted();
      audio.playSfx("upgrade");
      screen = "playing";
      frameGameplayCamera();
      hud.setScreen("playing");
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    },
    onRestart: () => {
      ensureAudioStarted();
      audio.playSfx("click");
      resetRun();
      screen = "playing";
      frameGameplayCamera();
      hud.setScreen("playing");
    },
    onContinueSandbox: () => {
      ensureAudioStarted();
      audio.playSfx("upgrade");
      simState.sandbox = true;
      simState.day += 1;
      simState.timeOfDay = 6.5;
      simState.simSpeed = 1;
      simState.budget += 4e3;
      screen = "playing";
      hud.setScreen("playing");
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    },
    onCycleThermal: () => {
      ensureAudioStarted();
      const next = thermalMode === "arch" ? "hybrid" : thermalMode === "hybrid" ? "ir" : "arch";
      setThermalMode(next, true);
    },
    onCycleSpeed: () => {
      ensureAudioStarted();
      audio.playSfx("click");
      if (simState.simSpeed === 1) {
        simState.simSpeed = 2;
        lastSpeed = 2;
      } else if (simState.simSpeed === 2) {
        simState.simSpeed = 0;
      } else {
        simState.simSpeed = 1;
        lastSpeed = 1;
      }
    },
    onToggleMute: () => {
      ensureAudioStarted();
      const muted = audio.toggleMute();
      hud.setMuteState(muted);
    },
    onDesignChange: (partial, isSlider) => {
      ensureAudioStarted();
      Object.assign(design, partial);
      if (isSlider) audio.playSfx("click", { volume: 0.35, minGapMs: 90 });
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    },
    onPurchaseRoof: (tierId) => {
      ensureAudioStarted();
      const tier = ROOF_TIERS[tierId];
      if (!tier) return;
      if (tierId <= ownedRoofMax) {
        design.roofTier = tierId;
        audio.playSfx("click");
      } else if (simState.budget >= tier.cost) {
        simState.budget -= tier.cost;
        simState.spent += tier.cost;
        ownedRoofMax = Math.max(ownedRoofMax, tierId);
        design.roofTier = tierId;
        audio.playSfx("upgrade");
      }
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    },
    onPurchaseInsulation: (tierId) => {
      ensureAudioStarted();
      const tier = INSULATION_TIERS[tierId];
      if (!tier) return;
      if (tierId <= ownedInsMax) {
        design.insulationTier = tierId;
        audio.playSfx("click");
      } else if (simState.budget >= tier.cost) {
        simState.budget -= tier.cost;
        simState.spent += tier.cost;
        ownedInsMax = Math.max(ownedInsMax, tierId);
        design.insulationTier = tierId;
        audio.playSfx("upgrade");
      }
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    },
    onTogglePcm: () => {
      ensureAudioStarted();
      if (pcmOwned) {
        design.pcmEnabled = !design.pcmEnabled;
        audio.playSfx("click");
      } else if (simState.budget >= PCM_COST) {
        simState.budget -= PCM_COST;
        simState.spent += PCM_COST;
        pcmOwned = true;
        design.pcmEnabled = true;
        audio.playSfx("upgrade");
      }
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
    }
  });
  hud.setMuteState(audio.isMuted());
  hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
  window.addEventListener("keydown", (e) => {
    if (screen !== "playing") return;
    if (e.code === "KeyT") {
      const next = thermalMode === "arch" ? "hybrid" : thermalMode === "hybrid" ? "ir" : "arch";
      setThermalMode(next, true);
    } else if (e.code === "Space") {
      e.preventDefault();
      simState.simSpeed = simState.simSpeed > 0 ? 0 : lastSpeed;
      audio.playSfx("click");
    } else if (e.code === "KeyR") {
      camera.position.set(10.8, 7.6, 11.4);
      controls.target.set(0.2, 1.5, 0);
    }
  });
  const handleResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  window.addEventListener("resize", handleResize);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
  });
  const syncWindowState = () => {
    if (!window.game) return;
    const s = window.game.state;
    s.screen = screen;
    s.score = simState.efficiencyScore;
    s.lives = simState.stars;
    s.day = simState.day;
    s.timeOfDay = Number(simState.timeOfDay.toFixed(2));
    s.outdoorTemp = Number(simState.outdoorTemp.toFixed(1));
    s.indoorTemp = Number(simState.indoorTemp.toFixed(1));
    s.totalKwh = Number(simState.totalKwh.toFixed(2));
    s.budget = Math.round(simState.budget);
    s.thermalMode = thermalMode;
    s.alarms = simState.alarms.length;
    s.heatwaveActive = simState.heatwave.active;
    s.player = {
      x: Number(camera.position.x.toFixed(2)),
      y: Number(camera.position.y.toFixed(2)),
      z: Number(camera.position.z.toFixed(2))
    };
  };
  window.game = {
    state: {
      screen,
      score: 100,
      lives: 3,
      day: 1,
      timeOfDay: 7.5,
      outdoorTemp: 25.5,
      indoorTemp: 23.8,
      totalKwh: 0,
      budget: simState.budget,
      thermalMode,
      alarms: 0,
      heatwaveActive: false,
      player: { x: 10.8, y: 7.6, z: 11.4 }
    },
    sim(seconds) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        const res = stepSimulation(simState, design, dt);
        if (res.challengeCompleted) {
          screen = "summary";
          hud.showSummary(simState);
          break;
        }
      }
      houseRig.updateFromState(simState, design, thermalBlendCurrent, 0);
      hud.updateTelemetry(simState, design, thermalMode);
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
      syncWindowState();
    },
    pause() {
      simState.simSpeed = 0;
    },
    resume() {
      simState.simSpeed = lastSpeed || 1;
    },
    setThermalMode(mode) {
      setThermalMode(mode, false);
      thermalBlendCurrent = thermalBlendTarget;
      syncWindowState();
    },
    setDesign(partial) {
      Object.assign(design, partial);
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
      syncWindowState();
    },
    startGame() {
      screen = "playing";
      frameGameplayCamera();
      hud.setScreen("playing");
      hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
      syncWindowState();
    }
  };
  houseRig.updateFromState(simState, design, 0, 0);
  await warmupShaders({ renderer, scene, camera });
  hud.setReady();
  const timer = new THREE6.Timer();
  let elapsed = 0;
  let hudAccum = 0;
  let alarmBeepCooldown = 0;
  const zenithDay = new THREE6.Color("#194680");
  const horizonDay = new THREE6.Color("#6ca8d4");
  const zenithHot = new THREE6.Color("#472038");
  const horizonHot = new THREE6.Color("#d9783e");
  const zenithNight = new THREE6.Color("#091326");
  const horizonNight = new THREE6.Color("#182e4d");
  const tmpColor = new THREE6.Color();
  const animate = (now) => {
    requestAnimationFrame(animate);
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.05);
    elapsed += dt;
    alarmBeepCooldown = Math.max(0, alarmBeepCooldown - dt);
    thermalBlendCurrent += (thermalBlendTarget - thermalBlendCurrent) * Math.min(1, dt * 8);
    if (screen === "title") {
      const angle = 0.78 + Math.sin(elapsed * 0.28) * 0.32;
      camera.position.set(Math.cos(angle) * 14.5, 7.6, Math.sin(angle) * 14.5);
      camera.lookAt(-1.6, 1.5, 0.2);
    } else {
      controls.update();
    }
    if (screen === "playing") {
      const stepRes = stepSimulation(simState, design, dt);
      if (stepRes.heatwaveWarningStarted || stepRes.heatwaveStarted) {
        audio.playSfx("heatwave");
      }
      if (stepRes.newCriticalAlarm && alarmBeepCooldown <= 0) {
        audio.playSfx("alarm");
        alarmBeepCooldown = 4;
      }
      if (stepRes.dayCompleted && !stepRes.challengeCompleted) {
        audio.playSfx("complete");
        hud.syncControls(design, ownedRoofMax, ownedInsMax, pcmOwned, simState.budget);
      }
      if (stepRes.challengeCompleted) {
        audio.playSfx("complete");
        screen = "summary";
        hud.showSummary(simState);
      }
    }
    const dayFactor = Math.max(0, Math.min(1, (simState.sunElevationDeg + 6) / 42));
    const heatFactor = simState.heatwave.active ? 0.65 : simState.heatwave.warning ? 0.25 : 0;
    tmpColor.copy(zenithNight).lerp(zenithDay, dayFactor).lerp(zenithHot, heatFactor * dayFactor);
    skyUniforms.uZenith.value.copy(tmpColor);
    tmpColor.copy(horizonNight).lerp(horizonDay, dayFactor).lerp(horizonHot, heatFactor * dayFactor);
    skyUniforms.uHorizon.value.copy(tmpColor);
    scene.fog.color.copy(tmpColor).multiplyScalar(0.45);
    const [sx, sy, sz] = simState.sunDir;
    sunLight.position.set(sx * 18, Math.max(3.5, sy * 18), sz * 18);
    sunLight.intensity = 0.55 + dayFactor * (2.3 + heatFactor * 0.7);
    sunLight.color.setHSL(0.11 - heatFactor * 0.05, 0.35 + (1 - dayFactor) * 0.45, 0.92);
    hemiLight.intensity = 0.85 + dayFactor * 0.55;
    houseRig.updateFromState(simState, design, thermalBlendCurrent, elapsed);
    heatFlows.update(simState, design, dt, thermalBlendCurrent);
    renderer.render(scene, camera);
    if (screen === "playing") {
      hud.updateAlarmPins(simState, camera, houseRig.getWorldPoint);
      hudAccum += dt;
      if (hudAccum >= 0.065) {
        hudAccum = 0;
        hud.updateTelemetry(simState, design, thermalMode);
        syncWindowState();
      }
    }
  };
  requestAnimationFrame(animate);
}
bootstrap();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9waHlzaWNzLnRzIiwgIi4uL3NyYy9ob3VzZUJ1aWxkZXIudHMiLCAiLi4vc3JjL3RoZXJtYWxNYXRlcmlhbC50cyIsICIuLi9zcmMvaGVhdEZsb3dzLnRzIiwgIi4uL3NyYy9odWQudHMiLCAiLi4vc3JjL3NoYWRlcldhcm11cC50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuaW1wb3J0IHsgT3JiaXRDb250cm9scyB9IGZyb20gJ3RocmVlL2FkZG9ucy9jb250cm9scy9PcmJpdENvbnRyb2xzLmpzJztcbmltcG9ydCB7IGNyZWF0ZUF1ZGlvIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5pbXBvcnQgdHlwZSB7XG4gIERlc2lnblBhcmFtcyxcbiAgR2FtZVNjcmVlbixcbiAgU2ltU3RhdGUsXG4gIFRoZXJtYWxWaWV3TW9kZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5pbXBvcnQge1xuICBjcmVhdGVJbml0aWFsRGVzaWduLFxuICBjcmVhdGVJbml0aWFsU2ltU3RhdGUsXG4gIElOU1VMQVRJT05fVElFUlMsXG4gIFBDTV9DT1NULFxuICBST09GX1RJRVJTLFxuICBzdGVwU2ltdWxhdGlvbixcbn0gZnJvbSAnLi9waHlzaWNzJztcbmltcG9ydCB7IGJ1aWxkSG91c2VTY2VuZSwgdHlwZSBIb3VzZVNjZW5lUmlnIH0gZnJvbSAnLi9ob3VzZUJ1aWxkZXInO1xuaW1wb3J0IHsgSGVhdEZsb3dWaXN1YWxpemVyIH0gZnJvbSAnLi9oZWF0Rmxvd3MnO1xuaW1wb3J0IHsgQmx1ZXByaW50SHVkIH0gZnJvbSAnLi9odWQnO1xuaW1wb3J0IHsgd2FybXVwU2hhZGVycyB9IGZyb20gJy4vc2hhZGVyV2FybXVwJztcblxuYXN5bmMgZnVuY3Rpb24gYm9vdHN0cmFwKCkge1xuICBjb25zdCBjYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ2FtZS1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudDtcblxuICAvLyAxLiBUaHJlZS5qcyBSZW5kZXJlciAmIFNjZW5lXG4gIGNvbnN0IHJlbmRlcmVyID0gbmV3IFRIUkVFLldlYkdMUmVuZGVyZXIoe1xuICAgIGNhbnZhcyxcbiAgICBhbnRpYWxpYXM6IHRydWUsXG4gICAgcG93ZXJQcmVmZXJlbmNlOiAnaGlnaC1wZXJmb3JtYW5jZScsXG4gIH0pO1xuICByZW5kZXJlci5zZXRQaXhlbFJhdGlvKE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpKTtcbiAgcmVuZGVyZXIuc2V0U2l6ZSh3aW5kb3cuaW5uZXJXaWR0aCwgd2luZG93LmlubmVySGVpZ2h0LCBmYWxzZSk7XG4gIHJlbmRlcmVyLm91dHB1dENvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgcmVuZGVyZXIudG9uZU1hcHBpbmcgPSBUSFJFRS5BZ1hUb25lTWFwcGluZztcbiAgcmVuZGVyZXIudG9uZU1hcHBpbmdFeHBvc3VyZSA9IDEuMDY7XG4gIHJlbmRlcmVyLnNoYWRvd01hcC5lbmFibGVkID0gdHJ1ZTtcbiAgcmVuZGVyZXIuc2hhZG93TWFwLnR5cGUgPSBUSFJFRS5QQ0ZTaGFkb3dNYXA7XG5cbiAgY29uc3Qgc2NlbmUgPSBuZXcgVEhSRUUuU2NlbmUoKTtcbiAgc2NlbmUuZm9nID0gbmV3IFRIUkVFLkZvZ0V4cDIoJyMwYzFhMmUnLCAwLjAxNSk7XG5cbiAgY29uc3QgY2FtZXJhID0gbmV3IFRIUkVFLlBlcnNwZWN0aXZlQ2FtZXJhKFxuICAgIDQ0LFxuICAgIHdpbmRvdy5pbm5lcldpZHRoIC8gd2luZG93LmlubmVySGVpZ2h0LFxuICAgIDAuMSxcbiAgICAxODBcbiAgKTtcbiAgY2FtZXJhLnBvc2l0aW9uLnNldCgxMC44LCA3LjYsIDExLjQpO1xuXG4gIGNvbnN0IGNvbnRyb2xzID0gbmV3IE9yYml0Q29udHJvbHMoY2FtZXJhLCBjYW52YXMpO1xuICBjb250cm9scy5lbmFibGVEYW1waW5nID0gdHJ1ZTtcbiAgY29udHJvbHMuZGFtcGluZ0ZhY3RvciA9IDAuMDc7XG4gIGNvbnRyb2xzLnRhcmdldC5zZXQoMC4yLCAxLjUsIDAuMCk7XG4gIGNvbnRyb2xzLm1pbkRpc3RhbmNlID0gNi41O1xuICBjb250cm9scy5tYXhEaXN0YW5jZSA9IDI0LjA7XG4gIGNvbnRyb2xzLm1heFBvbGFyQW5nbGUgPSBNYXRoLlBJICogMC40NztcbiAgY29udHJvbHMubWluUG9sYXJBbmdsZSA9IDAuMjI7XG5cbiAgLy8gMi4gQXRtb3NwaGVyaWMgR3JhZGllbnQgU2t5IERvbWUgKHNoaWZ0cyBkeW5hbWljYWxseSB3aXRoIHNvbGFyIGN5Y2xlICYgaGVhdHdhdmVzKVxuICBjb25zdCBza3lVbmlmb3JtcyA9IHtcbiAgICB1WmVuaXRoOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoJyMxMzJjNTQnKSB9LFxuICAgIHVIb3Jpem9uOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoJyM0Nzc4YTgnKSB9LFxuICAgIHVHcm91bmQ6IHsgdmFsdWU6IG5ldyBUSFJFRS5Db2xvcignIzA5MTQyNCcpIH0sXG4gIH07XG4gIGNvbnN0IHNreU1hdCA9IG5ldyBUSFJFRS5TaGFkZXJNYXRlcmlhbCh7XG4gICAgc2lkZTogVEhSRUUuQmFja1NpZGUsXG4gICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgdW5pZm9ybXM6IHNreVVuaWZvcm1zLFxuICAgIHZlcnRleFNoYWRlcjogYFxuICAgICAgdmFyeWluZyB2ZWMzIHZXb3JsZERpcjtcbiAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgdmVjNCB3cCA9IG1vZGVsTWF0cml4ICogdmVjNChwb3NpdGlvbiwgMS4wKTtcbiAgICAgICAgdldvcmxkRGlyID0gbm9ybWFsaXplKG1hdDMobW9kZWxNYXRyaXgpICogcG9zaXRpb24pO1xuICAgICAgICBnbF9Qb3NpdGlvbiA9IHByb2plY3Rpb25NYXRyaXggKiB2aWV3TWF0cml4ICogd3A7XG4gICAgICB9XG4gICAgYCxcbiAgICBmcmFnbWVudFNoYWRlcjogYFxuICAgICAgdW5pZm9ybSB2ZWMzIHVaZW5pdGg7XG4gICAgICB1bmlmb3JtIHZlYzMgdUhvcml6b247XG4gICAgICB1bmlmb3JtIHZlYzMgdUdyb3VuZDtcbiAgICAgIHZhcnlpbmcgdmVjMyB2V29ybGREaXI7XG4gICAgICB2b2lkIG1haW4oKSB7XG4gICAgICAgIGZsb2F0IGggPSBjbGFtcCh2V29ybGREaXIueSwgLTEuMCwgMS4wKTtcbiAgICAgICAgdmVjMyBjb2wgPSBoID49IDAuMFxuICAgICAgICAgID8gbWl4KHVIb3Jpem9uLCB1WmVuaXRoLCBwb3cobWF4KGgsIDFlLTQpLCAwLjU1KSlcbiAgICAgICAgICA6IG1peCh1SG9yaXpvbiwgdUdyb3VuZCwgcG93KG1heCgtaCwgMWUtNCksIDAuNDUpKTtcbiAgICAgICAgZ2xfRnJhZ0NvbG9yID0gdmVjNChjb2wsIDEuMCk7XG4gICAgICAgICNpbmNsdWRlIDx0b25lbWFwcGluZ19mcmFnbWVudD5cbiAgICAgICAgI2luY2x1ZGUgPGNvbG9yc3BhY2VfZnJhZ21lbnQ+XG4gICAgICB9XG4gICAgYCxcbiAgfSk7XG4gIGNvbnN0IHNreURvbWUgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoODUsIDMyLCAyMCksIHNreU1hdCk7XG4gIHNjZW5lLmFkZChza3lEb21lKTtcblxuICAvLyAzLiBCYWxhbmNlZCAzLVBvaW50IEFyY2hpdGVjdHVyYWwgTGlnaHRpbmcgUmlnXG4gIGNvbnN0IGhlbWlMaWdodCA9IG5ldyBUSFJFRS5IZW1pc3BoZXJlTGlnaHQoJyNiOGRjZmYnLCAnIzI4Mzg0YycsIDEuMjUpO1xuICBzY2VuZS5hZGQoaGVtaUxpZ2h0KTtcblxuICBjb25zdCBzdW5MaWdodCA9IG5ldyBUSFJFRS5EaXJlY3Rpb25hbExpZ2h0KCcjZmZmMmQ2JywgMi42KTtcbiAgc3VuTGlnaHQucG9zaXRpb24uc2V0KDEwLCAxNCwgOCk7XG4gIHN1bkxpZ2h0LmNhc3RTaGFkb3cgPSB0cnVlO1xuICBzdW5MaWdodC5zaGFkb3cubWFwU2l6ZS5zZXQoMjA0OCwgMjA0OCk7XG4gIHN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEubmVhciA9IDE7XG4gIHN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEuZmFyID0gNDI7XG4gIGNvbnN0IHNCb3VuZHMgPSAxMS41O1xuICBzdW5MaWdodC5zaGFkb3cuY2FtZXJhLmxlZnQgPSAtc0JvdW5kcztcbiAgc3VuTGlnaHQuc2hhZG93LmNhbWVyYS5yaWdodCA9IHNCb3VuZHM7XG4gIHN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEudG9wID0gc0JvdW5kcztcbiAgc3VuTGlnaHQuc2hhZG93LmNhbWVyYS5ib3R0b20gPSAtc0JvdW5kcztcbiAgc3VuTGlnaHQuc2hhZG93LmJpYXMgPSAtMC4wMDA1O1xuICBzdW5MaWdodC5zaGFkb3cubm9ybWFsQmlhcyA9IDAuMDI7XG4gIHNjZW5lLmFkZChzdW5MaWdodCk7XG5cbiAgY29uc3QgcmltTGlnaHQgPSBuZXcgVEhSRUUuRGlyZWN0aW9uYWxMaWdodCgnIzYyYzRmNScsIDAuNjUpO1xuICByaW1MaWdodC5wb3NpdGlvbi5zZXQoLTEwLCA4LCAtMTApO1xuICBzY2VuZS5hZGQocmltTGlnaHQpO1xuXG4gIC8vIDQuIEJ1aWxkIDNEIEN1dGF3YXkgSG91c2UgKyBIZWF0LUZsb3cgQXJyb3dzXG4gIGNvbnN0IHRleHR1cmVMb2FkZXIgPSBuZXcgVEhSRUUuVGV4dHVyZUxvYWRlcigpO1xuICBjb25zdCBob3VzZVJpZzogSG91c2VTY2VuZVJpZyA9IGF3YWl0IGJ1aWxkSG91c2VTY2VuZSh0ZXh0dXJlTG9hZGVyKTtcbiAgc2NlbmUuYWRkKGhvdXNlUmlnLnJvb3QpO1xuXG4gIGNvbnN0IGhlYXRGbG93cyA9IG5ldyBIZWF0Rmxvd1Zpc3VhbGl6ZXIoKTtcbiAgc2NlbmUuYWRkKGhlYXRGbG93cy53b3JsZEdyb3VwKTtcbiAgaG91c2VSaWcuaG91c2VHcm91cC5hZGQoaGVhdEZsb3dzLmhvdXNlTG9jYWxHcm91cCk7XG5cbiAgLy8gNS4gQXVkaW8gTWFuYWdlciAoQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbylcbiAgY29uc3QgYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gICAgYmdtVm9sdW1lOiAwLjM0LFxuICAgIHNmeFZvbHVtZTogMC42MixcbiAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDcwLFxuICB9KTtcbiAgY29uc3QgYXVkaW9Mb2FkUHJvbWlzZSA9IGF1ZGlvLmxvYWQoe1xuICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fYmx1ZXByaW50Lm1wMycsXG4gICAgY2xpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X2NsaWNrLndhdicsXG4gICAgdXBncmFkZTogJ2Fzc2V0cy9hdWRpby9zZnhfdXBncmFkZS53YXYnLFxuICAgIHRoZXJtYWw6ICdhc3NldHMvYXVkaW8vc2Z4X3RoZXJtYWwud2F2JyxcbiAgICBhbGFybTogJ2Fzc2V0cy9hdWRpby9zZnhfYWxhcm0ud2F2JyxcbiAgICBoZWF0d2F2ZTogJ2Fzc2V0cy9hdWRpby9zZnhfaGVhdHdhdmUud2F2JyxcbiAgICBjb21wbGV0ZTogJ2Fzc2V0cy9hdWRpby9zZnhfY29tcGxldGUud2F2JyxcbiAgfSk7XG5cbiAgbGV0IGF1ZGlvU3RhcnRlZCA9IGZhbHNlO1xuICBjb25zdCBlbnN1cmVBdWRpb1N0YXJ0ZWQgPSAoKSA9PiB7XG4gICAgYXVkaW8udW5sb2NrKCk7XG4gICAgaWYgKCFhdWRpb1N0YXJ0ZWQpIHtcbiAgICAgIGF1ZGlvU3RhcnRlZCA9IHRydWU7XG4gICAgICBhdWRpb0xvYWRQcm9taXNlLnRoZW4oKCkgPT4ge1xuICAgICAgICBhdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIGZhZGVNczogNjAwIH0pO1xuICAgICAgfSk7XG4gICAgfVxuICB9O1xuXG4gIC8vIDYuIEdhbWUgU3RhdGUgJiBVcGdyYWRlIE93bmVyc2hpcFxuICBsZXQgc2NyZWVuOiBHYW1lU2NyZWVuID0gJ3RpdGxlJztcbiAgbGV0IHRoZXJtYWxNb2RlOiBUaGVybWFsVmlld01vZGUgPSAnYXJjaCc7XG4gIGxldCB0aGVybWFsQmxlbmRDdXJyZW50ID0gMC4wO1xuICBsZXQgdGhlcm1hbEJsZW5kVGFyZ2V0ID0gMC4wO1xuXG4gIGxldCBkZXNpZ246IERlc2lnblBhcmFtcyA9IGNyZWF0ZUluaXRpYWxEZXNpZ24oKTtcbiAgbGV0IHNpbVN0YXRlOiBTaW1TdGF0ZSA9IGNyZWF0ZUluaXRpYWxTaW1TdGF0ZSgpO1xuICBsZXQgb3duZWRSb29mTWF4ID0gMDtcbiAgbGV0IG93bmVkSW5zTWF4ID0gMDtcbiAgbGV0IHBjbU93bmVkID0gZmFsc2U7XG4gIGxldCBsYXN0U3BlZWQgPSAxO1xuXG4gIGNvbnN0IHNldFRoZXJtYWxNb2RlID0gKG1vZGU6IFRoZXJtYWxWaWV3TW9kZSwgcGxheVNvdW5kID0gdHJ1ZSkgPT4ge1xuICAgIHRoZXJtYWxNb2RlID0gbW9kZTtcbiAgICB0aGVybWFsQmxlbmRUYXJnZXQgPSBtb2RlID09PSAnYXJjaCcgPyAwLjAgOiBtb2RlID09PSAnaHlicmlkJyA/IDAuNTYgOiAxLjA7XG4gICAgaWYgKHBsYXlTb3VuZCAmJiBhdWRpb1N0YXJ0ZWQpIGF1ZGlvLnBsYXlTZngoJ3RoZXJtYWwnLCB7IHJhdGU6IDEuMCB9KTtcbiAgfTtcblxuICBjb25zdCByZXNldFJ1biA9ICgpID0+IHtcbiAgICBkZXNpZ24gPSBjcmVhdGVJbml0aWFsRGVzaWduKCk7XG4gICAgc2ltU3RhdGUgPSBjcmVhdGVJbml0aWFsU2ltU3RhdGUoKTtcbiAgICBvd25lZFJvb2ZNYXggPSAwO1xuICAgIG93bmVkSW5zTWF4ID0gMDtcbiAgICBwY21Pd25lZCA9IGZhbHNlO1xuICAgIGxhc3RTcGVlZCA9IDE7XG4gICAgc2V0VGhlcm1hbE1vZGUoJ2FyY2gnLCBmYWxzZSk7XG4gICAgaHVkLnN5bmNDb250cm9scyhkZXNpZ24sIG93bmVkUm9vZk1heCwgb3duZWRJbnNNYXgsIHBjbU93bmVkLCBzaW1TdGF0ZS5idWRnZXQpO1xuICAgIGh1ZC51cGRhdGVUZWxlbWV0cnkoc2ltU3RhdGUsIGRlc2lnbiwgdGhlcm1hbE1vZGUpO1xuICB9O1xuXG4gIGNvbnN0IGZyYW1lR2FtZXBsYXlDYW1lcmEgPSAoKSA9PiB7XG4gICAgY2FtZXJhLnBvc2l0aW9uLnNldCg5LjgsIDcuNiwgMTEuNCk7XG4gICAgY29udHJvbHMudGFyZ2V0LnNldCgxLjEsIDEuNSwgMC4wKTtcbiAgICBjb250cm9scy51cGRhdGUoKTtcbiAgfTtcblxuICBjb25zdCBodWQgPSBuZXcgQmx1ZXByaW50SHVkKHtcbiAgICBvblN0YXJ0OiAoKSA9PiB7XG4gICAgICBlbnN1cmVBdWRpb1N0YXJ0ZWQoKTtcbiAgICAgIGF1ZGlvLnBsYXlTZngoJ3VwZ3JhZGUnKTtcbiAgICAgIHNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIGZyYW1lR2FtZXBsYXlDYW1lcmEoKTtcbiAgICAgIGh1ZC5zZXRTY3JlZW4oJ3BsYXlpbmcnKTtcbiAgICAgIGh1ZC5zeW5jQ29udHJvbHMoZGVzaWduLCBvd25lZFJvb2ZNYXgsIG93bmVkSW5zTWF4LCBwY21Pd25lZCwgc2ltU3RhdGUuYnVkZ2V0KTtcbiAgICB9LFxuICAgIG9uUmVzdGFydDogKCkgPT4ge1xuICAgICAgZW5zdXJlQXVkaW9TdGFydGVkKCk7XG4gICAgICBhdWRpby5wbGF5U2Z4KCdjbGljaycpO1xuICAgICAgcmVzZXRSdW4oKTtcbiAgICAgIHNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIGZyYW1lR2FtZXBsYXlDYW1lcmEoKTtcbiAgICAgIGh1ZC5zZXRTY3JlZW4oJ3BsYXlpbmcnKTtcbiAgICB9LFxuICAgIG9uQ29udGludWVTYW5kYm94OiAoKSA9PiB7XG4gICAgICBlbnN1cmVBdWRpb1N0YXJ0ZWQoKTtcbiAgICAgIGF1ZGlvLnBsYXlTZngoJ3VwZ3JhZGUnKTtcbiAgICAgIHNpbVN0YXRlLnNhbmRib3ggPSB0cnVlO1xuICAgICAgc2ltU3RhdGUuZGF5ICs9IDE7XG4gICAgICBzaW1TdGF0ZS50aW1lT2ZEYXkgPSA2LjU7XG4gICAgICBzaW1TdGF0ZS5zaW1TcGVlZCA9IDE7XG4gICAgICBzaW1TdGF0ZS5idWRnZXQgKz0gNDAwMDtcbiAgICAgIHNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIGh1ZC5zZXRTY3JlZW4oJ3BsYXlpbmcnKTtcbiAgICAgIGh1ZC5zeW5jQ29udHJvbHMoZGVzaWduLCBvd25lZFJvb2ZNYXgsIG93bmVkSW5zTWF4LCBwY21Pd25lZCwgc2ltU3RhdGUuYnVkZ2V0KTtcbiAgICB9LFxuICAgIG9uQ3ljbGVUaGVybWFsOiAoKSA9PiB7XG4gICAgICBlbnN1cmVBdWRpb1N0YXJ0ZWQoKTtcbiAgICAgIGNvbnN0IG5leHQ6IFRoZXJtYWxWaWV3TW9kZSA9XG4gICAgICAgIHRoZXJtYWxNb2RlID09PSAnYXJjaCcgPyAnaHlicmlkJyA6IHRoZXJtYWxNb2RlID09PSAnaHlicmlkJyA/ICdpcicgOiAnYXJjaCc7XG4gICAgICBzZXRUaGVybWFsTW9kZShuZXh0LCB0cnVlKTtcbiAgICB9LFxuICAgIG9uQ3ljbGVTcGVlZDogKCkgPT4ge1xuICAgICAgZW5zdXJlQXVkaW9TdGFydGVkKCk7XG4gICAgICBhdWRpby5wbGF5U2Z4KCdjbGljaycpO1xuICAgICAgaWYgKHNpbVN0YXRlLnNpbVNwZWVkID09PSAxKSB7XG4gICAgICAgIHNpbVN0YXRlLnNpbVNwZWVkID0gMjtcbiAgICAgICAgbGFzdFNwZWVkID0gMjtcbiAgICAgIH0gZWxzZSBpZiAoc2ltU3RhdGUuc2ltU3BlZWQgPT09IDIpIHtcbiAgICAgICAgc2ltU3RhdGUuc2ltU3BlZWQgPSAwO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgc2ltU3RhdGUuc2ltU3BlZWQgPSAxO1xuICAgICAgICBsYXN0U3BlZWQgPSAxO1xuICAgICAgfVxuICAgIH0sXG4gICAgb25Ub2dnbGVNdXRlOiAoKSA9PiB7XG4gICAgICBlbnN1cmVBdWRpb1N0YXJ0ZWQoKTtcbiAgICAgIGNvbnN0IG11dGVkID0gYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgaHVkLnNldE11dGVTdGF0ZShtdXRlZCk7XG4gICAgfSxcbiAgICBvbkRlc2lnbkNoYW5nZTogKHBhcnRpYWwsIGlzU2xpZGVyKSA9PiB7XG4gICAgICBlbnN1cmVBdWRpb1N0YXJ0ZWQoKTtcbiAgICAgIE9iamVjdC5hc3NpZ24oZGVzaWduLCBwYXJ0aWFsKTtcbiAgICAgIGlmIChpc1NsaWRlcikgYXVkaW8ucGxheVNmeCgnY2xpY2snLCB7IHZvbHVtZTogMC4zNSwgbWluR2FwTXM6IDkwIH0pO1xuICAgICAgaHVkLnN5bmNDb250cm9scyhkZXNpZ24sIG93bmVkUm9vZk1heCwgb3duZWRJbnNNYXgsIHBjbU93bmVkLCBzaW1TdGF0ZS5idWRnZXQpO1xuICAgIH0sXG4gICAgb25QdXJjaGFzZVJvb2Y6ICh0aWVySWQpID0+IHtcbiAgICAgIGVuc3VyZUF1ZGlvU3RhcnRlZCgpO1xuICAgICAgY29uc3QgdGllciA9IFJPT0ZfVElFUlNbdGllcklkXTtcbiAgICAgIGlmICghdGllcikgcmV0dXJuO1xuICAgICAgaWYgKHRpZXJJZCA8PSBvd25lZFJvb2ZNYXgpIHtcbiAgICAgICAgZGVzaWduLnJvb2ZUaWVyID0gdGllcklkO1xuICAgICAgICBhdWRpby5wbGF5U2Z4KCdjbGljaycpO1xuICAgICAgfSBlbHNlIGlmIChzaW1TdGF0ZS5idWRnZXQgPj0gdGllci5jb3N0KSB7XG4gICAgICAgIHNpbVN0YXRlLmJ1ZGdldCAtPSB0aWVyLmNvc3Q7XG4gICAgICAgIHNpbVN0YXRlLnNwZW50ICs9IHRpZXIuY29zdDtcbiAgICAgICAgb3duZWRSb29mTWF4ID0gTWF0aC5tYXgob3duZWRSb29mTWF4LCB0aWVySWQpO1xuICAgICAgICBkZXNpZ24ucm9vZlRpZXIgPSB0aWVySWQ7XG4gICAgICAgIGF1ZGlvLnBsYXlTZngoJ3VwZ3JhZGUnKTtcbiAgICAgIH1cbiAgICAgIGh1ZC5zeW5jQ29udHJvbHMoZGVzaWduLCBvd25lZFJvb2ZNYXgsIG93bmVkSW5zTWF4LCBwY21Pd25lZCwgc2ltU3RhdGUuYnVkZ2V0KTtcbiAgICB9LFxuICAgIG9uUHVyY2hhc2VJbnN1bGF0aW9uOiAodGllcklkKSA9PiB7XG4gICAgICBlbnN1cmVBdWRpb1N0YXJ0ZWQoKTtcbiAgICAgIGNvbnN0IHRpZXIgPSBJTlNVTEFUSU9OX1RJRVJTW3RpZXJJZF07XG4gICAgICBpZiAoIXRpZXIpIHJldHVybjtcbiAgICAgIGlmICh0aWVySWQgPD0gb3duZWRJbnNNYXgpIHtcbiAgICAgICAgZGVzaWduLmluc3VsYXRpb25UaWVyID0gdGllcklkO1xuICAgICAgICBhdWRpby5wbGF5U2Z4KCdjbGljaycpO1xuICAgICAgfSBlbHNlIGlmIChzaW1TdGF0ZS5idWRnZXQgPj0gdGllci5jb3N0KSB7XG4gICAgICAgIHNpbVN0YXRlLmJ1ZGdldCAtPSB0aWVyLmNvc3Q7XG4gICAgICAgIHNpbVN0YXRlLnNwZW50ICs9IHRpZXIuY29zdDtcbiAgICAgICAgb3duZWRJbnNNYXggPSBNYXRoLm1heChvd25lZEluc01heCwgdGllcklkKTtcbiAgICAgICAgZGVzaWduLmluc3VsYXRpb25UaWVyID0gdGllcklkO1xuICAgICAgICBhdWRpby5wbGF5U2Z4KCd1cGdyYWRlJyk7XG4gICAgICB9XG4gICAgICBodWQuc3luY0NvbnRyb2xzKGRlc2lnbiwgb3duZWRSb29mTWF4LCBvd25lZEluc01heCwgcGNtT3duZWQsIHNpbVN0YXRlLmJ1ZGdldCk7XG4gICAgfSxcbiAgICBvblRvZ2dsZVBjbTogKCkgPT4ge1xuICAgICAgZW5zdXJlQXVkaW9TdGFydGVkKCk7XG4gICAgICBpZiAocGNtT3duZWQpIHtcbiAgICAgICAgZGVzaWduLnBjbUVuYWJsZWQgPSAhZGVzaWduLnBjbUVuYWJsZWQ7XG4gICAgICAgIGF1ZGlvLnBsYXlTZngoJ2NsaWNrJyk7XG4gICAgICB9IGVsc2UgaWYgKHNpbVN0YXRlLmJ1ZGdldCA+PSBQQ01fQ09TVCkge1xuICAgICAgICBzaW1TdGF0ZS5idWRnZXQgLT0gUENNX0NPU1Q7XG4gICAgICAgIHNpbVN0YXRlLnNwZW50ICs9IFBDTV9DT1NUO1xuICAgICAgICBwY21Pd25lZCA9IHRydWU7XG4gICAgICAgIGRlc2lnbi5wY21FbmFibGVkID0gdHJ1ZTtcbiAgICAgICAgYXVkaW8ucGxheVNmeCgndXBncmFkZScpO1xuICAgICAgfVxuICAgICAgaHVkLnN5bmNDb250cm9scyhkZXNpZ24sIG93bmVkUm9vZk1heCwgb3duZWRJbnNNYXgsIHBjbU93bmVkLCBzaW1TdGF0ZS5idWRnZXQpO1xuICAgIH0sXG4gIH0pO1xuXG4gIGh1ZC5zZXRNdXRlU3RhdGUoYXVkaW8uaXNNdXRlZCgpKTtcbiAgaHVkLnN5bmNDb250cm9scyhkZXNpZ24sIG93bmVkUm9vZk1heCwgb3duZWRJbnNNYXgsIHBjbU93bmVkLCBzaW1TdGF0ZS5idWRnZXQpO1xuXG4gIC8vIEtleWJvYXJkIHNob3J0Y3V0c1xuICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgaWYgKHNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgaWYgKGUuY29kZSA9PT0gJ0tleVQnKSB7XG4gICAgICBjb25zdCBuZXh0OiBUaGVybWFsVmlld01vZGUgPVxuICAgICAgICB0aGVybWFsTW9kZSA9PT0gJ2FyY2gnID8gJ2h5YnJpZCcgOiB0aGVybWFsTW9kZSA9PT0gJ2h5YnJpZCcgPyAnaXInIDogJ2FyY2gnO1xuICAgICAgc2V0VGhlcm1hbE1vZGUobmV4dCwgdHJ1ZSk7XG4gICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdTcGFjZScpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHNpbVN0YXRlLnNpbVNwZWVkID0gc2ltU3RhdGUuc2ltU3BlZWQgPiAwID8gMCA6IGxhc3RTcGVlZDtcbiAgICAgIGF1ZGlvLnBsYXlTZngoJ2NsaWNrJyk7XG4gICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdLZXlSJykge1xuICAgICAgY2FtZXJhLnBvc2l0aW9uLnNldCgxMC44LCA3LjYsIDExLjQpO1xuICAgICAgY29udHJvbHMudGFyZ2V0LnNldCgwLjIsIDEuNSwgMC4wKTtcbiAgICB9XG4gIH0pO1xuXG4gIC8vIDcuIFJlc2l6ZSAmIFdlYkdMIENvbnRleHQgTG9zdCBIYW5kbGluZ1xuICBjb25zdCBoYW5kbGVSZXNpemUgPSAoKSA9PiB7XG4gICAgY29uc3QgdyA9IHdpbmRvdy5pbm5lcldpZHRoO1xuICAgIGNvbnN0IGggPSB3aW5kb3cuaW5uZXJIZWlnaHQ7XG4gICAgaWYgKHcgPD0gMCB8fCBoIDw9IDApIHJldHVybjtcbiAgICBjYW1lcmEuYXNwZWN0ID0gdyAvIGg7XG4gICAgY2FtZXJhLnVwZGF0ZVByb2plY3Rpb25NYXRyaXgoKTtcbiAgICByZW5kZXJlci5zZXRTaXplKHcsIGgsIGZhbHNlKTtcbiAgfTtcbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIGhhbmRsZVJlc2l6ZSk7XG5cbiAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3dlYmdsY29udGV4dGxvc3QnLCAoZSkgPT4ge1xuICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgfSk7XG5cbiAgLy8gOC4gRXhwb3NlIHdpbmRvdy5nYW1lIGhhbmRsZSBmb3IgZGV0ZXJtaW5pc3RpYyB0ZXN0aW5nICYgZGVidWdnaW5nXG4gIGNvbnN0IHN5bmNXaW5kb3dTdGF0ZSA9ICgpID0+IHtcbiAgICBpZiAoIXdpbmRvdy5nYW1lKSByZXR1cm47XG4gICAgY29uc3QgcyA9IHdpbmRvdy5nYW1lLnN0YXRlO1xuICAgIHMuc2NyZWVuID0gc2NyZWVuO1xuICAgIHMuc2NvcmUgPSBzaW1TdGF0ZS5lZmZpY2llbmN5U2NvcmU7XG4gICAgcy5saXZlcyA9IHNpbVN0YXRlLnN0YXJzO1xuICAgIHMuZGF5ID0gc2ltU3RhdGUuZGF5O1xuICAgIHMudGltZU9mRGF5ID0gTnVtYmVyKHNpbVN0YXRlLnRpbWVPZkRheS50b0ZpeGVkKDIpKTtcbiAgICBzLm91dGRvb3JUZW1wID0gTnVtYmVyKHNpbVN0YXRlLm91dGRvb3JUZW1wLnRvRml4ZWQoMSkpO1xuICAgIHMuaW5kb29yVGVtcCA9IE51bWJlcihzaW1TdGF0ZS5pbmRvb3JUZW1wLnRvRml4ZWQoMSkpO1xuICAgIHMudG90YWxLd2ggPSBOdW1iZXIoc2ltU3RhdGUudG90YWxLd2gudG9GaXhlZCgyKSk7XG4gICAgcy5idWRnZXQgPSBNYXRoLnJvdW5kKHNpbVN0YXRlLmJ1ZGdldCk7XG4gICAgcy50aGVybWFsTW9kZSA9IHRoZXJtYWxNb2RlO1xuICAgIHMuYWxhcm1zID0gc2ltU3RhdGUuYWxhcm1zLmxlbmd0aDtcbiAgICBzLmhlYXR3YXZlQWN0aXZlID0gc2ltU3RhdGUuaGVhdHdhdmUuYWN0aXZlO1xuICAgIHMucGxheWVyID0ge1xuICAgICAgeDogTnVtYmVyKGNhbWVyYS5wb3NpdGlvbi54LnRvRml4ZWQoMikpLFxuICAgICAgeTogTnVtYmVyKGNhbWVyYS5wb3NpdGlvbi55LnRvRml4ZWQoMikpLFxuICAgICAgejogTnVtYmVyKGNhbWVyYS5wb3NpdGlvbi56LnRvRml4ZWQoMikpLFxuICAgIH07XG4gIH07XG5cbiAgd2luZG93LmdhbWUgPSB7XG4gICAgc3RhdGU6IHtcbiAgICAgIHNjcmVlbixcbiAgICAgIHNjb3JlOiAxMDAsXG4gICAgICBsaXZlczogMyxcbiAgICAgIGRheTogMSxcbiAgICAgIHRpbWVPZkRheTogNy41LFxuICAgICAgb3V0ZG9vclRlbXA6IDI1LjUsXG4gICAgICBpbmRvb3JUZW1wOiAyMy44LFxuICAgICAgdG90YWxLd2g6IDAsXG4gICAgICBidWRnZXQ6IHNpbVN0YXRlLmJ1ZGdldCxcbiAgICAgIHRoZXJtYWxNb2RlLFxuICAgICAgYWxhcm1zOiAwLFxuICAgICAgaGVhdHdhdmVBY3RpdmU6IGZhbHNlLFxuICAgICAgcGxheWVyOiB7IHg6IDEwLjgsIHk6IDcuNiwgejogMTEuNCB9LFxuICAgIH0sXG4gICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgKiA2MCkpO1xuICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgY29uc3QgcmVzID0gc3RlcFNpbXVsYXRpb24oc2ltU3RhdGUsIGRlc2lnbiwgZHQpO1xuICAgICAgICBpZiAocmVzLmNoYWxsZW5nZUNvbXBsZXRlZCkge1xuICAgICAgICAgIHNjcmVlbiA9ICdzdW1tYXJ5JztcbiAgICAgICAgICBodWQuc2hvd1N1bW1hcnkoc2ltU3RhdGUpO1xuICAgICAgICAgIGJyZWFrO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBob3VzZVJpZy51cGRhdGVGcm9tU3RhdGUoc2ltU3RhdGUsIGRlc2lnbiwgdGhlcm1hbEJsZW5kQ3VycmVudCwgMCk7XG4gICAgICBodWQudXBkYXRlVGVsZW1ldHJ5KHNpbVN0YXRlLCBkZXNpZ24sIHRoZXJtYWxNb2RlKTtcbiAgICAgIGh1ZC5zeW5jQ29udHJvbHMoZGVzaWduLCBvd25lZFJvb2ZNYXgsIG93bmVkSW5zTWF4LCBwY21Pd25lZCwgc2ltU3RhdGUuYnVkZ2V0KTtcbiAgICAgIHN5bmNXaW5kb3dTdGF0ZSgpO1xuICAgIH0sXG4gICAgcGF1c2UoKSB7XG4gICAgICBzaW1TdGF0ZS5zaW1TcGVlZCA9IDA7XG4gICAgfSxcbiAgICByZXN1bWUoKSB7XG4gICAgICBzaW1TdGF0ZS5zaW1TcGVlZCA9IGxhc3RTcGVlZCB8fCAxO1xuICAgIH0sXG4gICAgc2V0VGhlcm1hbE1vZGUobW9kZTogVGhlcm1hbFZpZXdNb2RlKSB7XG4gICAgICBzZXRUaGVybWFsTW9kZShtb2RlLCBmYWxzZSk7XG4gICAgICB0aGVybWFsQmxlbmRDdXJyZW50ID0gdGhlcm1hbEJsZW5kVGFyZ2V0O1xuICAgICAgc3luY1dpbmRvd1N0YXRlKCk7XG4gICAgfSxcbiAgICBzZXREZXNpZ24ocGFydGlhbDogUGFydGlhbDxEZXNpZ25QYXJhbXM+KSB7XG4gICAgICBPYmplY3QuYXNzaWduKGRlc2lnbiwgcGFydGlhbCk7XG4gICAgICBodWQuc3luY0NvbnRyb2xzKGRlc2lnbiwgb3duZWRSb29mTWF4LCBvd25lZEluc01heCwgcGNtT3duZWQsIHNpbVN0YXRlLmJ1ZGdldCk7XG4gICAgICBzeW5jV2luZG93U3RhdGUoKTtcbiAgICB9LFxuICAgIHN0YXJ0R2FtZSgpIHtcbiAgICAgIHNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIGZyYW1lR2FtZXBsYXlDYW1lcmEoKTtcbiAgICAgIGh1ZC5zZXRTY3JlZW4oJ3BsYXlpbmcnKTtcbiAgICAgIGh1ZC5zeW5jQ29udHJvbHMoZGVzaWduLCBvd25lZFJvb2ZNYXgsIG93bmVkSW5zTWF4LCBwY21Pd25lZCwgc2ltU3RhdGUuYnVkZ2V0KTtcbiAgICAgIHN5bmNXaW5kb3dTdGF0ZSgpO1xuICAgIH0sXG4gIH07XG5cbiAgLy8gSW5pdGlhbCBwb3NlICYgV2ViR0wyIFNoYWRlciBXYXJtdXAgYmVmb3JlIGVuYWJsaW5nIFN0YXJ0IENUQVxuICBob3VzZVJpZy51cGRhdGVGcm9tU3RhdGUoc2ltU3RhdGUsIGRlc2lnbiwgMCwgMCk7XG4gIGF3YWl0IHdhcm11cFNoYWRlcnMoeyByZW5kZXJlciwgc2NlbmUsIGNhbWVyYSB9KTtcbiAgaHVkLnNldFJlYWR5KCk7XG5cbiAgLy8gOS4gTWFpbiBSZW5kZXIgJiBTaW11bGF0aW9uIExvb3AgKFRIUkVFLlRpbWVyKVxuICBjb25zdCB0aW1lciA9IG5ldyBUSFJFRS5UaW1lcigpO1xuICBsZXQgZWxhcHNlZCA9IDA7XG4gIGxldCBodWRBY2N1bSA9IDA7XG4gIGxldCBhbGFybUJlZXBDb29sZG93biA9IDA7XG5cbiAgY29uc3QgemVuaXRoRGF5ID0gbmV3IFRIUkVFLkNvbG9yKCcjMTk0NjgwJyk7XG4gIGNvbnN0IGhvcml6b25EYXkgPSBuZXcgVEhSRUUuQ29sb3IoJyM2Y2E4ZDQnKTtcbiAgY29uc3QgemVuaXRoSG90ID0gbmV3IFRIUkVFLkNvbG9yKCcjNDcyMDM4Jyk7XG4gIGNvbnN0IGhvcml6b25Ib3QgPSBuZXcgVEhSRUUuQ29sb3IoJyNkOTc4M2UnKTtcbiAgY29uc3QgemVuaXRoTmlnaHQgPSBuZXcgVEhSRUUuQ29sb3IoJyMwOTEzMjYnKTtcbiAgY29uc3QgaG9yaXpvbk5pZ2h0ID0gbmV3IFRIUkVFLkNvbG9yKCcjMTgyZTRkJyk7XG4gIGNvbnN0IHRtcENvbG9yID0gbmV3IFRIUkVFLkNvbG9yKCk7XG5cbiAgY29uc3QgYW5pbWF0ZSA9IChub3c6IG51bWJlcikgPT4ge1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZShhbmltYXRlKTtcbiAgICB0aW1lci51cGRhdGUobm93KTtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKHRpbWVyLmdldERlbHRhKCksIDAuMDUpO1xuICAgIGVsYXBzZWQgKz0gZHQ7XG4gICAgYWxhcm1CZWVwQ29vbGRvd24gPSBNYXRoLm1heCgwLCBhbGFybUJlZXBDb29sZG93biAtIGR0KTtcblxuICAgIC8vIFNtb290aGx5IGJsZW5kIFRoZXJtYWwgQ2FtZXJhIHNoYWRlciB1bmlmb3JtXG4gICAgdGhlcm1hbEJsZW5kQ3VycmVudCArPSAodGhlcm1hbEJsZW5kVGFyZ2V0IC0gdGhlcm1hbEJsZW5kQ3VycmVudCkgKiBNYXRoLm1pbigxLCBkdCAqIDguMCk7XG5cbiAgICBpZiAoc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAvLyBHZW50bGUgY2luZW1hdGljIHN3YXkgZnJhbWluZyB0aGUgb3BlbiBjdXRhd2F5IGNvcm5lciBvbiB0aGUgcmlnaHQgc2lkZSBvZiB0aGUgdGl0bGUgc2NyZWVuXG4gICAgICBjb25zdCBhbmdsZSA9IDAuNzggKyBNYXRoLnNpbihlbGFwc2VkICogMC4yOCkgKiAwLjMyO1xuICAgICAgY2FtZXJhLnBvc2l0aW9uLnNldChNYXRoLmNvcyhhbmdsZSkgKiAxNC41LCA3LjYsIE1hdGguc2luKGFuZ2xlKSAqIDE0LjUpO1xuICAgICAgY2FtZXJhLmxvb2tBdCgtMS42LCAxLjUsIDAuMik7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnRyb2xzLnVwZGF0ZSgpO1xuICAgIH1cblxuICAgIGlmIChzY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgY29uc3Qgc3RlcFJlcyA9IHN0ZXBTaW11bGF0aW9uKHNpbVN0YXRlLCBkZXNpZ24sIGR0KTtcbiAgICAgIGlmIChzdGVwUmVzLmhlYXR3YXZlV2FybmluZ1N0YXJ0ZWQgfHwgc3RlcFJlcy5oZWF0d2F2ZVN0YXJ0ZWQpIHtcbiAgICAgICAgYXVkaW8ucGxheVNmeCgnaGVhdHdhdmUnKTtcbiAgICAgIH1cbiAgICAgIGlmIChzdGVwUmVzLm5ld0NyaXRpY2FsQWxhcm0gJiYgYWxhcm1CZWVwQ29vbGRvd24gPD0gMCkge1xuICAgICAgICBhdWRpby5wbGF5U2Z4KCdhbGFybScpO1xuICAgICAgICBhbGFybUJlZXBDb29sZG93biA9IDQuMDtcbiAgICAgIH1cbiAgICAgIGlmIChzdGVwUmVzLmRheUNvbXBsZXRlZCAmJiAhc3RlcFJlcy5jaGFsbGVuZ2VDb21wbGV0ZWQpIHtcbiAgICAgICAgYXVkaW8ucGxheVNmeCgnY29tcGxldGUnKTtcbiAgICAgICAgaHVkLnN5bmNDb250cm9scyhkZXNpZ24sIG93bmVkUm9vZk1heCwgb3duZWRJbnNNYXgsIHBjbU93bmVkLCBzaW1TdGF0ZS5idWRnZXQpO1xuICAgICAgfVxuICAgICAgaWYgKHN0ZXBSZXMuY2hhbGxlbmdlQ29tcGxldGVkKSB7XG4gICAgICAgIGF1ZGlvLnBsYXlTZngoJ2NvbXBsZXRlJyk7XG4gICAgICAgIHNjcmVlbiA9ICdzdW1tYXJ5JztcbiAgICAgICAgaHVkLnNob3dTdW1tYXJ5KHNpbVN0YXRlKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgZHluYW1pYyBsaWdodGluZyAmIHNreSBhdG1vc3BoZXJlIGZyb20gc29sYXIgZWxldmF0aW9uICsgaGVhdHdhdmVcbiAgICBjb25zdCBkYXlGYWN0b3IgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCAoc2ltU3RhdGUuc3VuRWxldmF0aW9uRGVnICsgNikgLyA0MikpO1xuICAgIGNvbnN0IGhlYXRGYWN0b3IgPSBzaW1TdGF0ZS5oZWF0d2F2ZS5hY3RpdmUgPyAwLjY1IDogc2ltU3RhdGUuaGVhdHdhdmUud2FybmluZyA/IDAuMjUgOiAwO1xuXG4gICAgdG1wQ29sb3IuY29weSh6ZW5pdGhOaWdodCkubGVycCh6ZW5pdGhEYXksIGRheUZhY3RvcikubGVycCh6ZW5pdGhIb3QsIGhlYXRGYWN0b3IgKiBkYXlGYWN0b3IpO1xuICAgIHNreVVuaWZvcm1zLnVaZW5pdGgudmFsdWUuY29weSh0bXBDb2xvcik7XG5cbiAgICB0bXBDb2xvci5jb3B5KGhvcml6b25OaWdodCkubGVycChob3Jpem9uRGF5LCBkYXlGYWN0b3IpLmxlcnAoaG9yaXpvbkhvdCwgaGVhdEZhY3RvciAqIGRheUZhY3Rvcik7XG4gICAgc2t5VW5pZm9ybXMudUhvcml6b24udmFsdWUuY29weSh0bXBDb2xvcik7XG4gICAgKHNjZW5lLmZvZyBhcyBUSFJFRS5Gb2dFeHAyKS5jb2xvci5jb3B5KHRtcENvbG9yKS5tdWx0aXBseVNjYWxhcigwLjQ1KTtcblxuICAgIGNvbnN0IFtzeCwgc3ksIHN6XSA9IHNpbVN0YXRlLnN1bkRpcjtcbiAgICBzdW5MaWdodC5wb3NpdGlvbi5zZXQoc3ggKiAxOCwgTWF0aC5tYXgoMy41LCBzeSAqIDE4KSwgc3ogKiAxOCk7XG4gICAgc3VuTGlnaHQuaW50ZW5zaXR5ID0gMC41NSArIGRheUZhY3RvciAqICgyLjMgKyBoZWF0RmFjdG9yICogMC43KTtcbiAgICBzdW5MaWdodC5jb2xvci5zZXRIU0woMC4xMSAtIGhlYXRGYWN0b3IgKiAwLjA1LCAwLjM1ICsgKDEgLSBkYXlGYWN0b3IpICogMC40NSwgMC45Mik7XG4gICAgaGVtaUxpZ2h0LmludGVuc2l0eSA9IDAuODUgKyBkYXlGYWN0b3IgKiAwLjU1O1xuXG4gICAgLy8gVXBkYXRlIDNEIEhvdXNlICYgQW5pbWF0ZWQgSGVhdC1GbG93IEFycm93c1xuICAgIGhvdXNlUmlnLnVwZGF0ZUZyb21TdGF0ZShzaW1TdGF0ZSwgZGVzaWduLCB0aGVybWFsQmxlbmRDdXJyZW50LCBlbGFwc2VkKTtcbiAgICBoZWF0Rmxvd3MudXBkYXRlKHNpbVN0YXRlLCBkZXNpZ24sIGR0LCB0aGVybWFsQmxlbmRDdXJyZW50KTtcblxuICAgIHJlbmRlcmVyLnJlbmRlcihzY2VuZSwgY2FtZXJhKTtcblxuICAgIC8vIFVwZGF0ZSBIVUQgYXQgfjE1IEh6ICsgcHJvamVjdGVkIGFsYXJtIHBpbnMgZXZlcnkgZnJhbWVcbiAgICBpZiAoc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgIGh1ZC51cGRhdGVBbGFybVBpbnMoc2ltU3RhdGUsIGNhbWVyYSwgaG91c2VSaWcuZ2V0V29ybGRQb2ludCk7XG4gICAgICBodWRBY2N1bSArPSBkdDtcbiAgICAgIGlmIChodWRBY2N1bSA+PSAwLjA2NSkge1xuICAgICAgICBodWRBY2N1bSA9IDA7XG4gICAgICAgIGh1ZC51cGRhdGVUZWxlbWV0cnkoc2ltU3RhdGUsIGRlc2lnbiwgdGhlcm1hbE1vZGUpO1xuICAgICAgICBzeW5jV2luZG93U3RhdGUoKTtcbiAgICAgIH1cbiAgICB9XG4gIH07XG5cbiAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGFuaW1hdGUpO1xufVxuXG5ib290c3RyYXAoKTtcbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHR5cGUge1xuICBBbGFybUJyZWFjaCxcbiAgRGVzaWduUGFyYW1zLFxuICBIZWF0d2F2ZUluZm8sXG4gIEluc3VsYXRpb25UaWVyQ29uZmlnLFxuICBSb29mVGllckNvbmZpZyxcbiAgU2ltU3RhdGUsXG59IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgUk9PRl9USUVSUzogUm9vZlRpZXJDb25maWdbXSA9IFtcbiAge1xuICAgIGlkOiAwLFxuICAgIG5hbWU6ICdEYXJrIFNoaW5nbGUnLFxuICAgIGFsYmVkbzogMC4xNixcbiAgICBjb3N0OiAwLFxuICAgIGNvbG9ySGV4OiAnIzM1M2E0MicsXG4gICAgZGVzYzogJ0Fic29yYnMgODQlIG9mIHNvbGFyIHJhZGlhdGlvbicsXG4gIH0sXG4gIHtcbiAgICBpZDogMSxcbiAgICBuYW1lOiAnQ2VyYW1pYyBUaWxlJyxcbiAgICBhbGJlZG86IDAuNTYsXG4gICAgY29zdDogMzIwMCxcbiAgICBjb2xvckhleDogJyNjNjczNGQnLFxuICAgIGRlc2M6ICdSZWZsZWN0cyA1NiUgb2Ygc29sYXIgaGVhdCcsXG4gIH0sXG4gIHtcbiAgICBpZDogMixcbiAgICBuYW1lOiAnQ29vbC1Sb29mIENvYXQnLFxuICAgIGFsYmVkbzogMC44OCxcbiAgICBjb3N0OiA2MjAwLFxuICAgIGNvbG9ySGV4OiAnI2VkZjNmOCcsXG4gICAgZGVzYzogJ1JlZmxlY3RzIDg4JSBvZiB0cm9waWNhbCBzdW4nLFxuICB9LFxuXTtcblxuZXhwb3J0IGNvbnN0IElOU1VMQVRJT05fVElFUlM6IEluc3VsYXRpb25UaWVyQ29uZmlnW10gPSBbXG4gIHtcbiAgICBpZDogMCxcbiAgICBuYW1lOiAnUi0xMSBCYXNpYycsXG4gICAgclZhbHVlV2FsbDogMTEsXG4gICAgclZhbHVlUm9vZjogMTUsXG4gICAgY29zdDogMCxcbiAgICB0aGlja25lc3NWaXN1YWw6IDAuMTYsXG4gICAgZGVzYzogJ0Jhc2VsaW5lIHRyb3BpY2FsIGZyYW1lIHdhbGwnLFxuICB9LFxuICB7XG4gICAgaWQ6IDEsXG4gICAgbmFtZTogJ1ItMjEgTWluZXJhbCcsXG4gICAgclZhbHVlV2FsbDogMjEsXG4gICAgclZhbHVlUm9vZjogMzAsXG4gICAgY29zdDogMzYwMCxcbiAgICB0aGlja25lc3NWaXN1YWw6IDAuMjQsXG4gICAgZGVzYzogJ0N1dHMgY29uZHVjdGl2ZSBoZWF0IGZsb3cgfjQ4JScsXG4gIH0sXG4gIHtcbiAgICBpZDogMixcbiAgICBuYW1lOiAnUi0zOCBQYXNzaXZlJyxcbiAgICByVmFsdWVXYWxsOiAzOCxcbiAgICByVmFsdWVSb29mOiA1NCxcbiAgICBjb3N0OiA3MDAwLFxuICAgIHRoaWNrbmVzc1Zpc3VhbDogMC4zNCxcbiAgICBkZXNjOiAnUGFzc2l2ZS1ob3VzZSB0aGVybWFsIGVudmVsb3BlJyxcbiAgfSxcbl07XG5cbmV4cG9ydCBjb25zdCBQQ01fQ09TVCA9IDQyMDA7XG5leHBvcnQgY29uc3QgU1RBUlRJTkdfQlVER0VUID0gMTkwMDA7XG5leHBvcnQgY29uc3QgQ09NRk9SVF9UQVJHRVRfQyA9IDI0LjA7XG5leHBvcnQgY29uc3QgQlJFQUNIX1RFTVBfQyA9IDI2LjI7XG5cbi8vIDEgcmVhbCBzZWNvbmQgPSAwLjQ1IHNpbXVsYXRlZCBob3VycyAofjUzIHNlY29uZHMgcGVyIDI0LWhvdXIgdHJvcGljYWwgZGF5KVxuZXhwb3J0IGNvbnN0IEhPVVJTX1BFUl9SRUFMX1NFQyA9IDAuNDU7XG5cbi8vIEhvdXNlIGdlb21ldHJ5IGNvbnN0YW50cyAobWF0Y2hpbmcgM0QgbW9kZWwgcHJvcG9ydGlvbnMgaW4gbWV0ZXJzKVxuY29uc3QgQVJFQV9ST09GID0gNzIuMDsgLy8gbV4yXG5jb25zdCBBUkVBX1dBTExfU09VVEggPSAyMC4wO1xuY29uc3QgQVJFQV9XQUxMX05PUlRIID0gMjIuMDtcbmNvbnN0IEFSRUFfV0FMTF9XRVNUID0gMTYuMDtcbmNvbnN0IEFSRUFfV0FMTF9FQVNUID0gMTYuMDtcbmNvbnN0IEFSRUFfV0lOX1NPVVRIID0gOS41OyAvLyBsYXJnZSB0cm9waWNhbCBnbGF6aW5nIG9uIGZyb250L3NvdXRoIGZhY2FkZVxuY29uc3QgQVJFQV9XSU5fV0VTVCA9IDYuMjsgLy8gYWZ0ZXJub29uIHN1biBzaWRlIHdpbmRvd1xuY29uc3QgV0lOX0hFSUdIVCA9IDIuMDsgLy8gbWV0ZXJzXG5jb25zdCBXSU5fU0hHQyA9IDAuNjI7IC8vIHNvbGFyIGhlYXQgZ2FpbiBjb2VmZmljaWVudFxuXG4vLyBDb252ZXJ0IGltcGVyaWFsIFItdmFsdWUgKGZ0XjJcdTAwQjdcdTAwQjBGXHUwMEI3aC9CVFUpIHRvIFNJIFItdmFsdWUgKG1eMlx1MDBCN0svVylcbmZ1bmN0aW9uIHJUb1NJKHJJbXBlcmlhbDogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIHJJbXBlcmlhbCAqIDAuMTc2MTE7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVJbml0aWFsRGVzaWduKCk6IERlc2lnblBhcmFtcyB7XG4gIHJldHVybiB7XG4gICAgb3ZlcmhhbmdEZXB0aDogMC40NSxcbiAgICBvdmVyaGFuZ0FuZ2xlOiA4LFxuICAgIHJvb2ZUaWVyOiAwLFxuICAgIGluc3VsYXRpb25UaWVyOiAwLFxuICAgIHBjbUVuYWJsZWQ6IGZhbHNlLFxuICAgIGxvdXZlck9wZW5uZXNzOiAwLjM1LFxuICAgIGhvdXNlT3JpZW50YXRpb246IDI1LFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlSW5pdGlhbFNpbVN0YXRlKCk6IFNpbVN0YXRlIHtcbiAgcmV0dXJuIHtcbiAgICBkYXk6IDEsXG4gICAgbWF4RGF5czogMyxcbiAgICBzYW5kYm94OiBmYWxzZSxcbiAgICB0aW1lT2ZEYXk6IDcuNSwgLy8gU3RhcnQgYXQgMDc6MzAgQU0gY3Jpc3AgbW9ybmluZyBsaWdodFxuICAgIHNpbVNwZWVkOiAxLFxuICAgIG91dGRvb3JUZW1wOiAyNS41LFxuICAgIGluZG9vclRlbXA6IDIzLjgsXG4gICAgcGNtQ2hhcmdlOiAwLjEyLFxuICAgIHNvbGFySXJyYWRpYW5jZTogMzIwLFxuICAgIHN1bkVsZXZhdGlvbkRlZzogMjQsXG4gICAgc3VuQXppbXV0aERlZzogOTUsXG4gICAgc3VuRGlyOiBbMC45LCAwLjQsIDAuMV0sXG4gICAgd2luZFNwZWVkOiAzLjYsXG4gICAgYWNQb3dlckt3OiAwLFxuICAgIHRvdGFsS3doOiAwLFxuICAgIGJhc2VsaW5lS3doOiAwLFxuICAgIHBlYWtJbmRvb3JUZW1wOiAyMy44LFxuICAgIGNvbWZvcnRCcmVhY2hTZWNvbmRzOiAwLFxuICAgIGJ1ZGdldDogU1RBUlRJTkdfQlVER0VULFxuICAgIHNwZW50OiAwLFxuICAgIGVmZmljaWVuY3lTY29yZTogMTAwLFxuICAgIHN0YXJzOiAzLFxuICAgIHN1cmZhY2VzOiB7XG4gICAgICByb29mOiAyOSxcbiAgICAgIHdhbGxTb3V0aDogMjYsXG4gICAgICB3YWxsV2VzdDogMjUsXG4gICAgICB3YWxsRWFzdDogMjgsXG4gICAgICB3YWxsTm9ydGg6IDI1LFxuICAgICAgd2luZG93U291dGg6IDI2LFxuICAgICAgd2luZG93V2VzdDogMjUsXG4gICAgICBmbG9vcjogMjMuOCxcbiAgICAgIGluZG9vcjogMjMuOCxcbiAgICB9LFxuICAgIGZsb3dzOiB7XG4gICAgICByb29mUmFkaWF0aW9uVzogMCxcbiAgICAgIHdpbmRvd1JhZGlhdGlvblc6IDAsXG4gICAgICBjb25kdWN0aW9uVzogMCxcbiAgICAgIGNvbnZlY3Rpb25XOiAwLFxuICAgICAgcGNtRmxvd1c6IDAsXG4gICAgICBhY0Nvb2xpbmdXOiAwLFxuICAgICAgbmV0SGVhdFc6IDAsXG4gICAgICB3aW5kb3dTaGFkZUZhY3RvcjogMC4yNSxcbiAgICB9LFxuICAgIGhlYXR3YXZlOiB7XG4gICAgICBhY3RpdmU6IGZhbHNlLFxuICAgICAgd2FybmluZzogZmFsc2UsXG4gICAgICBjb3VudGRvd25Ib3VyczogMCxcbiAgICAgIGludGVuc2l0eUM6IDAsXG4gICAgICBsYWJlbDogJycsXG4gICAgfSxcbiAgICBhbGFybXM6IFtdLFxuICB9O1xufVxuXG5pbnRlcmZhY2UgSGVhdHdhdmVTY2hlZHVsZSB7XG4gIGRheTogbnVtYmVyO1xuICBzdGFydEhvdXI6IG51bWJlcjtcbiAgZW5kSG91cjogbnVtYmVyO1xuICBwZWFrQm9vc3RDOiBudW1iZXI7XG4gIHNvbGFyQm9vc3Q6IG51bWJlcjtcbiAgbGFiZWw6IHN0cmluZztcbn1cblxuY29uc3QgSEVBVFdBVkVfU0NIRURVTEU6IEhlYXR3YXZlU2NoZWR1bGVbXSA9IFtcbiAge1xuICAgIGRheTogMSxcbiAgICBzdGFydEhvdXI6IDEzLjAsXG4gICAgZW5kSG91cjogMTYuNSxcbiAgICBwZWFrQm9vc3RDOiA2LjUsXG4gICAgc29sYXJCb29zdDogMS4yMixcbiAgICBsYWJlbDogJ0FGVEVSTk9PTiBTT0xBUiBTVVJHRScsXG4gIH0sXG4gIHtcbiAgICBkYXk6IDIsXG4gICAgc3RhcnRIb3VyOiAxMS41LFxuICAgIGVuZEhvdXI6IDE3LjAsXG4gICAgcGVha0Jvb3N0QzogOS41LFxuICAgIHNvbGFyQm9vc3Q6IDEuMzIsXG4gICAgbGFiZWw6ICdUUk9QSUNBTCBIRUFUV0FWRScsXG4gIH0sXG4gIHtcbiAgICBkYXk6IDMsXG4gICAgc3RhcnRIb3VyOiAxMC41LFxuICAgIGVuZEhvdXI6IDE3LjUsXG4gICAgcGVha0Jvb3N0QzogMTEuOCxcbiAgICBzb2xhckJvb3N0OiAxLjQyLFxuICAgIGxhYmVsOiAnRVhUUkVNRSBUSEVSTUFMIERPTUUnLFxuICB9LFxuXTtcblxuZnVuY3Rpb24gZXZhbHVhdGVIZWF0d2F2ZShkYXk6IG51bWJlciwgaG91cjogbnVtYmVyKTogeyBpbmZvOiBIZWF0d2F2ZUluZm87IHNvbGFyTXVsdDogbnVtYmVyIH0ge1xuICAvLyBJbiBzYW5kYm94IG1vZGUgcGFzdCBkYXkgMywgY3ljbGUgaGVhdHdhdmVzIGV2ZXJ5IGRheVxuICBjb25zdCBzY2hlZEluZGV4ID0gTWF0aC5taW4oZGF5IC0gMSwgSEVBVFdBVkVfU0NIRURVTEUubGVuZ3RoIC0gMSk7XG4gIGNvbnN0IHNjaGVkID0gSEVBVFdBVkVfU0NIRURVTEVbc2NoZWRJbmRleF07XG4gIGNvbnN0IHdhcm5TdGFydCA9IHNjaGVkLnN0YXJ0SG91ciAtIDIuMjtcblxuICBpZiAoaG91ciA+PSBzY2hlZC5zdGFydEhvdXIgJiYgaG91ciA8PSBzY2hlZC5lbmRIb3VyKSB7XG4gICAgY29uc3QgcHJvZ3Jlc3MgPSAoaG91ciAtIHNjaGVkLnN0YXJ0SG91cikgLyAoc2NoZWQuZW5kSG91ciAtIHNjaGVkLnN0YXJ0SG91cik7XG4gICAgY29uc3QgZW52ZWxvcGUgPSBNYXRoLnNpbihwcm9ncmVzcyAqIE1hdGguUEkpO1xuICAgIGNvbnN0IGJvb3N0ID0gc2NoZWQucGVha0Jvb3N0QyAqICgwLjQ1ICsgMC41NSAqIGVudmVsb3BlKTtcbiAgICByZXR1cm4ge1xuICAgICAgaW5mbzoge1xuICAgICAgICBhY3RpdmU6IHRydWUsXG4gICAgICAgIHdhcm5pbmc6IGZhbHNlLFxuICAgICAgICBjb3VudGRvd25Ib3VyczogTWF0aC5tYXgoMCwgc2NoZWQuZW5kSG91ciAtIGhvdXIpLFxuICAgICAgICBpbnRlbnNpdHlDOiBib29zdCxcbiAgICAgICAgbGFiZWw6IHNjaGVkLmxhYmVsLFxuICAgICAgfSxcbiAgICAgIHNvbGFyTXVsdDogMSArIChzY2hlZC5zb2xhckJvb3N0IC0gMSkgKiAoMC40ICsgMC42ICogZW52ZWxvcGUpLFxuICAgIH07XG4gIH1cblxuICBpZiAoaG91ciA+PSB3YXJuU3RhcnQgJiYgaG91ciA8IHNjaGVkLnN0YXJ0SG91cikge1xuICAgIHJldHVybiB7XG4gICAgICBpbmZvOiB7XG4gICAgICAgIGFjdGl2ZTogZmFsc2UsXG4gICAgICAgIHdhcm5pbmc6IHRydWUsXG4gICAgICAgIGNvdW50ZG93bkhvdXJzOiBzY2hlZC5zdGFydEhvdXIgLSBob3VyLFxuICAgICAgICBpbnRlbnNpdHlDOiAwLFxuICAgICAgICBsYWJlbDogc2NoZWQubGFiZWwsXG4gICAgICB9LFxuICAgICAgc29sYXJNdWx0OiAxLFxuICAgIH07XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGluZm86IHtcbiAgICAgIGFjdGl2ZTogZmFsc2UsXG4gICAgICB3YXJuaW5nOiBmYWxzZSxcbiAgICAgIGNvdW50ZG93bkhvdXJzOiAwLFxuICAgICAgaW50ZW5zaXR5QzogMCxcbiAgICAgIGxhYmVsOiAnJyxcbiAgICB9LFxuICAgIHNvbGFyTXVsdDogMSxcbiAgfTtcbn1cblxuLyoqXG4gKiBDb21wdXRlIGdlb21ldHJpYyBzaGFkaW5nIGZhY3RvciAoMCA9IGZ1bGx5IHN1bmxpdCwgMSA9IGZ1bGx5IHNoYWRlZClcbiAqIGZvciBhIHZlcnRpY2FsIHdpbmRvdyBvZiBoZWlnaHQgV0lOX0hFSUdIVCB1bmRlciBhIHByb2plY3Rpbmcgb3ZlcmhhbmcuXG4gKi9cbmZ1bmN0aW9uIGNvbXB1dGVXaW5kb3dTaGFkaW5nKFxuICBzdW5FbGV2UmFkOiBudW1iZXIsXG4gIGNvc0luY2lkZW5jZTogbnVtYmVyLFxuICBvdmVyaGFuZ0RlcHRoOiBudW1iZXIsXG4gIG92ZXJoYW5nQW5nbGVEZWc6IG51bWJlclxuKTogbnVtYmVyIHtcbiAgaWYgKHN1bkVsZXZSYWQgPD0gMC4wMiB8fCBjb3NJbmNpZGVuY2UgPD0gMC4wMikgcmV0dXJuIDEuMDtcbiAgY29uc3QgdGlsdFJhZCA9IChvdmVyaGFuZ0FuZ2xlRGVnICogTWF0aC5QSSkgLyAxODA7XG4gIGNvbnN0IGhvcml6b250YWxSZWFjaCA9IG92ZXJoYW5nRGVwdGggKiBNYXRoLmNvcyh0aWx0UmFkKTtcbiAgY29uc3QgdmVydGljYWxEcm9wID0gb3ZlcmhhbmdEZXB0aCAqIE1hdGguc2luKHRpbHRSYWQpO1xuICAvLyBTaGFkb3cgbGVuZ3RoIGNhc3QgZG93bndhcmQgb24gdGhlIHdpbmRvdyBwbGFuZVxuICBjb25zdCBlZmZlY3RpdmVQcm9maWxlVGFuID0gTWF0aC50YW4oc3VuRWxldlJhZCkgLyBNYXRoLm1heCgwLjI1LCBjb3NJbmNpZGVuY2UpO1xuICBjb25zdCBzaGFkb3dIZWlnaHQgPSB2ZXJ0aWNhbERyb3AgKyBob3Jpem9udGFsUmVhY2ggKiBlZmZlY3RpdmVQcm9maWxlVGFuO1xuICByZXR1cm4gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgc2hhZG93SGVpZ2h0IC8gV0lOX0hFSUdIVCkpO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFN0ZXBSZXN1bHQge1xuICBkYXlDb21wbGV0ZWQ6IGJvb2xlYW47XG4gIGNoYWxsZW5nZUNvbXBsZXRlZDogYm9vbGVhbjtcbiAgaGVhdHdhdmVTdGFydGVkOiBib29sZWFuO1xuICBoZWF0d2F2ZVdhcm5pbmdTdGFydGVkOiBib29sZWFuO1xuICBuZXdDcml0aWNhbEFsYXJtOiBib29sZWFuO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc3RlcFNpbXVsYXRpb24oXG4gIHN0YXRlOiBTaW1TdGF0ZSxcbiAgZGVzaWduOiBEZXNpZ25QYXJhbXMsXG4gIGR0UmVhbFNlYzogbnVtYmVyXG4pOiBTdGVwUmVzdWx0IHtcbiAgY29uc3QgcmVzdWx0OiBTdGVwUmVzdWx0ID0ge1xuICAgIGRheUNvbXBsZXRlZDogZmFsc2UsXG4gICAgY2hhbGxlbmdlQ29tcGxldGVkOiBmYWxzZSxcbiAgICBoZWF0d2F2ZVN0YXJ0ZWQ6IGZhbHNlLFxuICAgIGhlYXR3YXZlV2FybmluZ1N0YXJ0ZWQ6IGZhbHNlLFxuICAgIG5ld0NyaXRpY2FsQWxhcm06IGZhbHNlLFxuICB9O1xuXG4gIGlmIChzdGF0ZS5zaW1TcGVlZCA8PSAwIHx8IGR0UmVhbFNlYyA8PSAwKSByZXR1cm4gcmVzdWx0O1xuXG4gIGNvbnN0IHByZXZIZWF0d2F2ZUFjdGl2ZSA9IHN0YXRlLmhlYXR3YXZlLmFjdGl2ZTtcbiAgY29uc3QgcHJldkhlYXR3YXZlV2FybiA9IHN0YXRlLmhlYXR3YXZlLndhcm5pbmc7XG4gIGNvbnN0IHByZXZDcml0aWNhbENvdW50ID0gc3RhdGUuYWxhcm1zLmZpbHRlcigoYSkgPT4gYS5zZXZlcml0eSA9PT0gJ2NyaXRpY2FsJykubGVuZ3RoO1xuXG4gIGNvbnN0IGR0SG91cnMgPSBkdFJlYWxTZWMgKiBIT1VSU19QRVJfUkVBTF9TRUMgKiBzdGF0ZS5zaW1TcGVlZDtcbiAgc3RhdGUudGltZU9mRGF5ICs9IGR0SG91cnM7XG5cbiAgaWYgKHN0YXRlLnRpbWVPZkRheSA+PSAyNC4wKSB7XG4gICAgc3RhdGUudGltZU9mRGF5IC09IDI0LjA7XG4gICAgc3RhdGUuZGF5ICs9IDE7XG4gICAgcmVzdWx0LmRheUNvbXBsZXRlZCA9IHRydWU7XG4gICAgaWYgKCFzdGF0ZS5zYW5kYm94ICYmIHN0YXRlLmRheSA+IHN0YXRlLm1heERheXMpIHtcbiAgICAgIHN0YXRlLmRheSA9IHN0YXRlLm1heERheXM7XG4gICAgICBzdGF0ZS50aW1lT2ZEYXkgPSAyNC4wO1xuICAgICAgc3RhdGUuc2ltU3BlZWQgPSAwO1xuICAgICAgcmVzdWx0LmNoYWxsZW5nZUNvbXBsZXRlZCA9IHRydWU7XG4gICAgICByZXR1cm4gcmVzdWx0O1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBBd2FyZCBkYWlseSBlZmZpY2llbmN5IGJvbnVzIGJ1ZGdldFxuICAgICAgc3RhdGUuYnVkZ2V0ICs9IDI1MDA7XG4gICAgfVxuICB9XG5cbiAgY29uc3QgaCA9IHN0YXRlLnRpbWVPZkRheTtcbiAgY29uc3QgaHcgPSBldmFsdWF0ZUhlYXR3YXZlKHN0YXRlLmRheSwgaCk7XG4gIHN0YXRlLmhlYXR3YXZlID0gaHcuaW5mbztcblxuICBpZiAoaHcuaW5mby5hY3RpdmUgJiYgIXByZXZIZWF0d2F2ZUFjdGl2ZSkgcmVzdWx0LmhlYXR3YXZlU3RhcnRlZCA9IHRydWU7XG4gIGlmIChody5pbmZvLndhcm5pbmcgJiYgIXByZXZIZWF0d2F2ZVdhcm4pIHJlc3VsdC5oZWF0d2F2ZVdhcm5pbmdTdGFydGVkID0gdHJ1ZTtcblxuICAvLyAxLiBUcm9waWNhbCBzb2xhciBnZW9tZXRyeSAoc3VucmlzZSAwNjowMCwgc29sYXIgbm9vbiAxMjozMCwgc3Vuc2V0IDE5OjAwKVxuICBjb25zdCBkYXlsaWdodFBoYXNlID0gKGggLSA2LjApIC8gMTMuMDsgLy8gMCBhdCA2YW0sIDAuNSBhdCAxMjozMCwgMSBhdCA3cG1cbiAgY29uc3QgaXNEYXkgPSBkYXlsaWdodFBoYXNlID4gMCAmJiBkYXlsaWdodFBoYXNlIDwgMTtcbiAgY29uc3Qgc3VuRWxldlJhZCA9IGlzRGF5ID8gTWF0aC5zaW4oZGF5bGlnaHRQaGFzZSAqIE1hdGguUEkpICogKDcyICogTWF0aC5QSSAvIDE4MCkgOiAtMC4xNTtcbiAgc3RhdGUuc3VuRWxldmF0aW9uRGVnID0gKHN1bkVsZXZSYWQgKiAxODApIC8gTWF0aC5QSTtcblxuICAvLyBBemltdXRoIHN3ZWVwcyBFYXN0ICg5MFx1MDBCMCkgLT4gU291dGggKDE4MFx1MDBCMCkgLT4gV2VzdCAoMjcwXHUwMEIwKVxuICBjb25zdCBzdW5BekRlZyA9IGlzRGF5ID8gODIgKyBkYXlsaWdodFBoYXNlICogMTk2IDogKGggPCA2ID8gNzAgOiAyOTApO1xuICBzdGF0ZS5zdW5BemltdXRoRGVnID0gc3VuQXpEZWc7XG4gIGNvbnN0IGF6UmFkID0gKHN1bkF6RGVnICogTWF0aC5QSSkgLyAxODA7XG5cbiAgLy8gVGhyZWUuanMgd29ybGQgY29vcmRpbmF0ZXM6ICtYID0gRWFzdCwgLVggPSBXZXN0LCArWiA9IFNvdXRoLCAtWiA9IE5vcnRoLCArWSA9IFVwXG4gIGNvbnN0IGNvc0VsID0gTWF0aC5jb3MoTWF0aC5tYXgoMCwgc3VuRWxldlJhZCkpO1xuICBjb25zdCBzeCA9IE1hdGguc2luKGF6UmFkKSAqIGNvc0VsO1xuICBjb25zdCBzeSA9IE1hdGguc2luKHN1bkVsZXZSYWQpO1xuICBjb25zdCBzeiA9IC1NYXRoLmNvcyhhelJhZCkgKiBjb3NFbDtcbiAgc3RhdGUuc3VuRGlyID0gW3N4LCBzeSwgc3pdO1xuXG4gIC8vIFNvbGFyIGRpcmVjdCBpcnJhZGlhbmNlIChXL21eMilcbiAgY29uc3QgcmF3U29sYXIgPSBpc0RheSA/IE1hdGgucG93KE1hdGguc2luKGRheWxpZ2h0UGhhc2UgKiBNYXRoLlBJKSwgMC44NSkgKiA5NjAgKiBody5zb2xhck11bHQgOiAwO1xuICBzdGF0ZS5zb2xhcklycmFkaWFuY2UgPSByYXdTb2xhcjtcblxuICAvLyAyLiBPdXRkb29yIGFtYmllbnQgdGVtcGVyYXR1cmUgKFx1MDBCMEMpOiBjb29sIHRyb3BpY2FsIGRhd24gKH4yMS41XHUwMEIwQyksIGhvdCBhZnRlcm5vb24gKH4zMy41XHUwMEIwQyArIGhlYXR3YXZlKVxuICBjb25zdCBkaXVybmFsID0gLU1hdGguY29zKCgoaCAtIDQuNSkgLyAyNCkgKiBNYXRoLlBJICogMik7IC8vIC0xIGF0IDQ6MzBhbSwgKzEgYXQgNDozMHBtXG4gIGNvbnN0IGJhc2VPdXRkb29yID0gMjcuNiArIDUuOCAqIGRpdXJuYWw7XG4gIHN0YXRlLm91dGRvb3JUZW1wID0gYmFzZU91dGRvb3IgKyBody5pbmZvLmludGVuc2l0eUM7XG5cbiAgLy8gVHJvcGljYWwgdHJhZGUgd2luZCBicmVlemUgKHN0cm9uZ2VyIGluIGV2ZW5pbmcvbW9ybmluZywgY2FsbWVyIGR1cmluZyBwZWFrIGhlYXR3YXZlKVxuICBjb25zdCBicmVlemVCYXNlID0gMy4yICsgMS40ICogTWF0aC5zaW4oKChoICsgMykgLyAyNCkgKiBNYXRoLlBJICogMik7XG4gIHN0YXRlLndpbmRTcGVlZCA9IE1hdGgubWF4KDEuMiwgYnJlZXplQmFzZSAqIChody5pbmZvLmFjdGl2ZSA/IDAuNjUgOiAxLjApKTtcblxuICAvLyAzLiBGYWNhZGUgbm9ybWFscyByb3RhdGVkIGJ5IGhvdXNlT3JpZW50YXRpb25cbiAgLy8gQXQgb3JpZW50YXRpb249MDogU291dGggZmFjYWRlIGZhY2VzICtaICgwLCAwLCAxKSwgV2VzdCBmYWNlcyAtWCAoLTEsIDAsIDApXG4gIGNvbnN0IHJvdFJhZCA9IChkZXNpZ24uaG91c2VPcmllbnRhdGlvbiAqIE1hdGguUEkpIC8gMTgwO1xuICBjb25zdCBjb3NSID0gTWF0aC5jb3Mocm90UmFkKTtcbiAgY29uc3Qgc2luUiA9IE1hdGguc2luKHJvdFJhZCk7XG5cbiAgY29uc3Qgcm90YXRlTm9ybWFsID0gKG54OiBudW1iZXIsIG56OiBudW1iZXIpOiBbbnVtYmVyLCBudW1iZXJdID0+IFtcbiAgICBueCAqIGNvc1IgKyBueiAqIHNpblIsXG4gICAgLW54ICogc2luUiArIG56ICogY29zUixcbiAgXTtcblxuICBjb25zdCBbblNYLCBuU1pdID0gcm90YXRlTm9ybWFsKDAsIDEpO1xuICBjb25zdCBbbk5YLCBuTlpdID0gcm90YXRlTm9ybWFsKDAsIC0xKTtcbiAgY29uc3QgW25XWCwgbldaXSA9IHJvdGF0ZU5vcm1hbCgtMSwgMCk7XG4gIGNvbnN0IFtuRVgsIG5FWl0gPSByb3RhdGVOb3JtYWwoMSwgMCk7XG5cbiAgY29uc3QgZG90U3VuID0gKG54OiBudW1iZXIsIG56OiBudW1iZXIpID0+IE1hdGgubWF4KDAsIG54ICogc3ggKyBueiAqIHN6KTtcblxuICBjb25zdCBpbmNTb3V0aCA9IGRvdFN1bihuU1gsIG5TWik7XG4gIGNvbnN0IGluY05vcnRoID0gZG90U3VuKG5OWCwgbk5aKTtcbiAgY29uc3QgaW5jV2VzdCA9IGRvdFN1bihuV1gsIG5XWik7XG4gIGNvbnN0IGluY0Vhc3QgPSBkb3RTdW4obkVYLCBuRVopO1xuICBjb25zdCBpbmNSb29mID0gTWF0aC5tYXgoMCwgc3kpO1xuXG4gIC8vIDQuIE1hdGVyaWFsIHByb3BlcnRpZXNcbiAgY29uc3Qgcm9vZlRpZXIgPSBST09GX1RJRVJTW2Rlc2lnbi5yb29mVGllcl0gPz8gUk9PRl9USUVSU1swXTtcbiAgY29uc3QgaW5zVGllciA9IElOU1VMQVRJT05fVElFUlNbZGVzaWduLmluc3VsYXRpb25UaWVyXSA/PyBJTlNVTEFUSU9OX1RJRVJTWzBdO1xuICBjb25zdCByUm9vZlNJID0gclRvU0koaW5zVGllci5yVmFsdWVSb29mKTtcbiAgY29uc3QgcldhbGxTSSA9IHJUb1NJKGluc1RpZXIuclZhbHVlV2FsbCk7XG5cbiAgLy8gU29sLWFpciBzdXJmYWNlIHRlbXBlcmF0dXJlcyAoXHUwMEIwQylcbiAgY29uc3QgaE91dCA9IDE4LjA7IC8vIGV4dGVyaW9yIGNvbnZlY3Rpb24gY29lZmZpY2llbnQgVy8obV4yXHUwMEI3SylcbiAgY29uc3Qgd2FsbEFic29ycHRpdml0eSA9IDAuNDg7XG4gIGNvbnN0IHJvb2ZBYnNvcnB0aXZpdHkgPSAxLjAgLSByb29mVGllci5hbGJlZG87XG5cbiAgY29uc3QgdGFyZ2V0Um9vZlRlbXAgPSBzdGF0ZS5vdXRkb29yVGVtcCArIChyYXdTb2xhciAqIGluY1Jvb2YgKiByb29mQWJzb3JwdGl2aXR5KSAvIGhPdXQ7XG4gIGNvbnN0IHRhcmdldFdhbGxTID0gc3RhdGUub3V0ZG9vclRlbXAgKyAocmF3U29sYXIgKiBpbmNTb3V0aCAqIHdhbGxBYnNvcnB0aXZpdHkpIC8gaE91dDtcbiAgY29uc3QgdGFyZ2V0V2FsbFcgPSBzdGF0ZS5vdXRkb29yVGVtcCArIChyYXdTb2xhciAqIGluY1dlc3QgKiB3YWxsQWJzb3JwdGl2aXR5KSAvIGhPdXQ7XG4gIGNvbnN0IHRhcmdldFdhbGxFID0gc3RhdGUub3V0ZG9vclRlbXAgKyAocmF3U29sYXIgKiBpbmNFYXN0ICogd2FsbEFic29ycHRpdml0eSkgLyBoT3V0O1xuICBjb25zdCB0YXJnZXRXYWxsTiA9IHN0YXRlLm91dGRvb3JUZW1wICsgKHJhd1NvbGFyICogaW5jTm9ydGggKiB3YWxsQWJzb3JwdGl2aXR5KSAvIGhPdXQ7XG5cbiAgLy8gU21vb3RoIHRoZXJtYWwgaW5lcnRpYSBvbiBleHRlcmlvciBzdXJmYWNlc1xuICBjb25zdCBzdXJmQWxwaGEgPSBNYXRoLm1pbigxLCBkdEhvdXJzICogMi41KTtcbiAgc3RhdGUuc3VyZmFjZXMucm9vZiArPSAodGFyZ2V0Um9vZlRlbXAgLSBzdGF0ZS5zdXJmYWNlcy5yb29mKSAqIHN1cmZBbHBoYTtcbiAgc3RhdGUuc3VyZmFjZXMud2FsbFNvdXRoICs9ICh0YXJnZXRXYWxsUyAtIHN0YXRlLnN1cmZhY2VzLndhbGxTb3V0aCkgKiBzdXJmQWxwaGE7XG4gIHN0YXRlLnN1cmZhY2VzLndhbGxXZXN0ICs9ICh0YXJnZXRXYWxsVyAtIHN0YXRlLnN1cmZhY2VzLndhbGxXZXN0KSAqIHN1cmZBbHBoYTtcbiAgc3RhdGUuc3VyZmFjZXMud2FsbEVhc3QgKz0gKHRhcmdldFdhbGxFIC0gc3RhdGUuc3VyZmFjZXMud2FsbEVhc3QpICogc3VyZkFscGhhO1xuICBzdGF0ZS5zdXJmYWNlcy53YWxsTm9ydGggKz0gKHRhcmdldFdhbGxOIC0gc3RhdGUuc3VyZmFjZXMud2FsbE5vcnRoKSAqIHN1cmZBbHBoYTtcblxuICAvLyA1LiBIZWF0IFRyYW5zZmVyIFBhdGh3YXlzIChXYXR0cylcbiAgLy8gQS4gUm9vZiBhYnNvcmJlZCBzb2xhciByYWRpYXRpb24gKGZvciB0ZWxlbWV0cnkgJiBhcnJvdyB2aXN1YWxzKVxuICBjb25zdCByb29mQWJzb3JiZWRXID0gcmF3U29sYXIgKiBpbmNSb29mICogQVJFQV9ST09GICogcm9vZkFic29ycHRpdml0eTtcblxuICAvLyBCLiBXaW5kb3cgc29sYXIgcmFkaWF0aW9uIGdhaW4gKGFmdGVyIG92ZXJoYW5nIHNoYWRpbmcpXG4gIGNvbnN0IHNoYWRlU291dGggPSBjb21wdXRlV2luZG93U2hhZGluZyhzdW5FbGV2UmFkLCBpbmNTb3V0aCwgZGVzaWduLm92ZXJoYW5nRGVwdGgsIGRlc2lnbi5vdmVyaGFuZ0FuZ2xlKTtcbiAgY29uc3Qgc2hhZGVXZXN0ID0gY29tcHV0ZVdpbmRvd1NoYWRpbmcoc3VuRWxldlJhZCwgaW5jV2VzdCwgZGVzaWduLm92ZXJoYW5nRGVwdGgsIGRlc2lnbi5vdmVyaGFuZ0FuZ2xlKTtcblxuICBjb25zdCB3aW5HYWluU291dGhXID0gcmF3U29sYXIgKiBpbmNTb3V0aCAqIEFSRUFfV0lOX1NPVVRIICogV0lOX1NIR0MgKiAoMSAtIHNoYWRlU291dGgpICsgcmF3U29sYXIgKiAwLjA4ICogQVJFQV9XSU5fU09VVEggKiAwLjI1O1xuICBjb25zdCB3aW5HYWluV2VzdFcgPSByYXdTb2xhciAqIGluY1dlc3QgKiBBUkVBX1dJTl9XRVNUICogV0lOX1NIR0MgKiAoMSAtIHNoYWRlV2VzdCkgKyByYXdTb2xhciAqIDAuMDggKiBBUkVBX1dJTl9XRVNUICogMC4yNTtcbiAgY29uc3QgdG90YWxXaW5SYWRXID0gd2luR2FpblNvdXRoVyArIHdpbkdhaW5XZXN0VztcblxuICBzdGF0ZS5zdXJmYWNlcy53aW5kb3dTb3V0aCArPSAoc3RhdGUub3V0ZG9vclRlbXAgKyAod2luR2FpblNvdXRoVyAvIEFSRUFfV0lOX1NPVVRIKSAqIDAuMDQ1IC0gc3RhdGUuc3VyZmFjZXMud2luZG93U291dGgpICogc3VyZkFscGhhO1xuICBzdGF0ZS5zdXJmYWNlcy53aW5kb3dXZXN0ICs9IChzdGF0ZS5vdXRkb29yVGVtcCArICh3aW5HYWluV2VzdFcgLyBBUkVBX1dJTl9XRVNUKSAqIDAuMDQ1IC0gc3RhdGUuc3VyZmFjZXMud2luZG93V2VzdCkgKiBzdXJmQWxwaGE7XG5cbiAgLy8gQXZlcmFnZSBzaGFkaW5nIGZhY3RvciBhY3Jvc3Mgc3VubGl0IGZhY2FkZXNcbiAgY29uc3Qgc3VubGl0V2VpZ2h0ID0gaW5jU291dGggKyBpbmNXZXN0O1xuICBjb25zdCBhdmdTaGFkZSA9IHN1bmxpdFdlaWdodCA+IDAuMDUgPyAoc2hhZGVTb3V0aCAqIGluY1NvdXRoICsgc2hhZGVXZXN0ICogaW5jV2VzdCkgLyBzdW5saXRXZWlnaHQgOiAxLjA7XG5cbiAgLy8gQy4gQ29uZHVjdGlvbiBRID0gKEEgKiBkVCkgLyBSX1NJXG4gIGNvbnN0IHRJbiA9IHN0YXRlLmluZG9vclRlbXA7XG4gIGNvbnN0IHFDb25kUm9vZiA9IChBUkVBX1JPT0YgKiAoc3RhdGUuc3VyZmFjZXMucm9vZiAtIHRJbikpIC8gclJvb2ZTSTtcbiAgY29uc3QgcUNvbmRXYWxscyA9XG4gICAgKEFSRUFfV0FMTF9TT1VUSCAqIChzdGF0ZS5zdXJmYWNlcy53YWxsU291dGggLSB0SW4pICtcbiAgICAgIEFSRUFfV0FMTF9XRVNUICogKHN0YXRlLnN1cmZhY2VzLndhbGxXZXN0IC0gdEluKSArXG4gICAgICBBUkVBX1dBTExfRUFTVCAqIChzdGF0ZS5zdXJmYWNlcy53YWxsRWFzdCAtIHRJbikgK1xuICAgICAgQVJFQV9XQUxMX05PUlRIICogKHN0YXRlLnN1cmZhY2VzLndhbGxOb3J0aCAtIHRJbikpIC9cbiAgICByV2FsbFNJO1xuICAvLyBXaW5kb3cgVS12YWx1ZSBjb25kdWN0aW9uICh+Mi40IFcvbV4yXHUwMEI3SyBkb3VibGUtcGFuZSlcbiAgY29uc3QgcUNvbmRXaW5kb3dzID0gKEFSRUFfV0lOX1NPVVRIICsgQVJFQV9XSU5fV0VTVCkgKiAyLjEgKiAoc3RhdGUub3V0ZG9vclRlbXAgLSB0SW4pO1xuICBjb25zdCB0b3RhbENvbmRXID0gcUNvbmRSb29mICsgcUNvbmRXYWxscyArIHFDb25kV2luZG93cztcblxuICAvLyBELiBDcm9zcy1WZW50aWxhdGlvbiBDb252ZWN0aW9uIHRocm91Z2ggTG91dmVyc1xuICAvLyBQcmV2YWlsaW5nIHRyb3BpY2FsIGJyZWV6ZSBibG93cyBmcm9tIEVhc3QtU291dGhlYXN0OyBvcmllbnRhdGlvbiBhbGlnbm1lbnQgYm9vc3RzIGNyb3NzLWZsb3dcbiAgY29uc3Qgd2luZEFsaWduID0gMC42NSArIDAuMzUgKiBNYXRoLmFicyhNYXRoLmNvcyhyb3RSYWQgLSAwLjM1KSk7XG4gIGNvbnN0IGFpckZsb3dGYWN0b3IgPSBkZXNpZ24ubG91dmVyT3Blbm5lc3MgKiBzdGF0ZS53aW5kU3BlZWQgKiB3aW5kQWxpZ24gKiAxNDU7IC8vIFcvS1xuICBjb25zdCB0b3RhbENvbnZXID0gYWlyRmxvd0ZhY3RvciAqIChzdGF0ZS5vdXRkb29yVGVtcCAtIHRJbik7XG5cbiAgLy8gSW50ZXJuYWwgYmFzZWxpbmUgYXBwbGlhbmNlL29jY3VwYW50IGhlYXQgbG9hZCAofjI0MFcpXG4gIGNvbnN0IGludGVybmFsTG9hZFcgPSAyNDA7XG5cbiAgLy8gRS4gUGhhc2UtQ2hhbmdlIFRoZXJtYWwgTWFzcyAoUENNKSBsYXRlbnQgaGVhdCBidWZmZXIgYXJvdW5kIDIzLjhcdTAwQjBDXG4gIGxldCBwY21GbG93VyA9IDA7XG4gIGlmIChkZXNpZ24ucGNtRW5hYmxlZCkge1xuICAgIGNvbnN0IHBjbU1lbHRUZW1wID0gMjMuODtcbiAgICBjb25zdCBkVFBjbSA9IHRJbiAtIHBjbU1lbHRUZW1wO1xuICAgIGlmIChkVFBjbSA+IDAuMDUgJiYgc3RhdGUucGNtQ2hhcmdlIDwgMS4wKSB7XG4gICAgICAvLyBBYnNvcmIgZXhjZXNzIGhlYXQgaW50byBtZWx0aW5nIFBDTVxuICAgICAgY29uc3QgYWJzb3JiID0gTWF0aC5taW4oMjYwMCwgZFRQY20gKiAxMzUwKTtcbiAgICAgIHBjbUZsb3dXID0gLWFic29yYjtcbiAgICAgIHN0YXRlLnBjbUNoYXJnZSA9IE1hdGgubWluKDEuMCwgc3RhdGUucGNtQ2hhcmdlICsgKGFic29yYiAqIGR0SG91cnMpIC8gMTQwMDApO1xuICAgIH0gZWxzZSBpZiAoZFRQY20gPCAtMC4xNSAmJiBzdGF0ZS5wY21DaGFyZ2UgPiAwLjApIHtcbiAgICAgIC8vIFJlbGVhc2Ugc3RvcmVkIGhlYXQgd2hlbiBuaWdodCB2ZW50aWxhdGlvbiBjb29scyB0aGUgaG91c2VcbiAgICAgIGNvbnN0IHJlbGVhc2UgPSBNYXRoLm1pbigxNjAwLCAtZFRQY20gKiA5MDApO1xuICAgICAgcGNtRmxvd1cgPSByZWxlYXNlO1xuICAgICAgc3RhdGUucGNtQ2hhcmdlID0gTWF0aC5tYXgoMC4wLCBzdGF0ZS5wY21DaGFyZ2UgLSAocmVsZWFzZSAqIGR0SG91cnMpIC8gMTQwMDApO1xuICAgIH1cbiAgfSBlbHNlIHtcbiAgICBzdGF0ZS5wY21DaGFyZ2UgPSBNYXRoLm1heCgwLCBzdGF0ZS5wY21DaGFyZ2UgLSBkdEhvdXJzICogMC4yKTtcbiAgfVxuXG4gIC8vIEYuIEFjdGl2ZSBBQyBDb29saW5nIExvYWQgKGNvbXBhY3QgMy42IGtXX3RoIHVuaXQsIENPUCA9IDMuMiAtPiBtYXggfjEuMTI1IGtXIGVsZWN0cmljYWwpXG4gIGNvbnN0IHByZUFjTG9hZFcgPSB0b3RhbFdpblJhZFcgKyB0b3RhbENvbmRXICsgdG90YWxDb252VyArIGludGVybmFsTG9hZFcgKyBwY21GbG93VztcbiAgbGV0IGFjVGhlcm1hbFcgPSAwO1xuICBpZiAodEluID4gQ09NRk9SVF9UQVJHRVRfQyAtIDAuMSB8fCAodEluID4gQ09NRk9SVF9UQVJHRVRfQyAtIDAuNCAmJiBwcmVBY0xvYWRXID4gNDAwKSkge1xuICAgIGNvbnN0IHRlbXBFcnIgPSBNYXRoLm1heCgwLCB0SW4gLSBDT01GT1JUX1RBUkdFVF9DKTtcbiAgICBjb25zdCBkZW1hbmRXID0gTWF0aC5tYXgoMCwgcHJlQWNMb2FkVykgKyB0ZW1wRXJyICogMTYwMDtcbiAgICBhY1RoZXJtYWxXID0gTWF0aC5taW4oMzYwMCwgTWF0aC5tYXgoMCwgZGVtYW5kVykpO1xuICB9XG5cbiAgY29uc3QgYWNFbGVjS3cgPSBhY1RoZXJtYWxXIC8gMzIwMDsgLy8gQ09QID0gMy4yXG4gIHN0YXRlLmFjUG93ZXJLdyA9IGFjRWxlY0t3O1xuICBzdGF0ZS50b3RhbEt3aCArPSBhY0VsZWNLdyAqIGR0SG91cnM7XG5cbiAgLy8gQmFzZWxpbmUgdW5pbnN1bGF0ZWQgY29tcGFyaXNvbiBsb2FkIChmb3IgZWZmaWNpZW5jeSBzY29yZSAmIGtXaCBzYXZlZClcbiAgY29uc3QgYmFzZWxpbmVEZW1hbmRXID1cbiAgICBNYXRoLm1heCgwLCAocmF3U29sYXIgKiBpbmNSb29mICogMC44NCAqIEFSRUFfUk9PRikgLyAoaE91dCAqIHJUb1NJKDE1KSkgK1xuICAgICAgcmF3U29sYXIgKiAoaW5jU291dGggKiBBUkVBX1dJTl9TT1VUSCArIGluY1dlc3QgKiBBUkVBX1dJTl9XRVNUKSAqIDAuNDUgK1xuICAgICAgKEFSRUFfV0FMTF9TT1VUSCArIEFSRUFfV0FMTF9XRVNUICsgQVJFQV9XQUxMX0VBU1QgKyBBUkVBX1dBTExfTk9SVEgpICogTWF0aC5tYXgoMCwgc3RhdGUub3V0ZG9vclRlbXAgLSAyNCkgLyByVG9TSSgxMSkgK1xuICAgICAgMzAwKTtcbiAgc3RhdGUuYmFzZWxpbmVLd2ggKz0gKE1hdGgubWluKDQ4MDAsIGJhc2VsaW5lRGVtYW5kVykgLyAzMDAwKSAqIGR0SG91cnM7XG5cbiAgLy8gVXBkYXRlIEluZG9vciBBaXIgVGVtcGVyYXR1cmVcbiAgLy8gVGhlcm1hbCBjYXBhY2l0YW5jZSBvZiBob3VzZSBpbnRlcmlvciAoSi9LIC0+IHNjYWxlZCBmb3IgcmVzcG9uc2l2ZSBob3Vycy1wZXItc2VjIHNpbSlcbiAgY29uc3QgaW50ZXJpb3JDYXBhY2l0YW5jZVdoUGVySyA9IGRlc2lnbi5wY21FbmFibGVkID8gMTE1MCA6IDc4MDtcbiAgY29uc3QgbmV0SGVhdFcgPSBwcmVBY0xvYWRXIC0gYWNUaGVybWFsVztcbiAgc3RhdGUuaW5kb29yVGVtcCArPSAobmV0SGVhdFcgKiBkdEhvdXJzKSAvIGludGVyaW9yQ2FwYWNpdGFuY2VXaFBlcks7XG4gIHN0YXRlLmluZG9vclRlbXAgPSBNYXRoLm1heCgxOC4wLCBNYXRoLm1pbig0Mi4wLCBzdGF0ZS5pbmRvb3JUZW1wKSk7XG5cbiAgc3RhdGUuc3VyZmFjZXMuaW5kb29yID0gc3RhdGUuaW5kb29yVGVtcDtcbiAgc3RhdGUuc3VyZmFjZXMuZmxvb3IgKz0gKHN0YXRlLmluZG9vclRlbXAgLSAwLjYgLSBzdGF0ZS5zdXJmYWNlcy5mbG9vcikgKiBzdXJmQWxwaGE7XG5cbiAgaWYgKHN0YXRlLmluZG9vclRlbXAgPiBzdGF0ZS5wZWFrSW5kb29yVGVtcCkge1xuICAgIHN0YXRlLnBlYWtJbmRvb3JUZW1wID0gc3RhdGUuaW5kb29yVGVtcDtcbiAgfVxuICBpZiAoc3RhdGUuaW5kb29yVGVtcCA+IEJSRUFDSF9URU1QX0MpIHtcbiAgICBzdGF0ZS5jb21mb3J0QnJlYWNoU2Vjb25kcyArPSBkdFJlYWxTZWMgKiBzdGF0ZS5zaW1TcGVlZDtcbiAgfVxuXG4gIHN0YXRlLmZsb3dzID0ge1xuICAgIHJvb2ZSYWRpYXRpb25XOiByb29mQWJzb3JiZWRXLFxuICAgIHdpbmRvd1JhZGlhdGlvblc6IHRvdGFsV2luUmFkVyxcbiAgICBjb25kdWN0aW9uVzogdG90YWxDb25kVyxcbiAgICBjb252ZWN0aW9uVzogdG90YWxDb252VyxcbiAgICBwY21GbG93VyxcbiAgICBhY0Nvb2xpbmdXOiBhY1RoZXJtYWxXLFxuICAgIG5ldEhlYXRXLFxuICAgIHdpbmRvd1NoYWRlRmFjdG9yOiBhdmdTaGFkZSxcbiAgfTtcblxuICAvLyA2LiBDb21wdXRlIEVmZmljaWVuY3kgU2NvcmUgJiBTdGFyc1xuICBjb25zdCBrd2hSYXRpbyA9IHN0YXRlLmJhc2VsaW5lS3doID4gMC4yNSA/IHN0YXRlLnRvdGFsS3doIC8gc3RhdGUuYmFzZWxpbmVLd2ggOiAwLjI1O1xuICBjb25zdCBlbmVyZ3lTY29yZSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEwMCwgKDEuMTIgLSBrd2hSYXRpbykgKiAxMDApKTtcbiAgY29uc3QgY29tZm9ydFBlbmFsdHkgPSBNYXRoLm1pbigzNSwgc3RhdGUuY29tZm9ydEJyZWFjaFNlY29uZHMgKiAxLjQpO1xuICBzdGF0ZS5lZmZpY2llbmN5U2NvcmUgPSBNYXRoLnJvdW5kKE1hdGgubWF4KDAsIE1hdGgubWluKDEwMCwgZW5lcmd5U2NvcmUgLSBjb21mb3J0UGVuYWx0eSkpKTtcbiAgc3RhdGUuc3RhcnMgPSBzdGF0ZS5lZmZpY2llbmN5U2NvcmUgPj0gNzYgPyAzIDogc3RhdGUuZWZmaWNpZW5jeVNjb3JlID49IDQ4ID8gMiA6IDE7XG5cbiAgLy8gNy4gRGV0ZWN0IEVtZXJnZW5jeSBIZWF0IEJyZWFjaGVzICh0aW55IGRhbmNpbmcgZGlnaXRhbCBhbGFybSBpY29ucyBvbiBibHVlcHJpbnQhKVxuICBjb25zdCBhbGFybXM6IEFsYXJtQnJlYWNoW10gPSBbXTtcblxuICBpZiAoc3RhdGUuc3VyZmFjZXMucm9vZiA+IDQ1LjApIHtcbiAgICBhbGFybXMucHVzaCh7XG4gICAgICBpZDogJ3Jvb2YnLFxuICAgICAgbGFiZWw6ICdST09GIE9WRVJIRUFUJyxcbiAgICAgIGhpbnQ6ICdBcHBseSBDb29sLVJvb2YgQ29hdCBvciBSLTM4JyxcbiAgICAgIHNldmVyaXR5OiBzdGF0ZS5zdXJmYWNlcy5yb29mID4gNTQgPyAnY3JpdGljYWwnIDogJ3dhcm4nLFxuICAgICAgbG9jYWxQb3M6IFswLCA0LjE1LCAwXSxcbiAgICB9KTtcbiAgfVxuXG4gIGlmICh3aW5HYWluU291dGhXID4gMTE1MCkge1xuICAgIGFsYXJtcy5wdXNoKHtcbiAgICAgIGlkOiAnd2luZG93X3NvdXRoJyxcbiAgICAgIGxhYmVsOiAnU09VVEggU09MQVIgR0FJTicsXG4gICAgICBoaW50OiAnRXh0ZW5kIG92ZXJoYW5nIG9yIHRpbHQgYW5nbGUnLFxuICAgICAgc2V2ZXJpdHk6IHdpbkdhaW5Tb3V0aFcgPiAxOTAwID8gJ2NyaXRpY2FsJyA6ICd3YXJuJyxcbiAgICAgIGxvY2FsUG9zOiBbMC4zLCAxLjg1LCAzLjE1XSxcbiAgICB9KTtcbiAgfVxuXG4gIGlmICh3aW5HYWluV2VzdFcgPiA5NTApIHtcbiAgICBhbGFybXMucHVzaCh7XG4gICAgICBpZDogJ3dpbmRvd193ZXN0JyxcbiAgICAgIGxhYmVsOiAnV0VTVCBXSU5ET1cgR0xBUkUnLFxuICAgICAgaGludDogJ1JvdGF0ZSBob3VzZSBvciBkZWVwZW4gc2hhZGUnLFxuICAgICAgc2V2ZXJpdHk6IHdpbkdhaW5XZXN0VyA+IDE1NTAgPyAnY3JpdGljYWwnIDogJ3dhcm4nLFxuICAgICAgbG9jYWxQb3M6IFstNC4yNSwgMS44NSwgMC4yXSxcbiAgICB9KTtcbiAgfVxuXG4gIGlmICh0b3RhbENvbnZXID4gOTAwICYmIGRlc2lnbi5sb3V2ZXJPcGVubmVzcyA+IDAuMjUpIHtcbiAgICBhbGFybXMucHVzaCh7XG4gICAgICBpZDogJ2xvdXZlcnMnLFxuICAgICAgbGFiZWw6ICdIT1QgQUlSIElORklMVFJBVElPTicsXG4gICAgICBoaW50OiAnQ2xvc2UgbG91dmVycyBkdXJpbmcgaG90IHBlYWshJyxcbiAgICAgIHNldmVyaXR5OiB0b3RhbENvbnZXID4gMTYwMCA/ICdjcml0aWNhbCcgOiAnd2FybicsXG4gICAgICBsb2NhbFBvczogWzQuMjUsIDIuNTUsIC0wLjRdLFxuICAgIH0pO1xuICB9XG5cbiAgaWYgKHFDb25kV2FsbHMgPiA4NTApIHtcbiAgICBhbGFybXMucHVzaCh7XG4gICAgICBpZDogJ3dhbGwnLFxuICAgICAgbGFiZWw6ICdXQUxMIENPTkRVQ1RJT04nLFxuICAgICAgaGludDogJ1VwZ3JhZGUgV2FsbCBJbnN1bGF0aW9uIFItVmFsdWUnLFxuICAgICAgc2V2ZXJpdHk6IHFDb25kV2FsbHMgPiAxMzUwID8gJ2NyaXRpY2FsJyA6ICd3YXJuJyxcbiAgICAgIGxvY2FsUG9zOiBbLTQuMTUsIDEuNiwgLTIuMV0sXG4gICAgfSk7XG4gIH1cblxuICBpZiAoc3RhdGUuaW5kb29yVGVtcCA+IEJSRUFDSF9URU1QX0MpIHtcbiAgICBhbGFybXMucHVzaCh7XG4gICAgICBpZDogJ2luZG9vcicsXG4gICAgICBsYWJlbDogYElOVEVSSU9SICR7c3RhdGUuaW5kb29yVGVtcC50b0ZpeGVkKDEpfVx1MDBCMENgLFxuICAgICAgaGludDogJ1RoZXJtYWwgY29tZm9ydCB0aHJlc2hvbGQgYnJlYWNoZWQnLFxuICAgICAgc2V2ZXJpdHk6ICdjcml0aWNhbCcsXG4gICAgICBsb2NhbFBvczogWzAuMiwgMi4zLCAwLjJdLFxuICAgIH0pO1xuICB9XG5cbiAgc3RhdGUuYWxhcm1zID0gYWxhcm1zO1xuICBjb25zdCBuZXdDcml0Q291bnQgPSBhbGFybXMuZmlsdGVyKChhKSA9PiBhLnNldmVyaXR5ID09PSAnY3JpdGljYWwnKS5sZW5ndGg7XG4gIGlmIChuZXdDcml0Q291bnQgPiBwcmV2Q3JpdGljYWxDb3VudCkge1xuICAgIHJlc3VsdC5uZXdDcml0aWNhbEFsYXJtID0gdHJ1ZTtcbiAgfVxuXG4gIHJldHVybiByZXN1bHQ7XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuaW1wb3J0IHsgR0xURkxvYWRlciB9IGZyb20gJ3RocmVlL2FkZG9ucy9sb2FkZXJzL0dMVEZMb2FkZXIuanMnO1xuaW1wb3J0IHR5cGUgeyBEZXNpZ25QYXJhbXMsIFNpbVN0YXRlIH0gZnJvbSAnLi90eXBlcyc7XG5pbXBvcnQgeyBJTlNVTEFUSU9OX1RJRVJTLCBST09GX1RJRVJTIH0gZnJvbSAnLi9waHlzaWNzJztcbmltcG9ydCB7XG4gIGNyZWF0ZVRoZXJtYWxTdGFuZGFyZE1hdGVyaWFsLFxuICB0eXBlIFRoZXJtYWxNYXRlcmlhbEVudHJ5LFxufSBmcm9tICcuL3RoZXJtYWxNYXRlcmlhbCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgSG91c2VTY2VuZVJpZyB7XG4gIHJvb3Q6IFRIUkVFLkdyb3VwO1xuICBob3VzZUdyb3VwOiBUSFJFRS5Hcm91cDtcbiAgc3VuT3JiOiBUSFJFRS5NZXNoO1xuICBzdW5BcmNMaW5lOiBUSFJFRS5MaW5lO1xuICB1cGRhdGVGcm9tU3RhdGUoc3RhdGU6IFNpbVN0YXRlLCBkZXNpZ246IERlc2lnblBhcmFtcywgdGhlcm1hbEJsZW5kOiBudW1iZXIsIGVsYXBzZWQ6IG51bWJlcik6IHZvaWQ7XG4gIGdldFdvcmxkUG9pbnQobG9jYWxQb3M6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXSwgdGFyZ2V0OiBUSFJFRS5WZWN0b3IzKTogVEhSRUUuVmVjdG9yMztcbn1cblxuZnVuY3Rpb24gbWFrZUNvbXBhc3NMYWJlbCh0ZXh0OiBzdHJpbmcsIGNvbG9yOiBzdHJpbmcpOiBUSFJFRS5TcHJpdGUge1xuICBjb25zdCBjYW52YXMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdjYW52YXMnKTtcbiAgY2FudmFzLndpZHRoID0gMTI4O1xuICBjYW52YXMuaGVpZ2h0ID0gMTI4O1xuICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKSE7XG4gIGN0eC5jbGVhclJlY3QoMCwgMCwgMTI4LCAxMjgpO1xuICBjdHguYmVnaW5QYXRoKCk7XG4gIGN0eC5hcmMoNjQsIDY0LCA0OCwgMCwgTWF0aC5QSSAqIDIpO1xuICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoOSwgMjAsIDM2LCAwLjg1KSc7XG4gIGN0eC5maWxsKCk7XG4gIGN0eC5saW5lV2lkdGggPSA0O1xuICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvcjtcbiAgY3R4LnN0cm9rZSgpO1xuICBjdHguZmlsbFN0eWxlID0gY29sb3I7XG4gIGN0eC5mb250ID0gJ2JvbGQgNTRweCBzYW5zLXNlcmlmJztcbiAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gIGN0eC5maWxsVGV4dCh0ZXh0LCA2NCwgNjcpO1xuXG4gIGNvbnN0IHRleCA9IG5ldyBUSFJFRS5DYW52YXNUZXh0dXJlKGNhbnZhcyk7XG4gIHRleC5jb2xvclNwYWNlID0gVEhSRUUuU1JHQkNvbG9yU3BhY2U7XG4gIGNvbnN0IG1hdCA9IG5ldyBUSFJFRS5TcHJpdGVNYXRlcmlhbCh7IG1hcDogdGV4LCB0cmFuc3BhcmVudDogdHJ1ZSwgZGVwdGhXcml0ZTogZmFsc2UgfSk7XG4gIGNvbnN0IHNwcml0ZSA9IG5ldyBUSFJFRS5TcHJpdGUobWF0KTtcbiAgc3ByaXRlLnNjYWxlLnNldCgxLjE1LCAxLjE1LCAxLjE1KTtcbiAgcmV0dXJuIHNwcml0ZTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGJ1aWxkSG91c2VTY2VuZShcbiAgdGV4dHVyZUxvYWRlcjogVEhSRUUuVGV4dHVyZUxvYWRlclxuKTogUHJvbWlzZTxIb3VzZVNjZW5lUmlnPiB7XG4gIGNvbnN0IHJvb3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgY29uc3QgaG91c2VHcm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICByb290LmFkZChob3VzZUdyb3VwKTtcblxuICAvLyBMb2FkIHRpbGVhYmxlIFBCUiB0ZXh0dXJlc1xuICBjb25zdCBsb2FkVGV4ID0gKHVybDogc3RyaW5nLCByeDogbnVtYmVyLCByeTogbnVtYmVyKSA9PiB7XG4gICAgY29uc3QgdGV4ID0gdGV4dHVyZUxvYWRlci5sb2FkKHVybCk7XG4gICAgdGV4LmNvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgICB0ZXgud3JhcFMgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgICB0ZXgud3JhcFQgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgICB0ZXgucmVwZWF0LnNldChyeCwgcnkpO1xuICAgIHRleC5hbmlzb3Ryb3B5ID0gNDtcbiAgICByZXR1cm4gdGV4O1xuICB9O1xuXG4gIGNvbnN0IHN0dWNjb1RleCA9IGxvYWRUZXgoJ2Fzc2V0cy90ZXh0dXJlcy9zdHVjY29fd2FsbC5qcGcnLCAyLjUsIDEuNSk7XG4gIGNvbnN0IHJvb2ZUZXggPSBsb2FkVGV4KCdhc3NldHMvdGV4dHVyZXMvcm9vZl9zaGluZ2xlLmpwZycsIDQuNSwgMy41KTtcbiAgY29uc3Qgd29vZFRleCA9IGxvYWRUZXgoJ2Fzc2V0cy90ZXh0dXJlcy93b29kX2Zsb29yLmpwZycsIDMuNSwgMy4wKTtcblxuICAvLyAxLiBCbHVlcHJpbnQgRHJhZnRpbmcgR3JpZCBGbG9vciAod29ybGQgc3BhY2UsIG5vbi1yb3RhdGluZylcbiAgY29uc3QgYmx1ZXByaW50TWF0ID0gbmV3IFRIUkVFLlNoYWRlck1hdGVyaWFsKHtcbiAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgICB1bmlmb3Jtczoge1xuICAgICAgdVRpbWU6IHsgdmFsdWU6IDAgfSxcbiAgICAgIHVUaGVybWFsQmxlbmQ6IHsgdmFsdWU6IDAgfSxcbiAgICB9LFxuICAgIHZlcnRleFNoYWRlcjogYFxuICAgICAgdmFyeWluZyB2ZWMzIHZXb3JsZDtcbiAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgdmVjNCB3cCA9IG1vZGVsTWF0cml4ICogdmVjNChwb3NpdGlvbiwgMS4wKTtcbiAgICAgICAgdldvcmxkID0gd3AueHl6O1xuICAgICAgICBnbF9Qb3NpdGlvbiA9IHByb2plY3Rpb25NYXRyaXggKiB2aWV3TWF0cml4ICogd3A7XG4gICAgICB9XG4gICAgYCxcbiAgICBmcmFnbWVudFNoYWRlcjogYFxuICAgICAgdW5pZm9ybSBmbG9hdCB1VGltZTtcbiAgICAgIHVuaWZvcm0gZmxvYXQgdVRoZXJtYWxCbGVuZDtcbiAgICAgIHZhcnlpbmcgdmVjMyB2V29ybGQ7XG4gICAgICB2b2lkIG1haW4oKSB7XG4gICAgICAgIGZsb2F0IGRpc3QgPSBsZW5ndGgodldvcmxkLnh6KTtcbiAgICAgICAgZmxvYXQgZmFkZSA9IDEuMCAtIHNtb290aHN0ZXAoMTMuMCwgMjYuMCwgZGlzdCk7XG4gICAgICAgIHZlYzIgZ01pbm9yID0gYWJzKGZyYWN0KHZXb3JsZC54eiAtIDAuNSkgLSAwLjUpIC8gZndpZHRoKHZXb3JsZC54eik7XG4gICAgICAgIGZsb2F0IG1pbm9yTGluZSA9IDEuMCAtIG1pbihtaW4oZ01pbm9yLngsIGdNaW5vci55KSwgMS4wKTtcbiAgICAgICAgdmVjMiBnTWFqb3IgPSBhYnMoZnJhY3QodldvcmxkLnh6ICogMC4yNSAtIDAuNSkgLSAwLjUpIC8gZndpZHRoKHZXb3JsZC54eiAqIDAuMjUpO1xuICAgICAgICBmbG9hdCBtYWpvckxpbmUgPSAxLjAgLSBtaW4obWluKGdNYWpvci54LCBnTWFqb3IueSksIDEuMCk7XG5cbiAgICAgICAgLy8gVHVybnRhYmxlIGNvbXBhc3MgcmluZyBhdCByID0gNy42bVxuICAgICAgICBmbG9hdCByaW5nID0gMS4wIC0gc21vb3Roc3RlcCgwLjAzLCAwLjA4LCBhYnMoZGlzdCAtIDcuNikpO1xuXG4gICAgICAgIHZlYzMgYmFzZUNvbCA9IG1peCh2ZWMzKDAuMDQsIDAuMDksIDAuMTYpLCB2ZWMzKDAuMDMsIDAuMDUsIDAuMTEpLCB1VGhlcm1hbEJsZW5kKTtcbiAgICAgICAgdmVjMyBsaW5lQ29sID0gbWl4KHZlYzMoMC4xOCwgMC43MiwgMC45NCksIHZlYzMoMC45NSwgMC4yNSwgMC42NSksIHVUaGVybWFsQmxlbmQgKiAwLjU1KTtcblxuICAgICAgICB2ZWMzIGNvbCA9IGJhc2VDb2w7XG4gICAgICAgIGNvbCA9IG1peChjb2wsIGxpbmVDb2wsIG1pbm9yTGluZSAqIDAuMTYpO1xuICAgICAgICBjb2wgPSBtaXgoY29sLCBsaW5lQ29sLCBtYWpvckxpbmUgKiAwLjM2KTtcbiAgICAgICAgY29sID0gbWl4KGNvbCwgdmVjMygwLjMyLCAwLjkwLCAxLjApLCByaW5nICogMC42NSk7XG5cbiAgICAgICAgZ2xfRnJhZ0NvbG9yID0gdmVjNChjb2wsIGZhZGUgKiAwLjk2KTtcbiAgICAgIH1cbiAgICBgLFxuICB9KTtcbiAgY29uc3QgZ3JpZFBsYW5lID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkoNTYsIDU2KSwgYmx1ZXByaW50TWF0KTtcbiAgZ3JpZFBsYW5lLnJvdGF0aW9uLnggPSAtTWF0aC5QSSAvIDI7XG4gIGdyaWRQbGFuZS5wb3NpdGlvbi55ID0gLTAuMDI7XG4gIHJvb3QuYWRkKGdyaWRQbGFuZSk7XG5cbiAgLy8gU3VidGxlIHNvbGlkIHNoYWRvdy1jYXRjaGVyIGFyY2hpdGVjdHVyYWwgYmFzZSBwYWQgYmVuZWF0aCB0aGUgYmx1ZXByaW50XG4gIGNvbnN0IGJhc2VQYWQgPSBuZXcgVEhSRUUuTWVzaChcbiAgICBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSg3LjU1LCA3Ljc1LCAwLjE4LCA0OCksXG4gICAgbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAnIzEzMjIzNicsXG4gICAgICByb3VnaG5lc3M6IDAuNzUsXG4gICAgICBtZXRhbG5lc3M6IDAuMTgsXG4gICAgfSlcbiAgKTtcbiAgYmFzZVBhZC5wb3NpdGlvbi55ID0gLTAuMTE7XG4gIGJhc2VQYWQucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gIHJvb3QuYWRkKGJhc2VQYWQpO1xuXG4gIC8vIENvbXBhc3MgbWFya2VycyAoTiA9IC1aLCBTID0gK1osIEUgPSArWCwgVyA9IC1YKVxuICBjb25zdCBjb21wYXNzUG9pbnRzOiBBcnJheTxbc3RyaW5nLCBudW1iZXIsIG51bWJlciwgc3RyaW5nXT4gPSBbXG4gICAgWydOJywgMCwgLTguNSwgJyM0MmNlZjUnXSxcbiAgICBbJ1MnLCAwLCA4LjUsICcjZmZiZTNiJ10sXG4gICAgWydFJywgOC41LCAwLCAnIzkzYjNjYyddLFxuICAgIFsnVycsIC04LjUsIDAsICcjZmY4YzQyJ10sXG4gIF07XG4gIGZvciAoY29uc3QgW2xhYmVsLCBjeCwgY3osIGNvbG9yXSBvZiBjb21wYXNzUG9pbnRzKSB7XG4gICAgY29uc3Qgc3AgPSBtYWtlQ29tcGFzc0xhYmVsKGxhYmVsLCBjb2xvcik7XG4gICAgc3AucG9zaXRpb24uc2V0KGN4LCAwLjU1LCBjeik7XG4gICAgcm9vdC5hZGQoc3ApO1xuICB9XG5cbiAgLy8gMi4gM0QgU3VuIFBhdGggQXJjICYgR2xvd2luZyBTdW4gT3JiXG4gIGNvbnN0IGFyY1B0czogVEhSRUUuVmVjdG9yM1tdID0gW107XG4gIGNvbnN0IHN1bkFyY1JhZGl1cyA9IDE5LjU7XG4gIGZvciAobGV0IGkgPSAwOyBpIDw9IDQ4OyBpKyspIHtcbiAgICBjb25zdCBwID0gaSAvIDQ4O1xuICAgIGNvbnN0IGVsZXYgPSBNYXRoLnNpbihwICogTWF0aC5QSSkgKiAoNzIgKiBNYXRoLlBJIC8gMTgwKTtcbiAgICBjb25zdCBheiA9ICgoODIgKyBwICogMTk2KSAqIE1hdGguUEkpIC8gMTgwO1xuICAgIGNvbnN0IGNvc0UgPSBNYXRoLmNvcyhlbGV2KTtcbiAgICBhcmNQdHMucHVzaChcbiAgICAgIG5ldyBUSFJFRS5WZWN0b3IzKFxuICAgICAgICBNYXRoLnNpbihheikgKiBjb3NFICogc3VuQXJjUmFkaXVzLFxuICAgICAgICBNYXRoLnNpbihlbGV2KSAqIHN1bkFyY1JhZGl1cyxcbiAgICAgICAgLU1hdGguY29zKGF6KSAqIGNvc0UgKiBzdW5BcmNSYWRpdXNcbiAgICAgIClcbiAgICApO1xuICB9XG4gIGNvbnN0IHN1bkFyY0dlbyA9IG5ldyBUSFJFRS5CdWZmZXJHZW9tZXRyeSgpLnNldEZyb21Qb2ludHMoYXJjUHRzKTtcbiAgY29uc3Qgc3VuQXJjTWF0ID0gbmV3IFRIUkVFLkxpbmVEYXNoZWRNYXRlcmlhbCh7XG4gICAgY29sb3I6ICcjZmZiZTNiJyxcbiAgICBkYXNoU2l6ZTogMC42NSxcbiAgICBnYXBTaXplOiAwLjQsXG4gICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgb3BhY2l0eTogMC40OCxcbiAgfSk7XG4gIGNvbnN0IHN1bkFyY0xpbmUgPSBuZXcgVEhSRUUuTGluZShzdW5BcmNHZW8sIHN1bkFyY01hdCk7XG4gIHN1bkFyY0xpbmUuY29tcHV0ZUxpbmVEaXN0YW5jZXMoKTtcbiAgcm9vdC5hZGQoc3VuQXJjTGluZSk7XG5cbiAgY29uc3Qgc3VuT3JiID0gbmV3IFRIUkVFLk1lc2goXG4gICAgbmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDAuNTUsIDI0LCAyNCksXG4gICAgbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHsgY29sb3I6ICcjZmZlNTdmJywgdG9uZU1hcHBlZDogZmFsc2UgfSlcbiAgKTtcbiAgY29uc3Qgc3VuSGFsbyA9IG5ldyBUSFJFRS5NZXNoKFxuICAgIG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeSgwLjk1LCAyMCwgMjApLFxuICAgIG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogJyNmZmFlMzMnLFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAwLjI4LFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICB0b25lTWFwcGVkOiBmYWxzZSxcbiAgICB9KVxuICApO1xuICBzdW5PcmIuYWRkKHN1bkhhbG8pO1xuICByb290LmFkZChzdW5PcmIpO1xuXG4gIC8vIDMuIFRoZXJtYWwtRW5hYmxlZCBBcmNoaXRlY3R1cmFsIE1hdGVyaWFsc1xuICBjb25zdCB0aGVybWFsTWF0cyA9IHtcbiAgICByb29mOiBjcmVhdGVUaGVybWFsU3RhbmRhcmRNYXRlcmlhbChcbiAgICAgIHsgbWFwOiByb29mVGV4LCBjb2xvcjogJyMzNTNhNDInLCByb3VnaG5lc3M6IDAuNzIsIG1ldGFsbmVzczogMC4xMiB9LFxuICAgICAgMzBcbiAgICApLFxuICAgIHdhbGxTb3V0aDogY3JlYXRlVGhlcm1hbFN0YW5kYXJkTWF0ZXJpYWwoXG4gICAgICB7IG1hcDogc3R1Y2NvVGV4LCBjb2xvcjogJyNmM2VlZTQnLCByb3VnaG5lc3M6IDAuODIsIG1ldGFsbmVzczogMC4wMiB9LFxuICAgICAgMjZcbiAgICApLFxuICAgIHdhbGxXZXN0OiBjcmVhdGVUaGVybWFsU3RhbmRhcmRNYXRlcmlhbChcbiAgICAgIHsgbWFwOiBzdHVjY29UZXgsIGNvbG9yOiAnI2YzZWVlNCcsIHJvdWdobmVzczogMC44MiwgbWV0YWxuZXNzOiAwLjAyIH0sXG4gICAgICAyNlxuICAgICksXG4gICAgd2FsbEVhc3Q6IGNyZWF0ZVRoZXJtYWxTdGFuZGFyZE1hdGVyaWFsKFxuICAgICAgeyBtYXA6IHN0dWNjb1RleCwgY29sb3I6ICcjZjBlYmUwJywgcm91Z2huZXNzOiAwLjgyLCBtZXRhbG5lc3M6IDAuMDIgfSxcbiAgICAgIDI2XG4gICAgKSxcbiAgICB3YWxsTm9ydGg6IGNyZWF0ZVRoZXJtYWxTdGFuZGFyZE1hdGVyaWFsKFxuICAgICAgeyBtYXA6IHN0dWNjb1RleCwgY29sb3I6ICcjZWNlNmRhJywgcm91Z2huZXNzOiAwLjgyLCBtZXRhbG5lc3M6IDAuMDIgfSxcbiAgICAgIDI1XG4gICAgKSxcbiAgICBmbG9vcjogY3JlYXRlVGhlcm1hbFN0YW5kYXJkTWF0ZXJpYWwoXG4gICAgICB7IG1hcDogd29vZFRleCwgY29sb3I6ICcjZTVjOWE0Jywgcm91Z2huZXNzOiAwLjY1LCBtZXRhbG5lc3M6IDAuMDQgfSxcbiAgICAgIDI0XG4gICAgKSxcbiAgICB3aW5kb3dTb3V0aDogY3JlYXRlVGhlcm1hbFN0YW5kYXJkTWF0ZXJpYWwoXG4gICAgICB7XG4gICAgICAgIGNvbG9yOiAnIzZlYzRlOCcsXG4gICAgICAgIHJvdWdobmVzczogMC4xMixcbiAgICAgICAgbWV0YWxuZXNzOiAwLjI1LFxuICAgICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgICAgb3BhY2l0eTogMC41MixcbiAgICAgIH0sXG4gICAgICAyNlxuICAgICksXG4gICAgd2luZG93V2VzdDogY3JlYXRlVGhlcm1hbFN0YW5kYXJkTWF0ZXJpYWwoXG4gICAgICB7XG4gICAgICAgIGNvbG9yOiAnIzZlYzRlOCcsXG4gICAgICAgIHJvdWdobmVzczogMC4xMixcbiAgICAgICAgbWV0YWxuZXNzOiAwLjI1LFxuICAgICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgICAgb3BhY2l0eTogMC41MixcbiAgICAgIH0sXG4gICAgICAyNlxuICAgICksXG4gIH07XG5cbiAgY29uc3QgdHJpbU1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgY29sb3I6ICcjMjMyYzM4JyxcbiAgICByb3VnaG5lc3M6IDAuNDIsXG4gICAgbWV0YWxuZXNzOiAwLjU1LFxuICB9KTtcbiAgY29uc3QgY29uY3JldGVQbGludGhNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAnIzhjOTU5ZScsXG4gICAgcm91Z2huZXNzOiAwLjg4LFxuICAgIG1ldGFsbmVzczogMC4wNSxcbiAgfSk7XG4gIGNvbnN0IGluc3VsYXRpb25NYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAnI2YyYzE0ZScsIC8vIHdhcm0gbWluZXJhbCB3b29sIGluc3VsYXRpb24gY3V0YXdheSBoaWdobGlnaHRcbiAgICByb3VnaG5lc3M6IDAuOSxcbiAgICBtZXRhbG5lc3M6IDAuMCxcbiAgfSk7XG4gIGNvbnN0IHBjbU1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgY29sb3I6ICcjMjJjNGYwJyxcbiAgICBlbWlzc2l2ZTogJyMwYzdjYTgnLFxuICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjQ1LFxuICAgIHJvdWdobmVzczogMC4zNSxcbiAgICBtZXRhbG5lc3M6IDAuMixcbiAgfSk7XG4gIGNvbnN0IGxvdXZlck1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgY29sb3I6ICcjYjg4MjRjJyxcbiAgICByb3VnaG5lc3M6IDAuNTUsXG4gICAgbWV0YWxuZXNzOiAwLjE1LFxuICB9KTtcblxuICAvLyA0LiBUcm9waWNhbCBDdXRhd2F5IFBhdmlsaW9uIEdlb21ldHJ5ICg4LjJtIHdpZGUgWCwgNi4ybSBkZWVwIFosIDMuM20gdGFsbCBZKVxuICAvLyBGb3VuZGF0aW9uIERlY2tcbiAgY29uc3QgZm91bmRhdGlvbiA9IG5ldyBUSFJFRS5NZXNoKFxuICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSg5LjIsIDAuMzIsIDcuMiksXG4gICAgY29uY3JldGVQbGludGhNYXRcbiAgKTtcbiAgZm91bmRhdGlvbi5wb3NpdGlvbi5zZXQoMCwgMC4xNiwgMCk7XG4gIGZvdW5kYXRpb24uY2FzdFNoYWRvdyA9IHRydWU7XG4gIGZvdW5kYXRpb24ucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gIGhvdXNlR3JvdXAuYWRkKGZvdW5kYXRpb24pO1xuXG4gIC8vIFRlYWsgSW50ZXJpb3IgRmxvb3IgU2xhYlxuICBjb25zdCBmbG9vck1lc2ggPSBuZXcgVEhSRUUuTWVzaChcbiAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoOC4wLCAwLjEsIDYuMCksXG4gICAgdGhlcm1hbE1hdHMuZmxvb3IubWF0ZXJpYWxcbiAgKTtcbiAgZmxvb3JNZXNoLnBvc2l0aW9uLnNldCgwLCAwLjM2LCAwKTtcbiAgZmxvb3JNZXNoLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICBob3VzZUdyb3VwLmFkZChmbG9vck1lc2gpO1xuXG4gIC8vIEludGVyaW9yIHJvb20gZGl2aWRlciBzdHViIChhZGRzIGNsZWFuIGFyY2hpdGVjdHVyYWwgY3V0YXdheSBkZXB0aClcbiAgY29uc3QgZGl2aWRlcldhbGwgPSBuZXcgVEhSRUUuTWVzaChcbiAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4xOCwgMi43NSwgMi41KSxcbiAgICB0aGVybWFsTWF0cy53YWxsTm9ydGgubWF0ZXJpYWxcbiAgKTtcbiAgZGl2aWRlcldhbGwucG9zaXRpb24uc2V0KC0wLjYsIDEuNzgsIC0xLjY1KTtcbiAgZGl2aWRlcldhbGwuY2FzdFNoYWRvdyA9IHRydWU7XG4gIGRpdmlkZXJXYWxsLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICBob3VzZUdyb3VwLmFkZChkaXZpZGVyV2FsbCk7XG5cbiAgLy8gTk9SVEggV0FMTCAoQmFjaywgeiA9IC0zLjAsIGZ1bGwgd2lkdGggd2l0aCBoaWdoIGNsZXJlc3RvcnkgZXhoYXVzdCBsb3V2ZXJzKVxuICBjb25zdCB3YWxsTm9ydGhMb3dlciA9IG5ldyBUSFJFRS5NZXNoKFxuICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSg4LjIsIDIuMTUsIDAuMjQpLFxuICAgIHRoZXJtYWxNYXRzLndhbGxOb3J0aC5tYXRlcmlhbFxuICApO1xuICB3YWxsTm9ydGhMb3dlci5wb3NpdGlvbi5zZXQoMCwgMS40NCwgLTMuMCk7XG4gIHdhbGxOb3J0aExvd2VyLmNhc3RTaGFkb3cgPSB0cnVlO1xuICB3YWxsTm9ydGhMb3dlci5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgaG91c2VHcm91cC5hZGQod2FsbE5vcnRoTG93ZXIpO1xuXG4gIGNvbnN0IHdhbGxOb3J0aFRvcCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSg4LjIsIDAuMzUsIDAuMjQpLFxuICAgIHRoZXJtYWxNYXRzLndhbGxOb3J0aC5tYXRlcmlhbFxuICApO1xuICB3YWxsTm9ydGhUb3AucG9zaXRpb24uc2V0KDAsIDMuMTgsIC0zLjApO1xuICB3YWxsTm9ydGhUb3AuY2FzdFNoYWRvdyA9IHRydWU7XG4gIGhvdXNlR3JvdXAuYWRkKHdhbGxOb3J0aFRvcCk7XG5cbiAgLy8gV0VTVCBXQUxMIChMZWZ0LCB4ID0gLTQuMCwgaGFzIGxhcmdlIGFmdGVybm9vbi1zdW4gd2luZG93KVxuICBjb25zdCB3YWxsV2VzdFNpbGwgPSBuZXcgVEhSRUUuTWVzaChcbiAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4yNCwgMC42NSwgNi4wKSxcbiAgICB0aGVybWFsTWF0cy53YWxsV2VzdC5tYXRlcmlhbFxuICApO1xuICB3YWxsV2VzdFNpbGwucG9zaXRpb24uc2V0KC00LjAsIDAuNzIsIDApO1xuICB3YWxsV2VzdFNpbGwuY2FzdFNoYWRvdyA9IHRydWU7XG4gIHdhbGxXZXN0U2lsbC5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgaG91c2VHcm91cC5hZGQod2FsbFdlc3RTaWxsKTtcblxuICBjb25zdCB3YWxsV2VzdExpbnRlbCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjI0LCAwLjU1LCA2LjApLFxuICAgIHRoZXJtYWxNYXRzLndhbGxXZXN0Lm1hdGVyaWFsXG4gICk7XG4gIHdhbGxXZXN0TGludGVsLnBvc2l0aW9uLnNldCgtNC4wLCAzLjA4LCAwKTtcbiAgd2FsbFdlc3RMaW50ZWwuY2FzdFNoYWRvdyA9IHRydWU7XG4gIGhvdXNlR3JvdXAuYWRkKHdhbGxXZXN0TGludGVsKTtcblxuICBjb25zdCB3YWxsV2VzdFBpZXJOID0gbmV3IFRIUkVFLk1lc2goXG4gICAgbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMjQsIDEuODUsIDEuMzUpLFxuICAgIHRoZXJtYWxNYXRzLndhbGxXZXN0Lm1hdGVyaWFsXG4gICk7XG4gIHdhbGxXZXN0UGllck4ucG9zaXRpb24uc2V0KC00LjAsIDEuOTIsIC0yLjMyKTtcbiAgd2FsbFdlc3RQaWVyTi5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgaG91c2VHcm91cC5hZGQod2FsbFdlc3RQaWVyTik7XG5cbiAgY29uc3Qgd2FsbFdlc3RQaWVyUyA9IG5ldyBUSFJFRS5NZXNoKFxuICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjI0LCAxLjg1LCAxLjI1KSxcbiAgICB0aGVybWFsTWF0cy53YWxsV2VzdC5tYXRlcmlhbFxuICApO1xuICB3YWxsV2VzdFBpZXJTLnBvc2l0aW9uLnNldCgtNC4wLCAxLjkyLCAyLjM4KTtcbiAgd2FsbFdlc3RQaWVyUy5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgaG91c2VHcm91cC5hZGQod2FsbFdlc3RQaWVyUyk7XG5cbiAgY29uc3Qgd2luV2VzdCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjA2LCAxLjgyLCAzLjQpLFxuICAgIHRoZXJtYWxNYXRzLndpbmRvd1dlc3QubWF0ZXJpYWxcbiAgKTtcbiAgd2luV2VzdC5wb3NpdGlvbi5zZXQoLTQuMCwgMS45MiwgMC4wNSk7XG4gIGhvdXNlR3JvdXAuYWRkKHdpbldlc3QpO1xuXG4gIC8vIFNPVVRIIFdBTEwgKEZyb250LCB6ID0gKzMuMCBcdTIwMTQgTGVmdCA2MiUgaGFzIHBhbm9yYW1pYyB3aW5kb3csIFJpZ2h0IDM4JSBpcyBPUEVOIENVVEFXQVkhKVxuICBjb25zdCB3YWxsU291dGhTaWxsID0gbmV3IFRIUkVFLk1lc2goXG4gICAgbmV3IFRIUkVFLkJveEdlb21ldHJ5KDUuMSwgMC42NSwgMC4yNCksXG4gICAgdGhlcm1hbE1hdHMud2FsbFNvdXRoLm1hdGVyaWFsXG4gICk7XG4gIHdhbGxTb3V0aFNpbGwucG9zaXRpb24uc2V0KC0xLjU1LCAwLjcyLCAzLjApO1xuICB3YWxsU291dGhTaWxsLmNhc3RTaGFkb3cgPSB0cnVlO1xuICB3YWxsU291dGhTaWxsLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICBob3VzZUdyb3VwLmFkZCh3YWxsU291dGhTaWxsKTtcblxuICBjb25zdCB3YWxsU291dGhMaW50ZWwgPSBuZXcgVEhSRUUuTWVzaChcbiAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoNS4xLCAwLjU1LCAwLjI0KSxcbiAgICB0aGVybWFsTWF0cy53YWxsU291dGgubWF0ZXJpYWxcbiAgKTtcbiAgd2FsbFNvdXRoTGludGVsLnBvc2l0aW9uLnNldCgtMS41NSwgMy4wOCwgMy4wKTtcbiAgd2FsbFNvdXRoTGludGVsLmNhc3RTaGFkb3cgPSB0cnVlO1xuICBob3VzZUdyb3VwLmFkZCh3YWxsU291dGhMaW50ZWwpO1xuXG4gIGNvbnN0IHdhbGxTb3V0aENvcm5lciA9IG5ldyBUSFJFRS5NZXNoKFxuICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjY1LCAxLjg1LCAwLjI0KSxcbiAgICB0aGVybWFsTWF0cy53YWxsU291dGgubWF0ZXJpYWxcbiAgKTtcbiAgd2FsbFNvdXRoQ29ybmVyLnBvc2l0aW9uLnNldCgtMy43OCwgMS45MiwgMy4wKTtcbiAgd2FsbFNvdXRoQ29ybmVyLmNhc3RTaGFkb3cgPSB0cnVlO1xuICBob3VzZUdyb3VwLmFkZCh3YWxsU291dGhDb3JuZXIpO1xuXG4gIGNvbnN0IHdpblNvdXRoID0gbmV3IFRIUkVFLk1lc2goXG4gICAgbmV3IFRIUkVFLkJveEdlb21ldHJ5KDQuMzUsIDEuODIsIDAuMDYpLFxuICAgIHRoZXJtYWxNYXRzLndpbmRvd1NvdXRoLm1hdGVyaWFsXG4gICk7XG4gIHdpblNvdXRoLnBvc2l0aW9uLnNldCgtMS4yNSwgMS45MiwgMy4wKTtcbiAgaG91c2VHcm91cC5hZGQod2luU291dGgpO1xuXG4gIC8vIERhcmsgYWx1bWludW0gbXVsbGlvbnMgb24gU291dGggJiBXZXN0IHdpbmRvd3NcbiAgY29uc3QgbXVsbGlvblMgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4wOCwgMS44NSwgMC4xNCksIHRyaW1NYXQpO1xuICBtdWxsaW9uUy5wb3NpdGlvbi5zZXQoLTEuMjUsIDEuOTIsIDMuMCk7XG4gIGhvdXNlR3JvdXAuYWRkKG11bGxpb25TKTtcblxuICBjb25zdCBtdWxsaW9uVyA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjE0LCAxLjg1LCAwLjA4KSwgdHJpbU1hdCk7XG4gIG11bGxpb25XLnBvc2l0aW9uLnNldCgtNC4wLCAxLjkyLCAwLjA1KTtcbiAgaG91c2VHcm91cC5hZGQobXVsbGlvblcpO1xuXG4gIC8vIEVBU1QgV0FMTCAoUmlnaHQsIHggPSArNC4wIFx1MjAxNCBCYWNrIDU1JSBzb2xpZCArIGFydGljdWxhdGVkIGNyb3NzLXZlbnRpbGF0aW9uIGxvdXZlcnMsIEZyb250IDQ1JSBDVVRBV0FZISlcbiAgY29uc3Qgd2FsbEVhc3RTaWxsID0gbmV3IFRIUkVFLk1lc2goXG4gICAgbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMjQsIDAuOTUsIDMuNSksXG4gICAgdGhlcm1hbE1hdHMud2FsbEVhc3QubWF0ZXJpYWxcbiAgKTtcbiAgd2FsbEVhc3RTaWxsLnBvc2l0aW9uLnNldCg0LjAsIDAuODgsIC0xLjM1KTtcbiAgd2FsbEVhc3RTaWxsLmNhc3RTaGFkb3cgPSB0cnVlO1xuICBob3VzZUdyb3VwLmFkZCh3YWxsRWFzdFNpbGwpO1xuXG4gIGNvbnN0IHdhbGxFYXN0VG9wID0gbmV3IFRIUkVFLk1lc2goXG4gICAgbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMjQsIDAuNDUsIDMuNSksXG4gICAgdGhlcm1hbE1hdHMud2FsbEVhc3QubWF0ZXJpYWxcbiAgKTtcbiAgd2FsbEVhc3RUb3AucG9zaXRpb24uc2V0KDQuMCwgMy4xMiwgLTEuMzUpO1xuICB3YWxsRWFzdFRvcC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgaG91c2VHcm91cC5hZGQod2FsbEVhc3RUb3ApO1xuXG4gIC8vIEN1dGF3YXkgU3RydWN0dXJhbCBDb2x1bW4gYXQgZnJvbnQtcmlnaHQgY29ybmVyXG4gIGNvbnN0IGNvcm5lclBvc3QgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4xOCwgMi45NSwgMC4xOCksIHRyaW1NYXQpO1xuICBjb3JuZXJQb3N0LnBvc2l0aW9uLnNldCg0LjAsIDEuODgsIDMuMCk7XG4gIGNvcm5lclBvc3QuY2FzdFNoYWRvdyA9IHRydWU7XG4gIGhvdXNlR3JvdXAuYWRkKGNvcm5lclBvc3QpO1xuXG4gIC8vIDUuIEN1dGF3YXkgV2FsbCBJbnN1bGF0aW9uICYgUENNIFRoZXJtYWwgTWFzcyBWaXN1YWwgSW5kaWNhdG9yc1xuICAvLyBQbGFjZWQgcmlnaHQgYWxvbmcgdGhlIGN1dGF3YXkgZWRnZSBvZiBTb3V0aCAmIEVhc3Qgd2FsbHMgc28gdGhlIHBsYXllciBzZWVzIFItVmFsdWUgJiBQQ00gdXBncmFkZXMhXG4gIGNvbnN0IGluc3VsYXRpb25DdXRTb3V0aCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjEyLCAyLjksIDAuMjIpLFxuICAgIGluc3VsYXRpb25NYXRcbiAgKTtcbiAgaW5zdWxhdGlvbkN1dFNvdXRoLnBvc2l0aW9uLnNldCgxLjA0LCAxLjg2LCAzLjApO1xuICBob3VzZUdyb3VwLmFkZChpbnN1bGF0aW9uQ3V0U291dGgpO1xuXG4gIGNvbnN0IGluc3VsYXRpb25DdXRFYXN0ID0gbmV3IFRIUkVFLk1lc2goXG4gICAgbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMjIsIDIuOSwgMC4xMiksXG4gICAgaW5zdWxhdGlvbk1hdFxuICApO1xuICBpbnN1bGF0aW9uQ3V0RWFzdC5wb3NpdGlvbi5zZXQoNC4wLCAxLjg2LCAwLjQ0KTtcbiAgaG91c2VHcm91cC5hZGQoaW5zdWxhdGlvbkN1dEVhc3QpO1xuXG4gIC8vIFBoYXNlLUNoYW5nZSBUaGVybWFsIE1hc3MgQ29yZSAoZ2xvd2luZyBhcmNoaXRlY3R1cmFsIHRoZXJtYWwgc2xhYiBzdHJpcCBpbnNpZGUgZmxvb3IgJiBub3J0aCB3YWxsKVxuICBjb25zdCBwY21TbGFiR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgY29uc3QgcGNtRmxvb3JCYW5kID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDcuOSwgMC4wOCwgMC4xOCksIHBjbU1hdCk7XG4gIHBjbUZsb29yQmFuZC5wb3NpdGlvbi5zZXQoMCwgMC4zNCwgMy4wMik7XG4gIHBjbVNsYWJHcm91cC5hZGQocGNtRmxvb3JCYW5kKTtcblxuICBjb25zdCBwY21XYWxsUGFuZWwgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoNi44LCAxLjcsIDAuMSksIHBjbU1hdCk7XG4gIHBjbVdhbGxQYW5lbC5wb3NpdGlvbi5zZXQoMC4yLCAxLjQ1LCAtMi44NCk7XG4gIHBjbVNsYWJHcm91cC5hZGQocGNtV2FsbFBhbmVsKTtcbiAgcGNtU2xhYkdyb3VwLnZpc2libGUgPSBmYWxzZTtcbiAgaG91c2VHcm91cC5hZGQocGNtU2xhYkdyb3VwKTtcblxuICAvLyA2LiBBcnRpY3VsYXRlZCBDcm9zcy1WZW50aWxhdGlvbiBMb3V2ZXIgU2xhdHMgKEVhc3QgaW50YWtlICsgTm9ydGggaGlnaCBjbGVyZXN0b3J5IGV4aGF1c3QpXG4gIGNvbnN0IGVhc3RMb3V2ZXJzOiBUSFJFRS5NZXNoW10gPSBbXTtcbiAgY29uc3Qgc2xhdEdlb0UgPSBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4yMiwgMC4wNCwgMy4yKTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCA4OyBpKyspIHtcbiAgICBjb25zdCBzbGF0ID0gbmV3IFRIUkVFLk1lc2goc2xhdEdlb0UsIGxvdXZlck1hdCk7XG4gICAgc2xhdC5wb3NpdGlvbi5zZXQoNC4wLCAxLjQ2ICsgaSAqIDAuMTksIC0xLjM1KTtcbiAgICBzbGF0LmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIGhvdXNlR3JvdXAuYWRkKHNsYXQpO1xuICAgIGVhc3RMb3V2ZXJzLnB1c2goc2xhdCk7XG4gIH1cblxuICBjb25zdCBub3J0aExvdXZlcnM6IFRIUkVFLk1lc2hbXSA9IFtdO1xuICBjb25zdCBzbGF0R2VvTiA9IG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSg3LjYsIDAuMDQsIDAuMjIpO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykge1xuICAgIGNvbnN0IHNsYXQgPSBuZXcgVEhSRUUuTWVzaChzbGF0R2VvTiwgbG91dmVyTWF0KTtcbiAgICBzbGF0LnBvc2l0aW9uLnNldCgwLCAyLjYyICsgaSAqIDAuMTUsIC0zLjApO1xuICAgIGhvdXNlR3JvdXAuYWRkKHNsYXQpO1xuICAgIG5vcnRoTG91dmVycy5wdXNoKHNsYXQpO1xuICB9XG5cbiAgLy8gNy4gUm9vZiBBc3NlbWJseSArIEFydGljdWxhdGVkIE92ZXJoYW5ncyAoU291dGggJiBXZXN0KVxuICAvLyBSb29mIGN1dGF3YXkgbGVhdmVzIGEgY3Jpc3AgY29ybmVyIHJldmVhbCBvbiB0aGUgZnJvbnQtcmlnaHQgc28gaW50ZXJpb3Igc3RheXMgdmlzaWJsZSBmcm9tIGFib3ZlIVxuICBjb25zdCByb29mTWFpbiA9IG5ldyBUSFJFRS5NZXNoKFxuICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSg4LjUsIDAuMjQsIDYuNCksXG4gICAgdGhlcm1hbE1hdHMucm9vZi5tYXRlcmlhbFxuICApO1xuICByb29mTWFpbi5wb3NpdGlvbi5zZXQoMCwgMy40OCwgMCk7XG4gIHJvb2ZNYWluLmNhc3RTaGFkb3cgPSB0cnVlO1xuICByb29mTWFpbi5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgaG91c2VHcm91cC5hZGQocm9vZk1haW4pO1xuXG4gIC8vIFJvb2YgSW5zdWxhdGlvbiBVbmRlci1sYXllciAodGhpY2tlbnMgdmlzdWFsbHkgd2l0aCBSLVZhbHVlKVxuICBjb25zdCByb29mSW5zTGF5ZXIgPSBuZXcgVEhSRUUuTWVzaChcbiAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoOC4yLCAwLjEyLCA2LjEpLFxuICAgIGluc3VsYXRpb25NYXRcbiAgKTtcbiAgcm9vZkluc0xheWVyLnBvc2l0aW9uLnNldCgwLCAzLjMzLCAwKTtcbiAgaG91c2VHcm91cC5hZGQocm9vZkluc0xheWVyKTtcblxuICAvLyBBcnRpY3VsYXRlZCBTb3V0aCBPdmVyaGFuZyBQaXZvdCAoYXR0YWNoZWQgYXQgeiA9ICszLjIsIHkgPSAzLjQ4KVxuICBjb25zdCBvdmVyaGFuZ1NvdXRoUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgb3ZlcmhhbmdTb3V0aFBpdm90LnBvc2l0aW9uLnNldCgwLCAzLjQ4LCAzLjE4KTtcbiAgY29uc3Qgb3ZlcmhhbmdTb3V0aE1lc2ggPSBuZXcgVEhSRUUuTWVzaChcbiAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoOC41LCAwLjE0LCAxLjApLFxuICAgIHRoZXJtYWxNYXRzLnJvb2YubWF0ZXJpYWxcbiAgKTtcbiAgb3ZlcmhhbmdTb3V0aE1lc2gucG9zaXRpb24uc2V0KDAsIDAsIDAuNSk7XG4gIG92ZXJoYW5nU291dGhNZXNoLmNhc3RTaGFkb3cgPSB0cnVlO1xuICBvdmVyaGFuZ1NvdXRoTWVzaC5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgb3ZlcmhhbmdTb3V0aFBpdm90LmFkZChvdmVyaGFuZ1NvdXRoTWVzaCk7XG4gIGhvdXNlR3JvdXAuYWRkKG92ZXJoYW5nU291dGhQaXZvdCk7XG5cbiAgLy8gQXJ0aWN1bGF0ZWQgV2VzdCBPdmVyaGFuZyBQaXZvdCAoYXR0YWNoZWQgYXQgeCA9IC00LjI1LCB5ID0gMy40OClcbiAgY29uc3Qgb3ZlcmhhbmdXZXN0UGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgb3ZlcmhhbmdXZXN0UGl2b3QucG9zaXRpb24uc2V0KC00LjIyLCAzLjQ4LCAwKTtcbiAgY29uc3Qgb3ZlcmhhbmdXZXN0TWVzaCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgxLjAsIDAuMTQsIDYuNCksXG4gICAgdGhlcm1hbE1hdHMucm9vZi5tYXRlcmlhbFxuICApO1xuICBvdmVyaGFuZ1dlc3RNZXNoLnBvc2l0aW9uLnNldCgtMC41LCAwLCAwKTtcbiAgb3ZlcmhhbmdXZXN0TWVzaC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgb3ZlcmhhbmdXZXN0TWVzaC5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgb3ZlcmhhbmdXZXN0UGl2b3QuYWRkKG92ZXJoYW5nV2VzdE1lc2gpO1xuICBob3VzZUdyb3VwLmFkZChvdmVyaGFuZ1dlc3RQaXZvdCk7XG5cbiAgLy8gOC4gTG9hZCBCbGVuZGVyIC5nbGIgQXJjaGl0ZWN0dXJhbCBQcm9wcyAoSW50ZXJpb3IgRnVybml0dXJlLCBBQyBVbml0LCBUcm9waWNhbCBQYWxtcywgUGxhbnQpXG4gIGNvbnN0IGdsdGZMb2FkZXIgPSBuZXcgR0xURkxvYWRlcigpO1xuICBjb25zdCBsb2FkR2xiID0gYXN5bmMgKHBhdGg6IHN0cmluZykgPT4ge1xuICAgIGNvbnN0IGdsdGYgPSBhd2FpdCBnbHRmTG9hZGVyLmxvYWRBc3luYyhwYXRoKTtcbiAgICBnbHRmLnNjZW5lLnRyYXZlcnNlKChvYmopID0+IHtcbiAgICAgIGlmIChvYmogaW5zdGFuY2VvZiBUSFJFRS5NZXNoKSB7XG4gICAgICAgIG9iai5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgICAgb2JqLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgICAgfVxuICAgIH0pO1xuICAgIHJldHVybiBnbHRmLnNjZW5lO1xuICB9O1xuXG4gIHRyeSB7XG4gICAgY29uc3QgW2xpdmluZywgYWNVbml0LCBwYWxtMSwgcGxhbnRdID0gYXdhaXQgUHJvbWlzZS5hbGwoW1xuICAgICAgbG9hZEdsYignYXNzZXRzL21vZGVscy9pbnRlcmlvcl9saXZpbmcuZ2xiJyksXG4gICAgICBsb2FkR2xiKCdhc3NldHMvbW9kZWxzL2FjX3VuaXQuZ2xiJyksXG4gICAgICBsb2FkR2xiKCdhc3NldHMvbW9kZWxzL3Ryb3BpY2FsX3BhbG0uZ2xiJyksXG4gICAgICBsb2FkR2xiKCdhc3NldHMvbW9kZWxzL2luZG9vcl9wbGFudC5nbGInKSxcbiAgICBdKTtcblxuICAgIC8vIFBsYWNlIHNvZmEgJiBjb2ZmZWUgdGFibGUgaW5zaWRlIHRoZSBjdXRhd2F5IGxpdmluZyByb29tXG4gICAgbGl2aW5nLnBvc2l0aW9uLnNldCgxLjQsIDAuNDEsIDAuNjUpO1xuICAgIGxpdmluZy5yb3RhdGlvbi55ID0gLU1hdGguUEkgKiAwLjI7XG4gICAgaG91c2VHcm91cC5hZGQobGl2aW5nKTtcblxuICAgIC8vIFBsYWNlIHBvdHRlZCBwbGFudCBpbiB0aGUgc3VubGl0IGNvcm5lclxuICAgIHBsYW50LnBvc2l0aW9uLnNldCgtMi45LCAwLjQxLCAxLjkpO1xuICAgIGhvdXNlR3JvdXAuYWRkKHBsYW50KTtcblxuICAgIC8vIFBsYWNlIGV4dGVyaW9yIEFDIGNvbmRlbnNlciBvbiB0aGUgTm9ydGgvRWFzdCBzaWRlXG4gICAgYWNVbml0LnBvc2l0aW9uLnNldCg0LjU1LCAwLjAsIC0yLjEpO1xuICAgIGFjVW5pdC5yb3RhdGlvbi55ID0gTWF0aC5QSSAqIDAuNTtcbiAgICBob3VzZUdyb3VwLmFkZChhY1VuaXQpO1xuXG4gICAgLy8gUGxhY2UgMiBzdHlsaXplZCB0cm9waWNhbCBwYWxtcyBvbiB0aGUgYmx1ZXByaW50IHBsaW50aCAod29ybGQgc3BhY2Ugb3V0c2lkZSB0dXJudGFibGUpXG4gICAgcGFsbTEucG9zaXRpb24uc2V0KC02LjQsIDAuMCwgLTQuOCk7XG4gICAgcGFsbTEuc2NhbGUuc2V0U2NhbGFyKDEuMDUpO1xuICAgIHJvb3QuYWRkKHBhbG0xKTtcblxuICAgIGNvbnN0IHBhbG0yID0gcGFsbTEuY2xvbmUoKTtcbiAgICBwYWxtMi5wb3NpdGlvbi5zZXQoNi44LCAwLjAsIC00LjIpO1xuICAgIHBhbG0yLnJvdGF0aW9uLnkgPSAyLjE7XG4gICAgcGFsbTIuc2NhbGUuc2V0U2NhbGFyKDAuODgpO1xuICAgIHJvb3QuYWRkKHBhbG0yKTtcbiAgfSBjYXRjaCAoZXJyKSB7XG4gICAgY29uc29sZS53YXJuKCdHTEIgcHJvcCBsb2FkIGZhbGxiYWNrOicsIGVycik7XG4gIH1cblxuICBjb25zdCBhbGxUaGVybWFsRW50cmllczogQXJyYXk8W2tleW9mIHR5cGVvZiB0aGVybWFsTWF0cywgVGhlcm1hbE1hdGVyaWFsRW50cnldPiA9IE9iamVjdC5lbnRyaWVzKFxuICAgIHRoZXJtYWxNYXRzXG4gICkgYXMgQXJyYXk8W2tleW9mIHR5cGVvZiB0aGVybWFsTWF0cywgVGhlcm1hbE1hdGVyaWFsRW50cnldPjtcblxuICBjb25zdCB1cGRhdGVGcm9tU3RhdGUgPSAoXG4gICAgc3RhdGU6IFNpbVN0YXRlLFxuICAgIGRlc2lnbjogRGVzaWduUGFyYW1zLFxuICAgIHRoZXJtYWxCbGVuZDogbnVtYmVyLFxuICAgIGVsYXBzZWQ6IG51bWJlclxuICApID0+IHtcbiAgICAvLyBSb3RhdGUgaG91c2UgdHVybnRhYmxlIHNtb290aGx5IHRvd2FyZCBob3VzZU9yaWVudGF0aW9uXG4gICAgY29uc3QgdGFyZ2V0Um90WSA9IChkZXNpZ24uaG91c2VPcmllbnRhdGlvbiAqIE1hdGguUEkpIC8gMTgwO1xuICAgIGhvdXNlR3JvdXAucm90YXRpb24ueSA9IHRhcmdldFJvdFk7XG5cbiAgICAvLyBVcGRhdGUgcm9vZiBhbGJlZG8gY29sb3JcbiAgICBjb25zdCByb29mQ2ZnID0gUk9PRl9USUVSU1tkZXNpZ24ucm9vZlRpZXJdID8/IFJPT0ZfVElFUlNbMF07XG4gICAgdGhlcm1hbE1hdHMucm9vZi5tYXRlcmlhbC5jb2xvci5zZXQocm9vZkNmZy5jb2xvckhleCk7XG5cbiAgICAvLyBVcGRhdGUgb3ZlcmhhbmcgZGVwdGggJiBwaXRjaCBhbmdsZSAoY2FzdHMgcmVhbCBzaGFkb3dzISlcbiAgICBvdmVyaGFuZ1NvdXRoTWVzaC5zY2FsZS56ID0gZGVzaWduLm92ZXJoYW5nRGVwdGg7XG4gICAgb3ZlcmhhbmdTb3V0aE1lc2gucG9zaXRpb24ueiA9IGRlc2lnbi5vdmVyaGFuZ0RlcHRoICogMC41O1xuICAgIG92ZXJoYW5nU291dGhQaXZvdC5yb3RhdGlvbi54ID0gKGRlc2lnbi5vdmVyaGFuZ0FuZ2xlICogTWF0aC5QSSkgLyAxODA7XG5cbiAgICBvdmVyaGFuZ1dlc3RNZXNoLnNjYWxlLnggPSBkZXNpZ24ub3ZlcmhhbmdEZXB0aDtcbiAgICBvdmVyaGFuZ1dlc3RNZXNoLnBvc2l0aW9uLnggPSAtZGVzaWduLm92ZXJoYW5nRGVwdGggKiAwLjU7XG4gICAgb3ZlcmhhbmdXZXN0UGl2b3Qucm90YXRpb24ueiA9IChkZXNpZ24ub3ZlcmhhbmdBbmdsZSAqIE1hdGguUEkpIC8gMTgwO1xuXG4gICAgLy8gVXBkYXRlIGxvdXZlciBzbGF0cyBhbmdsZSAoMCA9IGNsb3NlZCB2ZXJ0aWNhbCwgMSA9IG9wZW4gaG9yaXpvbnRhbClcbiAgICBjb25zdCBzbGF0QW5nbGUgPSAoMSAtIGRlc2lnbi5sb3V2ZXJPcGVubmVzcykgKiAoTWF0aC5QSSAqIDAuNDQpO1xuICAgIGZvciAoY29uc3Qgc2xhdCBvZiBlYXN0TG91dmVycykge1xuICAgICAgc2xhdC5yb3RhdGlvbi56ID0gc2xhdEFuZ2xlO1xuICAgIH1cbiAgICBmb3IgKGNvbnN0IHNsYXQgb2Ygbm9ydGhMb3V2ZXJzKSB7XG4gICAgICBzbGF0LnJvdGF0aW9uLnggPSBzbGF0QW5nbGU7XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIHZpc3VhbCBpbnN1bGF0aW9uIHRoaWNrbmVzcyBvbiBjdXRhd2F5IGVkZ2VzXG4gICAgY29uc3QgaW5zQ2ZnID0gSU5TVUxBVElPTl9USUVSU1tkZXNpZ24uaW5zdWxhdGlvblRpZXJdID8/IElOU1VMQVRJT05fVElFUlNbMF07XG4gICAgY29uc3QgdGhpY2tTY2FsZSA9IGluc0NmZy50aGlja25lc3NWaXN1YWwgLyAwLjE2O1xuICAgIGluc3VsYXRpb25DdXRTb3V0aC5zY2FsZS54ID0gdGhpY2tTY2FsZTtcbiAgICBpbnN1bGF0aW9uQ3V0RWFzdC5zY2FsZS56ID0gdGhpY2tTY2FsZTtcbiAgICByb29mSW5zTGF5ZXIuc2NhbGUueSA9IHRoaWNrU2NhbGU7XG4gICAgcm9vZkluc0xheWVyLnBvc2l0aW9uLnkgPSAzLjM1IC0gKHRoaWNrU2NhbGUgLSAxKSAqIDAuMDU7XG5cbiAgICAvLyBVcGRhdGUgUENNIHRoZXJtYWwgbWFzcyBjb3JlIHZpc2liaWxpdHkgJiBjaGFyZ2UgZ2xvd1xuICAgIHBjbVNsYWJHcm91cC52aXNpYmxlID0gZGVzaWduLnBjbUVuYWJsZWQ7XG4gICAgaWYgKGRlc2lnbi5wY21FbmFibGVkKSB7XG4gICAgICBwY21NYXQuZW1pc3NpdmVJbnRlbnNpdHkgPSAwLjI1ICsgc3RhdGUucGNtQ2hhcmdlICogMC44NTtcbiAgICAgIHBjbU1hdC5jb2xvci5zZXRIU0woMC41NCAtIHN0YXRlLnBjbUNoYXJnZSAqIDAuMTQsIDAuODUsIDAuNTQpO1xuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBzdW4gb3JiIHBvc2l0aW9uIGFsb25nIGFyY1xuICAgIGNvbnN0IFtzeCwgc3ksIHN6XSA9IHN0YXRlLnN1bkRpcjtcbiAgICBzdW5PcmIucG9zaXRpb24uc2V0KHN4ICogc3VuQXJjUmFkaXVzLCBNYXRoLm1heCgtMS4yLCBzeSAqIHN1bkFyY1JhZGl1cyksIHN6ICogc3VuQXJjUmFkaXVzKTtcbiAgICBzdW5PcmIudmlzaWJsZSA9IHN0YXRlLnN1bkVsZXZhdGlvbkRlZyA+IC00O1xuXG4gICAgLy8gVXBkYXRlIGJsdWVwcmludCBncmlkIHNoYWRlclxuICAgIGJsdWVwcmludE1hdC51bmlmb3Jtcy51VGltZS52YWx1ZSA9IGVsYXBzZWQ7XG4gICAgYmx1ZXByaW50TWF0LnVuaWZvcm1zLnVUaGVybWFsQmxlbmQudmFsdWUgPSB0aGVybWFsQmxlbmQ7XG5cbiAgICAvLyBVcGRhdGUgcGVyLXN1cmZhY2UgdGhlcm1hbCBJUiBzaGFkZXIgdW5pZm9ybXMgKHplcm8gcmVjb21waWxlcyEpXG4gICAgY29uc3QgdGVtcE1hcDogUmVjb3JkPGtleW9mIHR5cGVvZiB0aGVybWFsTWF0cywgbnVtYmVyPiA9IHtcbiAgICAgIHJvb2Y6IHN0YXRlLnN1cmZhY2VzLnJvb2YsXG4gICAgICB3YWxsU291dGg6IHN0YXRlLnN1cmZhY2VzLndhbGxTb3V0aCxcbiAgICAgIHdhbGxXZXN0OiBzdGF0ZS5zdXJmYWNlcy53YWxsV2VzdCxcbiAgICAgIHdhbGxFYXN0OiBzdGF0ZS5zdXJmYWNlcy53YWxsRWFzdCxcbiAgICAgIHdhbGxOb3J0aDogc3RhdGUuc3VyZmFjZXMud2FsbE5vcnRoLFxuICAgICAgZmxvb3I6IHN0YXRlLnN1cmZhY2VzLmZsb29yLFxuICAgICAgd2luZG93U291dGg6IHN0YXRlLnN1cmZhY2VzLndpbmRvd1NvdXRoLFxuICAgICAgd2luZG93V2VzdDogc3RhdGUuc3VyZmFjZXMud2luZG93V2VzdCxcbiAgICB9O1xuXG4gICAgZm9yIChjb25zdCBba2V5LCBlbnRyeV0gb2YgYWxsVGhlcm1hbEVudHJpZXMpIHtcbiAgICAgIGVudHJ5LnVuaWZvcm1zLnVUaGVybWFsQmxlbmQudmFsdWUgPSB0aGVybWFsQmxlbmQ7XG4gICAgICBlbnRyeS51bmlmb3Jtcy51U3VyZmFjZVRlbXAudmFsdWUgPSB0ZW1wTWFwW2tleV07XG4gICAgICBlbnRyeS51bmlmb3Jtcy51VGltZS52YWx1ZSA9IGVsYXBzZWQ7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGdldFdvcmxkUG9pbnQgPSAobG9jYWxQb3M6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXSwgdGFyZ2V0OiBUSFJFRS5WZWN0b3IzKSA9PiB7XG4gICAgdGFyZ2V0LnNldChsb2NhbFBvc1swXSwgbG9jYWxQb3NbMV0sIGxvY2FsUG9zWzJdKTtcbiAgICBob3VzZUdyb3VwLnVwZGF0ZVdvcmxkTWF0cml4KHRydWUsIGZhbHNlKTtcbiAgICByZXR1cm4gdGFyZ2V0LmFwcGx5TWF0cml4NChob3VzZUdyb3VwLm1hdHJpeFdvcmxkKTtcbiAgfTtcblxuICByZXR1cm4ge1xuICAgIHJvb3QsXG4gICAgaG91c2VHcm91cCxcbiAgICBzdW5PcmIsXG4gICAgc3VuQXJjTGluZSxcbiAgICB1cGRhdGVGcm9tU3RhdGUsXG4gICAgZ2V0V29ybGRQb2ludCxcbiAgfTtcbn1cbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVGhlcm1hbFVuaWZvcm1zIHtcbiAgdVRoZXJtYWxCbGVuZDogeyB2YWx1ZTogbnVtYmVyIH07XG4gIHVTdXJmYWNlVGVtcDogeyB2YWx1ZTogbnVtYmVyIH07XG4gIHVUaW1lOiB7IHZhbHVlOiBudW1iZXIgfTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBUaGVybWFsTWF0ZXJpYWxFbnRyeSB7XG4gIG1hdGVyaWFsOiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgdW5pZm9ybXM6IFRoZXJtYWxVbmlmb3Jtcztcbn1cblxuLyoqXG4gKiBFbmhhbmNlcyBhIE1lc2hTdGFuZGFyZE1hdGVyaWFsIHdpdGggYSB1bmlmb3JtLWRyaXZlbiBJbmZyYXJlZCBUaGVybWFsLUhlYXRtYXBcbiAqIG92ZXJsYXkgKGlyb25ib3cvRkxJUiByYW1wICsgc3VidGxlIGlzb3RoZXJtIGNvbnRvdXJzKSB0aGF0IGJsZW5kcyBzbW9vdGhseVxuICogd2l0aCB6ZXJvIHJ1bnRpbWUgc2hhZGVyIHJlY29tcGlsZXMuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVUaGVybWFsU3RhbmRhcmRNYXRlcmlhbChcbiAgcGFyYW1zOiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbFBhcmFtZXRlcnMsXG4gIGluaXRpYWxUZW1wID0gMjUuMFxuKTogVGhlcm1hbE1hdGVyaWFsRW50cnkge1xuICBjb25zdCBtYXRlcmlhbCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbChwYXJhbXMpO1xuICBjb25zdCB1bmlmb3JtczogVGhlcm1hbFVuaWZvcm1zID0ge1xuICAgIHVUaGVybWFsQmxlbmQ6IHsgdmFsdWU6IDAuMCB9LFxuICAgIHVTdXJmYWNlVGVtcDogeyB2YWx1ZTogaW5pdGlhbFRlbXAgfSxcbiAgICB1VGltZTogeyB2YWx1ZTogMC4wIH0sXG4gIH07XG5cbiAgbWF0ZXJpYWwuY3VzdG9tUHJvZ3JhbUNhY2hlS2V5ID0gKCkgPT4gJ3NvbGFyLXNoYWRlLXRoZXJtYWwtdjEnO1xuICBtYXRlcmlhbC5vbkJlZm9yZUNvbXBpbGUgPSAoc2hhZGVyKSA9PiB7XG4gICAgc2hhZGVyLnVuaWZvcm1zLnVUaGVybWFsQmxlbmQgPSB1bmlmb3Jtcy51VGhlcm1hbEJsZW5kO1xuICAgIHNoYWRlci51bmlmb3Jtcy51U3VyZmFjZVRlbXAgPSB1bmlmb3Jtcy51U3VyZmFjZVRlbXA7XG4gICAgc2hhZGVyLnVuaWZvcm1zLnVUaW1lID0gdW5pZm9ybXMudVRpbWU7XG5cbiAgICBzaGFkZXIudmVydGV4U2hhZGVyID0gc2hhZGVyLnZlcnRleFNoYWRlclxuICAgICAgLnJlcGxhY2UoXG4gICAgICAgICcjaW5jbHVkZSA8Y29tbW9uPicsXG4gICAgICAgIGAjaW5jbHVkZSA8Y29tbW9uPlxuICAgICAgICB2YXJ5aW5nIHZlYzMgdlRoZXJtYWxXb3JsZFBvcztgXG4gICAgICApXG4gICAgICAucmVwbGFjZShcbiAgICAgICAgJyNpbmNsdWRlIDx3b3JsZHBvc192ZXJ0ZXg+JyxcbiAgICAgICAgYCNpbmNsdWRlIDx3b3JsZHBvc192ZXJ0ZXg+XG4gICAgICAgIHZUaGVybWFsV29ybGRQb3MgPSAobW9kZWxNYXRyaXggKiB2ZWM0KHRyYW5zZm9ybWVkLCAxLjApKS54eXo7YFxuICAgICAgKTtcblxuICAgIHNoYWRlci5mcmFnbWVudFNoYWRlciA9IHNoYWRlci5mcmFnbWVudFNoYWRlclxuICAgICAgLnJlcGxhY2UoXG4gICAgICAgICcjaW5jbHVkZSA8Y29tbW9uPicsXG4gICAgICAgIGAjaW5jbHVkZSA8Y29tbW9uPlxuICAgICAgICB1bmlmb3JtIGZsb2F0IHVUaGVybWFsQmxlbmQ7XG4gICAgICAgIHVuaWZvcm0gZmxvYXQgdVN1cmZhY2VUZW1wO1xuICAgICAgICB1bmlmb3JtIGZsb2F0IHVUaW1lO1xuICAgICAgICB2YXJ5aW5nIHZlYzMgdlRoZXJtYWxXb3JsZFBvcztcblxuICAgICAgICB2ZWMzIGlyb25ib3dSYW1wKGZsb2F0IHQpIHtcbiAgICAgICAgICAvLyB0IGluIFswLi4xXSBtYXBzIDE5XHUwMEIwQyAtPiA1Mlx1MDBCMENcbiAgICAgICAgICB2ZWMzIGMwID0gdmVjMygwLjA4LCAwLjE0LCAwLjU2KTsgLy8gMTlcdTAwQjBDIGRlZXAgaW5kaWdvLWJsdWVcbiAgICAgICAgICB2ZWMzIGMxID0gdmVjMygwLjAyLCAwLjU2LCAwLjg2KTsgLy8gMjRcdTAwQjBDIGNvb2wgY3lhblxuICAgICAgICAgIHZlYzMgYzIgPSB2ZWMzKDAuMTAsIDAuODUsIDAuNjQpOyAvLyAyOFx1MDBCMEMgY29tZm9ydCB0ZWFsXG4gICAgICAgICAgdmVjMyBjMyA9IHZlYzMoMC45OCwgMC44MiwgMC4xNik7IC8vIDM1XHUwMEIwQyB3YXJtIHllbGxvd1xuICAgICAgICAgIHZlYzMgYzQgPSB2ZWMzKDAuOTgsIDAuMzAsIDAuMTIpOyAvLyA0M1x1MDBCMEMgaG90IG9yYW5nZS1yZWRcbiAgICAgICAgICB2ZWMzIGM1ID0gdmVjMygxLjAwLCAwLjEwLCAwLjU4KTsgLy8gNTJcdTAwQjBDKyBtYWdlbnRhIGhvdFxuICAgICAgICAgIGlmICh0IDwgMC4yMCkgcmV0dXJuIG1peChjMCwgYzEsIHQgLyAwLjIwKTtcbiAgICAgICAgICBpZiAodCA8IDAuNDApIHJldHVybiBtaXgoYzEsIGMyLCAodCAtIDAuMjApIC8gMC4yMCk7XG4gICAgICAgICAgaWYgKHQgPCAwLjY1KSByZXR1cm4gbWl4KGMyLCBjMywgKHQgLSAwLjQwKSAvIDAuMjUpO1xuICAgICAgICAgIGlmICh0IDwgMC44NSkgcmV0dXJuIG1peChjMywgYzQsICh0IC0gMC42NSkgLyAwLjIwKTtcbiAgICAgICAgICByZXR1cm4gbWl4KGM0LCBjNSwgY2xhbXAoKHQgLSAwLjg1KSAvIDAuMTUsIDAuMCwgMS4wKSk7XG4gICAgICAgIH1gXG4gICAgICApXG4gICAgICAucmVwbGFjZShcbiAgICAgICAgJyNpbmNsdWRlIDxkaXRoZXJpbmdfZnJhZ21lbnQ+JyxcbiAgICAgICAgYGlmICh1VGhlcm1hbEJsZW5kID4gMC4wMDEpIHtcbiAgICAgICAgICAvLyBTdWJ0bGUgc3BhdGlhbCBncmFkaWVudCBzbyBzdXJmYWNlcyBmZWVsIGxpa2UgbGl2ZSBJUiBpbWFnZXJ5XG4gICAgICAgICAgZmxvYXQgc3BhdGlhbFZhciA9IHNpbih2VGhlcm1hbFdvcmxkUG9zLnggKiAwLjY1ICsgdlRoZXJtYWxXb3JsZFBvcy56ICogMC41NSkgKiAwLjhcbiAgICAgICAgICAgICAgICAgICAgICAgICAgICsgKHZUaGVybWFsV29ybGRQb3MueSAqIDAuMzUpO1xuICAgICAgICAgIGZsb2F0IGxvY2FsVGVtcCA9IHVTdXJmYWNlVGVtcCArIHNwYXRpYWxWYXI7XG4gICAgICAgICAgZmxvYXQgbm9ybVQgPSBjbGFtcCgobG9jYWxUZW1wIC0gMTkuMCkgLyAzMy4wLCAwLjAsIDEuMCk7XG4gICAgICAgICAgdmVjMyBpckNvbCA9IGlyb25ib3dSYW1wKG5vcm1UKTtcbiAgICAgICAgICAvLyBDcmlzcCBpc290aGVybSBjb250b3VyIGJhbmRzIGV2ZXJ5IDRcdTAwQjBDXG4gICAgICAgICAgZmxvYXQgaXNvID0gYWJzKGZyYWN0KGxvY2FsVGVtcCAqIDAuMjUpIC0gMC41KTtcbiAgICAgICAgICBmbG9hdCBsaW5lID0gMS4wIC0gc21vb3Roc3RlcCgwLjAyLCAwLjA3LCBpc28pO1xuICAgICAgICAgIGlyQ29sID0gbWl4KGlyQ29sLCB2ZWMzKDEuMCwgMS4wLCAxLjApLCBsaW5lICogMC4xNik7XG4gICAgICAgICAgLy8gUHJlc2VydmUgc3VidGxlIGRpcmVjdGlvbmFsIHNoYWRpbmcgZGVwdGggaW4gdGhlcm1hbCB2aWV3XG4gICAgICAgICAgZmxvYXQgbHVtID0gZG90KGdsX0ZyYWdDb2xvci5yZ2IsIHZlYzMoMC4yOTksIDAuNTg3LCAwLjExNCkpO1xuICAgICAgICAgIGlyQ29sICo9ICgwLjc2ICsgMC4zMiAqIGNsYW1wKGx1bSwgMC4wLCAxLjApKTtcbiAgICAgICAgICBnbF9GcmFnQ29sb3IucmdiID0gbWl4KGdsX0ZyYWdDb2xvci5yZ2IsIGlyQ29sLCB1VGhlcm1hbEJsZW5kKTtcbiAgICAgICAgfVxuICAgICAgICAjaW5jbHVkZSA8ZGl0aGVyaW5nX2ZyYWdtZW50PmBcbiAgICAgICk7XG4gIH07XG5cbiAgcmV0dXJuIHsgbWF0ZXJpYWwsIHVuaWZvcm1zIH07XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuaW1wb3J0IHR5cGUgeyBEZXNpZ25QYXJhbXMsIFNpbVN0YXRlIH0gZnJvbSAnLi90eXBlcyc7XG5cbmludGVyZmFjZSBBcnJvd1VuaXQge1xuICBncm91cDogVEhSRUUuR3JvdXA7XG4gIHNoYWZ0OiBUSFJFRS5NZXNoO1xuICBoZWFkOiBUSFJFRS5NZXNoO1xuICBwaGFzZTogbnVtYmVyO1xuICBsYW5lOiBudW1iZXI7XG59XG5cbi8qKlxuICogQW5pbWF0ZWQgM0QgSGVhdC1GbG93IEFycm93cyB2aXN1YWxpemluZzpcbiAqICAtIFNvbGFyIFJhZGlhdGlvbiAoZ29sZGVuLW9yYW5nZSBhcnJvd3MgZnJvbSBzdW4gb250byByb29mICYgd2luZG93cylcbiAqICAtIENvbmR1Y3Rpb24gKGNyaW1zb24gYXJyb3dzIHBlbmV0cmF0aW5nIHJvb2YgJiBleHRlcmlvciB3YWxscyBpbndhcmQpXG4gKiAgLSBDb252ZWN0aW9uIChjdXJ2ZWQgYWlyZmxvdyBhcnJvd3Mgc3dlZXBpbmcgdGhyb3VnaCBjcm9zcy12ZW50aWxhdGlvbiBsb3V2ZXJzKVxuICovXG5leHBvcnQgY2xhc3MgSGVhdEZsb3dWaXN1YWxpemVyIHtcbiAgcHVibGljIHJlYWRvbmx5IHdvcmxkR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IGhvdXNlTG9jYWxHcm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuXG4gIHByaXZhdGUgcmFkQXJyb3dzOiBBcnJvd1VuaXRbXSA9IFtdO1xuICBwcml2YXRlIGNvbmRBcnJvd3M6IEFycm93VW5pdFtdID0gW107XG4gIHByaXZhdGUgY29udkFycm93czogQXJyb3dVbml0W10gPSBbXTtcblxuICBwcml2YXRlIHJhZE1hdDogVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7XG4gIHByaXZhdGUgY29uZE1hdDogVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7XG4gIHByaXZhdGUgY29udk1hdDogVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7XG5cbiAgcHJpdmF0ZSB0bXBTdGFydCA9IG5ldyBUSFJFRS5WZWN0b3IzKCk7XG4gIHByaXZhdGUgdG1wRW5kID0gbmV3IFRIUkVFLlZlY3RvcjMoKTtcbiAgcHJpdmF0ZSB0bXBEaXIgPSBuZXcgVEhSRUUuVmVjdG9yMygpO1xuICBwcml2YXRlIHVwVmVjID0gbmV3IFRIUkVFLlZlY3RvcjMoMCwgMSwgMCk7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5yYWRNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6ICcjZmZkMjNmJyxcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMC45LFxuICAgICAgdG9uZU1hcHBlZDogZmFsc2UsXG4gICAgfSk7XG4gICAgdGhpcy5jb25kTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAnI2ZmM2I1YycsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IDAuOSxcbiAgICAgIHRvbmVNYXBwZWQ6IGZhbHNlLFxuICAgIH0pO1xuICAgIHRoaXMuY29udk1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogJyMzOGYwYjgnLFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAwLjksXG4gICAgICB0b25lTWFwcGVkOiBmYWxzZSxcbiAgICB9KTtcblxuICAgIGNvbnN0IHNoYWZ0R2VvID0gbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4wNjUsIDAuMDY1LCAwLjkyLCA4KTtcbiAgICBjb25zdCBoZWFkR2VvID0gbmV3IFRIUkVFLkNvbmVHZW9tZXRyeSgwLjE3NSwgMC40MiwgMTApO1xuXG4gICAgY29uc3QgbWFrZUFycm93ID0gKG1hdDogVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwsIGxhbmU6IG51bWJlciwgcGhhc2U6IG51bWJlcik6IEFycm93VW5pdCA9PiB7XG4gICAgICBjb25zdCBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgICAgY29uc3Qgc2hhZnQgPSBuZXcgVEhSRUUuTWVzaChzaGFmdEdlbywgbWF0KTtcbiAgICAgIHNoYWZ0LnBvc2l0aW9uLnkgPSAtMC4yMjtcbiAgICAgIGNvbnN0IGhlYWQgPSBuZXcgVEhSRUUuTWVzaChoZWFkR2VvLCBtYXQpO1xuICAgICAgaGVhZC5wb3NpdGlvbi55ID0gMC40MjtcbiAgICAgIGdyb3VwLmFkZChzaGFmdCwgaGVhZCk7XG4gICAgICByZXR1cm4geyBncm91cCwgc2hhZnQsIGhlYWQsIGxhbmUsIHBoYXNlIH07XG4gICAgfTtcblxuICAgIC8vIDggU29sYXIgUmFkaWF0aW9uIGFycm93cyAoaW4gd29ybGQgc3BhY2UgY29taW5nIGZyb20gc3VuIGRpcmVjdGlvbilcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDg7IGkrKykge1xuICAgICAgY29uc3QgYSA9IG1ha2VBcnJvdyh0aGlzLnJhZE1hdCwgaSwgKGkgKiAwLjI3KSAlIDEpO1xuICAgICAgdGhpcy53b3JsZEdyb3VwLmFkZChhLmdyb3VwKTtcbiAgICAgIHRoaXMucmFkQXJyb3dzLnB1c2goYSk7XG4gICAgfVxuXG4gICAgLy8gOCBDb25kdWN0aW9uIGFycm93cyAoaW4gaG91c2UtbG9jYWwgc3BhY2UgcGVuZXRyYXRpbmcgcm9vZiAmIHdhbGxzIGRvd253YXJkL2lud2FyZClcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDg7IGkrKykge1xuICAgICAgY29uc3QgYSA9IG1ha2VBcnJvdyh0aGlzLmNvbmRNYXQsIGksIChpICogMC4zMSkgJSAxKTtcbiAgICAgIHRoaXMuaG91c2VMb2NhbEdyb3VwLmFkZChhLmdyb3VwKTtcbiAgICAgIHRoaXMuY29uZEFycm93cy5wdXNoKGEpO1xuICAgIH1cblxuICAgIC8vIDkgQ29udmVjdGlvbiBhaXJmbG93IGFycm93cyAoaW4gaG91c2UtbG9jYWwgc3BhY2UgZW50ZXJpbmcgRWFzdCBsb3V2ZXJzIC0+IGNyb3NzaW5nIGludGVyaW9yIC0+IGV4aXRpbmcgTm9ydGggY2xlcmVzdG9yeSlcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDk7IGkrKykge1xuICAgICAgY29uc3QgYSA9IG1ha2VBcnJvdyh0aGlzLmNvbnZNYXQsIGksIChpICogMC4zMykgJSAxKTtcbiAgICAgIHRoaXMuaG91c2VMb2NhbEdyb3VwLmFkZChhLmdyb3VwKTtcbiAgICAgIHRoaXMuY29udkFycm93cy5wdXNoKGEpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgb3JpZW50QXJyb3coZ3JvdXA6IFRIUkVFLkdyb3VwLCBwb3M6IFRIUkVFLlZlY3RvcjMsIGRpcjogVEhSRUUuVmVjdG9yMywgc2NhbGU6IG51bWJlcikge1xuICAgIGdyb3VwLnBvc2l0aW9uLmNvcHkocG9zKTtcbiAgICB0aGlzLnRtcERpci5jb3B5KGRpcikubm9ybWFsaXplKCk7XG4gICAgZ3JvdXAucXVhdGVybmlvbi5zZXRGcm9tVW5pdFZlY3RvcnModGhpcy51cFZlYywgdGhpcy50bXBEaXIpO1xuICAgIGdyb3VwLnNjYWxlLnNldFNjYWxhcihzY2FsZSk7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlKHN0YXRlOiBTaW1TdGF0ZSwgZGVzaWduOiBEZXNpZ25QYXJhbXMsIGR0OiBudW1iZXIsIHRoZXJtYWxCbGVuZDogbnVtYmVyKSB7XG4gICAgY29uc3QgYm9vc3QgPSAxICsgdGhlcm1hbEJsZW5kICogMC4xODtcblxuICAgIC8vIDEuIFNPTEFSIFJBRElBVElPTiBBUlJPV1MgKFdvcmxkIHNwYWNlLCBzdHJlYW1pbmcgZnJvbSBzdW4gb250byByb29mICYgd2luZG93cylcbiAgICBjb25zdCBzb2xhclN0cmVuZ3RoID0gTWF0aC5taW4oMSwgc3RhdGUuc29sYXJJcnJhZGlhbmNlIC8gODUwKTtcbiAgICBjb25zdCBzaG93UmFkID0gc3RhdGUuc3VuRWxldmF0aW9uRGVnID4gNCAmJiBzb2xhclN0cmVuZ3RoID4gMC4wNTtcbiAgICBjb25zdCByYWRTcGVlZCA9IDAuNDUgKyBzb2xhclN0cmVuZ3RoICogMC45O1xuICAgIGNvbnN0IHJhZFNjYWxlID0gKDAuNTUgKyBzb2xhclN0cmVuZ3RoICogMC42NSkgKiBib29zdDtcbiAgICBjb25zdCBbc3gsIHN5LCBzel0gPSBzdGF0ZS5zdW5EaXI7XG4gICAgY29uc3Qgc3VuVmVjID0gbmV3IFRIUkVFLlZlY3RvcjMoc3gsIE1hdGgubWF4KDAuMTgsIHN5KSwgc3opLm5vcm1hbGl6ZSgpO1xuICAgIGNvbnN0IGRvd25EaXIgPSBzdW5WZWMuY2xvbmUoKS5uZWdhdGUoKTtcblxuICAgIC8vIFRhcmdldHMgc3ByZWFkIGFjcm9zcyByb29mIGFuZCBzdW5saXQgYXJlYVxuICAgIGNvbnN0IHJhZFRhcmdldHM6IEFycmF5PFtudW1iZXIsIG51bWJlciwgbnVtYmVyXT4gPSBbXG4gICAgICBbLTIuNCwgMy42LCAtMS4yXSxcbiAgICAgIFswLjAsIDMuNiwgLTAuNF0sXG4gICAgICBbMi4yLCAzLjYsIC0xLjBdLFxuICAgICAgWy0xLjUsIDMuNiwgMS40XSxcbiAgICAgIFsxLjIsIDMuNiwgMS4zXSxcbiAgICAgIFstMi4wLCAxLjksIDIuOF0sXG4gICAgICBbMC40LCAxLjksIDIuOF0sXG4gICAgICBbLTMuOCwgMS45LCAwLjJdLFxuICAgIF07XG5cbiAgICB0aGlzLnJhZE1hdC5vcGFjaXR5ID0gMC4zNSArIHNvbGFyU3RyZW5ndGggKiAwLjU1O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGhpcy5yYWRBcnJvd3MubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IGFycm93ID0gdGhpcy5yYWRBcnJvd3NbaV07XG4gICAgICBhcnJvdy5ncm91cC52aXNpYmxlID0gc2hvd1JhZDtcbiAgICAgIGlmICghc2hvd1JhZCkgY29udGludWU7XG4gICAgICBhcnJvdy5waGFzZSA9IChhcnJvdy5waGFzZSArIGR0ICogcmFkU3BlZWQpICUgMTtcbiAgICAgIGNvbnN0IFt0eCwgdHksIHR6XSA9IHJhZFRhcmdldHNbaV07XG4gICAgICB0aGlzLnRtcEVuZC5zZXQodHgsIHR5LCB0eik7XG4gICAgICB0aGlzLnRtcFN0YXJ0LmNvcHkodGhpcy50bXBFbmQpLmFkZFNjYWxlZFZlY3RvcihzdW5WZWMsIDQuNCk7XG4gICAgICBjb25zdCBwb3MgPSB0aGlzLnRtcFN0YXJ0LmxlcnAodGhpcy50bXBFbmQsIGFycm93LnBoYXNlKTtcbiAgICAgIC8vIFNjYWxlIGRvd24gd2luZG93IHJheXMgd2hlbiB3ZWxsIHNoYWRlZFxuICAgICAgY29uc3QgaXNXaW5SYXkgPSBpID49IDU7XG4gICAgICBjb25zdCB3aW5NdWx0ID0gaXNXaW5SYXkgPyBNYXRoLm1heCgwLjI1LCAxIC0gc3RhdGUuZmxvd3Mud2luZG93U2hhZGVGYWN0b3IgKiAwLjc1KSA6IDEuMDtcbiAgICAgIHRoaXMub3JpZW50QXJyb3coYXJyb3cuZ3JvdXAsIHBvcywgZG93bkRpciwgcmFkU2NhbGUgKiB3aW5NdWx0KTtcbiAgICB9XG5cbiAgICAvLyAyLiBDT05EVUNUSU9OIEFSUk9XUyAoSG91c2UtbG9jYWwsIHBlbmV0cmF0aW5nIHJvb2YgJiBleHRlcmlvciB3YWxscylcbiAgICBjb25zdCBjb25kTm9ybSA9IE1hdGgubWluKDEsIE1hdGguYWJzKHN0YXRlLmZsb3dzLmNvbmR1Y3Rpb25XKSAvIDI2MDApO1xuICAgIGNvbnN0IHNob3dDb25kID0gY29uZE5vcm0gPiAwLjA2O1xuICAgIGNvbnN0IGNvbmRJbndhcmQgPSBzdGF0ZS5mbG93cy5jb25kdWN0aW9uVyA+PSAwO1xuICAgIGNvbnN0IGNvbmRTcGVlZCA9IDAuMzUgKyBjb25kTm9ybSAqIDAuODU7XG4gICAgY29uc3QgY29uZFNjYWxlID0gKDAuNDggKyBjb25kTm9ybSAqIDAuNzIpICogYm9vc3Q7XG4gICAgdGhpcy5jb25kTWF0LmNvbG9yLnNldChjb25kSW53YXJkID8gJyNmZjQ3NTcnIDogJyM0MmNlZjUnKTtcbiAgICB0aGlzLmNvbmRNYXQub3BhY2l0eSA9IDAuMjggKyBjb25kTm9ybSAqIDAuNjU7XG5cbiAgICBjb25zdCBjb25kUGF0aHM6IEFycmF5PFtbbnVtYmVyLCBudW1iZXIsIG51bWJlcl0sIFtudW1iZXIsIG51bWJlciwgbnVtYmVyXV0+ID0gW1xuICAgICAgLy8gUm9vZiBjb25kdWN0aW9uICg0IHBvaW50cylcbiAgICAgIFtbLTIuMiwgMy44LCAtMS4yXSwgWy0yLjIsIDIuNCwgLTEuMl1dLFxuICAgICAgW1swLjIsIDMuOCwgLTAuNl0sIFswLjIsIDIuNCwgLTAuNl1dLFxuICAgICAgW1syLjIsIDMuOCwgLTEuMl0sIFsyLjIsIDIuNCwgLTEuMl1dLFxuICAgICAgW1stMC44LCAzLjgsIDEuMl0sIFstMC44LCAyLjQsIDEuMl1dLFxuICAgICAgLy8gV2VzdCAmIFNvdXRoIHdhbGwgY29uZHVjdGlvbiAoNCBwb2ludHMpXG4gICAgICBbWy00LjUsIDIuMSwgLTEuMl0sIFstMy4yLCAyLjEsIC0xLjJdXSxcbiAgICAgIFtbLTQuNSwgMS42LCAxLjNdLCBbLTMuMiwgMS42LCAxLjNdXSxcbiAgICAgIFtbLTIuMiwgMS40LCAzLjVdLCBbLTIuMiwgMS40LCAyLjJdXSxcbiAgICAgIFtbMC4yLCAxLjUsIC0zLjVdLCBbMC4yLCAxLjUsIC0yLjJdXSxcbiAgICBdO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLmNvbmRBcnJvd3MubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IGFycm93ID0gdGhpcy5jb25kQXJyb3dzW2ldO1xuICAgICAgYXJyb3cuZ3JvdXAudmlzaWJsZSA9IHNob3dDb25kO1xuICAgICAgaWYgKCFzaG93Q29uZCkgY29udGludWU7XG4gICAgICBhcnJvdy5waGFzZSA9IChhcnJvdy5waGFzZSArIGR0ICogY29uZFNwZWVkKSAlIDE7XG4gICAgICBjb25zdCBbcDAsIHAxXSA9IGNvbmRQYXRoc1tpXTtcbiAgICAgIGlmIChjb25kSW53YXJkKSB7XG4gICAgICAgIHRoaXMudG1wU3RhcnQuc2V0KHAwWzBdLCBwMFsxXSwgcDBbMl0pO1xuICAgICAgICB0aGlzLnRtcEVuZC5zZXQocDFbMF0sIHAxWzFdLCBwMVsyXSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnRtcFN0YXJ0LnNldChwMVswXSwgcDFbMV0sIHAxWzJdKTtcbiAgICAgICAgdGhpcy50bXBFbmQuc2V0KHAwWzBdLCBwMFsxXSwgcDBbMl0pO1xuICAgICAgfVxuICAgICAgdGhpcy50bXBEaXIuc3ViVmVjdG9ycyh0aGlzLnRtcEVuZCwgdGhpcy50bXBTdGFydCk7XG4gICAgICBjb25zdCBwb3MgPSB0aGlzLnRtcFN0YXJ0LmNsb25lKCkubGVycCh0aGlzLnRtcEVuZCwgYXJyb3cucGhhc2UpO1xuICAgICAgdGhpcy5vcmllbnRBcnJvdyhhcnJvdy5ncm91cCwgcG9zLCB0aGlzLnRtcERpciwgY29uZFNjYWxlKTtcbiAgICB9XG5cbiAgICAvLyAzLiBDT05WRUNUSU9OIENST1NTLVZFTlRJTEFUSU9OIEFSUk9XUyAoSG91c2UtbG9jYWwsIEVhc3QgbG91dmVycyAtPiBJbnRlcmlvciAtPiBOb3J0aCBjbGVyZXN0b3J5KVxuICAgIGNvbnN0IHNob3dDb252ID0gZGVzaWduLmxvdXZlck9wZW5uZXNzID4gMC4wNTtcbiAgICBjb25zdCBjb252U3RyZW5ndGggPSBkZXNpZ24ubG91dmVyT3Blbm5lc3MgKiBNYXRoLm1pbigxLCBzdGF0ZS53aW5kU3BlZWQgLyA0LjIpO1xuICAgIGNvbnN0IGlzQ29vbGluZ0JyZWV6ZSA9IHN0YXRlLm91dGRvb3JUZW1wIDw9IHN0YXRlLmluZG9vclRlbXAgKyAwLjM7XG4gICAgY29uc3QgY29udlNwZWVkID0gMC40ICsgY29udlN0cmVuZ3RoICogMC45NTtcbiAgICBjb25zdCBjb252U2NhbGUgPSAoMC41ICsgY29udlN0cmVuZ3RoICogMC42NSkgKiBib29zdDtcblxuICAgIC8vIENvb2wgbWludC1jeWFuIHdoZW4gZmx1c2hpbmcgaGVhdCBvdXQ7IGhvdCBhbWJlci1vcmFuZ2Ugd2hlbiBob3Qgb3V0ZG9vciBhaXIgaW5maWx0cmF0ZXMhXG4gICAgdGhpcy5jb252TWF0LmNvbG9yLnNldChpc0Nvb2xpbmdCcmVlemUgPyAnIzM4ZThiMCcgOiAnI2ZmOGMyZScpO1xuICAgIHRoaXMuY29udk1hdC5vcGFjaXR5ID0gMC4zNSArIGNvbnZTdHJlbmd0aCAqIDAuNTU7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRoaXMuY29udkFycm93cy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgYXJyb3cgPSB0aGlzLmNvbnZBcnJvd3NbaV07XG4gICAgICBhcnJvdy5ncm91cC52aXNpYmxlID0gc2hvd0NvbnY7XG4gICAgICBpZiAoIXNob3dDb252KSBjb250aW51ZTtcbiAgICAgIGFycm93LnBoYXNlID0gKGFycm93LnBoYXNlICsgZHQgKiBjb252U3BlZWQpICUgMTtcbiAgICAgIGNvbnN0IGxhbmUgPSBpICUgMzsgLy8gMyBwYXJhbGxlbCBhaXJmbG93IHN0cmVhbXMgYWNyb3NzIHRoZSByb29tXG4gICAgICBjb25zdCB1ID0gYXJyb3cucGhhc2U7XG5cbiAgICAgIC8vIFF1YWRyYXRpYyBCZXppZXIgY3VydmUgZnJvbSBFYXN0IGxvdXZlcnMgKCs0LjgsIDEuOSwgeikgLT4gQ2VudGVyICgwLCAxLjgsIHopIC0+IE5vcnRoIGhpZ2ggZXhoYXVzdCAoLTEuNSwgMi44LCAtMy41KVxuICAgICAgY29uc3QgelN0YXJ0ID0gLTIuMiArIGxhbmUgKiAwLjk7XG4gICAgICBjb25zdCB4RW5kID0gLTIuMiArIGxhbmUgKiAxLjg7XG5cbiAgICAgIGNvbnN0IHAweCA9IDQuOSwgcDB5ID0gMS44NSArIChsYW5lIC0gMSkgKiAwLjI1LCBwMHogPSB6U3RhcnQ7XG4gICAgICBjb25zdCBwMXggPSAwLjgsIHAxeSA9IDEuNjUgKyAobGFuZSAtIDEpICogMC4xNSwgcDF6ID0gMC40IC0gbGFuZSAqIDAuNDtcbiAgICAgIGNvbnN0IHAyeCA9IHhFbmQsIHAyeSA9IDIuODUsIHAyeiA9IC0zLjc7XG5cbiAgICAgIGNvbnN0IG9tdCA9IDEgLSB1O1xuICAgICAgY29uc3QgcHggPSBvbXQgKiBvbXQgKiBwMHggKyAyICogb210ICogdSAqIHAxeCArIHUgKiB1ICogcDJ4O1xuICAgICAgY29uc3QgcHkgPSBvbXQgKiBvbXQgKiBwMHkgKyAyICogb210ICogdSAqIHAxeSArIHUgKiB1ICogcDJ5O1xuICAgICAgY29uc3QgcHogPSBvbXQgKiBvbXQgKiBwMHogKyAyICogb210ICogdSAqIHAxeiArIHUgKiB1ICogcDJ6O1xuXG4gICAgICAvLyBEZXJpdmF0aXZlIGZvciBzbW9vdGggdGFuZ2VudCBvcmllbnRhdGlvblxuICAgICAgY29uc3QgdHggPSAyICogb210ICogKHAxeCAtIHAweCkgKyAyICogdSAqIChwMnggLSBwMXgpO1xuICAgICAgY29uc3QgdHkgPSAyICogb210ICogKHAxeSAtIHAweSkgKyAyICogdSAqIChwMnkgLSBwMXkpO1xuICAgICAgY29uc3QgdHogPSAyICogb210ICogKHAxeiAtIHAweikgKyAyICogdSAqIChwMnogLSBwMXopO1xuXG4gICAgICB0aGlzLnRtcFN0YXJ0LnNldChweCwgcHksIHB6KTtcbiAgICAgIHRoaXMudG1wRGlyLnNldCh0eCwgdHksIHR6KTtcbiAgICAgIHRoaXMub3JpZW50QXJyb3coYXJyb3cuZ3JvdXAsIHRoaXMudG1wU3RhcnQsIHRoaXMudG1wRGlyLCBjb252U2NhbGUpO1xuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCAqIGFzIFRIUkVFIGZyb20gJ3RocmVlJztcbmltcG9ydCB0eXBlIHtcbiAgRGVzaWduUGFyYW1zLFxuICBHYW1lU2NyZWVuLFxuICBTaW1TdGF0ZSxcbiAgVGhlcm1hbFZpZXdNb2RlLFxufSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IElOU1VMQVRJT05fVElFUlMsIFBDTV9DT1NULCBST09GX1RJRVJTIH0gZnJvbSAnLi9waHlzaWNzJztcblxuZXhwb3J0IGludGVyZmFjZSBIdWRDYWxsYmFja3Mge1xuICBvblN0YXJ0OiAoKSA9PiB2b2lkO1xuICBvblJlc3RhcnQ6ICgpID0+IHZvaWQ7XG4gIG9uQ29udGludWVTYW5kYm94OiAoKSA9PiB2b2lkO1xuICBvbkN5Y2xlVGhlcm1hbDogKCkgPT4gdm9pZDtcbiAgb25DeWNsZVNwZWVkOiAoKSA9PiB2b2lkO1xuICBvblRvZ2dsZU11dGU6ICgpID0+IHZvaWQ7XG4gIG9uRGVzaWduQ2hhbmdlOiAocGFydGlhbDogUGFydGlhbDxEZXNpZ25QYXJhbXM+LCBpc1NsaWRlcjogYm9vbGVhbikgPT4gdm9pZDtcbiAgb25QdXJjaGFzZVJvb2Y6ICh0aWVySWQ6IG51bWJlcikgPT4gdm9pZDtcbiAgb25QdXJjaGFzZUluc3VsYXRpb246ICh0aWVySWQ6IG51bWJlcikgPT4gdm9pZDtcbiAgb25Ub2dnbGVQY206ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBCbHVlcHJpbnRIdWQge1xuICBwcml2YXRlIHRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICBwcml2YXRlIGJ0blN0YXJ0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGh1ZFJvb3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkJykhO1xuICBwcml2YXRlIHN1bW1hcnlPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktb3ZlcmxheScpITtcbiAgcHJpdmF0ZSBpclJldGljbGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaXItcmV0aWNsZScpITtcbiAgcHJpdmF0ZSBpckxlZ2VuZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdpci1sZWdlbmQnKSE7XG4gIHByaXZhdGUgYWxhcm1MYXllciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhbGFybS1sYXllcicpITtcbiAgcHJpdmF0ZSBjb250cm9sUGFuZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY29udHJvbC1wYW5lbCcpITtcblxuICBwcml2YXRlIGxibERheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsYmwtZGF5JykhO1xuICBwcml2YXRlIHZhbENsb2NrID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1jbG9jaycpITtcbiAgcHJpdmF0ZSB2YWxPdXRkb29yID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1vdXRkb29yJykhO1xuICBwcml2YXRlIHZhbEluZG9vciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtaW5kb29yJykhO1xuICBwcml2YXRlIHZhbEt3aCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwta3doJykhO1xuICBwcml2YXRlIHZhbEJ1ZGdldCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtYnVkZ2V0JykhO1xuICBwcml2YXRlIHZhbFNjb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1zY29yZScpITtcblxuICBwcml2YXRlIGJ0blRoZXJtYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXRoZXJtYWwnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5TcGVlZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3BlZWQnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5NdXRlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tdXRlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuVG9nZ2xlRHJhd2VyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi10b2dnbGUtZHJhd2VyJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgaGVhdHdhdmVCYW5uZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaGVhdHdhdmUtYmFubmVyJykhO1xuXG4gIHByaXZhdGUgdmFsU29sYXJXbTIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLXNvbGFyLXdtMicpITtcbiAgcHJpdmF0ZSB2YWxGbG93UmFkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1mbG93LXJhZCcpITtcbiAgcHJpdmF0ZSB2YWxGbG93Q29uZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtZmxvdy1jb25kJykhO1xuICBwcml2YXRlIHZhbEZsb3dDb252ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1mbG93LWNvbnYnKSE7XG4gIHByaXZhdGUgdmFsRmxvd0FjID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1mbG93LWFjJykhO1xuXG4gIHByaXZhdGUgcm5nRGVwdGggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncm5nLW92ZXJoYW5nLWRlcHRoJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSB2YWxEZXB0aCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtb3ZlcmhhbmctZGVwdGgnKSE7XG4gIHByaXZhdGUgcm5nQW5nbGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncm5nLW92ZXJoYW5nLWFuZ2xlJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSB2YWxBbmdsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtb3ZlcmhhbmctYW5nbGUnKSE7XG4gIHByaXZhdGUgcm5nTG91dmVycyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdybmctbG91dmVycycpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgdmFsTG91dmVycyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtbG91dmVycycpITtcbiAgcHJpdmF0ZSBybmdPcmllbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncm5nLW9yaWVudCcpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgdmFsT3JpZW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1vcmllbnQnKSE7XG5cbiAgcHJpdmF0ZSB2YWxBbGJlZG8gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLWFsYmVkbycpITtcbiAgcHJpdmF0ZSB2YWxSdmFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1ydmFsJykhO1xuICBwcml2YXRlIHZhbFBjbUNoYXJnZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtcGNtLWNoYXJnZScpITtcbiAgcHJpdmF0ZSByb29mR3JpZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyb29mLXRpZXItZ3JpZCcpITtcbiAgcHJpdmF0ZSBpbnNHcmlkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2lucy10aWVyLWdyaWQnKSE7XG4gIHByaXZhdGUgYnRuUGNtID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wY20nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBsYmxQY21Db3N0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xibC1wY20tY29zdCcpITtcblxuICBwcml2YXRlIHJvb2ZCdXR0b25zOiBIVE1MQnV0dG9uRWxlbWVudFtdID0gW107XG4gIHByaXZhdGUgaW5zQnV0dG9uczogSFRNTEJ1dHRvbkVsZW1lbnRbXSA9IFtdO1xuICBwcml2YXRlIGFsYXJtRWxlbWVudHMgPSBuZXcgTWFwPHN0cmluZywgSFRNTERpdkVsZW1lbnQ+KCk7XG4gIHByaXZhdGUgcHJvalZlYyA9IG5ldyBUSFJFRS5WZWN0b3IzKCk7XG5cbiAgY29uc3RydWN0b3IocHJpdmF0ZSBjYjogSHVkQ2FsbGJhY2tzKSB7XG4gICAgdGhpcy5idWlsZFRpZXJCdXR0b25zKCk7XG4gICAgdGhpcy5iaW5kRXZlbnRzKCk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkVGllckJ1dHRvbnMoKSB7XG4gICAgdGhpcy5yb29mR3JpZC5pbm5lckhUTUwgPSAnJztcbiAgICB0aGlzLnJvb2ZCdXR0b25zID0gUk9PRl9USUVSUy5tYXAoKHRpZXIpID0+IHtcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9ICd0aWVyLWJ0bic7XG4gICAgICBidG4uaW5uZXJIVE1MID0gYDxzcGFuPiR7dGllci5uYW1lfTwvc3Bhbj48c3BhbiBjbGFzcz1cInRpZXItY29zdFwiPiR7dGllci5jb3N0ID09PSAwID8gJ09XTkVEJyA6ICckJyArIHRpZXIuY29zdC50b0xvY2FsZVN0cmluZygpfTwvc3Bhbj5gO1xuICAgICAgYnRuLnRpdGxlID0gdGllci5kZXNjO1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jYi5vblB1cmNoYXNlUm9vZih0aWVyLmlkKSk7XG4gICAgICB0aGlzLnJvb2ZHcmlkLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgICByZXR1cm4gYnRuO1xuICAgIH0pO1xuXG4gICAgdGhpcy5pbnNHcmlkLmlubmVySFRNTCA9ICcnO1xuICAgIHRoaXMuaW5zQnV0dG9ucyA9IElOU1VMQVRJT05fVElFUlMubWFwKCh0aWVyKSA9PiB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi5jbGFzc05hbWUgPSAndGllci1idG4nO1xuICAgICAgYnRuLmlubmVySFRNTCA9IGA8c3Bhbj4ke3RpZXIubmFtZX08L3NwYW4+PHNwYW4gY2xhc3M9XCJ0aWVyLWNvc3RcIj4ke3RpZXIuY29zdCA9PT0gMCA/ICdPV05FRCcgOiAnJCcgKyB0aWVyLmNvc3QudG9Mb2NhbGVTdHJpbmcoKX08L3NwYW4+YDtcbiAgICAgIGJ0bi50aXRsZSA9IHRpZXIuZGVzYztcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2Iub25QdXJjaGFzZUluc3VsYXRpb24odGllci5pZCkpO1xuICAgICAgdGhpcy5pbnNHcmlkLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgICByZXR1cm4gYnRuO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRXZlbnRzKCkge1xuICAgIHRoaXMuYnRuU3RhcnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5idG5TdGFydC5kYXRhc2V0LmdhdGUgPT09ICdsb2FkaW5nJykgcmV0dXJuO1xuICAgICAgdGhpcy5jYi5vblN0YXJ0KCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXNhbmRib3gnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uQ29udGludWVTYW5kYm94KCk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXN0YXJ0JykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vblJlc3RhcnQoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuVGhlcm1hbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2Iub25DeWNsZVRoZXJtYWwoKSk7XG4gICAgdGhpcy5idG5TcGVlZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2Iub25DeWNsZVNwZWVkKCkpO1xuICAgIHRoaXMuYnRuTXV0ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2Iub25Ub2dnbGVNdXRlKCkpO1xuICAgIHRoaXMuYnRuUGNtLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5jYi5vblRvZ2dsZVBjbSgpKTtcblxuICAgIHRoaXMuYnRuVG9nZ2xlRHJhd2VyLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5jb250cm9sUGFuZWwuY2xhc3NMaXN0LnRvZ2dsZSgnY29sbGFwc2VkJyk7XG4gICAgICBjb25zdCBvcGVuID0gIXRoaXMuY29udHJvbFBhbmVsLmNsYXNzTGlzdC5jb250YWlucygnY29sbGFwc2VkJyk7XG4gICAgICB0aGlzLmJ0blRvZ2dsZURyYXdlci5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBvcGVuKTtcbiAgICB9KTtcblxuICAgIHRoaXMucm5nRGVwdGguYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uRGVzaWduQ2hhbmdlKHsgb3ZlcmhhbmdEZXB0aDogcGFyc2VGbG9hdCh0aGlzLnJuZ0RlcHRoLnZhbHVlKSB9LCB0cnVlKTtcbiAgICB9KTtcbiAgICB0aGlzLnJuZ0FuZ2xlLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vbkRlc2lnbkNoYW5nZSh7IG92ZXJoYW5nQW5nbGU6IHBhcnNlRmxvYXQodGhpcy5ybmdBbmdsZS52YWx1ZSkgfSwgdHJ1ZSk7XG4gICAgfSk7XG4gICAgdGhpcy5ybmdMb3V2ZXJzLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgdGhpcy5jYi5vbkRlc2lnbkNoYW5nZSh7IGxvdXZlck9wZW5uZXNzOiBwYXJzZUZsb2F0KHRoaXMucm5nTG91dmVycy52YWx1ZSkgLyAxMDAgfSwgdHJ1ZSk7XG4gICAgfSk7XG4gICAgdGhpcy5ybmdPcmllbnQuYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICB0aGlzLmNiLm9uRGVzaWduQ2hhbmdlKHsgaG91c2VPcmllbnRhdGlvbjogcGFyc2VGbG9hdCh0aGlzLnJuZ09yaWVudC52YWx1ZSkgfSwgdHJ1ZSk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgc2V0UmVhZHkoKSB7XG4gICAgdGhpcy5idG5TdGFydC5kYXRhc2V0LmdhdGUgPSAncmVhZHknO1xuICAgIHRoaXMuYnRuU3RhcnQudGV4dENvbnRlbnQgPSAnU1RBUlQgU0lNVUxBVElPTic7XG4gIH1cblxuICBwdWJsaWMgc2V0U2NyZWVuKHNjcmVlbjogR2FtZVNjcmVlbikge1xuICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHNjcmVlbiAhPT0gJ3RpdGxlJyk7XG4gICAgdGhpcy5odWRSb290LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHNjcmVlbiAhPT0gJ3BsYXlpbmcnKTtcbiAgICB0aGlzLnN1bW1hcnlPdmVybGF5LmNsYXNzTGlzdC50b2dnbGUoJ3Zpc2libGUnLCBzY3JlZW4gPT09ICdzdW1tYXJ5Jyk7XG4gICAgaWYgKHNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHdpbmRvdy5pbm5lckhlaWdodCA8PSA0NjApIHtcbiAgICAgIHRoaXMuY29udHJvbFBhbmVsLmNsYXNzTGlzdC5hZGQoJ2NvbGxhcHNlZCcpO1xuICAgICAgdGhpcy5idG5Ub2dnbGVEcmF3ZXIuY2xhc3NMaXN0LnJlbW92ZSgnYWN0aXZlJyk7XG4gICAgfVxuICAgIGlmIChzY3JlZW4gIT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy5hbGFybUxheWVyLmlubmVySFRNTCA9ICcnO1xuICAgICAgdGhpcy5hbGFybUVsZW1lbnRzLmNsZWFyKCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNldE11dGVTdGF0ZShtdXRlZDogYm9vbGVhbikge1xuICAgIHRoaXMuYnRuTXV0ZS50ZXh0Q29udGVudCA9IG11dGVkID8gJ01VVEVEJyA6ICdTRlggT04nO1xuICAgIHRoaXMuYnRuTXV0ZS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCAhbXV0ZWQpO1xuICB9XG5cbiAgcHVibGljIHN5bmNDb250cm9scyhcbiAgICBkZXNpZ246IERlc2lnblBhcmFtcyxcbiAgICBvd25lZFJvb2ZNYXg6IG51bWJlcixcbiAgICBvd25lZEluc01heDogbnVtYmVyLFxuICAgIHBjbU93bmVkOiBib29sZWFuLFxuICAgIGJ1ZGdldDogbnVtYmVyXG4gICkge1xuICAgIHRoaXMucm5nRGVwdGgudmFsdWUgPSBkZXNpZ24ub3ZlcmhhbmdEZXB0aC50b0ZpeGVkKDIpO1xuICAgIHRoaXMudmFsRGVwdGgudGV4dENvbnRlbnQgPSBgJHtkZXNpZ24ub3ZlcmhhbmdEZXB0aC50b0ZpeGVkKDIpfSBtYDtcblxuICAgIHRoaXMucm5nQW5nbGUudmFsdWUgPSBTdHJpbmcoTWF0aC5yb3VuZChkZXNpZ24ub3ZlcmhhbmdBbmdsZSkpO1xuICAgIHRoaXMudmFsQW5nbGUudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKGRlc2lnbi5vdmVyaGFuZ0FuZ2xlKX1cdTAwQjBgO1xuXG4gICAgdGhpcy5ybmdMb3V2ZXJzLnZhbHVlID0gU3RyaW5nKE1hdGgucm91bmQoZGVzaWduLmxvdXZlck9wZW5uZXNzICogMTAwKSk7XG4gICAgdGhpcy52YWxMb3V2ZXJzLnRleHRDb250ZW50ID0gYCR7TWF0aC5yb3VuZChkZXNpZ24ubG91dmVyT3Blbm5lc3MgKiAxMDApfSVgO1xuXG4gICAgdGhpcy5ybmdPcmllbnQudmFsdWUgPSBTdHJpbmcoTWF0aC5yb3VuZChkZXNpZ24uaG91c2VPcmllbnRhdGlvbikpO1xuICAgIHRoaXMudmFsT3JpZW50LnRleHRDb250ZW50ID0gYCR7TWF0aC5yb3VuZChkZXNpZ24uaG91c2VPcmllbnRhdGlvbil9XHUwMEIwYDtcblxuICAgIGNvbnN0IHJvb2ZDZmcgPSBST09GX1RJRVJTW2Rlc2lnbi5yb29mVGllcl0gPz8gUk9PRl9USUVSU1swXTtcbiAgICB0aGlzLnZhbEFsYmVkby50ZXh0Q29udGVudCA9IGBBTEIgJHtyb29mQ2ZnLmFsYmVkby50b0ZpeGVkKDIpfWA7XG5cbiAgICBjb25zdCBpbnNDZmcgPSBJTlNVTEFUSU9OX1RJRVJTW2Rlc2lnbi5pbnN1bGF0aW9uVGllcl0gPz8gSU5TVUxBVElPTl9USUVSU1swXTtcbiAgICB0aGlzLnZhbFJ2YWwudGV4dENvbnRlbnQgPSBgUi0ke2luc0NmZy5yVmFsdWVXYWxsfWA7XG5cbiAgICB0aGlzLnJvb2ZCdXR0b25zLmZvckVhY2goKGJ0biwgaWR4KSA9PiB7XG4gICAgICBjb25zdCB0aWVyID0gUk9PRl9USUVSU1tpZHhdO1xuICAgICAgY29uc3Qgb3duZWQgPSBpZHggPD0gb3duZWRSb29mTWF4O1xuICAgICAgY29uc3QgYWN0aXZlID0gZGVzaWduLnJvb2ZUaWVyID09PSBpZHg7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnb3duZWQnLCBvd25lZCk7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlLXRpZXInLCBhY3RpdmUpO1xuICAgICAgYnRuLmRpc2FibGVkID0gIW93bmVkICYmIGJ1ZGdldCA8IHRpZXIuY29zdDtcbiAgICAgIGNvbnN0IGNvc3RTcGFuID0gYnRuLnF1ZXJ5U2VsZWN0b3IoJy50aWVyLWNvc3QnKSE7XG4gICAgICBjb3N0U3Bhbi50ZXh0Q29udGVudCA9IGFjdGl2ZSA/ICdBQ1RJVkUnIDogb3duZWQgPyAnT1dORUQnIDogYCQke3RpZXIuY29zdC50b0xvY2FsZVN0cmluZygpfWA7XG4gICAgfSk7XG5cbiAgICB0aGlzLmluc0J1dHRvbnMuZm9yRWFjaCgoYnRuLCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IHRpZXIgPSBJTlNVTEFUSU9OX1RJRVJTW2lkeF07XG4gICAgICBjb25zdCBvd25lZCA9IGlkeCA8PSBvd25lZEluc01heDtcbiAgICAgIGNvbnN0IGFjdGl2ZSA9IGRlc2lnbi5pbnN1bGF0aW9uVGllciA9PT0gaWR4O1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ293bmVkJywgb3duZWQpO1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZS10aWVyJywgYWN0aXZlKTtcbiAgICAgIGJ0bi5kaXNhYmxlZCA9ICFvd25lZCAmJiBidWRnZXQgPCB0aWVyLmNvc3Q7XG4gICAgICBjb25zdCBjb3N0U3BhbiA9IGJ0bi5xdWVyeVNlbGVjdG9yKCcudGllci1jb3N0JykhO1xuICAgICAgY29zdFNwYW4udGV4dENvbnRlbnQgPSBhY3RpdmUgPyAnQUNUSVZFJyA6IG93bmVkID8gJ09XTkVEJyA6IGAkJHt0aWVyLmNvc3QudG9Mb2NhbGVTdHJpbmcoKX1gO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5QY20uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgZGVzaWduLnBjbUVuYWJsZWQpO1xuICAgIHRoaXMuYnRuUGNtLmRpc2FibGVkID0gIXBjbU93bmVkICYmIGJ1ZGdldCA8IFBDTV9DT1NUO1xuICAgIHRoaXMubGJsUGNtQ29zdC50ZXh0Q29udGVudCA9IHBjbU93bmVkXG4gICAgICA/IGRlc2lnbi5wY21FbmFibGVkXG4gICAgICAgID8gJ0FDVElWRSdcbiAgICAgICAgOiAnT0ZGJ1xuICAgICAgOiBgJCR7UENNX0NPU1QudG9Mb2NhbGVTdHJpbmcoKX1gO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZVRlbGVtZXRyeShcbiAgICBzdGF0ZTogU2ltU3RhdGUsXG4gICAgZGVzaWduOiBEZXNpZ25QYXJhbXMsXG4gICAgdGhlcm1hbE1vZGU6IFRoZXJtYWxWaWV3TW9kZVxuICApIHtcbiAgICAvLyBDbG9jayAmIERheVxuICAgIHRoaXMubGJsRGF5LnRleHRDb250ZW50ID0gc3RhdGUuc2FuZGJveFxuICAgICAgPyBgREFZICR7c3RhdGUuZGF5fSAoU0FOREJPWClgXG4gICAgICA6IGBEQVkgJHtzdGF0ZS5kYXl9IC8gJHtzdGF0ZS5tYXhEYXlzfWA7XG4gICAgY29uc3QgaHJzID0gTWF0aC5mbG9vcihzdGF0ZS50aW1lT2ZEYXkpICUgMjQ7XG4gICAgY29uc3QgbWlucyA9IE1hdGguZmxvb3IoKHN0YXRlLnRpbWVPZkRheSAtIE1hdGguZmxvb3Ioc3RhdGUudGltZU9mRGF5KSkgKiA2MCk7XG4gICAgdGhpcy52YWxDbG9jay50ZXh0Q29udGVudCA9IGAke1N0cmluZyhocnMpLnBhZFN0YXJ0KDIsICcwJyl9OiR7U3RyaW5nKG1pbnMpLnBhZFN0YXJ0KDIsICcwJyl9YDtcblxuICAgIC8vIE91dGRvb3IgJiBJbmRvb3IgVGVtcHNcbiAgICB0aGlzLnZhbE91dGRvb3IudGV4dENvbnRlbnQgPSBgJHtzdGF0ZS5vdXRkb29yVGVtcC50b0ZpeGVkKDEpfVx1MDBCMENgO1xuICAgIHRoaXMudmFsT3V0ZG9vci5jbGFzc05hbWUgPSBgbWV0cmljLXZhbCAke1xuICAgICAgc3RhdGUub3V0ZG9vclRlbXAgPiAzNiA/ICdob3QnIDogc3RhdGUub3V0ZG9vclRlbXAgPiAyOSA/ICd3YXJtJyA6ICdjeWFuJ1xuICAgIH1gO1xuXG4gICAgdGhpcy52YWxJbmRvb3IudGV4dENvbnRlbnQgPSBgJHtzdGF0ZS5pbmRvb3JUZW1wLnRvRml4ZWQoMSl9XHUwMEIwQ2A7XG4gICAgdGhpcy52YWxJbmRvb3IuY2xhc3NOYW1lID0gYG1ldHJpYy12YWwgJHtcbiAgICAgIHN0YXRlLmluZG9vclRlbXAgPiAyNi4yID8gJ2hvdCcgOiBzdGF0ZS5pbmRvb3JUZW1wID4gMjQuNiA/ICd3YXJtJyA6ICdjb29sJ1xuICAgIH1gO1xuXG4gICAgdGhpcy52YWxLd2gudGV4dENvbnRlbnQgPSBgJHtzdGF0ZS50b3RhbEt3aC50b0ZpeGVkKDEpfSBrV2hgO1xuICAgIHRoaXMudmFsQnVkZ2V0LnRleHRDb250ZW50ID0gYCQke01hdGgucm91bmQoc3RhdGUuYnVkZ2V0KS50b0xvY2FsZVN0cmluZygpfWA7XG4gICAgdGhpcy52YWxTY29yZS50ZXh0Q29udGVudCA9IGAke3N0YXRlLmVmZmljaWVuY3lTY29yZX0lYDtcblxuICAgIC8vIFRoZXJtYWwgYnV0dG9uICYgSVIgb3ZlcmxheSBjaHJvbWVcbiAgICBjb25zdCBtb2RlTGFiZWwgPVxuICAgICAgdGhlcm1hbE1vZGUgPT09ICdhcmNoJyA/ICdJUjogQVJDSCcgOiB0aGVybWFsTW9kZSA9PT0gJ2h5YnJpZCcgPyAnSVI6IEhZQlJJRCcgOiAnSVI6IFRIRVJNQUwnO1xuICAgIHRoaXMuYnRuVGhlcm1hbC50ZXh0Q29udGVudCA9IG1vZGVMYWJlbDtcbiAgICB0aGlzLmJ0blRoZXJtYWwuY2xhc3NMaXN0LnRvZ2dsZSgnaXItYWN0aXZlJywgdGhlcm1hbE1vZGUgIT09ICdhcmNoJyk7XG4gICAgdGhpcy5pclJldGljbGUuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhlcm1hbE1vZGUgPT09ICdpcicpO1xuICAgIHRoaXMuaXJMZWdlbmQuY2xhc3NMaXN0LnRvZ2dsZSgndmlzaWJsZScsIHRoZXJtYWxNb2RlICE9PSAnYXJjaCcpO1xuXG4gICAgLy8gU3BlZWQgYnV0dG9uXG4gICAgdGhpcy5idG5TcGVlZC50ZXh0Q29udGVudCA9XG4gICAgICBzdGF0ZS5zaW1TcGVlZCA9PT0gMCA/ICdQQVVTRUQnIDogc3RhdGUuc2ltU3BlZWQgPT09IDIgPyAnMngnIDogJzF4JztcbiAgICB0aGlzLmJ0blNwZWVkLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHN0YXRlLnNpbVNwZWVkID4gMCk7XG5cbiAgICAvLyBIZWF0d2F2ZSBhbGVydCBiYW5uZXJcbiAgICBpZiAoc3RhdGUuaGVhdHdhdmUuYWN0aXZlKSB7XG4gICAgICB0aGlzLmhlYXR3YXZlQmFubmVyLmNsYXNzTmFtZSA9ICdhY3RpdmUnO1xuICAgICAgdGhpcy5oZWF0d2F2ZUJhbm5lci50ZXh0Q29udGVudCA9IGBIRUFUV0FWRSBBQ1RJVkU6ICR7c3RhdGUuaGVhdHdhdmUubGFiZWx9ICgrJHtzdGF0ZS5oZWF0d2F2ZS5pbnRlbnNpdHlDLnRvRml4ZWQoMSl9XHUwMEIwQykgXHUwMEI3ICR7c3RhdGUuaGVhdHdhdmUuY291bnRkb3duSG91cnMudG9GaXhlZCgxKX1oIExFRlRgO1xuICAgIH0gZWxzZSBpZiAoc3RhdGUuaGVhdHdhdmUud2FybmluZykge1xuICAgICAgdGhpcy5oZWF0d2F2ZUJhbm5lci5jbGFzc05hbWUgPSAnd2FybmluZyc7XG4gICAgICB0aGlzLmhlYXR3YXZlQmFubmVyLnRleHRDb250ZW50ID0gYEhFQVRXQVZFIFdBUk5JTkc6ICR7c3RhdGUuaGVhdHdhdmUubGFiZWx9IElOICR7c3RhdGUuaGVhdHdhdmUuY291bnRkb3duSG91cnMudG9GaXhlZCgxKX1oYDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5oZWF0d2F2ZUJhbm5lci5jbGFzc05hbWUgPSAnJztcbiAgICB9XG5cbiAgICAvLyBIZWF0LUZsb3cgVGVsZW1ldHJ5XG4gICAgdGhpcy52YWxTb2xhcldtMi50ZXh0Q29udGVudCA9IGAke01hdGgucm91bmQoc3RhdGUuc29sYXJJcnJhZGlhbmNlKX0gVy9tXHUwMEIyYDtcbiAgICBjb25zdCB0b3RhbFJhZCA9IHN0YXRlLmZsb3dzLndpbmRvd1JhZGlhdGlvblcgKyBzdGF0ZS5mbG93cy5yb29mUmFkaWF0aW9uVyAqIDAuMTg7XG4gICAgdGhpcy52YWxGbG93UmFkLnRleHRDb250ZW50ID0gYCske01hdGgucm91bmQodG90YWxSYWQpfSBXYDtcbiAgICBjb25zdCBjb25kU2lnbiA9IHN0YXRlLmZsb3dzLmNvbmR1Y3Rpb25XID49IDAgPyAnKycgOiAnJztcbiAgICB0aGlzLnZhbEZsb3dDb25kLnRleHRDb250ZW50ID0gYCR7Y29uZFNpZ259JHtNYXRoLnJvdW5kKHN0YXRlLmZsb3dzLmNvbmR1Y3Rpb25XKX0gV2A7XG4gICAgY29uc3QgY29udlNpZ24gPSBzdGF0ZS5mbG93cy5jb252ZWN0aW9uVyA+PSAwID8gJysnIDogJyc7XG4gICAgdGhpcy52YWxGbG93Q29udi50ZXh0Q29udGVudCA9IGAke2NvbnZTaWdufSR7TWF0aC5yb3VuZChzdGF0ZS5mbG93cy5jb252ZWN0aW9uVyl9IFdgO1xuICAgIHRoaXMudmFsRmxvd0NvbnYuc3R5bGUuY29sb3IgPSBzdGF0ZS5mbG93cy5jb252ZWN0aW9uVyA8PSAwID8gJyMzOGU4YjAnIDogJyNmZjhjMmUnO1xuICAgIHRoaXMudmFsRmxvd0FjLnRleHRDb250ZW50ID0gYC0ke01hdGgucm91bmQoc3RhdGUuZmxvd3MuYWNDb29saW5nVyl9IFdgO1xuXG4gICAgdGhpcy52YWxQY21DaGFyZ2UudGV4dENvbnRlbnQgPSBkZXNpZ24ucGNtRW5hYmxlZFxuICAgICAgPyBgJHtNYXRoLnJvdW5kKCgxIC0gc3RhdGUucGNtQ2hhcmdlKSAqIDEwMCl9JSBDT09MIENBUGBcbiAgICAgIDogJ09GRic7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlQWxhcm1QaW5zKFxuICAgIHN0YXRlOiBTaW1TdGF0ZSxcbiAgICBjYW1lcmE6IFRIUkVFLkNhbWVyYSxcbiAgICBnZXRXb3JsZFBvaW50OiAobG9jYWxQb3M6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXSwgdGFyZ2V0OiBUSFJFRS5WZWN0b3IzKSA9PiBUSFJFRS5WZWN0b3IzXG4gICkge1xuICAgIGNvbnN0IGFjdGl2ZUlkcyA9IG5ldyBTZXQoc3RhdGUuYWxhcm1zLm1hcCgoYSkgPT4gYS5pZCkpO1xuXG4gICAgLy8gUmVtb3ZlIGNsZWFyZWQgYWxhcm1zXG4gICAgZm9yIChjb25zdCBbaWQsIGVsXSBvZiB0aGlzLmFsYXJtRWxlbWVudHMuZW50cmllcygpKSB7XG4gICAgICBpZiAoIWFjdGl2ZUlkcy5oYXMoaWQgYXMgdHlwZW9mIHN0YXRlLmFsYXJtc1tudW1iZXJdWydpZCddKSkge1xuICAgICAgICBlbC5yZW1vdmUoKTtcbiAgICAgICAgdGhpcy5hbGFybUVsZW1lbnRzLmRlbGV0ZShpZCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgdyA9IHdpbmRvdy5pbm5lcldpZHRoO1xuICAgIGNvbnN0IGggPSB3aW5kb3cuaW5uZXJIZWlnaHQ7XG5cbiAgICBmb3IgKGNvbnN0IGFsYXJtIG9mIHN0YXRlLmFsYXJtcykge1xuICAgICAgbGV0IGVsID0gdGhpcy5hbGFybUVsZW1lbnRzLmdldChhbGFybS5pZCk7XG4gICAgICBpZiAoIWVsKSB7XG4gICAgICAgIGVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIGVsLmNsYXNzTmFtZSA9ICdhbGFybS1waW4nO1xuICAgICAgICBlbC5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJhbGFybS1pY29uXCI+ITwvc3Bhbj48ZGl2PjxkaXYgY2xhc3M9XCJhbGFybS10aXRsZVwiPjwvZGl2PjxzcGFuIGNsYXNzPVwiYWxhcm0taGludFwiPjwvc3Bhbj48L2Rpdj5gO1xuICAgICAgICB0aGlzLmFsYXJtTGF5ZXIuYXBwZW5kQ2hpbGQoZWwpO1xuICAgICAgICB0aGlzLmFsYXJtRWxlbWVudHMuc2V0KGFsYXJtLmlkLCBlbCk7XG4gICAgICB9XG5cbiAgICAgIGVsLmNsYXNzTGlzdC50b2dnbGUoJ2NyaXRpY2FsJywgYWxhcm0uc2V2ZXJpdHkgPT09ICdjcml0aWNhbCcpO1xuICAgICAgZWwucXVlcnlTZWxlY3RvcignLmFsYXJtLXRpdGxlJykhLnRleHRDb250ZW50ID0gYWxhcm0ubGFiZWw7XG4gICAgICBlbC5xdWVyeVNlbGVjdG9yKCcuYWxhcm0taGludCcpIS50ZXh0Q29udGVudCA9IGFsYXJtLmhpbnQ7XG5cbiAgICAgIGdldFdvcmxkUG9pbnQoYWxhcm0ubG9jYWxQb3MsIHRoaXMucHJvalZlYyk7XG4gICAgICB0aGlzLnByb2pWZWMucHJvamVjdChjYW1lcmEpO1xuXG4gICAgICBpZiAodGhpcy5wcm9qVmVjLnogPiAxKSB7XG4gICAgICAgIGVsLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBzeCA9ICh0aGlzLnByb2pWZWMueCAqIDAuNSArIDAuNSkgKiB3O1xuICAgICAgICBjb25zdCBzeSA9ICgtdGhpcy5wcm9qVmVjLnkgKiAwLjUgKyAwLjUpICogaDtcbiAgICAgICAgLy8gQ2xhbXAgd2l0aGluIHNhZmUgc2NyZWVuIG1hcmdpbnMgc28gYWxhcm0gcGlucyBzdGF5IHJlYWRhYmxlXG4gICAgICAgIGNvbnN0IGNsYW1wZWRYID0gTWF0aC5tYXgoOTAsIE1hdGgubWluKHcgLSA5MCwgc3gpKTtcbiAgICAgICAgY29uc3QgY2xhbXBlZFkgPSBNYXRoLm1heCg4OCwgTWF0aC5taW4oaCAtIDM2LCBzeSkpO1xuICAgICAgICBlbC5zdHlsZS5kaXNwbGF5ID0gJ2ZsZXgnO1xuICAgICAgICBlbC5zdHlsZS5sZWZ0ID0gYCR7Y2xhbXBlZFh9cHhgO1xuICAgICAgICBlbC5zdHlsZS50b3AgPSBgJHtjbGFtcGVkWX1weGA7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNob3dTdW1tYXJ5KHN0YXRlOiBTaW1TdGF0ZSkge1xuICAgIGNvbnN0IHNhdmVkUGN0ID1cbiAgICAgIHN0YXRlLmJhc2VsaW5lS3doID4gMC4xXG4gICAgICAgID8gTWF0aC5tYXgoMCwgTWF0aC5yb3VuZCgoMSAtIHN0YXRlLnRvdGFsS3doIC8gc3RhdGUuYmFzZWxpbmVLd2gpICogMTAwKSlcbiAgICAgICAgOiAwO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tdGl0bGUnKSEudGV4dENvbnRlbnQgPVxuICAgICAgc3RhdGUuc3RhcnMgPT09IDNcbiAgICAgICAgPyAnTkVULVpFUk8gUEFTU0lWRSBNQVNURVInXG4gICAgICAgIDogc3RhdGUuc3RhcnMgPT09IDJcbiAgICAgICAgPyAnUEFTU0lWRSBIT1VTRSBDRVJUSUZJRUQnXG4gICAgICAgIDogJ1RIRVJNQUwgQVVESVQgQ09NUExFVEUnO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0tc3RhcnMnKSEudGV4dENvbnRlbnQgPVxuICAgICAgJ1x1MjYwNScucmVwZWF0KHN0YXRlLnN0YXJzKSArICdcdTI2MDYnLnJlcGVhdCgzIC0gc3RhdGUuc3RhcnMpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdW0ta3doJykhLnRleHRDb250ZW50ID0gYCR7c3RhdGUudG90YWxLd2gudG9GaXhlZCgxKX0ga1doYDtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLXNhdmVkJykhLnRleHRDb250ZW50ID0gYCR7c2F2ZWRQY3R9JWA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS1wZWFrJykhLnRleHRDb250ZW50ID0gYCR7c3RhdGUucGVha0luZG9vclRlbXAudG9GaXhlZCgxKX1cdTAwQjBDYDtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLXNjb3JlJykhLnRleHRDb250ZW50ID0gYCR7c3RhdGUuZWZmaWNpZW5jeVNjb3JlfSVgO1xuICAgIHRoaXMuc2V0U2NyZWVuKCdzdW1tYXJ5Jyk7XG4gIH1cbn1cbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgV2FybXVwT3B0aW9ucyB7XG4gIHJlbmRlcmVyOiBUSFJFRS5XZWJHTFJlbmRlcmVyO1xuICBzY2VuZTogVEhSRUUuU2NlbmU7XG4gIGNhbWVyYTogVEhSRUUuQ2FtZXJhO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gd2FybXVwU2hhZGVycyh7XG4gIHJlbmRlcmVyLFxuICBzY2VuZSxcbiAgY2FtZXJhLFxufTogV2FybXVwT3B0aW9ucyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzYXZlZDogQXJyYXk8eyBvYmo6IFRIUkVFLk9iamVjdDNEOyB2aXNpYmxlOiBib29sZWFuOyBmcnVzdHVtQ3VsbGVkOiBib29sZWFuIH0+ID0gW107XG4gIGNvbnN0IGxpdmVMaWdodHMgPSBuZXcgU2V0PFRIUkVFLkxpZ2h0PigpO1xuICBzY2VuZS50cmF2ZXJzZVZpc2libGUoKG9iaikgPT4ge1xuICAgIGlmIChvYmogaW5zdGFuY2VvZiBUSFJFRS5MaWdodCkgbGl2ZUxpZ2h0cy5hZGQob2JqKTtcbiAgfSk7XG5cbiAgdHJ5IHtcbiAgICBzY2VuZS50cmF2ZXJzZSgob2JqKSA9PiB7XG4gICAgICBpZiAob2JqIGluc3RhbmNlb2YgVEhSRUUuTGlnaHQpIHtcbiAgICAgICAgaWYgKG9iai52aXNpYmxlICYmICFsaXZlTGlnaHRzLmhhcyhvYmopKSB7XG4gICAgICAgICAgc2F2ZWQucHVzaCh7IG9iaiwgdmlzaWJsZTogb2JqLnZpc2libGUsIGZydXN0dW1DdWxsZWQ6IG9iai5mcnVzdHVtQ3VsbGVkIH0pO1xuICAgICAgICAgIG9iai52aXNpYmxlID0gZmFsc2U7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKG9iaiBpbnN0YW5jZW9mIFRIUkVFLkNhbWVyYSkgcmV0dXJuO1xuICAgICAgaWYgKCFvYmoudmlzaWJsZSB8fCBvYmouZnJ1c3R1bUN1bGxlZCkge1xuICAgICAgICBzYXZlZC5wdXNoKHsgb2JqLCB2aXNpYmxlOiBvYmoudmlzaWJsZSwgZnJ1c3R1bUN1bGxlZDogb2JqLmZydXN0dW1DdWxsZWQgfSk7XG4gICAgICAgIG9iai52aXNpYmxlID0gdHJ1ZTtcbiAgICAgICAgb2JqLmZydXN0dW1DdWxsZWQgPSBmYWxzZTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIGF3YWl0IHJlbmRlcmVyLmNvbXBpbGVBc3luYyhzY2VuZSwgY2FtZXJhKTtcbiAgICByZW5kZXJlci5yZW5kZXIoc2NlbmUsIGNhbWVyYSk7XG4gICAgYXdhaXQgbmV3IFByb21pc2U8dm9pZD4oKHJlc29sdmUpID0+IHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiByZXNvbHZlKCkpKTtcbiAgfSBmaW5hbGx5IHtcbiAgICBmb3IgKGNvbnN0IGVudHJ5IG9mIHNhdmVkKSB7XG4gICAgICBlbnRyeS5vYmoudmlzaWJsZSA9IGVudHJ5LnZpc2libGU7XG4gICAgICBlbnRyeS5vYmouZnJ1c3R1bUN1bGxlZCA9IGVudHJ5LmZydXN0dW1DdWxsZWQ7XG4gICAgfVxuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQUEsWUFBWUEsWUFBVztBQUN2QixTQUFTLHFCQUFxQjs7O0FDMkQ5QixJQUFNLDBCQUEwQjtBQUdoQyxJQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxTQUFTLGdCQUE4QztBQUNyRCxTQUFRLFdBQStDO0FBQ3pEO0FBRUEsU0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixNQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxXQUFPLFFBQVEsT0FBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxFQUMzRDtBQUNBLFNBQU8sSUFBSSxRQUFXLENBQUMsU0FBUyxXQUFXO0FBQ3pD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LEVBQUU7QUFDOUQsYUFBUyxZQUFZLE9BQU8sYUFBYSxNQUFNLGFBQWE7QUFDNUQsYUFBUyxNQUFNLE9BQU8sT0FBTyxhQUFhLE1BQU0sUUFBUSxJQUFJLGFBQWEsTUFBTSxJQUFJO0FBQ25GLGNBQVUsWUFBWSxPQUFPLFlBQVk7QUFHekMsYUFBUyxnQkFBZ0IsVUFBVSxRQUFRLHFCQUFxQixPQUFPO0FBQ3ZFLGNBQVUsT0FBTyxVQUFVLFFBQVEsSUFBSSxtQkFBbUI7QUFFMUQsYUFBUyxPQUFPLE9BQU8sTUFBTTtBQUc3QixRQUFJLFdBQVcsV0FBVztBQUN4QixVQUFJLGdCQUFnQixVQUFVLFFBQVEsU0FBUyxhQUFhO0FBQzVELGtCQUFZO0FBQ1osVUFBSSxZQUFZLE9BQU87QUFDckIsbUJBQVc7QUFDWCxZQUFJLGdCQUFnQixVQUFVLFFBQVEsV0FBVztBQUNqRCx3QkFBZ0I7QUFBQSxNQUNsQjtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBRUEsd0JBQXNCLE9BQU87QUFDL0I7QUFFQSxVQUFVOyIsCiAgIm5hbWVzIjogWyJUSFJFRSIsICJUSFJFRSIsICJUSFJFRSIsICJUSFJFRSIsICJUSFJFRSJdCn0K
