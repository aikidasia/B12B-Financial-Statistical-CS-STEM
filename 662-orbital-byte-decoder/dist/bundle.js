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

  // src/missions.ts
  function byteToBinary(n) {
    return (n & 255).toString(2).padStart(8, "0");
  }
  function byteToHex(n) {
    return (n & 255).toString(16).toUpperCase().padStart(2, "0");
  }
  function nibbleToHex(n) {
    return (n & 15).toString(16).toUpperCase();
  }
  function byteToAsciiDisplay(n) {
    const b = n & 255;
    if (b === 32) return "SPC";
    if (b >= 33 && b <= 126) return `'${String.fromCharCode(b)}'`;
    return "CTRL";
  }
  function describePlaceValues(n) {
    const weights = [128, 64, 32, 16, 8, 4, 2, 1];
    const active = [];
    for (let i = 0; i < 8; i++) {
      if ((n & weights[i]) !== 0) active.push(weights[i]);
    }
    return active.length > 0 ? active.join(" + ") : "0";
  }
  function makeDecimalStep(label, value, unit) {
    return {
      flavor: "decimal",
      targetByte: value,
      promptLabel: label,
      targetDisplay: `${value} ${unit}`,
      hintFormula: `Sum bit switches to equal ${value}`
    };
  }
  function makeHexStep(label, value) {
    const hex = byteToHex(value);
    return {
      flavor: "hex",
      targetByte: value,
      promptLabel: label,
      targetDisplay: `0x${hex}`,
      hintFormula: `Upper nibble = ${hex[0]} (${parseInt(hex[0], 16)}), Lower nibble = ${hex[1]} (${parseInt(hex[1], 16)})`
    };
  }
  function makeAsciiSteps(word, useHexPrompt) {
    return word.split("").map((ch, idx) => {
      const code = ch.charCodeAt(0);
      const hex = byteToHex(code);
      return {
        flavor: useHexPrompt ? "ascii_hex" : "ascii_char",
        targetByte: code,
        promptLabel: `ASCII BYTE ${idx + 1}/${word.length}`,
        targetDisplay: useHexPrompt ? `0x${hex} \u2192 '${ch}'` : `'${ch}' (DEC ${code})`,
        hintFormula: useHexPrompt ? `Match Upper ${hex[0]} and Lower ${hex[1]} nibbles for '${ch}'` : `Flip bits totaling ${code} (0x${hex}) for ASCII '${ch}'`,
        asciiChar: ch
      };
    });
  }
  function makeRgbSteps(colorName, r, g, b, pixelIndices) {
    const fullHex = `#${byteToHex(r)}${byteToHex(g)}${byteToHex(b)}`;
    return [
      {
        flavor: "rgb_r",
        targetByte: r,
        promptLabel: `${colorName} \u2014 RED CHANNEL`,
        targetDisplay: `R: 0x${byteToHex(r)} (${r})`,
        hintFormula: `Red byte of ${fullHex}: Upper ${byteToHex(r)[0]}, Lower ${byteToHex(r)[1]}`,
        rgbColorHex: fullHex,
        rgbChannel: "R",
        rgbPixelIndices: pixelIndices
      },
      {
        flavor: "rgb_g",
        targetByte: g,
        promptLabel: `${colorName} \u2014 GREEN CHANNEL`,
        targetDisplay: `G: 0x${byteToHex(g)} (${g})`,
        hintFormula: `Green byte of ${fullHex}: Upper ${byteToHex(g)[0]}, Lower ${byteToHex(g)[1]}`,
        rgbColorHex: fullHex,
        rgbChannel: "G",
        rgbPixelIndices: pixelIndices
      },
      {
        flavor: "rgb_b",
        targetByte: b,
        promptLabel: `${colorName} \u2014 BLUE CHANNEL`,
        targetDisplay: `B: 0x${byteToHex(b)} (${b})`,
        hintFormula: `Blue byte of ${fullHex}: Upper ${byteToHex(b)[0]}, Lower ${byteToHex(b)[1]}`,
        rgbColorHex: fullHex,
        rgbChannel: "B",
        rgbPixelIndices: pixelIndices
      }
    ];
  }
  var BEACON_MASK = [
    0,
    0,
    1,
    0,
    0,
    0,
    1,
    2,
    1,
    0,
    1,
    2,
    2,
    2,
    1,
    0,
    1,
    2,
    1,
    0,
    0,
    0,
    1,
    0,
    0
  ];
  var ROCKET_MASK = [
    0,
    0,
    1,
    0,
    0,
    0,
    1,
    2,
    1,
    0,
    0,
    1,
    1,
    1,
    0,
    1,
    1,
    2,
    1,
    1,
    0,
    2,
    0,
    2,
    0
  ];
  var SATELLITE_MASK = [
    1,
    1,
    0,
    1,
    1,
    1,
    1,
    2,
    1,
    1,
    0,
    2,
    2,
    2,
    0,
    1,
    1,
    2,
    1,
    1,
    1,
    1,
    0,
    1,
    1
  ];
  function indicesForMaskValue(mask, val) {
    const out = [];
    for (let i = 0; i < mask.length; i++) {
      if (mask[i] === val) out.push(i);
    }
    return out;
  }
  var CAMPAIGN_MISSIONS = [
    {
      id: 1,
      code: "TX-01",
      title: "Orbital Sensor Calibration",
      mode: "SENSOR",
      brief: "Flip the 8-bit switches to match each incoming decimal sensor reading.",
      steps: [
        makeDecimalStep("OXYGEN RESERVE", 13, "kPa"),
        makeDecimalStep("CABIN PRESSURE", 42, "kPa"),
        makeDecimalStep("SOLAR FLUX", 138, "W/m\xB2")
      ]
    },
    {
      id: 2,
      code: "TX-02",
      title: "Hex Nibble Handshake",
      mode: "HEX_ASCII",
      brief: "Convert each 4-bit nibble (8-4-2-1) into hexadecimal digits 0\u2013F.",
      steps: [
        makeHexStep("BEACON HEADER", 58),
        makeHexStep("SYNC KEY", 156),
        makeHexStep("RELAY CHECKSUM", 245)
      ]
    },
    {
      id: 3,
      code: "TX-03",
      title: "Deep-Space ASCII Callsign",
      mode: "HEX_ASCII",
      brief: "Decode 8-bit ASCII bytes to reveal the incoming probe message.",
      steps: makeAsciiSteps("SOL", true)
    },
    {
      id: 4,
      code: "TX-04",
      title: "Emerald Beacon Pixel Badge",
      mode: "RGB_BADGE",
      brief: "Decode the 3-byte RGB color transmission to illuminate the orbital beacon badge.",
      badgeName: "ORBITAL BEACON",
      badgeMask: BEACON_MASK,
      steps: [
        ...makeRgbSteps("OUTER RING", 0, 229, 255, indicesForMaskValue(BEACON_MASK, 1)),
        ...makeRgbSteps("CORE PULSE", 34, 255, 136, indicesForMaskValue(BEACON_MASK, 2))
      ]
    },
    {
      id: 5,
      code: "TX-05",
      title: "Thruster Telemetry Sweep",
      mode: "SENSOR",
      brief: "High-value 8-bit sensor readings detected. Engage upper MSB switches.",
      steps: [
        makeDecimalStep("GYRO RPM", 173, "RPM"),
        makeDecimalStep("ION CHARGE", 219, "mV"),
        makeDecimalStep("MAX SHIELD", 255, "kJ")
      ]
    },
    {
      id: 6,
      code: "TX-06",
      title: "Emergency Distress Packet",
      mode: "HEX_ASCII",
      brief: "Decode the 4-byte ASCII text packet into the terminal log.",
      steps: makeAsciiSteps("PING", false)
    },
    {
      id: 7,
      code: "TX-07",
      title: "Starship Crest RGB Badge",
      mode: "RGB_BADGE",
      brief: "Reconstruct the RGB pixel-art crest from raw 24-bit color streams.",
      badgeName: "STARSHIP CREST",
      badgeMask: ROCKET_MASK,
      steps: [
        ...makeRgbSteps("HULL PLATING", 51, 204, 255, indicesForMaskValue(ROCKET_MASK, 1)),
        ...makeRgbSteps("AFTERBURNER", 255, 153, 0, indicesForMaskValue(ROCKET_MASK, 2))
      ]
    },
    {
      id: 8,
      code: "TX-08",
      title: "Relay Array Satellite Badge",
      mode: "RGB_BADGE",
      brief: "Final campaign transmission: illuminate the deep-space relay insignia.",
      badgeName: "RELAY ARRAY",
      badgeMask: SATELLITE_MASK,
      steps: [
        ...makeRgbSteps("SOLAR WINGS", 32, 128, 255, indicesForMaskValue(SATELLITE_MASK, 1)),
        ...makeRgbSteps("CORE DISH", 34, 255, 170, indicesForMaskValue(SATELLITE_MASK, 2))
      ]
    }
  ];
  var ENDLESS_WORDS = ["NOVA", "BYTE", "DATA", "LINK", "WAVE", "ECHO", "STAR"];
  var ENDLESS_SENSORS = ["RADAR ECHO", "COOLANT FLOW", "ORBIT DRIFT", "FLUX DENSITY", "PHASE LOCK"];
  function getMissionByIndex(index) {
    if (index < CAMPAIGN_MISSIONS.length) {
      return CAMPAIGN_MISSIONS[index];
    }
    const endlessIdx = index - CAMPAIGN_MISSIONS.length;
    const code = `TX-${String(index + 1).padStart(2, "0")}`;
    const mod = endlessIdx % 3;
    if (mod === 0) {
      const seed = (endlessIdx * 53 + 37) % 200;
      const vals = [(seed * 3 + 19) % 240 + 12, (seed * 7 + 83) % 240 + 15, (seed * 11 + 131) % 240 + 15];
      return {
        id: index + 1,
        code,
        title: `Deep-Space Sweep #${endlessIdx + 1}`,
        mode: "SENSOR",
        brief: "Match each incoming decimal sensor reading on the 8-bit switchbay.",
        steps: vals.map((v, i) => makeDecimalStep(ENDLESS_SENSORS[(endlessIdx + i) % ENDLESS_SENSORS.length], v, "u"))
      };
    }
    if (mod === 1) {
      const word = ENDLESS_WORDS[endlessIdx % ENDLESS_WORDS.length];
      return {
        id: index + 1,
        code,
        title: `Encrypted ASCII Burst #${endlessIdx + 1}`,
        mode: "HEX_ASCII",
        brief: "Decode each incoming hex byte into readable ASCII characters.",
        steps: makeAsciiSteps(word, endlessIdx % 2 === 0)
      };
    }
    const masks = [BEACON_MASK, ROCKET_MASK, SATELLITE_MASK];
    const mask = masks[endlessIdx % masks.length];
    const c1 = [0, 221, 170];
    const c2 = [255, 102, 51];
    return {
      id: index + 1,
      code,
      title: `Orbital Badge Relay #${endlessIdx + 1}`,
      mode: "RGB_BADGE",
      brief: "Decode the RGB color channels to illuminate the badge matrix.",
      badgeName: `SECTOR ${endlessIdx + 9} BADGE`,
      badgeMask: mask,
      steps: [
        ...makeRgbSteps("PRIMARY PIXELS", c1[0], c1[1], c1[2], indicesForMaskValue(mask, 1)),
        ...makeRgbSteps("ACCENT PIXELS", c2[0], c2[1], c2[2], indicesForMaskValue(mask, 2))
      ]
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
    bgm: "assets/audio/station_bgm.mp3",
    toggle_on: "assets/audio/sfx_toggle_on.wav",
    toggle_off: "assets/audio/sfx_toggle_off.wav",
    ui: "assets/audio/sfx_ui.wav",
    submit: "assets/audio/sfx_submit.wav",
    success: "assets/audio/sfx_success.wav",
    error: "assets/audio/sfx_error.wav",
    mission_clear: "assets/audio/sfx_mission_clear.wav",
    gameover: "assets/audio/sfx_gameover.wav"
  };
  var StationAudio = class {
    mgr;
    loaded = false;
    loadingPromise = null;
    bgmStarted = false;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.72,
        muteStorageKey: "orbital_byte_decoder_muted",
        defaultSfxMinGapMs: 28
      });
    }
    unlockAndStartBgm() {
      this.mgr.unlock();
      if (!this.loadingPromise) {
        this.loadingPromise = this.mgr.load(TRACKS).then(() => {
          this.loaded = true;
          if (!this.bgmStarted) {
            this.bgmStarted = true;
            this.mgr.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
          }
        });
      } else if (this.loaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 400 });
      }
    }
    playToggle(isOn, bitIndex) {
      this.unlockAndStartBgm();
      const rate = 0.85 + bitIndex * 0.045;
      this.mgr.playSfx(isOn ? "toggle_on" : "toggle_off", { rate, volume: 0.7 });
    }
    playUi() {
      this.unlockAndStartBgm();
      this.mgr.playSfx("ui", { volume: 0.55 });
    }
    playSubmit() {
      this.unlockAndStartBgm();
      this.mgr.playSfx("submit", { volume: 0.6 });
    }
    playSuccess() {
      this.unlockAndStartBgm();
      this.mgr.playSfx("success", { volume: 0.78 });
    }
    playError() {
      this.unlockAndStartBgm();
      this.mgr.playSfx("error", { volume: 0.8 });
    }
    playMissionClear() {
      this.unlockAndStartBgm();
      this.mgr.playSfx("mission_clear", { volume: 0.85 });
    }
    playGameOver() {
      this.unlockAndStartBgm();
      this.mgr.playSfx("gameover", { volume: 0.8 });
    }
    toggleMute() {
      this.mgr.unlock();
      const muted = this.mgr.toggleMute();
      if (!muted && this.loaded && !this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 300 });
      }
      return muted;
    }
    isMuted() {
      return this.mgr.isMuted();
    }
  };

  // src/canvasBg.ts
  var MATRIX_GLYPHS = "0101010101ABCDEF";
  var ConsoleCanvasBackdrop = class {
    canvas;
    ctx;
    bgImage;
    bgReady = false;
    width = 1280;
    height = 720;
    dpr = 1;
    time = 0;
    columns = [];
    particles = [];
    flashAlpha = 0;
    flashColor = "#22ff88";
    activeByte = 0;
    powerLevel = 100;
    constructor(canvas) {
      this.canvas = canvas;
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Could not acquire 2D canvas context");
      }
      this.ctx = context;
      this.bgImage = new Image();
      this.bgImage.onload = () => {
        this.bgReady = true;
      };
      this.bgImage.src = "assets/backgrounds/station_backdrop.png";
      this.resize();
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(320, Math.floor(rect.width || window.innerWidth));
      this.height = Math.max(240, Math.floor(rect.height || window.innerHeight));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.initRainColumns();
    }
    initRainColumns() {
      const count = Math.max(14, Math.min(34, Math.floor(this.width / 46)));
      this.columns = [];
      for (let i = 0; i < count; i++) {
        const len = 5 + i % 5;
        const chars = [];
        for (let j = 0; j < len; j++) {
          chars.push(MATRIX_GLYPHS[(i * 7 + j * 3) % MATRIX_GLYPHS.length]);
        }
        this.columns.push({
          x: (i + 0.5) / count * this.width,
          y: i * 97 % this.height,
          speed: 22 + i % 5 * 9,
          chars,
          alpha: 0.08 + i % 3 * 0.04
        });
      }
    }
    setTelemetry(activeByte, powerLevel) {
      this.activeByte = activeByte;
      this.powerLevel = powerLevel;
    }
    triggerBurst(type) {
      const color = type === "error" ? "#ff4d6d" : type === "mission" ? "#00e5ff" : "#22ff88";
      this.flashColor = color;
      this.flashAlpha = type === "mission" ? 0.24 : 0.16;
      const cx = this.width * 0.5;
      const cy = this.height * 0.52;
      const count = type === "mission" ? 32 : 18;
      for (let i = 0; i < count; i++) {
        const angle = Math.PI * 2 * i / count + i % 3 * 0.12;
        const speed = 90 + i % 5 * 45;
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.65 + i % 4 * 0.12,
          maxLife: 0.9,
          color,
          size: 2.5 + i % 3
        });
      }
    }
    step(dt) {
      const clamped = Math.min(Math.max(dt, 0), 0.1);
      this.time += clamped;
      for (const col of this.columns) {
        col.y += col.speed * clamped;
        if (col.y - col.chars.length * 18 > this.height) {
          col.y = -20;
        }
      }
      if (this.flashAlpha > 0) {
        this.flashAlpha = Math.max(0, this.flashAlpha - clamped * 0.55);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * clamped;
        p.y += p.vy * clamped;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= clamped;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }
    render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.fillStyle = "#060d14";
      ctx.fillRect(0, 0, this.width, this.height);
      if (this.bgReady && this.bgImage.naturalWidth > 0) {
        const imgAspect = this.bgImage.naturalWidth / this.bgImage.naturalHeight;
        const viewAspect = this.width / this.height;
        let dw = this.width;
        let dh = this.height;
        let dx = 0;
        let dy = 0;
        if (viewAspect > imgAspect) {
          dw = this.width;
          dh = this.width / imgAspect;
          dy = (this.height - dh) * 0.5;
        } else {
          dh = this.height;
          dw = this.height * imgAspect;
          dx = (this.width - dw) * 0.5;
        }
        ctx.globalAlpha = 0.86;
        ctx.drawImage(this.bgImage, dx, dy, dw, dh);
        ctx.globalAlpha = 1;
      }
      const grad = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        Math.min(this.width, this.height) * 0.15,
        this.width * 0.5,
        this.height * 0.5,
        Math.max(this.width, this.height) * 0.72
      );
      grad.addColorStop(0, "rgba(6, 14, 22, 0.35)");
      grad.addColorStop(1, "rgba(3, 7, 12, 0.72)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.font = '13px "Space Mono", monospace';
      ctx.textAlign = "center";
      for (const col of this.columns) {
        for (let j = 0; j < col.chars.length; j++) {
          const cy = col.y - j * 18;
          if (cy < -20 || cy > this.height + 20) continue;
          const fade = 1 - j / col.chars.length;
          ctx.fillStyle = j === 0 ? `rgba(0, 229, 255, ${(col.alpha * 1.9).toFixed(3)})` : `rgba(34, 255, 136, ${(col.alpha * fade).toFixed(3)})`;
          ctx.fillText(col.chars[j], col.x, cy);
        }
      }
      const waveY = this.height - 22;
      const freqFactor = 0.015 + this.activeByte / 255 * 0.028;
      const amp = 5 + this.activeByte / 255 * 7;
      ctx.beginPath();
      for (let x = 0; x <= this.width; x += 8) {
        const y = waveY + Math.sin(x * freqFactor + this.time * 3.2) * amp * Math.sin(x / this.width * Math.PI);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = this.powerLevel <= 25 ? "rgba(255, 77, 109, 0.35)" : "rgba(0, 229, 255, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      for (const p of this.particles) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      if (this.flashAlpha > 5e-3) {
        ctx.fillStyle = this.flashColor;
        ctx.globalAlpha = this.flashAlpha;
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
      for (let y = 0; y < this.height; y += 4) {
        ctx.fillRect(0, y, this.width, 1);
      }
      ctx.restore();
    }
  };

  // src/main.ts
  var DEFAULT_SAVE = {
    highScore: 0,
    bestMission: 0,
    totalDecoded: 0
  };
  var BIT_WEIGHTS = [128, 64, 32, 16, 8, 4, 2, 1];
  var NIBBLE_WEIGHTS = [8, 4, 2, 1, 8, 4, 2, 1];
  var OrbitalByteDecoderApp = class {
    audio;
    backdrop;
    screen = "title";
    paused = false;
    score = 0;
    highScore = 0;
    bestMission = 0;
    totalDecodedLifetime = 0;
    power = 100;
    streak = 0;
    bestStreak = 0;
    decodedCount = 0;
    missionIndex = 0;
    stepIndex = 0;
    currentMission = getMissionByIndex(0);
    currentByte = 0;
    cheatSheetOpen = false;
    // ASCII message accumulation for current mission
    asciiBuffer = [];
    // RGB badge pixel colors (25 cells) & live channel accumulation
    pixelColors = new Array(25).fill(null);
    currentRgb = { r: 0, g: 0, b: 0 };
    // Terminal log
    logEntries = [];
    nextLogId = 1;
    // Gamepad cursor & button edge tracking
    gpCursor = -1;
    gpPrevButtons = [];
    // Animation loop
    lastTs = 0;
    rafId = 0;
    toastTimer = 0;
    // DOM references
    appShell;
    titleOverlay;
    gameoverOverlay;
    refOverlay;
    missionToast;
    hudMissionCode;
    hudMissionTitle;
    hudScore;
    hudStreak;
    hudPowerPct;
    hudPowerFill;
    btnMute;
    btnRef;
    modeBadge;
    targetSub;
    targetValue;
    targetHint;
    stepProgress;
    numberlineFill;
    numberlineTargetPin;
    feedbackBar;
    upperNibbleHex;
    lowerNibbleHex;
    switchButtons = [];
    roDec;
    roHex;
    roAsc;
    roSumFormula;
    logCount;
    asciiStreamBar;
    asciiChars;
    terminalLog;
    badgeName;
    pixelCells = [];
    rgbSwatch;
    rgbHexLabel;
    rgbBarR;
    rgbBarG;
    rgbBarB;
    rgbValR;
    rgbValG;
    rgbValB;
    titleHighscore;
    goScore;
    goDecoded;
    goHighscore;
    constructor() {
      const canvas = document.getElementById("bg-canvas");
      this.backdrop = new ConsoleCanvasBackdrop(canvas);
      this.audio = new StationAudio();
      this.bindDom();
      this.buildSwitches();
      this.buildPixelGrid();
      this.buildReferenceTable();
      this.attachEvents();
      this.updateDeviceCopy();
      this.hydrateSave();
      this.registerWindowHandle();
      this.setStandbyBadge();
      this.syncAllUi();
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
    bindDom() {
      const q = (id) => document.getElementById(id);
      this.appShell = q("app-shell");
      this.titleOverlay = q("title-overlay");
      this.gameoverOverlay = q("gameover-overlay");
      this.refOverlay = q("ref-overlay");
      this.missionToast = q("mission-toast");
      this.hudMissionCode = q("hud-mission-code");
      this.hudMissionTitle = q("hud-mission-title");
      this.hudScore = q("hud-score");
      this.hudStreak = q("hud-streak");
      this.hudPowerPct = q("hud-power-pct");
      this.hudPowerFill = q("hud-power-fill");
      this.btnMute = q("btn-mute");
      this.btnRef = q("btn-ref");
      this.modeBadge = q("mode-badge");
      this.targetSub = q("target-sub");
      this.targetValue = q("target-value");
      this.targetHint = q("target-hint");
      this.stepProgress = q("step-progress");
      this.numberlineFill = q("numberline-fill");
      this.numberlineTargetPin = q("numberline-target-pin");
      this.feedbackBar = q("feedback-bar");
      this.upperNibbleHex = q("upper-nibble-hex");
      this.lowerNibbleHex = q("lower-nibble-hex");
      this.roDec = q("ro-dec");
      this.roHex = q("ro-hex");
      this.roAsc = q("ro-asc");
      this.roSumFormula = q("ro-sum-formula");
      this.logCount = q("log-count");
      this.asciiStreamBar = q("ascii-stream-bar");
      this.asciiChars = q("ascii-chars");
      this.terminalLog = q("terminal-log");
      this.badgeName = q("badge-name");
      this.rgbSwatch = q("rgb-swatch");
      this.rgbHexLabel = q("rgb-hex-label");
      this.rgbBarR = q("rgb-bar-r");
      this.rgbBarG = q("rgb-bar-g");
      this.rgbBarB = q("rgb-bar-b");
      this.rgbValR = q("rgb-val-r");
      this.rgbValG = q("rgb-val-g");
      this.rgbValB = q("rgb-val-b");
      this.titleHighscore = q("title-highscore");
      this.goScore = q("go-score");
      this.goDecoded = q("go-decoded");
      this.goHighscore = q("go-highscore");
    }
    buildSwitches() {
      const upperContainer = document.getElementById("upper-switches");
      const lowerContainer = document.getElementById("lower-switches");
      upperContainer.innerHTML = "";
      lowerContainer.innerHTML = "";
      this.switchButtons = [];
      for (let i = 0; i < 8; i++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "bit-switch";
        btn.dataset.bitIndex = String(i);
        btn.setAttribute("aria-label", `Toggle bit ${BIT_WEIGHTS[i]}`);
        btn.innerHTML = `
        <span class="bit-weight">${BIT_WEIGHTS[i]}</span>
        <span class="bit-led"></span>
        <span class="bit-digit">0</span>
        <span class="bit-sub"><span>\xD7${NIBBLE_WEIGHTS[i]}</span><span class="bit-key">${i + 1}</span></span>
      `;
        btn.addEventListener("click", () => {
          if (this.screen !== "playing" || this.cheatSheetOpen) return;
          this.toggleBit(i);
        });
        if (i < 4) upperContainer.appendChild(btn);
        else lowerContainer.appendChild(btn);
        this.switchButtons.push(btn);
      }
    }
    buildPixelGrid() {
      const grid = document.getElementById("pixel-grid");
      grid.innerHTML = "";
      this.pixelCells = [];
      for (let i = 0; i < 25; i++) {
        const cell = document.createElement("div");
        cell.className = "px-cell";
        grid.appendChild(cell);
        this.pixelCells.push(cell);
      }
    }
    buildReferenceTable() {
      const table = document.getElementById("ref-hex-table");
      table.innerHTML = "";
      for (let i = 0; i < 16; i++) {
        const cell = document.createElement("div");
        cell.className = "hex-cell";
        const bin = i.toString(2).padStart(4, "0");
        const hex = nibbleToHex(i);
        cell.innerHTML = `<span>${bin}</span><b>${hex}</b>`;
        table.appendChild(cell);
      }
    }
    updateDeviceCopy() {
      const coarse = window.matchMedia?.("(pointer: coarse)").matches;
      const titleHint = document.getElementById("title-controls-hint");
      const bayHint = document.getElementById("switchbay-keys-hint");
      if (coarse) {
        if (titleHint) titleHint.textContent = "Tap switches to flip bits \u2022 Tap TRANSMIT to decode";
        if (bayHint) bayHint.textContent = "TAP SWITCHES TO FLIP BITS";
      }
    }
    async hydrateSave() {
      try {
        const saved = await loadState("orbital_byte_decoder_save", DEFAULT_SAVE);
        if (saved && typeof saved === "object") {
          this.highScore = Number.isFinite(saved.highScore) ? saved.highScore : 0;
          this.bestMission = Number.isFinite(saved.bestMission) ? saved.bestMission : 0;
          this.totalDecodedLifetime = Number.isFinite(saved.totalDecoded) ? saved.totalDecoded : 0;
        }
        this.syncTitleHighScore();
      } catch {
      }
    }
    persistSave() {
      this.highScore = Math.max(this.highScore, this.score);
      this.bestMission = Math.max(this.bestMission, this.missionIndex + 1);
      const payload = {
        highScore: this.highScore,
        bestMission: this.bestMission,
        totalDecoded: this.totalDecodedLifetime
      };
      void saveState("orbital_byte_decoder_save", payload);
    }
    syncTitleHighScore() {
      if (this.highScore > 0) {
        this.titleHighscore.textContent = `STATION RECORD: ${this.highScore} PTS \u2022 MISSION TX-${String(this.bestMission).padStart(2, "0")}`;
      } else {
        this.titleHighscore.textContent = "DEEP-SPACE TELEMETRY BAY READY";
      }
    }
    attachEvents() {
      window.addEventListener("resize", () => this.backdrop.resize());
      document.getElementById("start-btn").addEventListener("click", () => {
        this.startGame();
      });
      document.getElementById("restart-btn").addEventListener("click", () => {
        this.startGame();
      });
      document.getElementById("btn-clear").addEventListener("click", () => {
        if (this.screen !== "playing") return;
        this.audio.playUi();
        this.setBits(0);
      });
      document.getElementById("btn-transmit").addEventListener("click", () => {
        if (this.screen !== "playing") return;
        this.submitAnswer();
      });
      this.btnRef.addEventListener("click", () => {
        this.audio.playUi();
        this.setCheatSheet(!this.cheatSheetOpen);
      });
      document.getElementById("btn-ref-close").addEventListener("click", () => {
        this.audio.playUi();
        this.setCheatSheet(false);
      });
      this.btnMute.addEventListener("click", () => {
        this.audio.toggleMute();
        this.syncMuteButton();
      });
      window.addEventListener("keydown", (e) => {
        if (e.repeat) return;
        if (this.screen === "title") {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            this.startGame();
          }
          return;
        }
        if (this.screen === "gameover") {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            this.startGame();
          }
          return;
        }
        if (e.key === "Escape" && this.cheatSheetOpen) {
          e.preventDefault();
          this.setCheatSheet(false);
          return;
        }
        if (e.key === "r" || e.key === "R") {
          e.preventDefault();
          this.audio.playUi();
          this.setCheatSheet(!this.cheatSheetOpen);
          return;
        }
        if (e.key === "m" || e.key === "M") {
          e.preventDefault();
          this.audio.toggleMute();
          this.syncMuteButton();
          return;
        }
        if (this.cheatSheetOpen) return;
        if (e.key >= "1" && e.key <= "8") {
          e.preventDefault();
          this.toggleBit(parseInt(e.key, 10) - 1);
        } else if (e.key === "0" || e.key === "Backspace" || e.key === "c" || e.key === "C") {
          e.preventDefault();
          this.audio.playUi();
          this.setBits(0);
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.submitAnswer();
        }
      });
    }
    startGame() {
      this.audio.unlockAndStartBgm();
      this.audio.playUi();
      this.screen = "playing";
      this.score = 0;
      this.power = 100;
      this.streak = 0;
      this.bestStreak = 0;
      this.decodedCount = 0;
      this.missionIndex = 0;
      this.stepIndex = 0;
      this.currentByte = 0;
      this.logEntries = [];
      this.nextLogId = 1;
      this.cheatSheetOpen = false;
      this.titleOverlay.classList.add("hidden");
      this.gameoverOverlay.classList.add("hidden");
      this.refOverlay.classList.add("hidden");
      this.appShell.classList.remove("hidden-hud");
      this.loadMission(0);
      this.pushLog("SYS", "00000000", "0x00", "BAY ONLINE \u2014 LINK READY", "info");
      this.setFeedback("Flip 8-bit switches to build the target byte, then press TRANSMIT.", "neutral");
      this.syncAllUi();
    }
    loadMission(index) {
      this.missionIndex = index;
      this.stepIndex = 0;
      this.currentMission = getMissionByIndex(index);
      this.currentByte = 0;
      this.asciiBuffer = [];
      this.currentRgb = { r: 0, g: 0, b: 0 };
      if (this.currentMission.mode === "RGB_BADGE") {
        this.pixelColors = new Array(25).fill(null);
        this.badgeName.textContent = this.currentMission.badgeName || "RGB BADGE";
      } else if (this.pixelColors.every((c) => c === null)) {
        this.setStandbyBadge();
      }
      this.syncAllUi();
    }
    setStandbyBadge() {
      const pattern = [
        0,
        0,
        1,
        0,
        0,
        0,
        1,
        2,
        1,
        0,
        1,
        2,
        2,
        2,
        1,
        0,
        1,
        2,
        1,
        0,
        0,
        0,
        1,
        0,
        0
      ];
      this.pixelColors = pattern.map(
        (v) => v === 1 ? "rgba(0, 229, 255, 0.35)" : v === 2 ? "rgba(34, 255, 136, 0.4)" : null
      );
      this.badgeName.textContent = "STANDBY";
    }
    setCheatSheet(open) {
      this.cheatSheetOpen = open;
      this.refOverlay.classList.toggle("hidden", !open);
      this.btnRef.classList.toggle("active", open);
    }
    toggleBit(bitIndex) {
      const mask = BIT_WEIGHTS[bitIndex];
      const nextByte = this.currentByte ^ mask;
      const turnedOn = (nextByte & mask) !== 0;
      this.currentByte = nextByte;
      this.audio.playToggle(turnedOn, bitIndex);
      if (navigator.vibrate) {
        try {
          navigator.vibrate(10);
        } catch {
        }
      }
      this.syncSwitchbayAndReadouts();
    }
    setBits(byteValue) {
      this.currentByte = byteValue & 255;
      this.syncSwitchbayAndReadouts();
    }
    submitAnswer() {
      if (this.screen !== "playing") return;
      const step = this.currentMission.steps[this.stepIndex];
      if (!step) return;
      const sent = this.currentByte & 255;
      const expected = step.targetByte & 255;
      if (sent === expected) {
        this.handleCorrectDecode(step, sent);
      } else {
        this.handleWrongDecode(sent, expected);
      }
    }
    handleCorrectDecode(step, sent) {
      this.streak += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      this.decodedCount += 1;
      this.totalDecodedLifetime += 1;
      const pts = 100 + (this.streak - 1) * 25;
      this.score += pts;
      this.power = Math.min(100, this.power + 8);
      const binStr = byteToBinary(sent);
      const hexStr = `0x${byteToHex(sent)}`;
      let decodedLabel = `${sent}`;
      if (step.flavor === "hex") {
        decodedLabel = hexStr;
      } else if (step.asciiChar) {
        this.asciiBuffer.push(step.asciiChar);
        decodedLabel = `ASCII '${step.asciiChar}'`;
      } else if (step.rgbChannel) {
        if (step.rgbChannel === "R") this.currentRgb.r = sent;
        if (step.rgbChannel === "G") this.currentRgb.g = sent;
        if (step.rgbChannel === "B") this.currentRgb.b = sent;
        decodedLabel = `${step.rgbChannel}=${byteToHex(sent)}`;
        if (step.rgbPixelIndices) {
          const liveHex = `#${byteToHex(this.currentRgb.r)}${byteToHex(this.currentRgb.g)}${byteToHex(this.currentRgb.b)}`;
          for (const idx of step.rgbPixelIndices) {
            this.pixelColors[idx] = liveHex;
          }
        }
        if (step.rgbChannel === "B") {
          this.currentRgb = { r: 0, g: 0, b: 0 };
        }
      }
      this.pushLog(this.currentMission.code, binStr, hexStr, decodedLabel, "success");
      this.stepIndex += 1;
      this.currentByte = 0;
      if (this.stepIndex >= this.currentMission.steps.length) {
        this.score += 250;
        this.audio.playMissionClear();
        this.backdrop.triggerBurst("mission");
        this.showToast(`${this.currentMission.code} DECODED! +250 BONUS`);
        if (this.asciiBuffer.length > 0) {
          this.pushLog("MSG", "COMPLETE", "ASCII", `"${this.asciiBuffer.join("")}"`, "info");
        } else if (this.currentMission.mode === "RGB_BADGE") {
          this.pushLog("RGB", "ILLUMINATED", "BADGE", this.currentMission.badgeName || "COMPLETE", "info");
        }
        this.persistSave();
        this.loadMission(this.missionIndex + 1);
        this.setFeedback(
          `Transmission locked! Loading ${this.currentMission.code}: ${this.currentMission.title}.`,
          "ok"
        );
      } else {
        this.audio.playSuccess();
        this.backdrop.triggerBurst("success");
        this.setFeedback(`DECODED ${hexStr} (+${pts} PTS) \u2022 Ready for next byte.`, "ok");
        this.persistSave();
        this.syncAllUi();
      }
    }
    handleWrongDecode(sent, expected) {
      this.streak = 0;
      this.power = Math.max(0, this.power - 18);
      this.audio.playError();
      this.backdrop.triggerBurst("error");
      const diff = expected - sent;
      const dirHint = diff > 0 ? `add +${diff}` : `subtract ${Math.abs(diff)}`;
      const sentHex = `0x${byteToHex(sent)}`;
      this.pushLog("ERR", byteToBinary(sent), sentHex, `MISMATCH (-18% PWR)`, "warn");
      this.setFeedback(
        `SIGNAL MISMATCH: Sent ${sent} (${sentHex}) \u2014 ${dirHint} to lock signal! (-18% Power)`,
        "err"
      );
      if (this.power <= 0) {
        this.triggerGameOver();
      } else {
        this.syncAllUi();
      }
    }
    triggerGameOver() {
      this.screen = "gameover";
      this.audio.playGameOver();
      this.persistSave();
      this.goScore.textContent = String(this.score);
      this.goDecoded.textContent = String(this.decodedCount);
      this.goHighscore.textContent = String(this.highScore);
      this.gameoverOverlay.classList.remove("hidden");
      this.syncAllUi();
    }
    pushLog(tag, binary, hex, decoded, tone) {
      const now = /* @__PURE__ */ new Date();
      const ts = `${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
      this.logEntries.unshift({
        id: this.nextLogId++,
        timestamp: ts,
        tag,
        binary,
        hex,
        decoded,
        tone
      });
      if (this.logEntries.length > 24) {
        this.logEntries.pop();
      }
      this.renderLog();
    }
    renderLog() {
      this.logCount.textContent = `${this.decodedCount} BYTES`;
      this.terminalLog.innerHTML = "";
      for (const entry of this.logEntries) {
        const row = document.createElement("div");
        row.className = `log-row ${entry.tone}`;
        row.innerHTML = `
        <span class="log-tag">[${entry.tag}]</span>
        <span class="log-bin">${entry.binary}</span>
        <span class="log-decoded">${entry.decoded}</span>
      `;
        this.terminalLog.appendChild(row);
      }
    }
    setFeedback(msg, tone) {
      this.feedbackBar.textContent = msg;
      this.feedbackBar.classList.remove("ok", "err");
      if (tone === "ok") this.feedbackBar.classList.add("ok");
      if (tone === "err") this.feedbackBar.classList.add("err");
    }
    showToast(msg) {
      this.missionToast.textContent = msg;
      this.missionToast.classList.add("show");
      this.toastTimer = 2.4;
    }
    syncMuteButton() {
      const muted = this.audio.isMuted();
      this.btnMute.textContent = muted ? "MUTED" : "SFX ON";
      this.btnMute.classList.toggle("active", !muted);
    }
    syncAllUi() {
      const m = this.currentMission;
      const step = m.steps[this.stepIndex] ?? m.steps[0];
      const modeShort = m.mode === "SENSOR" ? "SENSOR" : m.mode === "HEX_ASCII" ? "HEX/ASCII" : "RGB BADGE";
      this.hudMissionCode.textContent = `${m.code} // ${modeShort}`;
      this.hudMissionTitle.textContent = m.title;
      this.hudScore.textContent = String(this.score);
      this.hudStreak.textContent = `${this.streak}x`;
      this.hudPowerPct.textContent = `${Math.round(this.power)}%`;
      this.hudPowerPct.classList.toggle("low", this.power <= 30);
      this.hudPowerFill.style.width = `${Math.max(0, Math.min(100, this.power))}%`;
      this.hudPowerFill.classList.remove("warn", "low");
      if (this.power <= 30) this.hudPowerFill.classList.add("low");
      else if (this.power <= 60) this.hudPowerFill.classList.add("warn");
      this.syncMuteButton();
      this.modeBadge.textContent = m.mode === "SENSOR" ? "SENSOR MODE" : m.mode === "HEX_ASCII" ? "HEX & ASCII MODE" : "RGB BADGE MODE";
      this.modeBadge.classList.remove("hex", "rgb");
      if (m.mode === "HEX_ASCII") this.modeBadge.classList.add("hex");
      if (m.mode === "RGB_BADGE") this.modeBadge.classList.add("rgb");
      if (step) {
        this.targetSub.textContent = step.promptLabel;
        this.targetValue.textContent = step.targetDisplay;
        this.targetHint.textContent = step.hintFormula;
        const targetPct = step.targetByte / 255 * 100;
        this.numberlineTargetPin.style.left = `${targetPct}%`;
      }
      this.stepProgress.innerHTML = "";
      for (let i = 0; i < m.steps.length; i++) {
        const pip = document.createElement("span");
        pip.className = "step-pip";
        if (i < this.stepIndex) pip.classList.add("done");
        else if (i === this.stepIndex) pip.classList.add("current");
        this.stepProgress.appendChild(pip);
      }
      const isAsciiMission = m.steps.some((s) => Boolean(s.asciiChar));
      this.asciiStreamBar.classList.toggle("hidden", !isAsciiMission);
      if (isAsciiMission) {
        const totalChars = m.steps.length;
        let display = "";
        for (let i = 0; i < totalChars; i++) {
          display += this.asciiBuffer[i] ?? "_";
        }
        this.asciiChars.textContent = display;
      }
      this.syncSwitchbayAndReadouts();
      this.syncRgbPanel();
    }
    syncSwitchbayAndReadouts() {
      const val = this.currentByte & 255;
      const upper = val >> 4 & 15;
      const lower = val & 15;
      for (let i = 0; i < 8; i++) {
        const isOn = (val & BIT_WEIGHTS[i]) !== 0;
        const btn = this.switchButtons[i];
        btn.classList.toggle("on", isOn);
        btn.classList.toggle("selected-gp", this.gpCursor === i);
        const digitEl = btn.querySelector(".bit-digit");
        if (digitEl) digitEl.textContent = isOn ? "1" : "0";
      }
      this.upperNibbleHex.textContent = `${nibbleToHex(upper)} (${upper})`;
      this.lowerNibbleHex.textContent = `${nibbleToHex(lower)} (${lower})`;
      this.roDec.textContent = String(val);
      this.roHex.textContent = `0x${byteToHex(val)}`;
      this.roAsc.textContent = byteToAsciiDisplay(val);
      this.roSumFormula.textContent = `SUM: ${describePlaceValues(val)}`;
      this.numberlineFill.style.width = `${val / 255 * 100}%`;
      this.backdrop.setTelemetry(val, this.power);
      this.syncRgbPanel();
    }
    syncRgbPanel() {
      const step = this.currentMission.steps[this.stepIndex];
      let r = this.currentRgb.r;
      let g = this.currentRgb.g;
      let b = this.currentRgb.b;
      if (step?.rgbChannel === "R") r = this.currentByte;
      else if (step?.rgbChannel === "G") g = this.currentByte;
      else if (step?.rgbChannel === "B") b = this.currentByte;
      const hexColor = `#${byteToHex(r)}${byteToHex(g)}${byteToHex(b)}`;
      this.rgbSwatch.style.background = hexColor;
      this.rgbSwatch.style.boxShadow = `0 0 12px ${hexColor}`;
      this.rgbHexLabel.textContent = hexColor;
      this.rgbBarR.style.width = `${r / 255 * 100}%`;
      this.rgbBarG.style.width = `${g / 255 * 100}%`;
      this.rgbBarB.style.width = `${b / 255 * 100}%`;
      this.rgbValR.textContent = byteToHex(r);
      this.rgbValG.textContent = byteToHex(g);
      this.rgbValB.textContent = byteToHex(b);
      const liveIndices = step?.rgbPixelIndices ?? [];
      for (let i = 0; i < 25; i++) {
        const cell = this.pixelCells[i];
        let color = this.pixelColors[i];
        if (step?.rgbChannel && liveIndices.includes(i)) {
          color = hexColor;
        }
        if (color) {
          cell.classList.add("lit");
          cell.style.background = color;
          cell.style.boxShadow = `0 0 8px ${color}`;
        } else {
          cell.classList.remove("lit");
          cell.style.background = "rgba(255, 255, 255, 0.05)";
          cell.style.boxShadow = "none";
        }
      }
    }
    pollGamepad() {
      if (!navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const gp = pads?.[0];
      if (!gp) return;
      const pressed = (idx) => {
        const cur = Boolean(gp.buttons[idx]?.pressed);
        const prev = Boolean(this.gpPrevButtons[idx]);
        return cur && !prev;
      };
      if (this.screen !== "playing") {
        if (pressed(0) || pressed(9)) {
          this.startGame();
        }
      } else if (!this.cheatSheetOpen) {
        if (pressed(14)) {
          this.gpCursor = this.gpCursor <= 0 ? 7 : this.gpCursor - 1;
          this.syncSwitchbayAndReadouts();
        } else if (pressed(15)) {
          this.gpCursor = this.gpCursor < 0 || this.gpCursor >= 7 ? 0 : this.gpCursor + 1;
          this.syncSwitchbayAndReadouts();
        } else if (pressed(0)) {
          if (this.gpCursor < 0) this.gpCursor = 0;
          this.toggleBit(this.gpCursor);
        } else if (pressed(2)) {
          this.audio.playUi();
          this.setBits(0);
        } else if (pressed(3) || pressed(9)) {
          this.submitAnswer();
        }
      }
      this.gpPrevButtons = gp.buttons.map((b) => Boolean(b?.pressed));
    }
    stepSim(dt) {
      if (this.paused) return;
      this.backdrop.step(dt);
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) {
          this.missionToast.classList.remove("show");
        }
      }
    }
    loop = (ts) => {
      const dt = Math.min((ts - this.lastTs) / 1e3, 0.1);
      this.lastTs = ts;
      this.pollGamepad();
      this.stepSim(dt);
      this.backdrop.render();
      this.rafId = requestAnimationFrame(this.loop);
    };
    getStateSnapshot() {
      const step = this.currentMission.steps[this.stepIndex];
      return {
        screen: this.screen,
        score: this.score,
        highScore: this.highScore,
        lives: Math.round(this.power),
        power: Math.round(this.power),
        streak: this.streak,
        bestStreak: this.bestStreak,
        missionIndex: this.missionIndex,
        missionCode: this.currentMission.code,
        missionMode: this.currentMission.mode,
        stepIndex: this.stepIndex,
        totalSteps: this.currentMission.steps.length,
        currentByte: this.currentByte,
        targetByte: step ? step.targetByte : 0,
        decodedCount: this.decodedCount,
        muted: this.audio.isMuted(),
        cheatSheetOpen: this.cheatSheetOpen,
        player: {
          x: 0,
          y: 0,
          power: Math.round(this.power),
          currentByte: this.currentByte
        }
      };
    }
    registerWindowHandle() {
      const app = this;
      const handle = {
        get state() {
          return app.getStateSnapshot();
        },
        sim(seconds) {
          const steps = Math.max(1, Math.ceil(seconds / 0.016));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            app.stepSim(dt);
          }
          app.backdrop.render();
        },
        pause() {
          app.paused = true;
        },
        resume() {
          app.paused = false;
        },
        startGame() {
          app.startGame();
        },
        setBits(byteValue) {
          app.setBits(byteValue);
        },
        submit() {
          app.submitAnswer();
        }
      };
      window.game = handle;
    }
  };
  document.addEventListener("DOMContentLoaded", () => {
    const init = () => {
      new OrbitalByteDecoderApp();
    };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(init, init);
    } else {
      init();
    }
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi9zcmMvbWlzc2lvbnMudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8udHMiLCAiLi4vc3JjL2NhbnZhc0JnLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICJpbXBvcnQgeyBNaXNzaW9uLCBEZWNvZGVTdGVwIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBmdW5jdGlvbiBieXRlVG9CaW5hcnkobjogbnVtYmVyKTogc3RyaW5nIHtcbiAgcmV0dXJuIChuICYgMHhmZikudG9TdHJpbmcoMikucGFkU3RhcnQoOCwgJzAnKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGJ5dGVUb0hleChuOiBudW1iZXIpOiBzdHJpbmcge1xuICByZXR1cm4gKG4gJiAweGZmKS50b1N0cmluZygxNikudG9VcHBlckNhc2UoKS5wYWRTdGFydCgyLCAnMCcpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gbmliYmxlVG9IZXgobjogbnVtYmVyKTogc3RyaW5nIHtcbiAgcmV0dXJuIChuICYgMHgwZikudG9TdHJpbmcoMTYpLnRvVXBwZXJDYXNlKCk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBieXRlVG9Bc2NpaURpc3BsYXkobjogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3QgYiA9IG4gJiAweGZmO1xuICBpZiAoYiA9PT0gMzIpIHJldHVybiAnU1BDJztcbiAgaWYgKGIgPj0gMzMgJiYgYiA8PSAxMjYpIHJldHVybiBgJyR7U3RyaW5nLmZyb21DaGFyQ29kZShiKX0nYDtcbiAgcmV0dXJuICdDVFJMJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGRlc2NyaWJlUGxhY2VWYWx1ZXMobjogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3Qgd2VpZ2h0cyA9IFsxMjgsIDY0LCAzMiwgMTYsIDgsIDQsIDIsIDFdO1xuICBjb25zdCBhY3RpdmU6IG51bWJlcltdID0gW107XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgODsgaSsrKSB7XG4gICAgaWYgKChuICYgd2VpZ2h0c1tpXSkgIT09IDApIGFjdGl2ZS5wdXNoKHdlaWdodHNbaV0pO1xuICB9XG4gIHJldHVybiBhY3RpdmUubGVuZ3RoID4gMCA/IGFjdGl2ZS5qb2luKCcgKyAnKSA6ICcwJztcbn1cblxuZnVuY3Rpb24gbWFrZURlY2ltYWxTdGVwKGxhYmVsOiBzdHJpbmcsIHZhbHVlOiBudW1iZXIsIHVuaXQ6IHN0cmluZyk6IERlY29kZVN0ZXAge1xuICByZXR1cm4ge1xuICAgIGZsYXZvcjogJ2RlY2ltYWwnLFxuICAgIHRhcmdldEJ5dGU6IHZhbHVlLFxuICAgIHByb21wdExhYmVsOiBsYWJlbCxcbiAgICB0YXJnZXREaXNwbGF5OiBgJHt2YWx1ZX0gJHt1bml0fWAsXG4gICAgaGludEZvcm11bGE6IGBTdW0gYml0IHN3aXRjaGVzIHRvIGVxdWFsICR7dmFsdWV9YCxcbiAgfTtcbn1cblxuZnVuY3Rpb24gbWFrZUhleFN0ZXAobGFiZWw6IHN0cmluZywgdmFsdWU6IG51bWJlcik6IERlY29kZVN0ZXAge1xuICBjb25zdCBoZXggPSBieXRlVG9IZXgodmFsdWUpO1xuICByZXR1cm4ge1xuICAgIGZsYXZvcjogJ2hleCcsXG4gICAgdGFyZ2V0Qnl0ZTogdmFsdWUsXG4gICAgcHJvbXB0TGFiZWw6IGxhYmVsLFxuICAgIHRhcmdldERpc3BsYXk6IGAweCR7aGV4fWAsXG4gICAgaGludEZvcm11bGE6IGBVcHBlciBuaWJibGUgPSAke2hleFswXX0gKCR7cGFyc2VJbnQoaGV4WzBdLCAxNil9KSwgTG93ZXIgbmliYmxlID0gJHtoZXhbMV19ICgke3BhcnNlSW50KGhleFsxXSwgMTYpfSlgLFxuICB9O1xufVxuXG5mdW5jdGlvbiBtYWtlQXNjaWlTdGVwcyh3b3JkOiBzdHJpbmcsIHVzZUhleFByb21wdDogYm9vbGVhbik6IERlY29kZVN0ZXBbXSB7XG4gIHJldHVybiB3b3JkLnNwbGl0KCcnKS5tYXAoKGNoLCBpZHgpID0+IHtcbiAgICBjb25zdCBjb2RlID0gY2guY2hhckNvZGVBdCgwKTtcbiAgICBjb25zdCBoZXggPSBieXRlVG9IZXgoY29kZSk7XG4gICAgcmV0dXJuIHtcbiAgICAgIGZsYXZvcjogdXNlSGV4UHJvbXB0ID8gJ2FzY2lpX2hleCcgOiAnYXNjaWlfY2hhcicsXG4gICAgICB0YXJnZXRCeXRlOiBjb2RlLFxuICAgICAgcHJvbXB0TGFiZWw6IGBBU0NJSSBCWVRFICR7aWR4ICsgMX0vJHt3b3JkLmxlbmd0aH1gLFxuICAgICAgdGFyZ2V0RGlzcGxheTogdXNlSGV4UHJvbXB0ID8gYDB4JHtoZXh9IFx1MjE5MiAnJHtjaH0nYCA6IGAnJHtjaH0nIChERUMgJHtjb2RlfSlgLFxuICAgICAgaGludEZvcm11bGE6IHVzZUhleFByb21wdFxuICAgICAgICA/IGBNYXRjaCBVcHBlciAke2hleFswXX0gYW5kIExvd2VyICR7aGV4WzFdfSBuaWJibGVzIGZvciAnJHtjaH0nYFxuICAgICAgICA6IGBGbGlwIGJpdHMgdG90YWxpbmcgJHtjb2RlfSAoMHgke2hleH0pIGZvciBBU0NJSSAnJHtjaH0nYCxcbiAgICAgIGFzY2lpQ2hhcjogY2gsXG4gICAgfTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIG1ha2VSZ2JTdGVwcyhcbiAgY29sb3JOYW1lOiBzdHJpbmcsXG4gIHI6IG51bWJlcixcbiAgZzogbnVtYmVyLFxuICBiOiBudW1iZXIsXG4gIHBpeGVsSW5kaWNlczogbnVtYmVyW10sXG4pOiBEZWNvZGVTdGVwW10ge1xuICBjb25zdCBmdWxsSGV4ID0gYCMke2J5dGVUb0hleChyKX0ke2J5dGVUb0hleChnKX0ke2J5dGVUb0hleChiKX1gO1xuICByZXR1cm4gW1xuICAgIHtcbiAgICAgIGZsYXZvcjogJ3JnYl9yJyxcbiAgICAgIHRhcmdldEJ5dGU6IHIsXG4gICAgICBwcm9tcHRMYWJlbDogYCR7Y29sb3JOYW1lfSBcdTIwMTQgUkVEIENIQU5ORUxgLFxuICAgICAgdGFyZ2V0RGlzcGxheTogYFI6IDB4JHtieXRlVG9IZXgocil9ICgke3J9KWAsXG4gICAgICBoaW50Rm9ybXVsYTogYFJlZCBieXRlIG9mICR7ZnVsbEhleH06IFVwcGVyICR7Ynl0ZVRvSGV4KHIpWzBdfSwgTG93ZXIgJHtieXRlVG9IZXgocilbMV19YCxcbiAgICAgIHJnYkNvbG9ySGV4OiBmdWxsSGV4LFxuICAgICAgcmdiQ2hhbm5lbDogJ1InLFxuICAgICAgcmdiUGl4ZWxJbmRpY2VzOiBwaXhlbEluZGljZXMsXG4gICAgfSxcbiAgICB7XG4gICAgICBmbGF2b3I6ICdyZ2JfZycsXG4gICAgICB0YXJnZXRCeXRlOiBnLFxuICAgICAgcHJvbXB0TGFiZWw6IGAke2NvbG9yTmFtZX0gXHUyMDE0IEdSRUVOIENIQU5ORUxgLFxuICAgICAgdGFyZ2V0RGlzcGxheTogYEc6IDB4JHtieXRlVG9IZXgoZyl9ICgke2d9KWAsXG4gICAgICBoaW50Rm9ybXVsYTogYEdyZWVuIGJ5dGUgb2YgJHtmdWxsSGV4fTogVXBwZXIgJHtieXRlVG9IZXgoZylbMF19LCBMb3dlciAke2J5dGVUb0hleChnKVsxXX1gLFxuICAgICAgcmdiQ29sb3JIZXg6IGZ1bGxIZXgsXG4gICAgICByZ2JDaGFubmVsOiAnRycsXG4gICAgICByZ2JQaXhlbEluZGljZXM6IHBpeGVsSW5kaWNlcyxcbiAgICB9LFxuICAgIHtcbiAgICAgIGZsYXZvcjogJ3JnYl9iJyxcbiAgICAgIHRhcmdldEJ5dGU6IGIsXG4gICAgICBwcm9tcHRMYWJlbDogYCR7Y29sb3JOYW1lfSBcdTIwMTQgQkxVRSBDSEFOTkVMYCxcbiAgICAgIHRhcmdldERpc3BsYXk6IGBCOiAweCR7Ynl0ZVRvSGV4KGIpfSAoJHtifSlgLFxuICAgICAgaGludEZvcm11bGE6IGBCbHVlIGJ5dGUgb2YgJHtmdWxsSGV4fTogVXBwZXIgJHtieXRlVG9IZXgoYilbMF19LCBMb3dlciAke2J5dGVUb0hleChiKVsxXX1gLFxuICAgICAgcmdiQ29sb3JIZXg6IGZ1bGxIZXgsXG4gICAgICByZ2JDaGFubmVsOiAnQicsXG4gICAgICByZ2JQaXhlbEluZGljZXM6IHBpeGVsSW5kaWNlcyxcbiAgICB9LFxuICBdO1xufVxuXG4vLyA1eDUgYmFkZ2UgbWFza3MgKGluZGljZXMgMC4uMjQpXG5jb25zdCBCRUFDT05fTUFTSyA9IFtcbiAgMCwgMCwgMSwgMCwgMCxcbiAgMCwgMSwgMiwgMSwgMCxcbiAgMSwgMiwgMiwgMiwgMSxcbiAgMCwgMSwgMiwgMSwgMCxcbiAgMCwgMCwgMSwgMCwgMCxcbl07XG5cbmNvbnN0IFJPQ0tFVF9NQVNLID0gW1xuICAwLCAwLCAxLCAwLCAwLFxuICAwLCAxLCAyLCAxLCAwLFxuICAwLCAxLCAxLCAxLCAwLFxuICAxLCAxLCAyLCAxLCAxLFxuICAwLCAyLCAwLCAyLCAwLFxuXTtcblxuY29uc3QgU0FURUxMSVRFX01BU0sgPSBbXG4gIDEsIDEsIDAsIDEsIDEsXG4gIDEsIDEsIDIsIDEsIDEsXG4gIDAsIDIsIDIsIDIsIDAsXG4gIDEsIDEsIDIsIDEsIDEsXG4gIDEsIDEsIDAsIDEsIDEsXG5dO1xuXG5mdW5jdGlvbiBpbmRpY2VzRm9yTWFza1ZhbHVlKG1hc2s6IG51bWJlcltdLCB2YWw6IG51bWJlcik6IG51bWJlcltdIHtcbiAgY29uc3Qgb3V0OiBudW1iZXJbXSA9IFtdO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IG1hc2subGVuZ3RoOyBpKyspIHtcbiAgICBpZiAobWFza1tpXSA9PT0gdmFsKSBvdXQucHVzaChpKTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG5leHBvcnQgY29uc3QgQ0FNUEFJR05fTUlTU0lPTlM6IE1pc3Npb25bXSA9IFtcbiAge1xuICAgIGlkOiAxLFxuICAgIGNvZGU6ICdUWC0wMScsXG4gICAgdGl0bGU6ICdPcmJpdGFsIFNlbnNvciBDYWxpYnJhdGlvbicsXG4gICAgbW9kZTogJ1NFTlNPUicsXG4gICAgYnJpZWY6ICdGbGlwIHRoZSA4LWJpdCBzd2l0Y2hlcyB0byBtYXRjaCBlYWNoIGluY29taW5nIGRlY2ltYWwgc2Vuc29yIHJlYWRpbmcuJyxcbiAgICBzdGVwczogW1xuICAgICAgbWFrZURlY2ltYWxTdGVwKCdPWFlHRU4gUkVTRVJWRScsIDEzLCAna1BhJyksXG4gICAgICBtYWtlRGVjaW1hbFN0ZXAoJ0NBQklOIFBSRVNTVVJFJywgNDIsICdrUGEnKSxcbiAgICAgIG1ha2VEZWNpbWFsU3RlcCgnU09MQVIgRkxVWCcsIDEzOCwgJ1cvbVx1MDBCMicpLFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogMixcbiAgICBjb2RlOiAnVFgtMDInLFxuICAgIHRpdGxlOiAnSGV4IE5pYmJsZSBIYW5kc2hha2UnLFxuICAgIG1vZGU6ICdIRVhfQVNDSUknLFxuICAgIGJyaWVmOiAnQ29udmVydCBlYWNoIDQtYml0IG5pYmJsZSAoOC00LTItMSkgaW50byBoZXhhZGVjaW1hbCBkaWdpdHMgMFx1MjAxM0YuJyxcbiAgICBzdGVwczogW1xuICAgICAgbWFrZUhleFN0ZXAoJ0JFQUNPTiBIRUFERVInLCAweDNhKSxcbiAgICAgIG1ha2VIZXhTdGVwKCdTWU5DIEtFWScsIDB4OWMpLFxuICAgICAgbWFrZUhleFN0ZXAoJ1JFTEFZIENIRUNLU1VNJywgMHhmNSksXG4gICAgXSxcbiAgfSxcbiAge1xuICAgIGlkOiAzLFxuICAgIGNvZGU6ICdUWC0wMycsXG4gICAgdGl0bGU6ICdEZWVwLVNwYWNlIEFTQ0lJIENhbGxzaWduJyxcbiAgICBtb2RlOiAnSEVYX0FTQ0lJJyxcbiAgICBicmllZjogJ0RlY29kZSA4LWJpdCBBU0NJSSBieXRlcyB0byByZXZlYWwgdGhlIGluY29taW5nIHByb2JlIG1lc3NhZ2UuJyxcbiAgICBzdGVwczogbWFrZUFzY2lpU3RlcHMoJ1NPTCcsIHRydWUpLFxuICB9LFxuICB7XG4gICAgaWQ6IDQsXG4gICAgY29kZTogJ1RYLTA0JyxcbiAgICB0aXRsZTogJ0VtZXJhbGQgQmVhY29uIFBpeGVsIEJhZGdlJyxcbiAgICBtb2RlOiAnUkdCX0JBREdFJyxcbiAgICBicmllZjogJ0RlY29kZSB0aGUgMy1ieXRlIFJHQiBjb2xvciB0cmFuc21pc3Npb24gdG8gaWxsdW1pbmF0ZSB0aGUgb3JiaXRhbCBiZWFjb24gYmFkZ2UuJyxcbiAgICBiYWRnZU5hbWU6ICdPUkJJVEFMIEJFQUNPTicsXG4gICAgYmFkZ2VNYXNrOiBCRUFDT05fTUFTSyxcbiAgICBzdGVwczogW1xuICAgICAgLi4ubWFrZVJnYlN0ZXBzKCdPVVRFUiBSSU5HJywgMHgwMCwgMHhlNSwgMHhmZiwgaW5kaWNlc0Zvck1hc2tWYWx1ZShCRUFDT05fTUFTSywgMSkpLFxuICAgICAgLi4ubWFrZVJnYlN0ZXBzKCdDT1JFIFBVTFNFJywgMHgyMiwgMHhmZiwgMHg4OCwgaW5kaWNlc0Zvck1hc2tWYWx1ZShCRUFDT05fTUFTSywgMikpLFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogNSxcbiAgICBjb2RlOiAnVFgtMDUnLFxuICAgIHRpdGxlOiAnVGhydXN0ZXIgVGVsZW1ldHJ5IFN3ZWVwJyxcbiAgICBtb2RlOiAnU0VOU09SJyxcbiAgICBicmllZjogJ0hpZ2gtdmFsdWUgOC1iaXQgc2Vuc29yIHJlYWRpbmdzIGRldGVjdGVkLiBFbmdhZ2UgdXBwZXIgTVNCIHN3aXRjaGVzLicsXG4gICAgc3RlcHM6IFtcbiAgICAgIG1ha2VEZWNpbWFsU3RlcCgnR1lSTyBSUE0nLCAxNzMsICdSUE0nKSxcbiAgICAgIG1ha2VEZWNpbWFsU3RlcCgnSU9OIENIQVJHRScsIDIxOSwgJ21WJyksXG4gICAgICBtYWtlRGVjaW1hbFN0ZXAoJ01BWCBTSElFTEQnLCAyNTUsICdrSicpLFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogNixcbiAgICBjb2RlOiAnVFgtMDYnLFxuICAgIHRpdGxlOiAnRW1lcmdlbmN5IERpc3RyZXNzIFBhY2tldCcsXG4gICAgbW9kZTogJ0hFWF9BU0NJSScsXG4gICAgYnJpZWY6ICdEZWNvZGUgdGhlIDQtYnl0ZSBBU0NJSSB0ZXh0IHBhY2tldCBpbnRvIHRoZSB0ZXJtaW5hbCBsb2cuJyxcbiAgICBzdGVwczogbWFrZUFzY2lpU3RlcHMoJ1BJTkcnLCBmYWxzZSksXG4gIH0sXG4gIHtcbiAgICBpZDogNyxcbiAgICBjb2RlOiAnVFgtMDcnLFxuICAgIHRpdGxlOiAnU3RhcnNoaXAgQ3Jlc3QgUkdCIEJhZGdlJyxcbiAgICBtb2RlOiAnUkdCX0JBREdFJyxcbiAgICBicmllZjogJ1JlY29uc3RydWN0IHRoZSBSR0IgcGl4ZWwtYXJ0IGNyZXN0IGZyb20gcmF3IDI0LWJpdCBjb2xvciBzdHJlYW1zLicsXG4gICAgYmFkZ2VOYW1lOiAnU1RBUlNISVAgQ1JFU1QnLFxuICAgIGJhZGdlTWFzazogUk9DS0VUX01BU0ssXG4gICAgc3RlcHM6IFtcbiAgICAgIC4uLm1ha2VSZ2JTdGVwcygnSFVMTCBQTEFUSU5HJywgMHgzMywgMHhjYywgMHhmZiwgaW5kaWNlc0Zvck1hc2tWYWx1ZShST0NLRVRfTUFTSywgMSkpLFxuICAgICAgLi4ubWFrZVJnYlN0ZXBzKCdBRlRFUkJVUk5FUicsIDB4ZmYsIDB4OTksIDB4MDAsIGluZGljZXNGb3JNYXNrVmFsdWUoUk9DS0VUX01BU0ssIDIpKSxcbiAgICBdLFxuICB9LFxuICB7XG4gICAgaWQ6IDgsXG4gICAgY29kZTogJ1RYLTA4JyxcbiAgICB0aXRsZTogJ1JlbGF5IEFycmF5IFNhdGVsbGl0ZSBCYWRnZScsXG4gICAgbW9kZTogJ1JHQl9CQURHRScsXG4gICAgYnJpZWY6ICdGaW5hbCBjYW1wYWlnbiB0cmFuc21pc3Npb246IGlsbHVtaW5hdGUgdGhlIGRlZXAtc3BhY2UgcmVsYXkgaW5zaWduaWEuJyxcbiAgICBiYWRnZU5hbWU6ICdSRUxBWSBBUlJBWScsXG4gICAgYmFkZ2VNYXNrOiBTQVRFTExJVEVfTUFTSyxcbiAgICBzdGVwczogW1xuICAgICAgLi4ubWFrZVJnYlN0ZXBzKCdTT0xBUiBXSU5HUycsIDB4MjAsIDB4ODAsIDB4ZmYsIGluZGljZXNGb3JNYXNrVmFsdWUoU0FURUxMSVRFX01BU0ssIDEpKSxcbiAgICAgIC4uLm1ha2VSZ2JTdGVwcygnQ09SRSBESVNIJywgMHgyMiwgMHhmZiwgMHhhYSwgaW5kaWNlc0Zvck1hc2tWYWx1ZShTQVRFTExJVEVfTUFTSywgMikpLFxuICAgIF0sXG4gIH0sXG5dO1xuXG5jb25zdCBFTkRMRVNTX1dPUkRTID0gWydOT1ZBJywgJ0JZVEUnLCAnREFUQScsICdMSU5LJywgJ1dBVkUnLCAnRUNITycsICdTVEFSJ107XG5jb25zdCBFTkRMRVNTX1NFTlNPUlMgPSBbJ1JBREFSIEVDSE8nLCAnQ09PTEFOVCBGTE9XJywgJ09SQklUIERSSUZUJywgJ0ZMVVggREVOU0lUWScsICdQSEFTRSBMT0NLJ107XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRNaXNzaW9uQnlJbmRleChpbmRleDogbnVtYmVyKTogTWlzc2lvbiB7XG4gIGlmIChpbmRleCA8IENBTVBBSUdOX01JU1NJT05TLmxlbmd0aCkge1xuICAgIHJldHVybiBDQU1QQUlHTl9NSVNTSU9OU1tpbmRleF07XG4gIH1cbiAgLy8gUHJvY2VkdXJhbCBkZXRlcm1pbmlzdGljIGVuZGxlc3MgbWlzc2lvblxuICBjb25zdCBlbmRsZXNzSWR4ID0gaW5kZXggLSBDQU1QQUlHTl9NSVNTSU9OUy5sZW5ndGg7XG4gIGNvbnN0IGNvZGUgPSBgVFgtJHtTdHJpbmcoaW5kZXggKyAxKS5wYWRTdGFydCgyLCAnMCcpfWA7XG4gIGNvbnN0IG1vZCA9IGVuZGxlc3NJZHggJSAzO1xuXG4gIGlmIChtb2QgPT09IDApIHtcbiAgICBjb25zdCBzZWVkID0gKGVuZGxlc3NJZHggKiA1MyArIDM3KSAlIDIwMDtcbiAgICBjb25zdCB2YWxzID0gWygoc2VlZCAqIDMgKyAxOSkgJSAyNDApICsgMTIsICgoc2VlZCAqIDcgKyA4MykgJSAyNDApICsgMTUsICgoc2VlZCAqIDExICsgMTMxKSAlIDI0MCkgKyAxNV07XG4gICAgcmV0dXJuIHtcbiAgICAgIGlkOiBpbmRleCArIDEsXG4gICAgICBjb2RlLFxuICAgICAgdGl0bGU6IGBEZWVwLVNwYWNlIFN3ZWVwICMke2VuZGxlc3NJZHggKyAxfWAsXG4gICAgICBtb2RlOiAnU0VOU09SJyxcbiAgICAgIGJyaWVmOiAnTWF0Y2ggZWFjaCBpbmNvbWluZyBkZWNpbWFsIHNlbnNvciByZWFkaW5nIG9uIHRoZSA4LWJpdCBzd2l0Y2hiYXkuJyxcbiAgICAgIHN0ZXBzOiB2YWxzLm1hcCgodiwgaSkgPT4gbWFrZURlY2ltYWxTdGVwKEVORExFU1NfU0VOU09SU1soZW5kbGVzc0lkeCArIGkpICUgRU5ETEVTU19TRU5TT1JTLmxlbmd0aF0sIHYsICd1JykpLFxuICAgIH07XG4gIH1cblxuICBpZiAobW9kID09PSAxKSB7XG4gICAgY29uc3Qgd29yZCA9IEVORExFU1NfV09SRFNbZW5kbGVzc0lkeCAlIEVORExFU1NfV09SRFMubGVuZ3RoXTtcbiAgICByZXR1cm4ge1xuICAgICAgaWQ6IGluZGV4ICsgMSxcbiAgICAgIGNvZGUsXG4gICAgICB0aXRsZTogYEVuY3J5cHRlZCBBU0NJSSBCdXJzdCAjJHtlbmRsZXNzSWR4ICsgMX1gLFxuICAgICAgbW9kZTogJ0hFWF9BU0NJSScsXG4gICAgICBicmllZjogJ0RlY29kZSBlYWNoIGluY29taW5nIGhleCBieXRlIGludG8gcmVhZGFibGUgQVNDSUkgY2hhcmFjdGVycy4nLFxuICAgICAgc3RlcHM6IG1ha2VBc2NpaVN0ZXBzKHdvcmQsIGVuZGxlc3NJZHggJSAyID09PSAwKSxcbiAgICB9O1xuICB9XG5cbiAgY29uc3QgbWFza3MgPSBbQkVBQ09OX01BU0ssIFJPQ0tFVF9NQVNLLCBTQVRFTExJVEVfTUFTS107XG4gIGNvbnN0IG1hc2sgPSBtYXNrc1tlbmRsZXNzSWR4ICUgbWFza3MubGVuZ3RoXTtcbiAgY29uc3QgYzE6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXSA9IFsweDAwLCAweGRkLCAweGFhXTtcbiAgY29uc3QgYzI6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXSA9IFsweGZmLCAweDY2LCAweDMzXTtcbiAgcmV0dXJuIHtcbiAgICBpZDogaW5kZXggKyAxLFxuICAgIGNvZGUsXG4gICAgdGl0bGU6IGBPcmJpdGFsIEJhZGdlIFJlbGF5ICMke2VuZGxlc3NJZHggKyAxfWAsXG4gICAgbW9kZTogJ1JHQl9CQURHRScsXG4gICAgYnJpZWY6ICdEZWNvZGUgdGhlIFJHQiBjb2xvciBjaGFubmVscyB0byBpbGx1bWluYXRlIHRoZSBiYWRnZSBtYXRyaXguJyxcbiAgICBiYWRnZU5hbWU6IGBTRUNUT1IgJHtlbmRsZXNzSWR4ICsgOX0gQkFER0VgLFxuICAgIGJhZGdlTWFzazogbWFzayxcbiAgICBzdGVwczogW1xuICAgICAgLi4ubWFrZVJnYlN0ZXBzKCdQUklNQVJZIFBJWEVMUycsIGMxWzBdLCBjMVsxXSwgYzFbMl0sIGluZGljZXNGb3JNYXNrVmFsdWUobWFzaywgMSkpLFxuICAgICAgLi4ubWFrZVJnYlN0ZXBzKCdBQ0NFTlQgUElYRUxTJywgYzJbMF0sIGMyWzFdLCBjMlsyXSwgaW5kaWNlc0Zvck1hc2tWYWx1ZShtYXNrLCAyKSksXG4gICAgXSxcbiAgfTtcbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmNvbnN0IFRSQUNLUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgYmdtOiAnYXNzZXRzL2F1ZGlvL3N0YXRpb25fYmdtLm1wMycsXG4gIHRvZ2dsZV9vbjogJ2Fzc2V0cy9hdWRpby9zZnhfdG9nZ2xlX29uLndhdicsXG4gIHRvZ2dsZV9vZmY6ICdhc3NldHMvYXVkaW8vc2Z4X3RvZ2dsZV9vZmYud2F2JyxcbiAgdWk6ICdhc3NldHMvYXVkaW8vc2Z4X3VpLndhdicsXG4gIHN1Ym1pdDogJ2Fzc2V0cy9hdWRpby9zZnhfc3VibWl0LndhdicsXG4gIHN1Y2Nlc3M6ICdhc3NldHMvYXVkaW8vc2Z4X3N1Y2Nlc3Mud2F2JyxcbiAgZXJyb3I6ICdhc3NldHMvYXVkaW8vc2Z4X2Vycm9yLndhdicsXG4gIG1pc3Npb25fY2xlYXI6ICdhc3NldHMvYXVkaW8vc2Z4X21pc3Npb25fY2xlYXIud2F2JyxcbiAgZ2FtZW92ZXI6ICdhc3NldHMvYXVkaW8vc2Z4X2dhbWVvdmVyLndhdicsXG59O1xuXG5leHBvcnQgY2xhc3MgU3RhdGlvbkF1ZGlvIHtcbiAgcHJpdmF0ZSBtZ3I6IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBsb2FkaW5nUHJvbWlzZTogUHJvbWlzZTx2b2lkPiB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLm1nciA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4zNCxcbiAgICAgIHNmeFZvbHVtZTogMC43MixcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnb3JiaXRhbF9ieXRlX2RlY29kZXJfbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiAyOCxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICBpZiAoIXRoaXMubG9hZGluZ1Byb21pc2UpIHtcbiAgICAgIHRoaXMubG9hZGluZ1Byb21pc2UgPSB0aGlzLm1nci5sb2FkKFRSQUNLUykudGhlbigoKSA9PiB7XG4gICAgICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICAgICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgICAgIHRoaXMubWdyLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjM0LCBmYWRlTXM6IDYwMCB9KTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgfSBlbHNlIGlmICh0aGlzLmxvYWRlZCAmJiAhdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5tZ3IucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMzQsIGZhZGVNczogNDAwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBwbGF5VG9nZ2xlKGlzT246IGJvb2xlYW4sIGJpdEluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgLy8gU3VidGxlIHBpdGNoIHNjYWxpbmcgYWNyb3NzIGJpdCBwb3NpdGlvbnMgKE1TQiBkZWVwZXIsIExTQiBicmlnaHRlcilcbiAgICBjb25zdCByYXRlID0gMC44NSArIGJpdEluZGV4ICogMC4wNDU7XG4gICAgdGhpcy5tZ3IucGxheVNmeChpc09uID8gJ3RvZ2dsZV9vbicgOiAndG9nZ2xlX29mZicsIHsgcmF0ZSwgdm9sdW1lOiAwLjcgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheVVpKCk6IHZvaWQge1xuICAgIHRoaXMudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCd1aScsIHsgdm9sdW1lOiAwLjU1IH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlTdWJtaXQoKTogdm9pZCB7XG4gICAgdGhpcy51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3N1Ym1pdCcsIHsgdm9sdW1lOiAwLjYgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheVN1Y2Nlc3MoKTogdm9pZCB7XG4gICAgdGhpcy51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3N1Y2Nlc3MnLCB7IHZvbHVtZTogMC43OCB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5RXJyb3IoKTogdm9pZCB7XG4gICAgdGhpcy51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ2Vycm9yJywgeyB2b2x1bWU6IDAuOCB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5TWlzc2lvbkNsZWFyKCk6IHZvaWQge1xuICAgIHRoaXMudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdtaXNzaW9uX2NsZWFyJywgeyB2b2x1bWU6IDAuODUgfSk7XG4gIH1cblxuICBwdWJsaWMgcGxheUdhbWVPdmVyKCk6IHZvaWQge1xuICAgIHRoaXMudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdnYW1lb3ZlcicsIHsgdm9sdW1lOiAwLjggfSk7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMubWdyLnRvZ2dsZU11dGUoKTtcbiAgICBpZiAoIW11dGVkICYmIHRoaXMubG9hZGVkICYmICF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLm1nci5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4zNCwgZmFkZU1zOiAzMDAgfSk7XG4gICAgfVxuICAgIHJldHVybiBtdXRlZDtcbiAgfVxuXG4gIHB1YmxpYyBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1nci5pc011dGVkKCk7XG4gIH1cbn1cbiIsICJpbnRlcmZhY2UgUmFpbkNvbHVtbiB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICBzcGVlZDogbnVtYmVyO1xuICBjaGFyczogc3RyaW5nW107XG4gIGFscGhhOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBTcGFya1BhcnRpY2xlIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHZ4OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xuICBjb2xvcjogc3RyaW5nO1xuICBzaXplOiBudW1iZXI7XG59XG5cbmNvbnN0IE1BVFJJWF9HTFlQSFMgPSAnMDEwMTAxMDEwMUFCQ0RFRic7XG5cbmV4cG9ydCBjbGFzcyBDb25zb2xlQ2FudmFzQmFja2Ryb3Age1xuICBwcml2YXRlIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gIHByaXZhdGUgYmdJbWFnZTogSFRNTEltYWdlRWxlbWVudDtcbiAgcHJpdmF0ZSBiZ1JlYWR5ID0gZmFsc2U7XG4gIHByaXZhdGUgd2lkdGggPSAxMjgwO1xuICBwcml2YXRlIGhlaWdodCA9IDcyMDtcbiAgcHJpdmF0ZSBkcHIgPSAxO1xuICBwcml2YXRlIHRpbWUgPSAwO1xuICBwcml2YXRlIGNvbHVtbnM6IFJhaW5Db2x1bW5bXSA9IFtdO1xuICBwcml2YXRlIHBhcnRpY2xlczogU3BhcmtQYXJ0aWNsZVtdID0gW107XG4gIHByaXZhdGUgZmxhc2hBbHBoYSA9IDA7XG4gIHByaXZhdGUgZmxhc2hDb2xvciA9ICcjMjJmZjg4JztcbiAgcHJpdmF0ZSBhY3RpdmVCeXRlID0gMDtcbiAgcHJpdmF0ZSBwb3dlckxldmVsID0gMTAwO1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjb250ZXh0ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjb250ZXh0KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ0NvdWxkIG5vdCBhY3F1aXJlIDJEIGNhbnZhcyBjb250ZXh0Jyk7XG4gICAgfVxuICAgIHRoaXMuY3R4ID0gY29udGV4dDtcblxuICAgIHRoaXMuYmdJbWFnZSA9IG5ldyBJbWFnZSgpO1xuICAgIHRoaXMuYmdJbWFnZS5vbmxvYWQgPSAoKSA9PiB7XG4gICAgICB0aGlzLmJnUmVhZHkgPSB0cnVlO1xuICAgIH07XG4gICAgdGhpcy5iZ0ltYWdlLnNyYyA9ICdhc3NldHMvYmFja2dyb3VuZHMvc3RhdGlvbl9iYWNrZHJvcC5wbmcnO1xuXG4gICAgdGhpcy5yZXNpemUoKTtcbiAgfVxuXG4gIHB1YmxpYyByZXNpemUoKTogdm9pZCB7XG4gICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIHRoaXMud2lkdGggPSBNYXRoLm1heCgzMjAsIE1hdGguZmxvb3IocmVjdC53aWR0aCB8fCB3aW5kb3cuaW5uZXJXaWR0aCkpO1xuICAgIHRoaXMuaGVpZ2h0ID0gTWF0aC5tYXgoMjQwLCBNYXRoLmZsb29yKHJlY3QuaGVpZ2h0IHx8IHdpbmRvdy5pbm5lckhlaWdodCkpO1xuICAgIHRoaXMuZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLmZsb29yKHRoaXMud2lkdGggKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5mbG9vcih0aGlzLmhlaWdodCAqIHRoaXMuZHByKTtcbiAgICB0aGlzLmluaXRSYWluQ29sdW1ucygpO1xuICB9XG5cbiAgcHJpdmF0ZSBpbml0UmFpbkNvbHVtbnMoKTogdm9pZCB7XG4gICAgY29uc3QgY291bnQgPSBNYXRoLm1heCgxNCwgTWF0aC5taW4oMzQsIE1hdGguZmxvb3IodGhpcy53aWR0aCAvIDQ2KSkpO1xuICAgIHRoaXMuY29sdW1ucyA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgbGVuID0gNSArIChpICUgNSk7XG4gICAgICBjb25zdCBjaGFyczogc3RyaW5nW10gPSBbXTtcbiAgICAgIGZvciAobGV0IGogPSAwOyBqIDwgbGVuOyBqKyspIHtcbiAgICAgICAgY2hhcnMucHVzaChNQVRSSVhfR0xZUEhTWyhpICogNyArIGogKiAzKSAlIE1BVFJJWF9HTFlQSFMubGVuZ3RoXSk7XG4gICAgICB9XG4gICAgICB0aGlzLmNvbHVtbnMucHVzaCh7XG4gICAgICAgIHg6ICgoaSArIDAuNSkgLyBjb3VudCkgKiB0aGlzLndpZHRoLFxuICAgICAgICB5OiAoKGkgKiA5NykgJSB0aGlzLmhlaWdodCksXG4gICAgICAgIHNwZWVkOiAyMiArIChpICUgNSkgKiA5LFxuICAgICAgICBjaGFycyxcbiAgICAgICAgYWxwaGE6IDAuMDggKyAoaSAlIDMpICogMC4wNCxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzZXRUZWxlbWV0cnkoYWN0aXZlQnl0ZTogbnVtYmVyLCBwb3dlckxldmVsOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmFjdGl2ZUJ5dGUgPSBhY3RpdmVCeXRlO1xuICAgIHRoaXMucG93ZXJMZXZlbCA9IHBvd2VyTGV2ZWw7XG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlckJ1cnN0KHR5cGU6ICdzdWNjZXNzJyB8ICdlcnJvcicgfCAnbWlzc2lvbicpOiB2b2lkIHtcbiAgICBjb25zdCBjb2xvciA9XG4gICAgICB0eXBlID09PSAnZXJyb3InID8gJyNmZjRkNmQnIDogdHlwZSA9PT0gJ21pc3Npb24nID8gJyMwMGU1ZmYnIDogJyMyMmZmODgnO1xuICAgIHRoaXMuZmxhc2hDb2xvciA9IGNvbG9yO1xuICAgIHRoaXMuZmxhc2hBbHBoYSA9IHR5cGUgPT09ICdtaXNzaW9uJyA/IDAuMjQgOiAwLjE2O1xuXG4gICAgY29uc3QgY3ggPSB0aGlzLndpZHRoICogMC41O1xuICAgIGNvbnN0IGN5ID0gdGhpcy5oZWlnaHQgKiAwLjUyO1xuICAgIGNvbnN0IGNvdW50ID0gdHlwZSA9PT0gJ21pc3Npb24nID8gMzIgOiAxODtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZ2xlID0gKE1hdGguUEkgKiAyICogaSkgLyBjb3VudCArIChpICUgMykgKiAwLjEyO1xuICAgICAgY29uc3Qgc3BlZWQgPSA5MCArIChpICUgNSkgKiA0NTtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICB4OiBjeCxcbiAgICAgICAgeTogY3ksXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmdsZSkgKiBzcGVlZCxcbiAgICAgICAgdnk6IE1hdGguc2luKGFuZ2xlKSAqIHNwZWVkLFxuICAgICAgICBsaWZlOiAwLjY1ICsgKGkgJSA0KSAqIDAuMTIsXG4gICAgICAgIG1heExpZmU6IDAuOSxcbiAgICAgICAgY29sb3IsXG4gICAgICAgIHNpemU6IDIuNSArIChpICUgMyksXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc3RlcChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWluKE1hdGgubWF4KGR0LCAwKSwgMC4xKTtcbiAgICB0aGlzLnRpbWUgKz0gY2xhbXBlZDtcblxuICAgIGZvciAoY29uc3QgY29sIG9mIHRoaXMuY29sdW1ucykge1xuICAgICAgY29sLnkgKz0gY29sLnNwZWVkICogY2xhbXBlZDtcbiAgICAgIGlmIChjb2wueSAtIGNvbC5jaGFycy5sZW5ndGggKiAxOCA+IHRoaXMuaGVpZ2h0KSB7XG4gICAgICAgIGNvbC55ID0gLTIwO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmICh0aGlzLmZsYXNoQWxwaGEgPiAwKSB7XG4gICAgICB0aGlzLmZsYXNoQWxwaGEgPSBNYXRoLm1heCgwLCB0aGlzLmZsYXNoQWxwaGEgLSBjbGFtcGVkICogMC41NSk7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IHRoaXMucGFydGljbGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5wYXJ0aWNsZXNbaV07XG4gICAgICBwLnggKz0gcC52eCAqIGNsYW1wZWQ7XG4gICAgICBwLnkgKz0gcC52eSAqIGNsYW1wZWQ7XG4gICAgICBwLnZ4ICo9IDAuOTY7XG4gICAgICBwLnZ5ICo9IDAuOTY7XG4gICAgICBwLmxpZmUgLT0gY2xhbXBlZDtcbiAgICAgIGlmIChwLmxpZmUgPD0gMCkge1xuICAgICAgICB0aGlzLnBhcnRpY2xlcy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlbmRlcigpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zY2FsZSh0aGlzLmRwciwgdGhpcy5kcHIpO1xuXG4gICAgLy8gMS4gQmFzZSBkYXJrIGNvbnNvbGUgZmlsbFxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzA2MGQxNCc7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KTtcblxuICAgIC8vIDIuIERyYXcgZ2VuZXJhdGVkIHN0YXRpb24gY29uc29sZSBiYWNrZHJvcCAoY292ZXIgZml0KVxuICAgIGlmICh0aGlzLmJnUmVhZHkgJiYgdGhpcy5iZ0ltYWdlLm5hdHVyYWxXaWR0aCA+IDApIHtcbiAgICAgIGNvbnN0IGltZ0FzcGVjdCA9IHRoaXMuYmdJbWFnZS5uYXR1cmFsV2lkdGggLyB0aGlzLmJnSW1hZ2UubmF0dXJhbEhlaWdodDtcbiAgICAgIGNvbnN0IHZpZXdBc3BlY3QgPSB0aGlzLndpZHRoIC8gdGhpcy5oZWlnaHQ7XG4gICAgICBsZXQgZHcgPSB0aGlzLndpZHRoO1xuICAgICAgbGV0IGRoID0gdGhpcy5oZWlnaHQ7XG4gICAgICBsZXQgZHggPSAwO1xuICAgICAgbGV0IGR5ID0gMDtcbiAgICAgIGlmICh2aWV3QXNwZWN0ID4gaW1nQXNwZWN0KSB7XG4gICAgICAgIGR3ID0gdGhpcy53aWR0aDtcbiAgICAgICAgZGggPSB0aGlzLndpZHRoIC8gaW1nQXNwZWN0O1xuICAgICAgICBkeSA9ICh0aGlzLmhlaWdodCAtIGRoKSAqIDAuNTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGRoID0gdGhpcy5oZWlnaHQ7XG4gICAgICAgIGR3ID0gdGhpcy5oZWlnaHQgKiBpbWdBc3BlY3Q7XG4gICAgICAgIGR4ID0gKHRoaXMud2lkdGggLSBkdykgKiAwLjU7XG4gICAgICB9XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSAwLjg2O1xuICAgICAgY3R4LmRyYXdJbWFnZSh0aGlzLmJnSW1hZ2UsIGR4LCBkeSwgZHcsIGRoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDE7XG4gICAgfVxuXG4gICAgLy8gMy4gU3VidGxlIGRhcmsgdmlnbmV0dGUgZm9yIGNyaXNwIGZvcmVncm91bmQgY29udHJhc3RcbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KFxuICAgICAgdGhpcy53aWR0aCAqIDAuNSxcbiAgICAgIHRoaXMuaGVpZ2h0ICogMC41LFxuICAgICAgTWF0aC5taW4odGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpICogMC4xNSxcbiAgICAgIHRoaXMud2lkdGggKiAwLjUsXG4gICAgICB0aGlzLmhlaWdodCAqIDAuNSxcbiAgICAgIE1hdGgubWF4KHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KSAqIDAuNzIsXG4gICAgKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSg2LCAxNCwgMjIsIDAuMzUpJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMywgNywgMTIsIDAuNzIpJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KTtcblxuICAgIC8vIDQuIFN1YnRsZSBtYXRyaXggYmluYXJ5L2hleCByYWluIGNvbHVtbnNcbiAgICBjdHguZm9udCA9ICcxM3B4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBmb3IgKGNvbnN0IGNvbCBvZiB0aGlzLmNvbHVtbnMpIHtcbiAgICAgIGZvciAobGV0IGogPSAwOyBqIDwgY29sLmNoYXJzLmxlbmd0aDsgaisrKSB7XG4gICAgICAgIGNvbnN0IGN5ID0gY29sLnkgLSBqICogMTg7XG4gICAgICAgIGlmIChjeSA8IC0yMCB8fCBjeSA+IHRoaXMuaGVpZ2h0ICsgMjApIGNvbnRpbnVlO1xuICAgICAgICBjb25zdCBmYWRlID0gMSAtIGogLyBjb2wuY2hhcnMubGVuZ3RoO1xuICAgICAgICBjdHguZmlsbFN0eWxlID1cbiAgICAgICAgICBqID09PSAwXG4gICAgICAgICAgICA/IGByZ2JhKDAsIDIyOSwgMjU1LCAkeyhjb2wuYWxwaGEgKiAxLjkpLnRvRml4ZWQoMyl9KWBcbiAgICAgICAgICAgIDogYHJnYmEoMzQsIDI1NSwgMTM2LCAkeyhjb2wuYWxwaGEgKiBmYWRlKS50b0ZpeGVkKDMpfSlgO1xuICAgICAgICBjdHguZmlsbFRleHQoY29sLmNoYXJzW2pdLCBjb2wueCwgY3kpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDUuIFN1YnRsZSBsaXZlIHRlbGVtZXRyeSB3YXZlZm9ybSBhY3Jvc3MgdGhlIGJvdHRvbSBiYWNrZ3JvdW5kIHN0cmlwXG4gICAgY29uc3Qgd2F2ZVkgPSB0aGlzLmhlaWdodCAtIDIyO1xuICAgIGNvbnN0IGZyZXFGYWN0b3IgPSAwLjAxNSArICh0aGlzLmFjdGl2ZUJ5dGUgLyAyNTUpICogMC4wMjg7XG4gICAgY29uc3QgYW1wID0gNSArICh0aGlzLmFjdGl2ZUJ5dGUgLyAyNTUpICogNztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgeCA9IDA7IHggPD0gdGhpcy53aWR0aDsgeCArPSA4KSB7XG4gICAgICBjb25zdCB5ID1cbiAgICAgICAgd2F2ZVkgK1xuICAgICAgICBNYXRoLnNpbih4ICogZnJlcUZhY3RvciArIHRoaXMudGltZSAqIDMuMikgKiBhbXAgKiBNYXRoLnNpbigoeCAvIHRoaXMud2lkdGgpICogTWF0aC5QSSk7XG4gICAgICBpZiAoeCA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgIGVsc2UgY3R4LmxpbmVUbyh4LCB5KTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZVN0eWxlID1cbiAgICAgIHRoaXMucG93ZXJMZXZlbCA8PSAyNSA/ICdyZ2JhKDI1NSwgNzcsIDEwOSwgMC4zNSknIDogJ3JnYmEoMCwgMjI5LCAyNTUsIDAuMjIpJztcbiAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIDYuIFBob3NwaG9yIHNwYXJrIHBhcnRpY2xlc1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBhcnRpY2xlcykge1xuICAgICAgY29uc3QgYSA9IE1hdGgubWF4KDAsIHAubGlmZSAvIHAubWF4TGlmZSk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBhO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHAuY29sb3I7XG4gICAgICBjdHguZmlsbFJlY3QocC54IC0gcC5zaXplICogMC41LCBwLnkgLSBwLnNpemUgKiAwLjUsIHAuc2l6ZSwgcC5zaXplKTtcbiAgICB9XG4gICAgY3R4Lmdsb2JhbEFscGhhID0gMTtcblxuICAgIC8vIDcuIFN1YnRsZSBzY3JlZW4tZWRnZSBzdGF0dXMgZmxhc2ggb24gZGVjb2RlIC8gcG93ZXIgZHJhaW5cbiAgICBpZiAodGhpcy5mbGFzaEFscGhhID4gMC4wMDUpIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSB0aGlzLmZsYXNoQ29sb3I7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSB0aGlzLmZsYXNoQWxwaGE7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMTtcbiAgICB9XG5cbiAgICAvLyA4LiBGaW5lIENSVCBzY2FubGluZXNcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMCwgMCwgMCwgMC4xMiknO1xuICAgIGZvciAobGV0IHkgPSAwOyB5IDwgdGhpcy5oZWlnaHQ7IHkgKz0gNCkge1xuICAgICAgY3R4LmZpbGxSZWN0KDAsIHksIHRoaXMud2lkdGgsIDEpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHtcbiAgR2FtZUhhbmRsZSxcbiAgR2FtZVN0YXRlU25hcHNob3QsXG4gIExvZ0VudHJ5LFxuICBNaXNzaW9uLFxuICBTYXZlRGF0YSxcbiAgU2NyZWVuU3RhdGUsXG59IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHtcbiAgYnl0ZVRvQXNjaWlEaXNwbGF5LFxuICBieXRlVG9CaW5hcnksXG4gIGJ5dGVUb0hleCxcbiAgZGVzY3JpYmVQbGFjZVZhbHVlcyxcbiAgZ2V0TWlzc2lvbkJ5SW5kZXgsXG4gIG5pYmJsZVRvSGV4LFxufSBmcm9tICcuL21pc3Npb25zJztcbmltcG9ydCB7IFN0YXRpb25BdWRpbyB9IGZyb20gJy4vYXVkaW8nO1xuaW1wb3J0IHsgQ29uc29sZUNhbnZhc0JhY2tkcm9wIH0gZnJvbSAnLi9jYW52YXNCZyc7XG5cbmNvbnN0IERFRkFVTFRfU0FWRTogU2F2ZURhdGEgPSB7XG4gIGhpZ2hTY29yZTogMCxcbiAgYmVzdE1pc3Npb246IDAsXG4gIHRvdGFsRGVjb2RlZDogMCxcbn07XG5cbmNvbnN0IEJJVF9XRUlHSFRTID0gWzEyOCwgNjQsIDMyLCAxNiwgOCwgNCwgMiwgMV07XG5jb25zdCBOSUJCTEVfV0VJR0hUUyA9IFs4LCA0LCAyLCAxLCA4LCA0LCAyLCAxXTtcblxuY2xhc3MgT3JiaXRhbEJ5dGVEZWNvZGVyQXBwIHtcbiAgcHJpdmF0ZSBhdWRpbzogU3RhdGlvbkF1ZGlvO1xuICBwcml2YXRlIGJhY2tkcm9wOiBDb25zb2xlQ2FudmFzQmFja2Ryb3A7XG5cbiAgcHJpdmF0ZSBzY3JlZW46IFNjcmVlblN0YXRlID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBzY29yZSA9IDA7XG4gIHByaXZhdGUgaGlnaFNjb3JlID0gMDtcbiAgcHJpdmF0ZSBiZXN0TWlzc2lvbiA9IDA7XG4gIHByaXZhdGUgdG90YWxEZWNvZGVkTGlmZXRpbWUgPSAwO1xuICBwcml2YXRlIHBvd2VyID0gMTAwO1xuICBwcml2YXRlIHN0cmVhayA9IDA7XG4gIHByaXZhdGUgYmVzdFN0cmVhayA9IDA7XG4gIHByaXZhdGUgZGVjb2RlZENvdW50ID0gMDtcblxuICBwcml2YXRlIG1pc3Npb25JbmRleCA9IDA7XG4gIHByaXZhdGUgc3RlcEluZGV4ID0gMDtcbiAgcHJpdmF0ZSBjdXJyZW50TWlzc2lvbjogTWlzc2lvbiA9IGdldE1pc3Npb25CeUluZGV4KDApO1xuICBwcml2YXRlIGN1cnJlbnRCeXRlID0gMDtcbiAgcHJpdmF0ZSBjaGVhdFNoZWV0T3BlbiA9IGZhbHNlO1xuXG4gIC8vIEFTQ0lJIG1lc3NhZ2UgYWNjdW11bGF0aW9uIGZvciBjdXJyZW50IG1pc3Npb25cbiAgcHJpdmF0ZSBhc2NpaUJ1ZmZlcjogc3RyaW5nW10gPSBbXTtcblxuICAvLyBSR0IgYmFkZ2UgcGl4ZWwgY29sb3JzICgyNSBjZWxscykgJiBsaXZlIGNoYW5uZWwgYWNjdW11bGF0aW9uXG4gIHByaXZhdGUgcGl4ZWxDb2xvcnM6IChzdHJpbmcgfCBudWxsKVtdID0gbmV3IEFycmF5KDI1KS5maWxsKG51bGwpO1xuICBwcml2YXRlIGN1cnJlbnRSZ2IgPSB7IHI6IDAsIGc6IDAsIGI6IDAgfTtcblxuICAvLyBUZXJtaW5hbCBsb2dcbiAgcHJpdmF0ZSBsb2dFbnRyaWVzOiBMb2dFbnRyeVtdID0gW107XG4gIHByaXZhdGUgbmV4dExvZ0lkID0gMTtcblxuICAvLyBHYW1lcGFkIGN1cnNvciAmIGJ1dHRvbiBlZGdlIHRyYWNraW5nXG4gIHByaXZhdGUgZ3BDdXJzb3IgPSAtMTtcbiAgcHJpdmF0ZSBncFByZXZCdXR0b25zOiBib29sZWFuW10gPSBbXTtcblxuICAvLyBBbmltYXRpb24gbG9vcFxuICBwcml2YXRlIGxhc3RUcyA9IDA7XG4gIHByaXZhdGUgcmFmSWQgPSAwO1xuICBwcml2YXRlIHRvYXN0VGltZXIgPSAwO1xuXG4gIC8vIERPTSByZWZlcmVuY2VzXG4gIHByaXZhdGUgYXBwU2hlbGwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0aXRsZU92ZXJsYXkhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBnYW1lb3Zlck92ZXJsYXkhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZWZPdmVybGF5ITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbWlzc2lvblRvYXN0ITogSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBodWRNaXNzaW9uQ29kZSE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZE1pc3Npb25UaXRsZSE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZFNjb3JlITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkU3RyZWFrITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkUG93ZXJQY3QhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRQb3dlckZpbGwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5NdXRlITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuUmVmITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBtb2RlQmFkZ2UhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0YXJnZXRTdWIhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0YXJnZXRWYWx1ZSE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHRhcmdldEhpbnQhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzdGVwUHJvZ3Jlc3MhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBudW1iZXJsaW5lRmlsbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG51bWJlcmxpbmVUYXJnZXRQaW4hOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBmZWVkYmFja0JhciE6IEhUTUxFbGVtZW50O1xuXG4gIHByaXZhdGUgdXBwZXJOaWJibGVIZXghOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBsb3dlck5pYmJsZUhleCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHN3aXRjaEJ1dHRvbnM6IEhUTUxCdXR0b25FbGVtZW50W10gPSBbXTtcblxuICBwcml2YXRlIHJvRGVjITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcm9IZXghOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByb0FzYyE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJvU3VtRm9ybXVsYSE6IEhUTUxFbGVtZW50O1xuXG4gIHByaXZhdGUgbG9nQ291bnQhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBhc2NpaVN0cmVhbUJhciE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGFzY2lpQ2hhcnMhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0ZXJtaW5hbExvZyE6IEhUTUxFbGVtZW50O1xuXG4gIHByaXZhdGUgYmFkZ2VOYW1lITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcGl4ZWxDZWxsczogSFRNTEVsZW1lbnRbXSA9IFtdO1xuICBwcml2YXRlIHJnYlN3YXRjaCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJnYkhleExhYmVsITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmdiQmFyUiE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJnYkJhckchOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZ2JCYXJCITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmdiVmFsUiE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJnYlZhbEchOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZ2JWYWxCITogSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSB0aXRsZUhpZ2hzY29yZSE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGdvU2NvcmUhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBnb0RlY29kZWQhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBnb0hpZ2hzY29yZSE6IEhUTUxFbGVtZW50O1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdiZy1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudDtcbiAgICB0aGlzLmJhY2tkcm9wID0gbmV3IENvbnNvbGVDYW52YXNCYWNrZHJvcChjYW52YXMpO1xuICAgIHRoaXMuYXVkaW8gPSBuZXcgU3RhdGlvbkF1ZGlvKCk7XG5cbiAgICB0aGlzLmJpbmREb20oKTtcbiAgICB0aGlzLmJ1aWxkU3dpdGNoZXMoKTtcbiAgICB0aGlzLmJ1aWxkUGl4ZWxHcmlkKCk7XG4gICAgdGhpcy5idWlsZFJlZmVyZW5jZVRhYmxlKCk7XG4gICAgdGhpcy5hdHRhY2hFdmVudHMoKTtcbiAgICB0aGlzLnVwZGF0ZURldmljZUNvcHkoKTtcbiAgICB0aGlzLmh5ZHJhdGVTYXZlKCk7XG4gICAgdGhpcy5yZWdpc3RlcldpbmRvd0hhbmRsZSgpO1xuXG4gICAgLy8gUmVuZGVyIGluaXRpYWwgc3RhbmRieSBiYWRnZSBwYXR0ZXJuIG9uIHBpeGVsIGdyaWRcbiAgICB0aGlzLnNldFN0YW5kYnlCYWRnZSgpO1xuICAgIHRoaXMuc3luY0FsbFVpKCk7XG5cbiAgICB0aGlzLmxhc3RUcyA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGhpcy5sb29wKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZERvbSgpOiB2b2lkIHtcbiAgICBjb25zdCBxID0gPFQgZXh0ZW5kcyBIVE1MRWxlbWVudD4oaWQ6IHN0cmluZyk6IFQgPT4gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoaWQpIGFzIFQ7XG4gICAgdGhpcy5hcHBTaGVsbCA9IHEoJ2FwcC1zaGVsbCcpO1xuICAgIHRoaXMudGl0bGVPdmVybGF5ID0gcSgndGl0bGUtb3ZlcmxheScpO1xuICAgIHRoaXMuZ2FtZW92ZXJPdmVybGF5ID0gcSgnZ2FtZW92ZXItb3ZlcmxheScpO1xuICAgIHRoaXMucmVmT3ZlcmxheSA9IHEoJ3JlZi1vdmVybGF5Jyk7XG4gICAgdGhpcy5taXNzaW9uVG9hc3QgPSBxKCdtaXNzaW9uLXRvYXN0Jyk7XG5cbiAgICB0aGlzLmh1ZE1pc3Npb25Db2RlID0gcSgnaHVkLW1pc3Npb24tY29kZScpO1xuICAgIHRoaXMuaHVkTWlzc2lvblRpdGxlID0gcSgnaHVkLW1pc3Npb24tdGl0bGUnKTtcbiAgICB0aGlzLmh1ZFNjb3JlID0gcSgnaHVkLXNjb3JlJyk7XG4gICAgdGhpcy5odWRTdHJlYWsgPSBxKCdodWQtc3RyZWFrJyk7XG4gICAgdGhpcy5odWRQb3dlclBjdCA9IHEoJ2h1ZC1wb3dlci1wY3QnKTtcbiAgICB0aGlzLmh1ZFBvd2VyRmlsbCA9IHEoJ2h1ZC1wb3dlci1maWxsJyk7XG4gICAgdGhpcy5idG5NdXRlID0gcTxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1tdXRlJyk7XG4gICAgdGhpcy5idG5SZWYgPSBxPEhUTUxCdXR0b25FbGVtZW50PignYnRuLXJlZicpO1xuXG4gICAgdGhpcy5tb2RlQmFkZ2UgPSBxKCdtb2RlLWJhZGdlJyk7XG4gICAgdGhpcy50YXJnZXRTdWIgPSBxKCd0YXJnZXQtc3ViJyk7XG4gICAgdGhpcy50YXJnZXRWYWx1ZSA9IHEoJ3RhcmdldC12YWx1ZScpO1xuICAgIHRoaXMudGFyZ2V0SGludCA9IHEoJ3RhcmdldC1oaW50Jyk7XG4gICAgdGhpcy5zdGVwUHJvZ3Jlc3MgPSBxKCdzdGVwLXByb2dyZXNzJyk7XG4gICAgdGhpcy5udW1iZXJsaW5lRmlsbCA9IHEoJ251bWJlcmxpbmUtZmlsbCcpO1xuICAgIHRoaXMubnVtYmVybGluZVRhcmdldFBpbiA9IHEoJ251bWJlcmxpbmUtdGFyZ2V0LXBpbicpO1xuICAgIHRoaXMuZmVlZGJhY2tCYXIgPSBxKCdmZWVkYmFjay1iYXInKTtcblxuICAgIHRoaXMudXBwZXJOaWJibGVIZXggPSBxKCd1cHBlci1uaWJibGUtaGV4Jyk7XG4gICAgdGhpcy5sb3dlck5pYmJsZUhleCA9IHEoJ2xvd2VyLW5pYmJsZS1oZXgnKTtcblxuICAgIHRoaXMucm9EZWMgPSBxKCdyby1kZWMnKTtcbiAgICB0aGlzLnJvSGV4ID0gcSgncm8taGV4Jyk7XG4gICAgdGhpcy5yb0FzYyA9IHEoJ3JvLWFzYycpO1xuICAgIHRoaXMucm9TdW1Gb3JtdWxhID0gcSgncm8tc3VtLWZvcm11bGEnKTtcblxuICAgIHRoaXMubG9nQ291bnQgPSBxKCdsb2ctY291bnQnKTtcbiAgICB0aGlzLmFzY2lpU3RyZWFtQmFyID0gcSgnYXNjaWktc3RyZWFtLWJhcicpO1xuICAgIHRoaXMuYXNjaWlDaGFycyA9IHEoJ2FzY2lpLWNoYXJzJyk7XG4gICAgdGhpcy50ZXJtaW5hbExvZyA9IHEoJ3Rlcm1pbmFsLWxvZycpO1xuXG4gICAgdGhpcy5iYWRnZU5hbWUgPSBxKCdiYWRnZS1uYW1lJyk7XG4gICAgdGhpcy5yZ2JTd2F0Y2ggPSBxKCdyZ2Itc3dhdGNoJyk7XG4gICAgdGhpcy5yZ2JIZXhMYWJlbCA9IHEoJ3JnYi1oZXgtbGFiZWwnKTtcbiAgICB0aGlzLnJnYkJhclIgPSBxKCdyZ2ItYmFyLXInKTtcbiAgICB0aGlzLnJnYkJhckcgPSBxKCdyZ2ItYmFyLWcnKTtcbiAgICB0aGlzLnJnYkJhckIgPSBxKCdyZ2ItYmFyLWInKTtcbiAgICB0aGlzLnJnYlZhbFIgPSBxKCdyZ2ItdmFsLXInKTtcbiAgICB0aGlzLnJnYlZhbEcgPSBxKCdyZ2ItdmFsLWcnKTtcbiAgICB0aGlzLnJnYlZhbEIgPSBxKCdyZ2ItdmFsLWInKTtcblxuICAgIHRoaXMudGl0bGVIaWdoc2NvcmUgPSBxKCd0aXRsZS1oaWdoc2NvcmUnKTtcbiAgICB0aGlzLmdvU2NvcmUgPSBxKCdnby1zY29yZScpO1xuICAgIHRoaXMuZ29EZWNvZGVkID0gcSgnZ28tZGVjb2RlZCcpO1xuICAgIHRoaXMuZ29IaWdoc2NvcmUgPSBxKCdnby1oaWdoc2NvcmUnKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRTd2l0Y2hlcygpOiB2b2lkIHtcbiAgICBjb25zdCB1cHBlckNvbnRhaW5lciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd1cHBlci1zd2l0Y2hlcycpITtcbiAgICBjb25zdCBsb3dlckNvbnRhaW5lciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsb3dlci1zd2l0Y2hlcycpITtcbiAgICB1cHBlckNvbnRhaW5lci5pbm5lckhUTUwgPSAnJztcbiAgICBsb3dlckNvbnRhaW5lci5pbm5lckhUTUwgPSAnJztcbiAgICB0aGlzLnN3aXRjaEJ1dHRvbnMgPSBbXTtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgODsgaSsrKSB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBidG4uY2xhc3NOYW1lID0gJ2JpdC1zd2l0Y2gnO1xuICAgICAgYnRuLmRhdGFzZXQuYml0SW5kZXggPSBTdHJpbmcoaSk7XG4gICAgICBidG4uc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgYFRvZ2dsZSBiaXQgJHtCSVRfV0VJR0hUU1tpXX1gKTtcbiAgICAgIGJ0bi5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYml0LXdlaWdodFwiPiR7QklUX1dFSUdIVFNbaV19PC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImJpdC1sZWRcIj48L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiYml0LWRpZ2l0XCI+MDwvc3Bhbj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJiaXQtc3ViXCI+PHNwYW4+XHUwMEQ3JHtOSUJCTEVfV0VJR0hUU1tpXX08L3NwYW4+PHNwYW4gY2xhc3M9XCJiaXQta2V5XCI+JHtpICsgMX08L3NwYW4+PC9zcGFuPlxuICAgICAgYDtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgdGhpcy5jaGVhdFNoZWV0T3BlbikgcmV0dXJuO1xuICAgICAgICB0aGlzLnRvZ2dsZUJpdChpKTtcbiAgICAgIH0pO1xuICAgICAgaWYgKGkgPCA0KSB1cHBlckNvbnRhaW5lci5hcHBlbmRDaGlsZChidG4pO1xuICAgICAgZWxzZSBsb3dlckNvbnRhaW5lci5hcHBlbmRDaGlsZChidG4pO1xuICAgICAgdGhpcy5zd2l0Y2hCdXR0b25zLnB1c2goYnRuKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkUGl4ZWxHcmlkKCk6IHZvaWQge1xuICAgIGNvbnN0IGdyaWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGl4ZWwtZ3JpZCcpITtcbiAgICBncmlkLmlubmVySFRNTCA9ICcnO1xuICAgIHRoaXMucGl4ZWxDZWxscyA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMjU7IGkrKykge1xuICAgICAgY29uc3QgY2VsbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgY2VsbC5jbGFzc05hbWUgPSAncHgtY2VsbCc7XG4gICAgICBncmlkLmFwcGVuZENoaWxkKGNlbGwpO1xuICAgICAgdGhpcy5waXhlbENlbGxzLnB1c2goY2VsbCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBidWlsZFJlZmVyZW5jZVRhYmxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHRhYmxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JlZi1oZXgtdGFibGUnKSE7XG4gICAgdGFibGUuaW5uZXJIVE1MID0gJyc7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxNjsgaSsrKSB7XG4gICAgICBjb25zdCBjZWxsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBjZWxsLmNsYXNzTmFtZSA9ICdoZXgtY2VsbCc7XG4gICAgICBjb25zdCBiaW4gPSBpLnRvU3RyaW5nKDIpLnBhZFN0YXJ0KDQsICcwJyk7XG4gICAgICBjb25zdCBoZXggPSBuaWJibGVUb0hleChpKTtcbiAgICAgIGNlbGwuaW5uZXJIVE1MID0gYDxzcGFuPiR7YmlufTwvc3Bhbj48Yj4ke2hleH08L2I+YDtcbiAgICAgIHRhYmxlLmFwcGVuZENoaWxkKGNlbGwpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlRGV2aWNlQ29weSgpOiB2b2lkIHtcbiAgICBjb25zdCBjb2Fyc2UgPSB3aW5kb3cubWF0Y2hNZWRpYT8uKCcocG9pbnRlcjogY29hcnNlKScpLm1hdGNoZXM7XG4gICAgY29uc3QgdGl0bGVIaW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLWNvbnRyb2xzLWhpbnQnKTtcbiAgICBjb25zdCBiYXlIaW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N3aXRjaGJheS1rZXlzLWhpbnQnKTtcbiAgICBpZiAoY29hcnNlKSB7XG4gICAgICBpZiAodGl0bGVIaW50KSB0aXRsZUhpbnQudGV4dENvbnRlbnQgPSAnVGFwIHN3aXRjaGVzIHRvIGZsaXAgYml0cyBcdTIwMjIgVGFwIFRSQU5TTUlUIHRvIGRlY29kZSc7XG4gICAgICBpZiAoYmF5SGludCkgYmF5SGludC50ZXh0Q29udGVudCA9ICdUQVAgU1dJVENIRVMgVE8gRkxJUCBCSVRTJztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGh5ZHJhdGVTYXZlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBzYXZlZCA9IGF3YWl0IGxvYWRTdGF0ZTxTYXZlRGF0YT4oJ29yYml0YWxfYnl0ZV9kZWNvZGVyX3NhdmUnLCBERUZBVUxUX1NBVkUpO1xuICAgICAgaWYgKHNhdmVkICYmIHR5cGVvZiBzYXZlZCA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgdGhpcy5oaWdoU2NvcmUgPSBOdW1iZXIuaXNGaW5pdGUoc2F2ZWQuaGlnaFNjb3JlKSA/IHNhdmVkLmhpZ2hTY29yZSA6IDA7XG4gICAgICAgIHRoaXMuYmVzdE1pc3Npb24gPSBOdW1iZXIuaXNGaW5pdGUoc2F2ZWQuYmVzdE1pc3Npb24pID8gc2F2ZWQuYmVzdE1pc3Npb24gOiAwO1xuICAgICAgICB0aGlzLnRvdGFsRGVjb2RlZExpZmV0aW1lID0gTnVtYmVyLmlzRmluaXRlKHNhdmVkLnRvdGFsRGVjb2RlZCkgPyBzYXZlZC50b3RhbERlY29kZWQgOiAwO1xuICAgICAgfVxuICAgICAgdGhpcy5zeW5jVGl0bGVIaWdoU2NvcmUoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIElnbm9yZSBzdG9yYWdlIGVycm9ycyBpbiByZXN0cmljdGVkIGVudmlyb25tZW50c1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcGVyc2lzdFNhdmUoKTogdm9pZCB7XG4gICAgdGhpcy5oaWdoU2NvcmUgPSBNYXRoLm1heCh0aGlzLmhpZ2hTY29yZSwgdGhpcy5zY29yZSk7XG4gICAgdGhpcy5iZXN0TWlzc2lvbiA9IE1hdGgubWF4KHRoaXMuYmVzdE1pc3Npb24sIHRoaXMubWlzc2lvbkluZGV4ICsgMSk7XG4gICAgY29uc3QgcGF5bG9hZDogU2F2ZURhdGEgPSB7XG4gICAgICBoaWdoU2NvcmU6IHRoaXMuaGlnaFNjb3JlLFxuICAgICAgYmVzdE1pc3Npb246IHRoaXMuYmVzdE1pc3Npb24sXG4gICAgICB0b3RhbERlY29kZWQ6IHRoaXMudG90YWxEZWNvZGVkTGlmZXRpbWUsXG4gICAgfTtcbiAgICB2b2lkIHNhdmVTdGF0ZSgnb3JiaXRhbF9ieXRlX2RlY29kZXJfc2F2ZScsIHBheWxvYWQpO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jVGl0bGVIaWdoU2NvcmUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuaGlnaFNjb3JlID4gMCkge1xuICAgICAgdGhpcy50aXRsZUhpZ2hzY29yZS50ZXh0Q29udGVudCA9IGBTVEFUSU9OIFJFQ09SRDogJHt0aGlzLmhpZ2hTY29yZX0gUFRTIFx1MjAyMiBNSVNTSU9OIFRYLSR7U3RyaW5nKHRoaXMuYmVzdE1pc3Npb24pLnBhZFN0YXJ0KDIsICcwJyl9YDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy50aXRsZUhpZ2hzY29yZS50ZXh0Q29udGVudCA9ICdERUVQLVNQQUNFIFRFTEVNRVRSWSBCQVkgUkVBRFknO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYXR0YWNoRXZlbnRzKCk6IHZvaWQge1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCAoKSA9PiB0aGlzLmJhY2tkcm9wLnJlc2l6ZSgpKTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdGFydC1idG4nKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnN0YXJ0R2FtZSgpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3RhcnQtYnRuJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tY2xlYXInKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWkoKTtcbiAgICAgIHRoaXMuc2V0Qml0cygwKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdHJhbnNtaXQnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgICAgdGhpcy5zdWJtaXRBbnN3ZXIoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuUmVmLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWkoKTtcbiAgICAgIHRoaXMuc2V0Q2hlYXRTaGVldCghdGhpcy5jaGVhdFNoZWV0T3Blbik7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlZi1jbG9zZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVVpKCk7XG4gICAgICB0aGlzLnNldENoZWF0U2hlZXQoZmFsc2UpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5NdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnN5bmNNdXRlQnV0dG9uKCk7XG4gICAgfSk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlOiBLZXlib2FyZEV2ZW50KSA9PiB7XG4gICAgICBpZiAoZS5yZXBlYXQpIHJldHVybjtcblxuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIGlmIChlLmtleSA9PT0gJ0VzY2FwZScgJiYgdGhpcy5jaGVhdFNoZWV0T3Blbikge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuc2V0Q2hlYXRTaGVldChmYWxzZSk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKGUua2V5ID09PSAncicgfHwgZS5rZXkgPT09ICdSJykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheVVpKCk7XG4gICAgICAgIHRoaXMuc2V0Q2hlYXRTaGVldCghdGhpcy5jaGVhdFNoZWV0T3Blbik7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKGUua2V5ID09PSAnbScgfHwgZS5rZXkgPT09ICdNJykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgICB0aGlzLnN5bmNNdXRlQnV0dG9uKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKHRoaXMuY2hlYXRTaGVldE9wZW4pIHJldHVybjtcblxuICAgICAgaWYgKGUua2V5ID49ICcxJyAmJiBlLmtleSA8PSAnOCcpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnRvZ2dsZUJpdChwYXJzZUludChlLmtleSwgMTApIC0gMSk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnMCcgfHwgZS5rZXkgPT09ICdCYWNrc3BhY2UnIHx8IGUua2V5ID09PSAnYycgfHwgZS5rZXkgPT09ICdDJykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheVVpKCk7XG4gICAgICAgIHRoaXMuc2V0Qml0cygwKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdFbnRlcicgfHwgZS5rZXkgPT09ICcgJykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuc3VibWl0QW5zd2VyKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnRHYW1lKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlVaSgpO1xuXG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy5zY29yZSA9IDA7XG4gICAgdGhpcy5wb3dlciA9IDEwMDtcbiAgICB0aGlzLnN0cmVhayA9IDA7XG4gICAgdGhpcy5iZXN0U3RyZWFrID0gMDtcbiAgICB0aGlzLmRlY29kZWRDb3VudCA9IDA7XG4gICAgdGhpcy5taXNzaW9uSW5kZXggPSAwO1xuICAgIHRoaXMuc3RlcEluZGV4ID0gMDtcbiAgICB0aGlzLmN1cnJlbnRCeXRlID0gMDtcbiAgICB0aGlzLmxvZ0VudHJpZXMgPSBbXTtcbiAgICB0aGlzLm5leHRMb2dJZCA9IDE7XG4gICAgdGhpcy5jaGVhdFNoZWV0T3BlbiA9IGZhbHNlO1xuXG4gICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5nYW1lb3Zlck92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5yZWZPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuYXBwU2hlbGwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuLWh1ZCcpO1xuXG4gICAgdGhpcy5sb2FkTWlzc2lvbigwKTtcbiAgICB0aGlzLnB1c2hMb2coJ1NZUycsICcwMDAwMDAwMCcsICcweDAwJywgJ0JBWSBPTkxJTkUgXHUyMDE0IExJTksgUkVBRFknLCAnaW5mbycpO1xuICAgIHRoaXMuc2V0RmVlZGJhY2soJ0ZsaXAgOC1iaXQgc3dpdGNoZXMgdG8gYnVpbGQgdGhlIHRhcmdldCBieXRlLCB0aGVuIHByZXNzIFRSQU5TTUlULicsICduZXV0cmFsJyk7XG4gICAgdGhpcy5zeW5jQWxsVWkoKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9hZE1pc3Npb24oaW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMubWlzc2lvbkluZGV4ID0gaW5kZXg7XG4gICAgdGhpcy5zdGVwSW5kZXggPSAwO1xuICAgIHRoaXMuY3VycmVudE1pc3Npb24gPSBnZXRNaXNzaW9uQnlJbmRleChpbmRleCk7XG4gICAgdGhpcy5jdXJyZW50Qnl0ZSA9IDA7XG4gICAgdGhpcy5hc2NpaUJ1ZmZlciA9IFtdO1xuICAgIHRoaXMuY3VycmVudFJnYiA9IHsgcjogMCwgZzogMCwgYjogMCB9O1xuXG4gICAgaWYgKHRoaXMuY3VycmVudE1pc3Npb24ubW9kZSA9PT0gJ1JHQl9CQURHRScpIHtcbiAgICAgIHRoaXMucGl4ZWxDb2xvcnMgPSBuZXcgQXJyYXkoMjUpLmZpbGwobnVsbCk7XG4gICAgICB0aGlzLmJhZGdlTmFtZS50ZXh0Q29udGVudCA9IHRoaXMuY3VycmVudE1pc3Npb24uYmFkZ2VOYW1lIHx8ICdSR0IgQkFER0UnO1xuICAgIH0gZWxzZSBpZiAodGhpcy5waXhlbENvbG9ycy5ldmVyeSgoYykgPT4gYyA9PT0gbnVsbCkpIHtcbiAgICAgIHRoaXMuc2V0U3RhbmRieUJhZGdlKCk7XG4gICAgfVxuXG4gICAgdGhpcy5zeW5jQWxsVWkoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0U3RhbmRieUJhZGdlKCk6IHZvaWQge1xuICAgIGNvbnN0IHBhdHRlcm4gPSBbXG4gICAgICAwLCAwLCAxLCAwLCAwLFxuICAgICAgMCwgMSwgMiwgMSwgMCxcbiAgICAgIDEsIDIsIDIsIDIsIDEsXG4gICAgICAwLCAxLCAyLCAxLCAwLFxuICAgICAgMCwgMCwgMSwgMCwgMCxcbiAgICBdO1xuICAgIHRoaXMucGl4ZWxDb2xvcnMgPSBwYXR0ZXJuLm1hcCgodikgPT5cbiAgICAgIHYgPT09IDEgPyAncmdiYSgwLCAyMjksIDI1NSwgMC4zNSknIDogdiA9PT0gMiA/ICdyZ2JhKDM0LCAyNTUsIDEzNiwgMC40KScgOiBudWxsLFxuICAgICk7XG4gICAgdGhpcy5iYWRnZU5hbWUudGV4dENvbnRlbnQgPSAnU1RBTkRCWSc7XG4gIH1cblxuICBwcml2YXRlIHNldENoZWF0U2hlZXQob3BlbjogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuY2hlYXRTaGVldE9wZW4gPSBvcGVuO1xuICAgIHRoaXMucmVmT3ZlcmxheS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhb3Blbik7XG4gICAgdGhpcy5idG5SZWYuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgb3Blbik7XG4gIH1cblxuICBwcml2YXRlIHRvZ2dsZUJpdChiaXRJbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgbWFzayA9IEJJVF9XRUlHSFRTW2JpdEluZGV4XTtcbiAgICBjb25zdCBuZXh0Qnl0ZSA9IHRoaXMuY3VycmVudEJ5dGUgXiBtYXNrO1xuICAgIGNvbnN0IHR1cm5lZE9uID0gKG5leHRCeXRlICYgbWFzaykgIT09IDA7XG4gICAgdGhpcy5jdXJyZW50Qnl0ZSA9IG5leHRCeXRlO1xuICAgIHRoaXMuYXVkaW8ucGxheVRvZ2dsZSh0dXJuZWRPbiwgYml0SW5kZXgpO1xuICAgIGlmIChuYXZpZ2F0b3IudmlicmF0ZSkge1xuICAgICAgdHJ5IHtcbiAgICAgICAgbmF2aWdhdG9yLnZpYnJhdGUoMTApO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIC8vIGlnbm9yZVxuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLnN5bmNTd2l0Y2hiYXlBbmRSZWFkb3V0cygpO1xuICB9XG5cbiAgcHVibGljIHNldEJpdHMoYnl0ZVZhbHVlOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmN1cnJlbnRCeXRlID0gYnl0ZVZhbHVlICYgMHhmZjtcbiAgICB0aGlzLnN5bmNTd2l0Y2hiYXlBbmRSZWFkb3V0cygpO1xuICB9XG5cbiAgcHVibGljIHN1Ym1pdEFuc3dlcigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IHN0ZXAgPSB0aGlzLmN1cnJlbnRNaXNzaW9uLnN0ZXBzW3RoaXMuc3RlcEluZGV4XTtcbiAgICBpZiAoIXN0ZXApIHJldHVybjtcblxuICAgIGNvbnN0IHNlbnQgPSB0aGlzLmN1cnJlbnRCeXRlICYgMHhmZjtcbiAgICBjb25zdCBleHBlY3RlZCA9IHN0ZXAudGFyZ2V0Qnl0ZSAmIDB4ZmY7XG5cbiAgICBpZiAoc2VudCA9PT0gZXhwZWN0ZWQpIHtcbiAgICAgIHRoaXMuaGFuZGxlQ29ycmVjdERlY29kZShzdGVwLCBzZW50KTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5oYW5kbGVXcm9uZ0RlY29kZShzZW50LCBleHBlY3RlZCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVDb3JyZWN0RGVjb2RlKHN0ZXA6IE1pc3Npb25bJ3N0ZXBzJ11bbnVtYmVyXSwgc2VudDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5zdHJlYWsgKz0gMTtcbiAgICB0aGlzLmJlc3RTdHJlYWsgPSBNYXRoLm1heCh0aGlzLmJlc3RTdHJlYWssIHRoaXMuc3RyZWFrKTtcbiAgICB0aGlzLmRlY29kZWRDb3VudCArPSAxO1xuICAgIHRoaXMudG90YWxEZWNvZGVkTGlmZXRpbWUgKz0gMTtcblxuICAgIGNvbnN0IHB0cyA9IDEwMCArICh0aGlzLnN0cmVhayAtIDEpICogMjU7XG4gICAgdGhpcy5zY29yZSArPSBwdHM7XG4gICAgdGhpcy5wb3dlciA9IE1hdGgubWluKDEwMCwgdGhpcy5wb3dlciArIDgpO1xuXG4gICAgY29uc3QgYmluU3RyID0gYnl0ZVRvQmluYXJ5KHNlbnQpO1xuICAgIGNvbnN0IGhleFN0ciA9IGAweCR7Ynl0ZVRvSGV4KHNlbnQpfWA7XG5cbiAgICBsZXQgZGVjb2RlZExhYmVsID0gYCR7c2VudH1gO1xuICAgIGlmIChzdGVwLmZsYXZvciA9PT0gJ2hleCcpIHtcbiAgICAgIGRlY29kZWRMYWJlbCA9IGhleFN0cjtcbiAgICB9IGVsc2UgaWYgKHN0ZXAuYXNjaWlDaGFyKSB7XG4gICAgICB0aGlzLmFzY2lpQnVmZmVyLnB1c2goc3RlcC5hc2NpaUNoYXIpO1xuICAgICAgZGVjb2RlZExhYmVsID0gYEFTQ0lJICcke3N0ZXAuYXNjaWlDaGFyfSdgO1xuICAgIH0gZWxzZSBpZiAoc3RlcC5yZ2JDaGFubmVsKSB7XG4gICAgICBpZiAoc3RlcC5yZ2JDaGFubmVsID09PSAnUicpIHRoaXMuY3VycmVudFJnYi5yID0gc2VudDtcbiAgICAgIGlmIChzdGVwLnJnYkNoYW5uZWwgPT09ICdHJykgdGhpcy5jdXJyZW50UmdiLmcgPSBzZW50O1xuICAgICAgaWYgKHN0ZXAucmdiQ2hhbm5lbCA9PT0gJ0InKSB0aGlzLmN1cnJlbnRSZ2IuYiA9IHNlbnQ7XG4gICAgICBkZWNvZGVkTGFiZWwgPSBgJHtzdGVwLnJnYkNoYW5uZWx9PSR7Ynl0ZVRvSGV4KHNlbnQpfWA7XG5cbiAgICAgIC8vIExpdmUgaWxsdW1pbmF0ZSB0aGUgdGFyZ2V0IHBpeGVscyBmb3IgdGhpcyBjb2xvciBncm91cCBhcyBjaGFubmVscyBsb2NrIGluIVxuICAgICAgaWYgKHN0ZXAucmdiUGl4ZWxJbmRpY2VzKSB7XG4gICAgICAgIGNvbnN0IGxpdmVIZXggPSBgIyR7Ynl0ZVRvSGV4KHRoaXMuY3VycmVudFJnYi5yKX0ke2J5dGVUb0hleCh0aGlzLmN1cnJlbnRSZ2IuZyl9JHtieXRlVG9IZXgodGhpcy5jdXJyZW50UmdiLmIpfWA7XG4gICAgICAgIGZvciAoY29uc3QgaWR4IG9mIHN0ZXAucmdiUGl4ZWxJbmRpY2VzKSB7XG4gICAgICAgICAgdGhpcy5waXhlbENvbG9yc1tpZHhdID0gbGl2ZUhleDtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgaWYgKHN0ZXAucmdiQ2hhbm5lbCA9PT0gJ0InKSB7XG4gICAgICAgIC8vIFJlc2V0IFJHQiBhY2N1bXVsYXRvciBmb3IgdGhlIG5leHQgY29sb3IgZ3JvdXAgaW4gdGhlIGJhZGdlXG4gICAgICAgIHRoaXMuY3VycmVudFJnYiA9IHsgcjogMCwgZzogMCwgYjogMCB9O1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMucHVzaExvZyh0aGlzLmN1cnJlbnRNaXNzaW9uLmNvZGUsIGJpblN0ciwgaGV4U3RyLCBkZWNvZGVkTGFiZWwsICdzdWNjZXNzJyk7XG5cbiAgICAvLyBBZHZhbmNlIHN0ZXAgb3IgbWlzc2lvblxuICAgIHRoaXMuc3RlcEluZGV4ICs9IDE7XG4gICAgdGhpcy5jdXJyZW50Qnl0ZSA9IDA7XG5cbiAgICBpZiAodGhpcy5zdGVwSW5kZXggPj0gdGhpcy5jdXJyZW50TWlzc2lvbi5zdGVwcy5sZW5ndGgpIHtcbiAgICAgIC8vIE1pc3Npb24gY29tcGxldGUhXG4gICAgICB0aGlzLnNjb3JlICs9IDI1MDtcbiAgICAgIHRoaXMuYXVkaW8ucGxheU1pc3Npb25DbGVhcigpO1xuICAgICAgdGhpcy5iYWNrZHJvcC50cmlnZ2VyQnVyc3QoJ21pc3Npb24nKTtcbiAgICAgIHRoaXMuc2hvd1RvYXN0KGAke3RoaXMuY3VycmVudE1pc3Npb24uY29kZX0gREVDT0RFRCEgKzI1MCBCT05VU2ApO1xuXG4gICAgICBpZiAodGhpcy5hc2NpaUJ1ZmZlci5sZW5ndGggPiAwKSB7XG4gICAgICAgIHRoaXMucHVzaExvZygnTVNHJywgJ0NPTVBMRVRFJywgJ0FTQ0lJJywgYFwiJHt0aGlzLmFzY2lpQnVmZmVyLmpvaW4oJycpfVwiYCwgJ2luZm8nKTtcbiAgICAgIH0gZWxzZSBpZiAodGhpcy5jdXJyZW50TWlzc2lvbi5tb2RlID09PSAnUkdCX0JBREdFJykge1xuICAgICAgICB0aGlzLnB1c2hMb2coJ1JHQicsICdJTExVTUlOQVRFRCcsICdCQURHRScsIHRoaXMuY3VycmVudE1pc3Npb24uYmFkZ2VOYW1lIHx8ICdDT01QTEVURScsICdpbmZvJyk7XG4gICAgICB9XG5cbiAgICAgIHRoaXMucGVyc2lzdFNhdmUoKTtcbiAgICAgIHRoaXMubG9hZE1pc3Npb24odGhpcy5taXNzaW9uSW5kZXggKyAxKTtcbiAgICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICAgIGBUcmFuc21pc3Npb24gbG9ja2VkISBMb2FkaW5nICR7dGhpcy5jdXJyZW50TWlzc2lvbi5jb2RlfTogJHt0aGlzLmN1cnJlbnRNaXNzaW9uLnRpdGxlfS5gLFxuICAgICAgICAnb2snLFxuICAgICAgKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5hdWRpby5wbGF5U3VjY2VzcygpO1xuICAgICAgdGhpcy5iYWNrZHJvcC50cmlnZ2VyQnVyc3QoJ3N1Y2Nlc3MnKTtcbiAgICAgIHRoaXMuc2V0RmVlZGJhY2soYERFQ09ERUQgJHtoZXhTdHJ9ICgrJHtwdHN9IFBUUykgXHUyMDIyIFJlYWR5IGZvciBuZXh0IGJ5dGUuYCwgJ29rJyk7XG4gICAgICB0aGlzLnBlcnNpc3RTYXZlKCk7XG4gICAgICB0aGlzLnN5bmNBbGxVaSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlV3JvbmdEZWNvZGUoc2VudDogbnVtYmVyLCBleHBlY3RlZDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5zdHJlYWsgPSAwO1xuICAgIHRoaXMucG93ZXIgPSBNYXRoLm1heCgwLCB0aGlzLnBvd2VyIC0gMTgpO1xuICAgIHRoaXMuYXVkaW8ucGxheUVycm9yKCk7XG4gICAgdGhpcy5iYWNrZHJvcC50cmlnZ2VyQnVyc3QoJ2Vycm9yJyk7XG5cbiAgICBjb25zdCBkaWZmID0gZXhwZWN0ZWQgLSBzZW50O1xuICAgIGNvbnN0IGRpckhpbnQgPSBkaWZmID4gMCA/IGBhZGQgKyR7ZGlmZn1gIDogYHN1YnRyYWN0ICR7TWF0aC5hYnMoZGlmZil9YDtcbiAgICBjb25zdCBzZW50SGV4ID0gYDB4JHtieXRlVG9IZXgoc2VudCl9YDtcbiAgICB0aGlzLnB1c2hMb2coJ0VSUicsIGJ5dGVUb0JpbmFyeShzZW50KSwgc2VudEhleCwgYE1JU01BVENIICgtMTglIFBXUilgLCAnd2FybicpO1xuICAgIHRoaXMuc2V0RmVlZGJhY2soXG4gICAgICBgU0lHTkFMIE1JU01BVENIOiBTZW50ICR7c2VudH0gKCR7c2VudEhleH0pIFx1MjAxNCAke2RpckhpbnR9IHRvIGxvY2sgc2lnbmFsISAoLTE4JSBQb3dlcilgLFxuICAgICAgJ2VycicsXG4gICAgKTtcblxuICAgIGlmICh0aGlzLnBvd2VyIDw9IDApIHtcbiAgICAgIHRoaXMudHJpZ2dlckdhbWVPdmVyKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc3luY0FsbFVpKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0cmlnZ2VyR2FtZU92ZXIoKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAnZ2FtZW92ZXInO1xuICAgIHRoaXMuYXVkaW8ucGxheUdhbWVPdmVyKCk7XG4gICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuXG4gICAgdGhpcy5nb1Njb3JlLnRleHRDb250ZW50ID0gU3RyaW5nKHRoaXMuc2NvcmUpO1xuICAgIHRoaXMuZ29EZWNvZGVkLnRleHRDb250ZW50ID0gU3RyaW5nKHRoaXMuZGVjb2RlZENvdW50KTtcbiAgICB0aGlzLmdvSGlnaHNjb3JlLnRleHRDb250ZW50ID0gU3RyaW5nKHRoaXMuaGlnaFNjb3JlKTtcbiAgICB0aGlzLmdhbWVvdmVyT3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLnN5bmNBbGxVaSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBwdXNoTG9nKFxuICAgIHRhZzogc3RyaW5nLFxuICAgIGJpbmFyeTogc3RyaW5nLFxuICAgIGhleDogc3RyaW5nLFxuICAgIGRlY29kZWQ6IHN0cmluZyxcbiAgICB0b25lOiBMb2dFbnRyeVsndG9uZSddLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBub3cgPSBuZXcgRGF0ZSgpO1xuICAgIGNvbnN0IHRzID0gYCR7U3RyaW5nKG5vdy5nZXRNaW51dGVzKCkpLnBhZFN0YXJ0KDIsICcwJyl9OiR7U3RyaW5nKG5vdy5nZXRTZWNvbmRzKCkpLnBhZFN0YXJ0KDIsICcwJyl9YDtcbiAgICB0aGlzLmxvZ0VudHJpZXMudW5zaGlmdCh7XG4gICAgICBpZDogdGhpcy5uZXh0TG9nSWQrKyxcbiAgICAgIHRpbWVzdGFtcDogdHMsXG4gICAgICB0YWcsXG4gICAgICBiaW5hcnksXG4gICAgICBoZXgsXG4gICAgICBkZWNvZGVkLFxuICAgICAgdG9uZSxcbiAgICB9KTtcbiAgICBpZiAodGhpcy5sb2dFbnRyaWVzLmxlbmd0aCA+IDI0KSB7XG4gICAgICB0aGlzLmxvZ0VudHJpZXMucG9wKCk7XG4gICAgfVxuICAgIHRoaXMucmVuZGVyTG9nKCk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckxvZygpOiB2b2lkIHtcbiAgICB0aGlzLmxvZ0NvdW50LnRleHRDb250ZW50ID0gYCR7dGhpcy5kZWNvZGVkQ291bnR9IEJZVEVTYDtcbiAgICB0aGlzLnRlcm1pbmFsTG9nLmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAoY29uc3QgZW50cnkgb2YgdGhpcy5sb2dFbnRyaWVzKSB7XG4gICAgICBjb25zdCByb3cgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIHJvdy5jbGFzc05hbWUgPSBgbG9nLXJvdyAke2VudHJ5LnRvbmV9YDtcbiAgICAgIHJvdy5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxzcGFuIGNsYXNzPVwibG9nLXRhZ1wiPlske2VudHJ5LnRhZ31dPC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImxvZy1iaW5cIj4ke2VudHJ5LmJpbmFyeX08L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwibG9nLWRlY29kZWRcIj4ke2VudHJ5LmRlY29kZWR9PC9zcGFuPlxuICAgICAgYDtcbiAgICAgIHRoaXMudGVybWluYWxMb2cuYXBwZW5kQ2hpbGQocm93KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNldEZlZWRiYWNrKG1zZzogc3RyaW5nLCB0b25lOiAnbmV1dHJhbCcgfCAnb2snIHwgJ2VycicpOiB2b2lkIHtcbiAgICB0aGlzLmZlZWRiYWNrQmFyLnRleHRDb250ZW50ID0gbXNnO1xuICAgIHRoaXMuZmVlZGJhY2tCYXIuY2xhc3NMaXN0LnJlbW92ZSgnb2snLCAnZXJyJyk7XG4gICAgaWYgKHRvbmUgPT09ICdvaycpIHRoaXMuZmVlZGJhY2tCYXIuY2xhc3NMaXN0LmFkZCgnb2snKTtcbiAgICBpZiAodG9uZSA9PT0gJ2VycicpIHRoaXMuZmVlZGJhY2tCYXIuY2xhc3NMaXN0LmFkZCgnZXJyJyk7XG4gIH1cblxuICBwcml2YXRlIHNob3dUb2FzdChtc2c6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMubWlzc2lvblRvYXN0LnRleHRDb250ZW50ID0gbXNnO1xuICAgIHRoaXMubWlzc2lvblRvYXN0LmNsYXNzTGlzdC5hZGQoJ3Nob3cnKTtcbiAgICB0aGlzLnRvYXN0VGltZXIgPSAyLjQ7XG4gIH1cblxuICBwcml2YXRlIHN5bmNNdXRlQnV0dG9uKCk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gICAgdGhpcy5idG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnTVVURUQnIDogJ1NGWCBPTic7XG4gICAgdGhpcy5idG5NdXRlLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsICFtdXRlZCk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNBbGxVaSgpOiB2b2lkIHtcbiAgICBjb25zdCBtID0gdGhpcy5jdXJyZW50TWlzc2lvbjtcbiAgICBjb25zdCBzdGVwID0gbS5zdGVwc1t0aGlzLnN0ZXBJbmRleF0gPz8gbS5zdGVwc1swXTtcblxuICAgIC8vIEhlYWRlciBIVURcbiAgICBjb25zdCBtb2RlU2hvcnQgPSBtLm1vZGUgPT09ICdTRU5TT1InID8gJ1NFTlNPUicgOiBtLm1vZGUgPT09ICdIRVhfQVNDSUknID8gJ0hFWC9BU0NJSScgOiAnUkdCIEJBREdFJztcbiAgICB0aGlzLmh1ZE1pc3Npb25Db2RlLnRleHRDb250ZW50ID0gYCR7bS5jb2RlfSAvLyAke21vZGVTaG9ydH1gO1xuICAgIHRoaXMuaHVkTWlzc2lvblRpdGxlLnRleHRDb250ZW50ID0gbS50aXRsZTtcbiAgICB0aGlzLmh1ZFNjb3JlLnRleHRDb250ZW50ID0gU3RyaW5nKHRoaXMuc2NvcmUpO1xuICAgIHRoaXMuaHVkU3RyZWFrLnRleHRDb250ZW50ID0gYCR7dGhpcy5zdHJlYWt9eGA7XG5cbiAgICAvLyBQb3dlciBtZXRlclxuICAgIHRoaXMuaHVkUG93ZXJQY3QudGV4dENvbnRlbnQgPSBgJHtNYXRoLnJvdW5kKHRoaXMucG93ZXIpfSVgO1xuICAgIHRoaXMuaHVkUG93ZXJQY3QuY2xhc3NMaXN0LnRvZ2dsZSgnbG93JywgdGhpcy5wb3dlciA8PSAzMCk7XG4gICAgdGhpcy5odWRQb3dlckZpbGwuc3R5bGUud2lkdGggPSBgJHtNYXRoLm1heCgwLCBNYXRoLm1pbigxMDAsIHRoaXMucG93ZXIpKX0lYDtcbiAgICB0aGlzLmh1ZFBvd2VyRmlsbC5jbGFzc0xpc3QucmVtb3ZlKCd3YXJuJywgJ2xvdycpO1xuICAgIGlmICh0aGlzLnBvd2VyIDw9IDMwKSB0aGlzLmh1ZFBvd2VyRmlsbC5jbGFzc0xpc3QuYWRkKCdsb3cnKTtcbiAgICBlbHNlIGlmICh0aGlzLnBvd2VyIDw9IDYwKSB0aGlzLmh1ZFBvd2VyRmlsbC5jbGFzc0xpc3QuYWRkKCd3YXJuJyk7XG5cbiAgICB0aGlzLnN5bmNNdXRlQnV0dG9uKCk7XG5cbiAgICAvLyBUYXJnZXQgQ2FyZFxuICAgIHRoaXMubW9kZUJhZGdlLnRleHRDb250ZW50ID1cbiAgICAgIG0ubW9kZSA9PT0gJ1NFTlNPUidcbiAgICAgICAgPyAnU0VOU09SIE1PREUnXG4gICAgICAgIDogbS5tb2RlID09PSAnSEVYX0FTQ0lJJ1xuICAgICAgICAgID8gJ0hFWCAmIEFTQ0lJIE1PREUnXG4gICAgICAgICAgOiAnUkdCIEJBREdFIE1PREUnO1xuICAgIHRoaXMubW9kZUJhZGdlLmNsYXNzTGlzdC5yZW1vdmUoJ2hleCcsICdyZ2InKTtcbiAgICBpZiAobS5tb2RlID09PSAnSEVYX0FTQ0lJJykgdGhpcy5tb2RlQmFkZ2UuY2xhc3NMaXN0LmFkZCgnaGV4Jyk7XG4gICAgaWYgKG0ubW9kZSA9PT0gJ1JHQl9CQURHRScpIHRoaXMubW9kZUJhZGdlLmNsYXNzTGlzdC5hZGQoJ3JnYicpO1xuXG4gICAgaWYgKHN0ZXApIHtcbiAgICAgIHRoaXMudGFyZ2V0U3ViLnRleHRDb250ZW50ID0gc3RlcC5wcm9tcHRMYWJlbDtcbiAgICAgIHRoaXMudGFyZ2V0VmFsdWUudGV4dENvbnRlbnQgPSBzdGVwLnRhcmdldERpc3BsYXk7XG4gICAgICB0aGlzLnRhcmdldEhpbnQudGV4dENvbnRlbnQgPSBzdGVwLmhpbnRGb3JtdWxhO1xuXG4gICAgICBjb25zdCB0YXJnZXRQY3QgPSAoc3RlcC50YXJnZXRCeXRlIC8gMjU1KSAqIDEwMDtcbiAgICAgIHRoaXMubnVtYmVybGluZVRhcmdldFBpbi5zdHlsZS5sZWZ0ID0gYCR7dGFyZ2V0UGN0fSVgO1xuICAgIH1cblxuICAgIC8vIFN0ZXAgcGlwc1xuICAgIHRoaXMuc3RlcFByb2dyZXNzLmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbS5zdGVwcy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgcGlwID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgcGlwLmNsYXNzTmFtZSA9ICdzdGVwLXBpcCc7XG4gICAgICBpZiAoaSA8IHRoaXMuc3RlcEluZGV4KSBwaXAuY2xhc3NMaXN0LmFkZCgnZG9uZScpO1xuICAgICAgZWxzZSBpZiAoaSA9PT0gdGhpcy5zdGVwSW5kZXgpIHBpcC5jbGFzc0xpc3QuYWRkKCdjdXJyZW50Jyk7XG4gICAgICB0aGlzLnN0ZXBQcm9ncmVzcy5hcHBlbmRDaGlsZChwaXApO1xuICAgIH1cblxuICAgIC8vIEFTQ0lJIG1lc3NhZ2UgYnVmZmVyIGJhclxuICAgIGNvbnN0IGlzQXNjaWlNaXNzaW9uID0gbS5zdGVwcy5zb21lKChzKSA9PiBCb29sZWFuKHMuYXNjaWlDaGFyKSk7XG4gICAgdGhpcy5hc2NpaVN0cmVhbUJhci5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhaXNBc2NpaU1pc3Npb24pO1xuICAgIGlmIChpc0FzY2lpTWlzc2lvbikge1xuICAgICAgY29uc3QgdG90YWxDaGFycyA9IG0uc3RlcHMubGVuZ3RoO1xuICAgICAgbGV0IGRpc3BsYXkgPSAnJztcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdG90YWxDaGFyczsgaSsrKSB7XG4gICAgICAgIGRpc3BsYXkgKz0gdGhpcy5hc2NpaUJ1ZmZlcltpXSA/PyAnXyc7XG4gICAgICB9XG4gICAgICB0aGlzLmFzY2lpQ2hhcnMudGV4dENvbnRlbnQgPSBkaXNwbGF5O1xuICAgIH1cblxuICAgIHRoaXMuc3luY1N3aXRjaGJheUFuZFJlYWRvdXRzKCk7XG4gICAgdGhpcy5zeW5jUmdiUGFuZWwoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY1N3aXRjaGJheUFuZFJlYWRvdXRzKCk6IHZvaWQge1xuICAgIGNvbnN0IHZhbCA9IHRoaXMuY3VycmVudEJ5dGUgJiAweGZmO1xuICAgIGNvbnN0IHVwcGVyID0gKHZhbCA+PiA0KSAmIDB4MGY7XG4gICAgY29uc3QgbG93ZXIgPSB2YWwgJiAweDBmO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA4OyBpKyspIHtcbiAgICAgIGNvbnN0IGlzT24gPSAodmFsICYgQklUX1dFSUdIVFNbaV0pICE9PSAwO1xuICAgICAgY29uc3QgYnRuID0gdGhpcy5zd2l0Y2hCdXR0b25zW2ldO1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ29uJywgaXNPbik7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnc2VsZWN0ZWQtZ3AnLCB0aGlzLmdwQ3Vyc29yID09PSBpKTtcbiAgICAgIGNvbnN0IGRpZ2l0RWwgPSBidG4ucXVlcnlTZWxlY3RvcignLmJpdC1kaWdpdCcpO1xuICAgICAgaWYgKGRpZ2l0RWwpIGRpZ2l0RWwudGV4dENvbnRlbnQgPSBpc09uID8gJzEnIDogJzAnO1xuICAgIH1cblxuICAgIHRoaXMudXBwZXJOaWJibGVIZXgudGV4dENvbnRlbnQgPSBgJHtuaWJibGVUb0hleCh1cHBlcil9ICgke3VwcGVyfSlgO1xuICAgIHRoaXMubG93ZXJOaWJibGVIZXgudGV4dENvbnRlbnQgPSBgJHtuaWJibGVUb0hleChsb3dlcil9ICgke2xvd2VyfSlgO1xuXG4gICAgdGhpcy5yb0RlYy50ZXh0Q29udGVudCA9IFN0cmluZyh2YWwpO1xuICAgIHRoaXMucm9IZXgudGV4dENvbnRlbnQgPSBgMHgke2J5dGVUb0hleCh2YWwpfWA7XG4gICAgdGhpcy5yb0FzYy50ZXh0Q29udGVudCA9IGJ5dGVUb0FzY2lpRGlzcGxheSh2YWwpO1xuICAgIHRoaXMucm9TdW1Gb3JtdWxhLnRleHRDb250ZW50ID0gYFNVTTogJHtkZXNjcmliZVBsYWNlVmFsdWVzKHZhbCl9YDtcblxuICAgIHRoaXMubnVtYmVybGluZUZpbGwuc3R5bGUud2lkdGggPSBgJHsodmFsIC8gMjU1KSAqIDEwMH0lYDtcbiAgICB0aGlzLmJhY2tkcm9wLnNldFRlbGVtZXRyeSh2YWwsIHRoaXMucG93ZXIpO1xuXG4gICAgLy8gTGl2ZSBSR0IgcHJldmlldyBpZiBjdXJyZW50bHkgZGVjb2RpbmcgYW4gUkdCIGNoYW5uZWxcbiAgICB0aGlzLnN5bmNSZ2JQYW5lbCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jUmdiUGFuZWwoKTogdm9pZCB7XG4gICAgY29uc3Qgc3RlcCA9IHRoaXMuY3VycmVudE1pc3Npb24uc3RlcHNbdGhpcy5zdGVwSW5kZXhdO1xuICAgIGxldCByID0gdGhpcy5jdXJyZW50UmdiLnI7XG4gICAgbGV0IGcgPSB0aGlzLmN1cnJlbnRSZ2IuZztcbiAgICBsZXQgYiA9IHRoaXMuY3VycmVudFJnYi5iO1xuXG4gICAgaWYgKHN0ZXA/LnJnYkNoYW5uZWwgPT09ICdSJykgciA9IHRoaXMuY3VycmVudEJ5dGU7XG4gICAgZWxzZSBpZiAoc3RlcD8ucmdiQ2hhbm5lbCA9PT0gJ0cnKSBnID0gdGhpcy5jdXJyZW50Qnl0ZTtcbiAgICBlbHNlIGlmIChzdGVwPy5yZ2JDaGFubmVsID09PSAnQicpIGIgPSB0aGlzLmN1cnJlbnRCeXRlO1xuXG4gICAgY29uc3QgaGV4Q29sb3IgPSBgIyR7Ynl0ZVRvSGV4KHIpfSR7Ynl0ZVRvSGV4KGcpfSR7Ynl0ZVRvSGV4KGIpfWA7XG4gICAgdGhpcy5yZ2JTd2F0Y2guc3R5bGUuYmFja2dyb3VuZCA9IGhleENvbG9yO1xuICAgIHRoaXMucmdiU3dhdGNoLnN0eWxlLmJveFNoYWRvdyA9IGAwIDAgMTJweCAke2hleENvbG9yfWA7XG4gICAgdGhpcy5yZ2JIZXhMYWJlbC50ZXh0Q29udGVudCA9IGhleENvbG9yO1xuXG4gICAgdGhpcy5yZ2JCYXJSLnN0eWxlLndpZHRoID0gYCR7KHIgLyAyNTUpICogMTAwfSVgO1xuICAgIHRoaXMucmdiQmFyRy5zdHlsZS53aWR0aCA9IGAkeyhnIC8gMjU1KSAqIDEwMH0lYDtcbiAgICB0aGlzLnJnYkJhckIuc3R5bGUud2lkdGggPSBgJHsoYiAvIDI1NSkgKiAxMDB9JWA7XG4gICAgdGhpcy5yZ2JWYWxSLnRleHRDb250ZW50ID0gYnl0ZVRvSGV4KHIpO1xuICAgIHRoaXMucmdiVmFsRy50ZXh0Q29udGVudCA9IGJ5dGVUb0hleChnKTtcbiAgICB0aGlzLnJnYlZhbEIudGV4dENvbnRlbnQgPSBieXRlVG9IZXgoYik7XG5cbiAgICAvLyBVcGRhdGUgNXg1IHBpeGVsIGdyaWRcbiAgICBjb25zdCBsaXZlSW5kaWNlcyA9IHN0ZXA/LnJnYlBpeGVsSW5kaWNlcyA/PyBbXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI1OyBpKyspIHtcbiAgICAgIGNvbnN0IGNlbGwgPSB0aGlzLnBpeGVsQ2VsbHNbaV07XG4gICAgICBsZXQgY29sb3IgPSB0aGlzLnBpeGVsQ29sb3JzW2ldO1xuICAgICAgaWYgKHN0ZXA/LnJnYkNoYW5uZWwgJiYgbGl2ZUluZGljZXMuaW5jbHVkZXMoaSkpIHtcbiAgICAgICAgY29sb3IgPSBoZXhDb2xvcjtcbiAgICAgIH1cbiAgICAgIGlmIChjb2xvcikge1xuICAgICAgICBjZWxsLmNsYXNzTGlzdC5hZGQoJ2xpdCcpO1xuICAgICAgICBjZWxsLnN0eWxlLmJhY2tncm91bmQgPSBjb2xvcjtcbiAgICAgICAgY2VsbC5zdHlsZS5ib3hTaGFkb3cgPSBgMCAwIDhweCAke2NvbG9yfWA7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjZWxsLmNsYXNzTGlzdC5yZW1vdmUoJ2xpdCcpO1xuICAgICAgICBjZWxsLnN0eWxlLmJhY2tncm91bmQgPSAncmdiYSgyNTUsIDI1NSwgMjU1LCAwLjA1KSc7XG4gICAgICAgIGNlbGwuc3R5bGUuYm94U2hhZG93ID0gJ25vbmUnO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcG9sbEdhbWVwYWQoKTogdm9pZCB7XG4gICAgaWYgKCFuYXZpZ2F0b3IuZ2V0R2FtZXBhZHMpIHJldHVybjtcbiAgICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzKCk7XG4gICAgY29uc3QgZ3AgPSBwYWRzPy5bMF07XG4gICAgaWYgKCFncCkgcmV0dXJuO1xuXG4gICAgY29uc3QgcHJlc3NlZCA9IChpZHg6IG51bWJlcik6IGJvb2xlYW4gPT4ge1xuICAgICAgY29uc3QgY3VyID0gQm9vbGVhbihncC5idXR0b25zW2lkeF0/LnByZXNzZWQpO1xuICAgICAgY29uc3QgcHJldiA9IEJvb2xlYW4odGhpcy5ncFByZXZCdXR0b25zW2lkeF0pO1xuICAgICAgcmV0dXJuIGN1ciAmJiAhcHJldjtcbiAgICB9O1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHtcbiAgICAgIGlmIChwcmVzc2VkKDApIHx8IHByZXNzZWQoOSkpIHtcbiAgICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKCF0aGlzLmNoZWF0U2hlZXRPcGVuKSB7XG4gICAgICBpZiAocHJlc3NlZCgxNCkpIHtcbiAgICAgICAgLy8gRC1wYWQgTGVmdFxuICAgICAgICB0aGlzLmdwQ3Vyc29yID0gdGhpcy5ncEN1cnNvciA8PSAwID8gNyA6IHRoaXMuZ3BDdXJzb3IgLSAxO1xuICAgICAgICB0aGlzLnN5bmNTd2l0Y2hiYXlBbmRSZWFkb3V0cygpO1xuICAgICAgfSBlbHNlIGlmIChwcmVzc2VkKDE1KSkge1xuICAgICAgICAvLyBELXBhZCBSaWdodFxuICAgICAgICB0aGlzLmdwQ3Vyc29yID0gdGhpcy5ncEN1cnNvciA8IDAgfHwgdGhpcy5ncEN1cnNvciA+PSA3ID8gMCA6IHRoaXMuZ3BDdXJzb3IgKyAxO1xuICAgICAgICB0aGlzLnN5bmNTd2l0Y2hiYXlBbmRSZWFkb3V0cygpO1xuICAgICAgfSBlbHNlIGlmIChwcmVzc2VkKDApKSB7XG4gICAgICAgIC8vIEEgYnV0dG9uIHRvZ2dsZXMgc2VsZWN0ZWQgc3dpdGNoXG4gICAgICAgIGlmICh0aGlzLmdwQ3Vyc29yIDwgMCkgdGhpcy5ncEN1cnNvciA9IDA7XG4gICAgICAgIHRoaXMudG9nZ2xlQml0KHRoaXMuZ3BDdXJzb3IpO1xuICAgICAgfSBlbHNlIGlmIChwcmVzc2VkKDIpKSB7XG4gICAgICAgIC8vIFggYnV0dG9uIGNsZWFycyBzd2l0Y2hlc1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlVaSgpO1xuICAgICAgICB0aGlzLnNldEJpdHMoMCk7XG4gICAgICB9IGVsc2UgaWYgKHByZXNzZWQoMykgfHwgcHJlc3NlZCg5KSkge1xuICAgICAgICAvLyBZIG9yIFN0YXJ0IHN1Ym1pdHNcbiAgICAgICAgdGhpcy5zdWJtaXRBbnN3ZXIoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmdwUHJldkJ1dHRvbnMgPSBncC5idXR0b25zLm1hcCgoYikgPT4gQm9vbGVhbihiPy5wcmVzc2VkKSk7XG4gIH1cblxuICBwcml2YXRlIHN0ZXBTaW0oZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBhdXNlZCkgcmV0dXJuO1xuICAgIHRoaXMuYmFja2Ryb3Auc3RlcChkdCk7XG4gICAgaWYgKHRoaXMudG9hc3RUaW1lciA+IDApIHtcbiAgICAgIHRoaXMudG9hc3RUaW1lciAtPSBkdDtcbiAgICAgIGlmICh0aGlzLnRvYXN0VGltZXIgPD0gMCkge1xuICAgICAgICB0aGlzLm1pc3Npb25Ub2FzdC5jbGFzc0xpc3QucmVtb3ZlKCdzaG93Jyk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBsb29wID0gKHRzOiBudW1iZXIpOiB2b2lkID0+IHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKCh0cyAtIHRoaXMubGFzdFRzKSAvIDEwMDAsIDAuMSk7XG4gICAgdGhpcy5sYXN0VHMgPSB0cztcblxuICAgIHRoaXMucG9sbEdhbWVwYWQoKTtcbiAgICB0aGlzLnN0ZXBTaW0oZHQpO1xuICAgIHRoaXMuYmFja2Ryb3AucmVuZGVyKCk7XG5cbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRoaXMubG9vcCk7XG4gIH07XG5cbiAgcHJpdmF0ZSBnZXRTdGF0ZVNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICBjb25zdCBzdGVwID0gdGhpcy5jdXJyZW50TWlzc2lvbi5zdGVwc1t0aGlzLnN0ZXBJbmRleF07XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICAgIGhpZ2hTY29yZTogdGhpcy5oaWdoU2NvcmUsXG4gICAgICBsaXZlczogTWF0aC5yb3VuZCh0aGlzLnBvd2VyKSxcbiAgICAgIHBvd2VyOiBNYXRoLnJvdW5kKHRoaXMucG93ZXIpLFxuICAgICAgc3RyZWFrOiB0aGlzLnN0cmVhayxcbiAgICAgIGJlc3RTdHJlYWs6IHRoaXMuYmVzdFN0cmVhayxcbiAgICAgIG1pc3Npb25JbmRleDogdGhpcy5taXNzaW9uSW5kZXgsXG4gICAgICBtaXNzaW9uQ29kZTogdGhpcy5jdXJyZW50TWlzc2lvbi5jb2RlLFxuICAgICAgbWlzc2lvbk1vZGU6IHRoaXMuY3VycmVudE1pc3Npb24ubW9kZSxcbiAgICAgIHN0ZXBJbmRleDogdGhpcy5zdGVwSW5kZXgsXG4gICAgICB0b3RhbFN0ZXBzOiB0aGlzLmN1cnJlbnRNaXNzaW9uLnN0ZXBzLmxlbmd0aCxcbiAgICAgIGN1cnJlbnRCeXRlOiB0aGlzLmN1cnJlbnRCeXRlLFxuICAgICAgdGFyZ2V0Qnl0ZTogc3RlcCA/IHN0ZXAudGFyZ2V0Qnl0ZSA6IDAsXG4gICAgICBkZWNvZGVkQ291bnQ6IHRoaXMuZGVjb2RlZENvdW50LFxuICAgICAgbXV0ZWQ6IHRoaXMuYXVkaW8uaXNNdXRlZCgpLFxuICAgICAgY2hlYXRTaGVldE9wZW46IHRoaXMuY2hlYXRTaGVldE9wZW4sXG4gICAgICBwbGF5ZXI6IHtcbiAgICAgICAgeDogMCxcbiAgICAgICAgeTogMCxcbiAgICAgICAgcG93ZXI6IE1hdGgucm91bmQodGhpcy5wb3dlciksXG4gICAgICAgIGN1cnJlbnRCeXRlOiB0aGlzLmN1cnJlbnRCeXRlLFxuICAgICAgfSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlcldpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBhcHAgPSB0aGlzO1xuICAgIGNvbnN0IGhhbmRsZTogR2FtZUhhbmRsZSA9IHtcbiAgICAgIGdldCBzdGF0ZSgpOiBHYW1lU3RhdGVTbmFwc2hvdCB7XG4gICAgICAgIHJldHVybiBhcHAuZ2V0U3RhdGVTbmFwc2hvdCgpO1xuICAgICAgfSxcbiAgICAgIHNpbShzZWNvbmRzOiBudW1iZXIpOiB2b2lkIHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLmNlaWwoc2Vjb25kcyAvIDAuMDE2KSk7XG4gICAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgICBhcHAuc3RlcFNpbShkdCk7XG4gICAgICAgIH1cbiAgICAgICAgYXBwLmJhY2tkcm9wLnJlbmRlcigpO1xuICAgICAgfSxcbiAgICAgIHBhdXNlKCk6IHZvaWQge1xuICAgICAgICBhcHAucGF1c2VkID0gdHJ1ZTtcbiAgICAgIH0sXG4gICAgICByZXN1bWUoKTogdm9pZCB7XG4gICAgICAgIGFwcC5wYXVzZWQgPSBmYWxzZTtcbiAgICAgIH0sXG4gICAgICBzdGFydEdhbWUoKTogdm9pZCB7XG4gICAgICAgIGFwcC5zdGFydEdhbWUoKTtcbiAgICAgIH0sXG4gICAgICBzZXRCaXRzKGJ5dGVWYWx1ZTogbnVtYmVyKTogdm9pZCB7XG4gICAgICAgIGFwcC5zZXRCaXRzKGJ5dGVWYWx1ZSk7XG4gICAgICB9LFxuICAgICAgc3VibWl0KCk6IHZvaWQge1xuICAgICAgICBhcHAuc3VibWl0QW5zd2VyKCk7XG4gICAgICB9LFxuICAgIH07XG4gICAgd2luZG93LmdhbWUgPSBoYW5kbGU7XG4gIH1cbn1cblxuZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignRE9NQ29udGVudExvYWRlZCcsICgpID0+IHtcbiAgY29uc3QgaW5pdCA9ICgpID0+IHtcbiAgICBuZXcgT3JiaXRhbEJ5dGVEZWNvZGVyQXBwKCk7XG4gIH07XG4gIGlmIChkb2N1bWVudC5mb250cyAmJiBkb2N1bWVudC5mb250cy5yZWFkeSkge1xuICAgIGRvY3VtZW50LmZvbnRzLnJlYWR5LnRoZW4oaW5pdCwgaW5pdCk7XG4gIH0gZWxzZSB7XG4gICAgaW5pdCgpO1xuICB9XG59KTtcbiJdLAogICJtYXBwaW5ncyI6ICI7O0FBNERBLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxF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
