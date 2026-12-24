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

  // src/audio.ts
  var TRACKS = {
    bgm: "assets/audio/bgm.mp3",
    snap: "assets/audio/sfx_snap.wav",
    wire_start: "assets/audio/sfx_wire_start.wav",
    wire_connect: "assets/audio/sfx_wire_connect.wav",
    wire_remove: "assets/audio/sfx_wire_remove.wav",
    toggle: "assets/audio/sfx_toggle.wav",
    spark: "assets/audio/sfx_spark.wav",
    verify_pass: "assets/audio/sfx_verify_pass.wav",
    verify_fail: "assets/audio/sfx_verify_fail.wav",
    win: "assets/audio/sfx_win.wav",
    ui: "assets/audio/sfx_ui.wav"
  };
  var SoundController = class {
    mgr;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.72,
        muteStorageKey: "binary_greenhouse_muted",
        defaultSfxMinGapMs: 35
      });
    }
    async init() {
      if (this.loaded) return;
      this.loaded = true;
      try {
        await this.mgr.load(TRACKS);
      } catch {
      }
    }
    unlockAndStartBgm() {
      this.mgr.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
      }
    }
    isMuted() {
      return this.mgr.isMuted();
    }
    toggleMute() {
      this.mgr.unlock();
      return this.mgr.toggleMute();
    }
    playSnap() {
      this.mgr.playSfx("snap", { volume: 0.75, jitter: 0.04 });
    }
    playWireStart() {
      this.mgr.playSfx("wire_start", { volume: 0.55, jitter: 0.05 });
    }
    playWireConnect() {
      this.mgr.playSfx("wire_connect", { volume: 0.75, jitter: 0.04 });
    }
    playWireRemove() {
      this.mgr.playSfx("wire_remove", { volume: 0.65, jitter: 0.05 });
    }
    playToggle(isHigh) {
      this.mgr.playSfx("toggle", { volume: 0.7, rate: isHigh ? 1.18 : 0.86 });
    }
    playSpark() {
      this.mgr.playSfx("spark", { volume: 0.8, jitter: 0.06 });
    }
    playVerifyPass(stepIndex) {
      const rate = 0.92 + Math.min(stepIndex, 8) * 0.07;
      this.mgr.playSfx("verify_pass", { volume: 0.7, rate, minGapMs: 20 });
    }
    playVerifyFail() {
      this.mgr.playSfx("verify_fail", { volume: 0.75, minGapMs: 40 });
    }
    playWin() {
      this.mgr.playSfx("win", { volume: 0.85, minGapMs: 100 });
    }
    playUi() {
      this.mgr.playSfx("ui", { volume: 0.55, jitter: 0.03 });
    }
    dispose() {
      this.mgr.dispose();
    }
  };

  // src/circuit.ts
  function gateInputCount(type) {
    return type === "NOT" ? 1 : 2;
  }
  function isOutputPin(pin) {
    return pin.kind === "board_in" || pin.kind === "gate_out";
  }
  function pinKey(pin) {
    return `${pin.kind}:${pin.nodeId}:${pin.pinIndex}`;
  }
  function pinsEqual(a, b) {
    return a.kind === b.kind && a.nodeId === b.nodeId && a.pinIndex === b.pinIndex;
  }
  function evaluateGate(type, inputs) {
    const a = inputs[0] ? 1 : 0;
    const b = inputs[1] ? 1 : 0;
    switch (type) {
      case "AND":
        return a && b ? 1 : 0;
      case "OR":
        return a || b ? 1 : 0;
      case "NOT":
        return a ? 0 : 1;
      case "XOR":
        return a !== b ? 1 : 0;
      case "NAND":
        return a && b ? 0 : 1;
    }
  }
  function createsCycle(fromNodeId, toNodeId, wires) {
    if (fromNodeId === toNodeId) return true;
    const adj = /* @__PURE__ */ new Map();
    for (const w of wires) {
      if (w.from.kind === "gate_out" && w.to.kind === "gate_in") {
        const list = adj.get(w.from.nodeId) ?? [];
        list.push(w.to.nodeId);
        adj.set(w.from.nodeId, list);
      }
    }
    const visited = /* @__PURE__ */ new Set();
    const stack = [toNodeId];
    while (stack.length > 0) {
      const curr = stack.pop();
      if (curr === fromNodeId) return true;
      if (visited.has(curr)) continue;
      visited.add(curr);
      const nexts = adj.get(curr);
      if (nexts) {
        for (const n of nexts) stack.push(n);
      }
    }
    return false;
  }
  function validateWireConnection(a, b, wires) {
    if (pinsEqual(a, b)) {
      return { ok: false, reason: "self_loop", message: "SAME PIN" };
    }
    const aOut = isOutputPin(a);
    const bOut = isOutputPin(b);
    if (aOut && bOut) {
      return {
        ok: false,
        reason: "short_circuit",
        message: "SHORT CIRCUIT: OUT \u2192 OUT"
      };
    }
    if (!aOut && !bOut) {
      return {
        ok: false,
        reason: "input_to_input",
        message: "NO DRIVER: IN \u2192 IN"
      };
    }
    const from = aOut ? a : b;
    const to = aOut ? b : a;
    if (from.kind === "gate_out" && to.kind === "gate_in") {
      if (from.nodeId === to.nodeId) {
        return {
          ok: false,
          reason: "self_loop",
          message: "SHORT CIRCUIT: SELF LOOP"
        };
      }
      if (createsCycle(from.nodeId, to.nodeId, wires)) {
        return {
          ok: false,
          reason: "feedback_loop",
          message: "SHORT CIRCUIT: FEEDBACK LOOP"
        };
      }
    }
    if (wires.some((w) => pinsEqual(w.from, from) && pinsEqual(w.to, to))) {
      return {
        ok: false,
        reason: "duplicate",
        message: "ALREADY CONNECTED"
      };
    }
    return {
      ok: true,
      normalizedFrom: from,
      normalizedTo: to
    };
  }
  function evaluateCircuit(level, inputBits, gates, wires) {
    const pinValues = /* @__PURE__ */ new Map();
    const drivenPins = /* @__PURE__ */ new Set();
    const wireValues = /* @__PURE__ */ new Map();
    for (let i = 0; i < level.inputs.length; i++) {
      const val = inputBits[i] ? 1 : 0;
      const key = pinKey({ kind: "board_in", nodeId: String(i), pinIndex: 0 });
      pinValues.set(key, val);
      drivenPins.add(key);
    }
    const incomingWire = /* @__PURE__ */ new Map();
    for (const w of wires) {
      incomingWire.set(pinKey(w.to), w);
    }
    const maxPasses = Math.max(2, gates.length + 2);
    for (let pass = 0; pass < maxPasses; pass++) {
      let changed = false;
      for (const w of wires) {
        const fromKey = pinKey(w.from);
        const toKey = pinKey(w.to);
        if (drivenPins.has(fromKey)) {
          const val = pinValues.get(fromKey) ?? 0;
          if (pinValues.get(toKey) !== val || !drivenPins.has(toKey)) {
            pinValues.set(toKey, val);
            drivenPins.add(toKey);
            changed = true;
          }
          wireValues.set(w.id, val);
        } else {
          wireValues.set(w.id, 0);
        }
      }
      for (const g of gates) {
        const count = gateInputCount(g.type);
        const inVals = [];
        let anyDriven = false;
        for (let i = 0; i < count; i++) {
          const k = pinKey({ kind: "gate_in", nodeId: g.id, pinIndex: i });
          if (drivenPins.has(k)) {
            anyDriven = true;
            inVals.push(pinValues.get(k) ?? 0);
          } else {
            inVals.push(0);
          }
        }
        const outKey = pinKey({ kind: "gate_out", nodeId: g.id, pinIndex: 0 });
        const outVal = evaluateGate(g.type, inVals);
        if (pinValues.get(outKey) !== outVal || !drivenPins.has(outKey)) {
          pinValues.set(outKey, outVal);
          drivenPins.add(outKey);
          changed = true;
        }
        void anyDriven;
      }
      if (!changed) break;
    }
    const outputValues = [];
    const outputDriven = [];
    for (let i = 0; i < level.outputs.length; i++) {
      const key = pinKey({ kind: "board_out", nodeId: String(i), pinIndex: 0 });
      const isWired = incomingWire.has(key) && drivenPins.has(key);
      outputDriven.push(isWired);
      outputValues.push(isWired ? pinValues.get(key) ?? 0 : 0);
    }
    return { pinValues, drivenPins, wireValues, outputValues, outputDriven };
  }
  function generateInputCombinations(numInputs) {
    const total = 1 << numInputs;
    const rows = [];
    for (let mask = 0; mask < total; mask++) {
      const bits = [];
      for (let i = 0; i < numInputs; i++) {
        bits.push(mask >> numInputs - 1 - i & 1);
      }
      rows.push(bits);
    }
    return rows;
  }
  function evaluateTruthTable(level, gates, wires) {
    const combos = generateInputCombinations(level.inputs.length);
    return combos.map((inputs) => {
      const expected = level.evaluateExpected(inputs);
      const snap = evaluateCircuit(level, inputs, gates, wires);
      const allDriven = snap.outputDriven.every(Boolean);
      const passed = allDriven && expected.length === snap.outputValues.length && expected.every((v, idx) => v === snap.outputValues[idx]);
      return {
        inputs,
        expected,
        actual: snap.outputValues,
        passed
      };
    });
  }
  function computePcbTrace(start, end, laneOffset = 0) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    if (Math.abs(dy) < 4 && dx > 0) {
      return [start, end];
    }
    const stub = 18;
    const chamfer = Math.min(12, Math.abs(dy) * 0.35);
    if (dx >= stub * 2 + 8) {
      const midX = start.x + dx * 0.5 + laneOffset;
      const clampedMidX = Math.max(start.x + stub, Math.min(end.x - stub, midX));
      const dirY = dy >= 0 ? 1 : -1;
      const c = Math.min(chamfer, Math.abs(clampedMidX - start.x) * 0.4, Math.abs(end.x - clampedMidX) * 0.4);
      if (c < 3) {
        return [
          start,
          { x: clampedMidX, y: start.y },
          { x: clampedMidX, y: end.y },
          end
        ];
      }
      return [
        start,
        { x: clampedMidX - c, y: start.y },
        { x: clampedMidX, y: start.y + dirY * c },
        { x: clampedMidX, y: end.y - dirY * c },
        { x: clampedMidX + c, y: end.y },
        end
      ];
    } else {
      const routeY = Math.abs(dy) > 36 ? (start.y + end.y) * 0.5 + laneOffset : start.y + (dy >= 0 ? 44 : -44) + laneOffset;
      const x1 = start.x + stub;
      const x2 = end.x - stub;
      return [
        start,
        { x: x1, y: start.y },
        { x: x1, y: routeY },
        { x: x2, y: routeY },
        { x: x2, y: end.y },
        end
      ];
    }
  }
  function tracePixelLength(pts) {
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }
    return len;
  }
  function distanceToPolyline(p, pts) {
    let best = Infinity;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      const l2 = vx * vx + vy * vy;
      let t = 0;
      if (l2 > 0) {
        t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2));
      }
      const px = a.x + t * vx;
      const py = a.y + t * vy;
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < best) best = d;
    }
    return best;
  }

  // src/boardRenderer.ts
  var BoardRenderer = class {
    canvas;
    ctx;
    pcbPattern = null;
    pcbImage = null;
    layout;
    dpr = 1;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D context unavailable");
      this.ctx = ctx;
      this.layout = this.computeLayout(800, 500, 6, 4);
      this.loadPcbTexture();
    }
    loadPcbTexture() {
      const img = new Image();
      img.src = "assets/pcb_bg.png";
      img.onload = () => {
        this.pcbImage = img;
        const tile = document.createElement("canvas");
        tile.width = 256;
        tile.height = 256;
        const tctx = tile.getContext("2d");
        if (tctx) {
          tctx.drawImage(img, 0, 0, 256, 256);
          this.pcbPattern = this.ctx.createPattern(tile, "repeat");
        }
      };
    }
    resize(cssWidth, cssHeight, level) {
      const w = Math.max(300, Math.floor(cssWidth));
      const h = Math.max(200, Math.floor(cssHeight));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.floor(w * this.dpr);
      this.canvas.height = Math.floor(h * this.dpr);
      this.layout = this.computeLayout(w, h, level.gridCols, level.gridRows);
      return this.layout;
    }
    getLayout() {
      return this.layout;
    }
    computeLayout(width, height, cols, rows) {
      const compact = width < 640 || height < 360;
      const padX = compact ? 10 : 20;
      const padY = compact ? 14 : 22;
      const railW = compact ? Math.max(76, Math.min(96, width * 0.17)) : Math.max(106, Math.min(132, width * 0.16));
      const railGap = compact ? 14 : 26;
      const availW = Math.max(180, width - padX * 2 - railW * 2 - railGap * 2);
      const availH = Math.max(160, height - padY * 2);
      const cellW = availW / cols;
      const cellH = availH / rows;
      const gridW = cellW * cols;
      const gridH = cellH * rows;
      const gridX = padX + railW + railGap;
      const gridY = (height - gridH) * 0.5;
      const chipW = Math.max(52, Math.min(cellW * 0.72, 92));
      const chipH = Math.max(42, Math.min(cellH * 0.72, 68));
      return {
        width,
        height,
        gridX,
        gridY,
        gridW,
        gridH,
        cellW,
        cellH,
        chipW,
        chipH,
        leftRailX: padX,
        rightRailX: gridX + gridW + railGap,
        railW,
        pinRadius: compact ? 5.5 : 6.5,
        pinHitRadius: compact ? 20 : 18
      };
    }
    getCellCenter(col, row) {
      const l = this.layout;
      return {
        x: l.gridX + (col + 0.5) * l.cellW,
        y: l.gridY + (row + 0.5) * l.cellH
      };
    }
    pointToCell(p, level) {
      const l = this.layout;
      const col = Math.floor((p.x - l.gridX) / l.cellW);
      const row = Math.floor((p.y - l.gridY) / l.cellH);
      if (col < 0 || col >= level.gridCols || row < 0 || row >= level.gridRows) {
        return null;
      }
      return { col, row };
    }
    getBoardInputRect(index, total) {
      const l = this.layout;
      const h = Math.min(64, Math.max(44, l.gridH / Math.max(total, 1) * 0.62));
      const spacing = l.gridH / (total + 1);
      const cy = l.gridY + spacing * (index + 1);
      return {
        x: l.leftRailX,
        y: cy - h * 0.5,
        w: l.railW - 8,
        h
      };
    }
    getBoardOutputRect(index, total) {
      const l = this.layout;
      const h = Math.min(72, Math.max(48, l.gridH / Math.max(total, 1) * 0.66));
      const spacing = l.gridH / (total + 1);
      const cy = l.gridY + spacing * (index + 1);
      return {
        x: l.rightRailX + 8,
        y: cy - h * 0.5,
        w: l.railW - 8,
        h
      };
    }
    getPinPosition(pin, level, gates) {
      const l = this.layout;
      if (pin.kind === "board_in") {
        const idx = Number(pin.nodeId);
        if (idx < 0 || idx >= level.inputs.length) return null;
        const r = this.getBoardInputRect(idx, level.inputs.length);
        return { x: r.x + r.w + 7, y: r.y + r.h * 0.5 };
      }
      if (pin.kind === "board_out") {
        const idx = Number(pin.nodeId);
        if (idx < 0 || idx >= level.outputs.length) return null;
        const r = this.getBoardOutputRect(idx, level.outputs.length);
        return { x: r.x - 7, y: r.y + r.h * 0.5 };
      }
      const gate = gates.find((g) => g.id === pin.nodeId);
      if (!gate) return null;
      const c = this.getCellCenter(gate.col, gate.row);
      const halfW = l.chipW * 0.5;
      const halfH = l.chipH * 0.5;
      if (pin.kind === "gate_out") {
        return { x: c.x + halfW + 8, y: c.y };
      }
      const count = gateInputCount(gate.type);
      if (count === 1) {
        return { x: c.x - halfW - 8, y: c.y };
      }
      const offset = pin.pinIndex === 0 ? -halfH * 0.44 : halfH * 0.44;
      return { x: c.x - halfW - 8, y: c.y + offset };
    }
    getAllPins(level, gates) {
      const list = [];
      for (let i = 0; i < level.inputs.length; i++) {
        const pin = { kind: "board_in", nodeId: String(i), pinIndex: 0 };
        const pos = this.getPinPosition(pin, level, gates);
        if (pos) list.push({ pin, pos });
      }
      for (let i = 0; i < level.outputs.length; i++) {
        const pin = { kind: "board_out", nodeId: String(i), pinIndex: 0 };
        const pos = this.getPinPosition(pin, level, gates);
        if (pos) list.push({ pin, pos });
      }
      for (const g of gates) {
        const outPin = { kind: "gate_out", nodeId: g.id, pinIndex: 0 };
        const outPos = this.getPinPosition(outPin, level, gates);
        if (outPos) list.push({ pin: outPin, pos: outPos });
        const count = gateInputCount(g.type);
        for (let idx = 0; idx < count; idx++) {
          const inPin = { kind: "gate_in", nodeId: g.id, pinIndex: idx };
          const inPos = this.getPinPosition(inPin, level, gates);
          if (inPos) list.push({ pin: inPin, pos: inPos });
        }
      }
      return list;
    }
    hitTestPin(p, level, gates) {
      const all = this.getAllPins(level, gates);
      let bestPin = null;
      let bestDist = this.layout.pinHitRadius;
      for (const item of all) {
        const d = Math.hypot(p.x - item.pos.x, p.y - item.pos.y);
        if (d <= bestDist) {
          bestDist = d;
          bestPin = item.pin;
        }
      }
      return bestPin;
    }
    hitTestInputSwitch(p, level) {
      for (let i = 0; i < level.inputs.length; i++) {
        const r = this.getBoardInputRect(i, level.inputs.length);
        if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
          return i;
        }
      }
      return -1;
    }
    hitTestGate(p, gates) {
      const l = this.layout;
      for (let i = gates.length - 1; i >= 0; i--) {
        const g = gates[i];
        const c = this.getCellCenter(g.col, g.row);
        if (Math.abs(p.x - c.x) <= l.chipW * 0.5 + 2 && Math.abs(p.y - c.y) <= l.chipH * 0.5 + 2) {
          return g;
        }
      }
      return null;
    }
    getWireTrace(wire, wireIdx, level, gates) {
      const start = this.getPinPosition(wire.from, level, gates);
      const end = this.getPinPosition(wire.to, level, gates);
      if (!start || !end) return [];
      const lane = (wireIdx % 5 - 2) * 7;
      return computePcbTrace(start, end, lane);
    }
    hitTestWire(p, level, gates, wires) {
      let best = null;
      let bestDist = 11;
      for (let i = 0; i < wires.length; i++) {
        const pts = this.getWireTrace(wires[i], i, level, gates);
        if (pts.length < 2) continue;
        const d = distanceToPolyline(p, pts);
        if (d < bestDist) {
          bestDist = d;
          best = wires[i];
        }
      }
      return best;
    }
    computeTotalWireUnits(level, gates, wires) {
      const unitPx = Math.max(24, (this.layout.cellW + this.layout.cellH) * 0.5);
      let total = 0;
      for (let i = 0; i < wires.length; i++) {
        const pts = this.getWireTrace(wires[i], i, level, gates);
        total += tracePixelLength(pts) / unitPx;
      }
      return Math.round(total * 10) / 10;
    }
    render(state) {
      const ctx = this.ctx;
      const l = this.layout;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      this.drawBackground(ctx, l);
      this.drawGrid(ctx, l, state);
      this.drawWires(ctx, state);
      this.drawWirePreview(ctx, state);
      this.drawInputSwitches(ctx, state);
      this.drawOutputActuators(ctx, state);
      for (const g of state.gates) {
        if (state.draggingGate && state.draggingGate.gateId === g.id) continue;
        this.drawGateChip(ctx, g, state);
      }
      if (state.draggingGate) {
        this.drawDraggingGate(ctx, state);
      }
      this.drawSparksAndToasts(ctx, state);
      ctx.restore();
    }
    drawBackground(ctx, l) {
      ctx.fillStyle = "#081017";
      ctx.fillRect(0, 0, l.width, l.height);
      if (this.pcbPattern) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = this.pcbPattern;
        ctx.fillRect(0, 0, l.width, l.height);
        ctx.restore();
      } else if (this.pcbImage) {
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.drawImage(this.pcbImage, 0, 0, l.width, l.height);
        ctx.restore();
      }
      const grad = ctx.createRadialGradient(
        l.width * 0.5,
        l.height * 0.5,
        Math.min(l.width, l.height) * 0.15,
        l.width * 0.5,
        l.height * 0.5,
        Math.max(l.width, l.height) * 0.72
      );
      grad.addColorStop(0, "rgba(0, 180, 210, 0.04)");
      grad.addColorStop(1, "rgba(3, 8, 13, 0.58)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, l.width, l.height);
    }
    drawGrid(ctx, l, state) {
      const { level, hoveredCell, toolMode, draggingGate } = state;
      ctx.save();
      ctx.fillStyle = "rgba(10, 20, 29, 0.62)";
      ctx.strokeStyle = "rgba(0, 240, 255, 0.18)";
      ctx.lineWidth = 1.5;
      this.roundRect(ctx, l.gridX - 6, l.gridY - 6, l.gridW + 12, l.gridH + 12, 10);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(56, 128, 158, 0.14)";
      ctx.lineWidth = 1;
      for (let c = 1; c < level.gridCols; c++) {
        const x = l.gridX + c * l.cellW;
        ctx.beginPath();
        ctx.moveTo(x, l.gridY);
        ctx.lineTo(x, l.gridY + l.gridH);
        ctx.stroke();
      }
      for (let r = 1; r < level.gridRows; r++) {
        const y = l.gridY + r * l.cellH;
        ctx.beginPath();
        ctx.moveTo(l.gridX, y);
        ctx.lineTo(l.gridX + l.gridW, y);
        ctx.stroke();
      }
      for (let r = 0; r < level.gridRows; r++) {
        for (let c = 0; c < level.gridCols; c++) {
          const pt = this.getCellCenter(c, r);
          ctx.fillStyle = "rgba(212, 168, 86, 0.22)";
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const isPlacingGate = toolMode !== "select" && toolMode !== "erase" && !draggingGate && hoveredCell;
      if (isPlacingGate && hoveredCell) {
        const occupied = state.gates.some(
          (g) => g.col === hoveredCell.col && g.row === hoveredCell.row
        );
        const cx = l.gridX + hoveredCell.col * l.cellW;
        const cy = l.gridY + hoveredCell.row * l.cellH;
        ctx.fillStyle = occupied ? "rgba(255, 90, 90, 0.14)" : "rgba(0, 240, 255, 0.12)";
        ctx.strokeStyle = occupied ? "rgba(255, 90, 90, 0.6)" : "rgba(0, 240, 255, 0.65)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        this.roundRect(ctx, cx + 4, cy + 4, l.cellW - 8, l.cellH - 8, 8);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
    drawWires(ctx, state) {
      const { level, gates, wires, snapshot, hoveredWireId, toolMode, timeSec } = state;
      for (let i = 0; i < wires.length; i++) {
        const wire = wires[i];
        const pts = this.getWireTrace(wire, i, level, gates);
        if (pts.length < 2) continue;
        const val = snapshot.wireValues.get(wire.id) ?? 0;
        const isHigh = val === 1;
        const isHovered = hoveredWireId === wire.id;
        const eraseHover = isHovered && toolMode === "erase";
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
        if (eraseHover) {
          ctx.strokeStyle = "rgba(255, 82, 82, 0.45)";
          ctx.lineWidth = 10;
          ctx.stroke();
          ctx.strokeStyle = "#ff6b6b";
          ctx.lineWidth = 3.2;
          ctx.stroke();
        } else if (isHigh) {
          ctx.strokeStyle = isHovered ? "rgba(0, 240, 255, 0.45)" : "rgba(0, 240, 255, 0.26)";
          ctx.lineWidth = isHovered ? 11 : 9;
          ctx.stroke();
          ctx.strokeStyle = "#00f0ff";
          ctx.lineWidth = 3.1;
          ctx.stroke();
          ctx.strokeStyle = "rgba(210, 252, 255, 0.85)";
          ctx.lineWidth = 1.1;
          ctx.stroke();
        } else {
          ctx.strokeStyle = isHovered ? "rgba(255, 165, 60, 0.35)" : "rgba(255, 158, 44, 0.14)";
          ctx.lineWidth = isHovered ? 9 : 7;
          ctx.stroke();
          ctx.strokeStyle = isHovered ? "#ffb357" : "#b86b24";
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }
        const totalLen = tracePixelLength(pts);
        if (totalLen > 12) {
          const speed = isHigh ? 92 : 34;
          const spacing = isHigh ? 54 : 78;
          const count = Math.max(1, Math.floor(totalLen / spacing));
          const baseOffset = timeSec * speed % spacing;
          for (let b = 0; b < count; b++) {
            const dist = baseOffset + b * spacing;
            if (dist > totalLen) continue;
            const pos = this.samplePolyline(pts, dist);
            ctx.beginPath();
            if (isHigh) {
              ctx.fillStyle = "rgba(215, 254, 255, 0.95)";
              ctx.shadowColor = "#00f0ff";
              ctx.shadowBlur = 10;
              ctx.arc(pos.x, pos.y, 3.3, 0, Math.PI * 2);
            } else {
              ctx.fillStyle = "rgba(255, 178, 86, 0.7)";
              ctx.shadowColor = "#ff9e2c";
              ctx.shadowBlur = 5;
              ctx.arc(pos.x, pos.y, 2.2, 0, Math.PI * 2);
            }
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }
    drawWirePreview(ctx, state) {
      const { activeWireStart, pointerPos, hoveredPin, wirePreviewValid, level, gates } = state;
      if (!activeWireStart || !pointerPos) return;
      const start = this.getPinPosition(activeWireStart, level, gates);
      if (!start) return;
      let end = pointerPos;
      if (hoveredPin && !pinsEqual(hoveredPin, activeWireStart)) {
        const snapped = this.getPinPosition(hoveredPin, level, gates);
        if (snapped) end = snapped;
      }
      const pts = computePcbTrace(start, end, 0);
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
      if (wirePreviewValid === false) {
        ctx.strokeStyle = "rgba(255, 92, 72, 0.85)";
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
      } else if (wirePreviewValid === true) {
        ctx.strokeStyle = "rgba(0, 240, 255, 0.95)";
        ctx.lineWidth = 3.2;
        ctx.setLineDash([8, 4]);
      } else {
        ctx.strokeStyle = "rgba(130, 232, 255, 0.65)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 6]);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    drawInputSwitches(ctx, state) {
      const { level, inputBits, hoveredPin, activeWireStart } = state;
      const total = level.inputs.length;
      const l = this.layout;
      for (let i = 0; i < total; i++) {
        const spec = level.inputs[i];
        const val = inputBits[i] ? 1 : 0;
        const isHigh = val === 1;
        const r = this.getBoardInputRect(i, total);
        ctx.save();
        const bgGrad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
        bgGrad.addColorStop(0, isHigh ? "#0d2b36" : "#161b22");
        bgGrad.addColorStop(1, isHigh ? "#081e28" : "#0f141a");
        ctx.fillStyle = bgGrad;
        ctx.strokeStyle = isHigh ? "#00f0ff" : "#8a5822";
        ctx.lineWidth = isHigh ? 2 : 1.4;
        if (isHigh) {
          ctx.shadowColor = "rgba(0, 240, 255, 0.35)";
          ctx.shadowBlur = 12;
        }
        this.roundRect(ctx, r.x, r.y, r.w, r.h, 8);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = isHigh ? "#d6fcff" : "#d6b48a";
        ctx.font = `700 ${r.w < 84 ? 11 : 12}px "Chakra Petch", sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(spec.shortLabel, r.x + 8, r.y + 7);
        const pillW = Math.min(44, r.w * 0.48);
        const pillH = 20;
        const pillX = r.x + 8;
        const pillY = r.y + r.h - pillH - 8;
        ctx.fillStyle = isHigh ? "rgba(0, 240, 255, 0.22)" : "rgba(255, 158, 44, 0.14)";
        ctx.strokeStyle = isHigh ? "#00f0ff" : "#a86927";
        ctx.lineWidth = 1.2;
        this.roundRect(ctx, pillX, pillY, pillW, pillH, 10);
        ctx.fill();
        ctx.stroke();
        const knobR = 7;
        const knobX = isHigh ? pillX + pillW - knobR - 3 : pillX + knobR + 3;
        ctx.fillStyle = isHigh ? "#00f0ff" : "#ff9e2c";
        ctx.beginPath();
        ctx.arc(knobX, pillY + pillH * 0.5, knobR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isHigh ? "#00f0ff" : "#ff9e2c";
        ctx.font = `700 ${r.w < 84 ? 16 : 19}px "Space Mono", monospace`;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(String(val), r.x + r.w - 8, r.y + r.h * 0.58);
        const pin = { kind: "board_in", nodeId: String(i), pinIndex: 0 };
        const pinPos = this.getPinPosition(pin, level, state.gates);
        ctx.strokeStyle = isHigh ? "#00f0ff" : "#9c6629";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(r.x + r.w, pinPos.y);
        ctx.lineTo(pinPos.x, pinPos.y);
        ctx.stroke();
        this.drawPinPad(
          ctx,
          pinPos,
          l.pinRadius,
          val,
          true,
          hoveredPin !== null && pinsEqual(hoveredPin, pin),
          activeWireStart !== null && pinsEqual(activeWireStart, pin)
        );
        ctx.restore();
      }
    }
    drawOutputActuators(ctx, state) {
      const { level, snapshot, hoveredPin, activeWireStart } = state;
      const total = level.outputs.length;
      const l = this.layout;
      for (let i = 0; i < total; i++) {
        const spec = level.outputs[i];
        const driven = snapshot.outputDriven[i] ?? false;
        const val = snapshot.outputValues[i] ?? 0;
        const isHigh = driven && val === 1;
        const r = this.getBoardOutputRect(i, total);
        ctx.save();
        const bgGrad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
        bgGrad.addColorStop(0, isHigh ? "#0a333c" : "#141a22");
        bgGrad.addColorStop(1, isHigh ? "#062129" : "#0d1218");
        ctx.fillStyle = bgGrad;
        ctx.strokeStyle = isHigh ? "#00f0ff" : driven ? "#b57128" : "#2d4454";
        ctx.lineWidth = isHigh ? 2.2 : 1.5;
        if (isHigh) {
          ctx.shadowColor = "rgba(0, 240, 255, 0.45)";
          ctx.shadowBlur = 16;
        }
        this.roundRect(ctx, r.x, r.y, r.w, r.h, 9);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = isHigh ? "#d8fdff" : "#9ab4c2";
        ctx.font = `700 ${r.w < 84 ? 10 : 11}px "Chakra Petch", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(spec.shortLabel, r.x + r.w * 0.5, r.y + 7);
        const cy = r.y + r.h * 0.62;
        const cx = r.x + r.w * 0.5;
        const beaconR = Math.min(17, r.h * 0.27);
        ctx.fillStyle = isHigh ? "rgba(0, 240, 255, 0.25)" : driven ? "rgba(255, 158, 44, 0.14)" : "rgba(40, 62, 78, 0.25)";
        ctx.strokeStyle = isHigh ? "#00f0ff" : driven ? "#ff9e2c" : "#3d586b";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, beaconR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isHigh ? "#ffffff" : driven ? "#ffb45c" : "#648094";
        ctx.font = `700 ${r.w < 84 ? 13 : 15}px "Space Mono", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(driven ? String(val) : "--", cx, cy + 1);
        const pin = { kind: "board_out", nodeId: String(i), pinIndex: 0 };
        const pinPos = this.getPinPosition(pin, level, state.gates);
        ctx.strokeStyle = isHigh ? "#00f0ff" : driven ? "#a66927" : "#3c5566";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(r.x, pinPos.y);
        ctx.lineTo(pinPos.x, pinPos.y);
        ctx.stroke();
        this.drawPinPad(
          ctx,
          pinPos,
          l.pinRadius,
          val,
          driven,
          hoveredPin !== null && pinsEqual(hoveredPin, pin),
          activeWireStart !== null && pinsEqual(activeWireStart, pin)
        );
        ctx.restore();
      }
    }
    drawGateChip(ctx, gate, state) {
      const l = this.layout;
      const c = this.getCellCenter(gate.col, gate.row);
      const outKey = pinKey({ kind: "gate_out", nodeId: gate.id, pinIndex: 0 });
      const outVal = state.snapshot.pinValues.get(outKey) ?? 0;
      const isHigh = outVal === 1;
      const isSelected = state.selectedGateId === gate.id;
      const isHovered = state.hoveredGateId === gate.id;
      const eraseHover = isHovered && state.toolMode === "erase";
      this.drawChipBody(ctx, c.x, c.y, l.chipW, l.chipH, gate.type, isHigh, isSelected, isHovered, eraseHover, 1);
      const count = gateInputCount(gate.type);
      const xLeft = c.x - l.chipW * 0.5;
      const xRight = c.x + l.chipW * 0.5;
      for (let idx = 0; idx < count; idx++) {
        const pin = { kind: "gate_in", nodeId: gate.id, pinIndex: idx };
        const pos = this.getPinPosition(pin, state.level, state.gates);
        const k = pinKey(pin);
        const driven = state.snapshot.drivenPins.has(k);
        const val = state.snapshot.pinValues.get(k) ?? 0;
        ctx.strokeStyle = driven ? val ? "#00f0ff" : "#b86e25" : "#4a687c";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(xLeft, pos.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
        this.drawPinPad(
          ctx,
          pos,
          l.pinRadius,
          val,
          driven,
          state.hoveredPin !== null && pinsEqual(state.hoveredPin, pin),
          state.activeWireStart !== null && pinsEqual(state.activeWireStart, pin)
        );
      }
      const outPin = { kind: "gate_out", nodeId: gate.id, pinIndex: 0 };
      const outPos = this.getPinPosition(outPin, state.level, state.gates);
      ctx.strokeStyle = isHigh ? "#00f0ff" : "#b86e25";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(xRight, outPos.y);
      ctx.lineTo(outPos.x, outPos.y);
      ctx.stroke();
      this.drawPinPad(
        ctx,
        outPos,
        l.pinRadius,
        outVal,
        true,
        state.hoveredPin !== null && pinsEqual(state.hoveredPin, outPin),
        state.activeWireStart !== null && pinsEqual(state.activeWireStart, outPin)
      );
    }
    drawChipBody(ctx, cx, cy, w, h, type, isHigh, isSelected, isHovered, eraseHover, alpha) {
      ctx.save();
      ctx.globalAlpha = alpha;
      const x = cx - w * 0.5;
      const y = cy - h * 0.5;
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, "#162430");
      grad.addColorStop(1, "#0c151e");
      ctx.fillStyle = grad;
      if (eraseHover) {
        ctx.strokeStyle = "#ff5e5e";
        ctx.lineWidth = 2.2;
        ctx.shadowColor = "rgba(255, 82, 82, 0.4)";
        ctx.shadowBlur = 10;
      } else if (isSelected) {
        ctx.strokeStyle = "#00f0ff";
        ctx.lineWidth = 2.2;
        ctx.shadowColor = "rgba(0, 240, 255, 0.45)";
        ctx.shadowBlur = 12;
      } else if (isHovered) {
        ctx.strokeStyle = "#57d8eb";
        ctx.lineWidth = 1.8;
      } else {
        ctx.strokeStyle = isHigh ? "rgba(0, 240, 255, 0.65)" : "rgba(122, 165, 190, 0.42)";
        ctx.lineWidth = 1.5;
      }
      this.chamferRect(ctx, x, y, w, h, 7);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = isHigh ? "#00f0ff" : "#c97826";
      ctx.beginPath();
      ctx.arc(x + w - 9, y + 9, 3, 0, Math.PI * 2);
      ctx.fill();
      const symW = Math.min(34, w * 0.46);
      const symH = Math.min(22, h * 0.38);
      this.drawGateSymbol(ctx, cx - 2, cy - 6, symW, symH, type, isHigh ? "#7df8ff" : "#d2e2ec");
      ctx.fillStyle = isHigh ? "#00f0ff" : "#9fc0d4";
      ctx.font = `700 ${w < 64 ? 10 : 11}px "Chakra Petch", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(type, cx, y + h - 4);
      ctx.restore();
    }
    drawGateSymbol(ctx, cx, cy, w, h, type, strokeColor) {
      const hw = w * 0.5;
      const hh = h * 0.5;
      ctx.save();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.9;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (type === "AND" || type === "NAND") {
        const bodyW = type === "NAND" ? w - 6 : w;
        const x0 = cx - hw;
        const arcX = x0 + bodyW - hh;
        ctx.beginPath();
        ctx.moveTo(x0, cy - hh);
        ctx.lineTo(arcX, cy - hh);
        ctx.arc(arcX, cy, hh, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.lineTo(x0, cy + hh);
        ctx.closePath();
        ctx.stroke();
        if (type === "NAND") {
          ctx.beginPath();
          ctx.arc(x0 + bodyW + 3.2, cy, 3.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (type === "OR" || type === "XOR") {
        const shift = type === "XOR" ? 3 : 0;
        const x0 = cx - hw + shift;
        const x1 = cx + hw;
        ctx.beginPath();
        ctx.moveTo(x0, cy - hh);
        ctx.quadraticCurveTo(x0 + w * 0.55, cy - hh, x1, cy);
        ctx.quadraticCurveTo(x0 + w * 0.55, cy + hh, x0, cy + hh);
        ctx.quadraticCurveTo(x0 + w * 0.24, cy, x0, cy - hh);
        ctx.closePath();
        ctx.stroke();
        if (type === "XOR") {
          ctx.beginPath();
          ctx.moveTo(x0 - 4.5, cy - hh);
          ctx.quadraticCurveTo(x0 - 4.5 + w * 0.24, cy, x0 - 4.5, cy + hh);
          ctx.stroke();
        }
      } else if (type === "NOT") {
        const x0 = cx - hw + 2;
        const tipX = cx + hw - 6;
        ctx.beginPath();
        ctx.moveTo(x0, cy - hh);
        ctx.lineTo(tipX, cy);
        ctx.lineTo(x0, cy + hh);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(tipX + 3.5, cy, 3.3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawDraggingGate(ctx, state) {
      const drag = state.draggingGate;
      if (!drag) return;
      const l = this.layout;
      if (drag.snapCell) {
        const sx = l.gridX + drag.snapCell.col * l.cellW;
        const sy = l.gridY + drag.snapCell.row * l.cellH;
        ctx.save();
        ctx.fillStyle = drag.canDrop ? "rgba(0, 240, 255, 0.14)" : "rgba(255, 85, 85, 0.16)";
        ctx.strokeStyle = drag.canDrop ? "#00f0ff" : "#ff5e5e";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 4]);
        this.roundRect(ctx, sx + 4, sy + 4, l.cellW - 8, l.cellH - 8, 8);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      this.drawChipBody(
        ctx,
        drag.x,
        drag.y,
        l.chipW,
        l.chipH,
        drag.type,
        false,
        true,
        false,
        !drag.canDrop && drag.snapCell !== null,
        0.86
      );
    }
    drawPinPad(ctx, pos, radius, val, driven, hovered, activeStart) {
      ctx.save();
      if (hovered || activeStart) {
        ctx.strokeStyle = activeStart ? "#ffffff" : "#00f0ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius + 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#0a141d";
      ctx.strokeStyle = driven ? val ? "#00f0ff" : "#ff9e2c" : "#d4a656";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (driven) {
        ctx.fillStyle = val ? "#00f0ff" : "#ff9e2c";
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    drawSparksAndToasts(ctx, state) {
      for (const s of state.sparks) {
        const t = Math.max(0, s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = t;
        ctx.fillStyle = s.color;
        ctx.shadowColor = s.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const toast of state.toasts) {
        const t = Math.max(0, toast.life / toast.maxLife);
        const alpha = Math.min(1, t * 2.2);
        const y = toast.y - (1 - t) * 26;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '700 12px "Chakra Petch", sans-serif';
        const w = ctx.measureText(toast.text).width + 18;
        const x = Math.max(w * 0.5 + 8, Math.min(this.layout.width - w * 0.5 - 8, toast.x));
        ctx.fillStyle = "rgba(16, 12, 16, 0.9)";
        ctx.strokeStyle = toast.color;
        ctx.lineWidth = 1.4;
        this.roundRect(ctx, x - w * 0.5, y - 13, w, 26, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = toast.color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(toast.text, x, y + 0.5);
        ctx.restore();
      }
    }
    samplePolyline(pts, dist) {
      let acc = 0;
      for (let i = 1; i < pts.length; i++) {
        const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        if (acc + seg >= dist && seg > 0) {
          const f = (dist - acc) / seg;
          return {
            x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f,
            y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f
          };
        }
        acc += seg;
      }
      return pts[pts.length - 1];
    }
    roundRect(ctx, x, y, w, h, r) {
      const rad = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    }
    chamferRect(ctx, x, y, w, h, c) {
      ctx.beginPath();
      ctx.moveTo(x + c, y);
      ctx.lineTo(x + w - c, y);
      ctx.lineTo(x + w, y + c);
      ctx.lineTo(x + w, y + h - c);
      ctx.lineTo(x + w - c, y + h);
      ctx.lineTo(x + c, y + h);
      ctx.lineTo(x, y + h - c);
      ctx.lineTo(x, y + c);
      ctx.closePath();
    }
  };

  // src/levels.ts
  var LEVELS = [
    {
      id: 1,
      title: "Dry Soil Check",
      subtitle: "Automated Sprinkler Control",
      specFormula: "SPRINKLER = DRY AND (NOT RAIN)",
      hint: "Invert RAIN with a NOT gate first, then feed DRY and the inverted signal into an AND gate.",
      inputs: [
        { id: "in_0", shortLabel: "DRY", name: "Soil Dry", icon: "droplet" },
        { id: "in_1", shortLabel: "RAIN", name: "Raining", icon: "rain" }
      ],
      outputs: [
        { id: "out_0", shortLabel: "SPRINKLER", name: "Sprinkler Valve", icon: "sprinkler" }
      ],
      allowedGates: ["AND", "NOT"],
      evaluateExpected: ([dry, rain]) => [dry === 1 && rain === 0 ? 1 : 0],
      parTimeSec: 40,
      parWireUnits: 14,
      gridCols: 6,
      gridRows: 4
    },
    {
      id: 2,
      title: "Greenhouse Vent",
      subtitle: "Thermal & Humidity Relief",
      specFormula: "VENT = TEMP OR HUMID",
      hint: "Connect both TEMP and HUMID directly to a single OR gate, then route its output to VENT.",
      inputs: [
        { id: "in_0", shortLabel: "TEMP", name: "Temp High", icon: "temp" },
        { id: "in_1", shortLabel: "HUMID", name: "Humidity High", icon: "humid" }
      ],
      outputs: [
        { id: "out_0", shortLabel: "VENT", name: "Roof Vent", icon: "vent" }
      ],
      allowedGates: ["OR", "AND", "NOT"],
      evaluateExpected: ([temp, humid]) => [temp === 1 || humid === 1 ? 1 : 0],
      parTimeSec: 30,
      parWireUnits: 11,
      gridCols: 6,
      gridRows: 4
    },
    {
      id: 3,
      title: "Dual-Sensor Alarm",
      subtitle: "Fault Mismatch Detector",
      specFormula: "ALARM = SENS A XOR SENS B",
      hint: "Use an XOR gate so the alarm fires only when exactly ONE of the two sensors is HIGH.",
      inputs: [
        { id: "in_0", shortLabel: "SENS A", name: "Sensor A", icon: "sensor" },
        { id: "in_1", shortLabel: "SENS B", name: "Sensor B", icon: "sensor" }
      ],
      outputs: [
        { id: "out_0", shortLabel: "ALARM", name: "Fault Alarm", icon: "alarm" }
      ],
      allowedGates: ["XOR", "AND", "OR", "NOT"],
      evaluateExpected: ([a, b]) => [a !== b ? 1 : 0],
      parTimeSec: 30,
      parWireUnits: 11,
      gridCols: 6,
      gridRows: 4
    },
    {
      id: 4,
      title: "Frost Heater",
      subtitle: "Nighttime Freeze Protection",
      specFormula: "HEATER = COLD AND (NOT SUN)",
      hint: "Run SUN through a NOT gate, then combine COLD with NOT SUN using an AND gate.",
      inputs: [
        { id: "in_0", shortLabel: "COLD", name: "Frost Alert", icon: "frost" },
        { id: "in_1", shortLabel: "SUN", name: "Sunlight", icon: "sun" }
      ],
      outputs: [
        { id: "out_0", shortLabel: "HEATER", name: "Heat Lamp", icon: "heater" }
      ],
      allowedGates: ["AND", "NOT", "OR", "XOR"],
      evaluateExpected: ([cold, sun]) => [cold === 1 && sun === 0 ? 1 : 0],
      parTimeSec: 35,
      parWireUnits: 14,
      gridCols: 6,
      gridRows: 4
    },
    {
      id: 5,
      title: "Smart Override",
      subtitle: "Priority Irrigation Bus",
      specFormula: "SPRINKLER = (DRY AND NOT RAIN) OR OVRD",
      hint: "Build (DRY AND NOT RAIN) first, then combine its output with OVRD through an OR gate.",
      inputs: [
        { id: "in_0", shortLabel: "DRY", name: "Soil Dry", icon: "droplet" },
        { id: "in_1", shortLabel: "RAIN", name: "Raining", icon: "rain" },
        { id: "in_2", shortLabel: "OVRD", name: "Manual Override", icon: "override" }
      ],
      outputs: [
        { id: "out_0", shortLabel: "SPRINKLER", name: "Sprinkler Valve", icon: "sprinkler" }
      ],
      allowedGates: ["AND", "OR", "NOT", "XOR"],
      evaluateExpected: ([dry, rain, ovrd]) => [dry === 1 && rain === 0 || ovrd === 1 ? 1 : 0],
      parTimeSec: 55,
      parWireUnits: 20,
      gridCols: 7,
      gridRows: 5
    },
    {
      id: 6,
      title: "Safety Lockout",
      subtitle: "Master Pressure Interlock",
      specFormula: "VALVE = REQ AND (PRESS NAND TEMP)",
      hint: "Wire PRESS and TEMP into a NAND gate to detect safe conditions, then AND it with REQ.",
      inputs: [
        { id: "in_0", shortLabel: "PRESS", name: "Overpressure", icon: "pressure" },
        { id: "in_1", shortLabel: "TEMP", name: "Overtemp", icon: "temp" },
        { id: "in_2", shortLabel: "REQ", name: "Valve Request", icon: "lock" }
      ],
      outputs: [
        { id: "out_0", shortLabel: "VALVE", name: "Master Valve", icon: "valve" }
      ],
      allowedGates: ["NAND", "AND", "OR", "NOT", "XOR"],
      evaluateExpected: ([press, temp, req]) => {
        const safe = !(press === 1 && temp === 1) ? 1 : 0;
        return [req === 1 && safe === 1 ? 1 : 0];
      },
      parTimeSec: 60,
      parWireUnits: 19,
      gridCols: 7,
      gridRows: 5
    }
  ];

  // src/game.ts
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    unlockedLevel: 1,
    totalScore: 0,
    levels: {}
  };
  var BinaryGreenhouseGame = class {
    canvas;
    renderer;
    sound;
    screen = "title";
    paused = false;
    levelIdx = 0;
    gates = [];
    wires = [];
    undoStack = [];
    inputBits = [];
    toolMode = "select";
    nextGateId = 1;
    nextWireId = 1;
    selectedGateId = null;
    hoveredGateId = null;
    hoveredWireId = null;
    hoveredPin = null;
    hoveredCell = null;
    activeWireStart = null;
    pointerPos = null;
    pointerDownPos = null;
    pointerDownPin = null;
    draggingGate = null;
    sparks = [];
    toasts = [];
    timeSec = 0;
    levelElapsedSec = 0;
    lastFrameMs = 0;
    rafId = 0;
    // Verification animation state
    verifying = false;
    verifyRowIndex = 0;
    verifyTimer = 0;
    verifyResults = [];
    verifyHighlightedRow = -1;
    verifyRowStates = [];
    saveData = structuredClone(DEFAULT_SAVE);
    unsubscribeAutoSave = null;
    // DOM Elements
    elTitleOverlay;
    elLevelBadge;
    elLevelTitle;
    elSpecFormula;
    elTimer;
    elWireLen;
    elScore;
    elTruthBody;
    elTruthHead;
    elTruthSummary;
    elVerifyBtn;
    elGateDock;
    elMuteBtn;
    elHintBox;
    elVictoryModal;
    elLevelsModal;
    elLevelsGrid;
    elTruthPanel;
    elTruthToggleBtn;
    constructor(canvas) {
      this.canvas = canvas;
      this.renderer = new BoardRenderer(canvas);
      this.sound = new SoundController();
      this.bindDom();
      this.setupDemoBoard();
      this.bindEvents();
      this.registerWindowHandle();
    }
    get currentLevel() {
      return LEVELS[this.levelIdx];
    }
    bindDom() {
      const q = (id) => {
        const el = document.getElementById(id);
        if (!el) throw new Error(`Missing DOM element #${id}`);
        return el;
      };
      this.elTitleOverlay = q("title-overlay");
      this.elLevelBadge = q("hud-level-badge");
      this.elLevelTitle = q("hud-level-title");
      this.elSpecFormula = q("hud-spec-formula");
      this.elTimer = q("hud-timer");
      this.elWireLen = q("hud-wire-len");
      this.elScore = q("hud-score");
      this.elTruthHead = q("truth-thead");
      this.elTruthBody = q("truth-tbody");
      this.elTruthSummary = q("truth-summary");
      this.elVerifyBtn = q("btn-verify");
      this.elGateDock = q("gate-dock");
      this.elMuteBtn = q("btn-mute");
      this.elHintBox = q("hint-banner");
      this.elVictoryModal = q("victory-modal");
      this.elLevelsModal = q("levels-modal");
      this.elLevelsGrid = q("levels-grid");
      this.elTruthPanel = q("truth-panel");
      this.elTruthToggleBtn = q("btn-truth-toggle");
    }
    async init() {
      await this.sound.init();
      await this.hydrateSave();
      this.updateMuteUi();
      this.unsubscribeAutoSave = registerAutoSave(() => ({
        binary_greenhouse_save: this.saveData
      }), { intervalMs: 1e4 });
      const stage = this.canvas.parentElement;
      if (stage && typeof ResizeObserver !== "undefined") {
        const ro = new ResizeObserver(() => this.handleResize());
        ro.observe(stage);
      }
      this.handleResize();
      this.lastFrameMs = performance.now();
      this.loop(this.lastFrameMs);
    }
    async hydrateSave() {
      try {
        const raw = await loadState("binary_greenhouse_save", DEFAULT_SAVE);
        if (raw && typeof raw === "object") {
          this.saveData = {
            schemaVersion: 1,
            unlockedLevel: Number.isFinite(raw.unlockedLevel) ? Math.max(1, Math.min(LEVELS.length, Number(raw.unlockedLevel))) : 1,
            totalScore: Number.isFinite(raw.totalScore) ? Number(raw.totalScore) : 0,
            levels: raw.levels && typeof raw.levels === "object" ? { ...raw.levels } : {}
          };
        }
      } catch {
        this.saveData = structuredClone(DEFAULT_SAVE);
      }
      this.elScore.textContent = String(this.saveData.totalScore);
    }
    persistSave() {
      saveState("binary_greenhouse_save", this.saveData).catch(() => {
      });
    }
    /** Sets up a live animated demo circuit on the board behind the title overlay */
    setupDemoBoard() {
      document.body.classList.add("on-title");
      this.levelIdx = 0;
      this.inputBits = [1, 0];
      this.gates = [
        { id: "demo_not", type: "NOT", col: 1, row: 2 },
        { id: "demo_and", type: "AND", col: 3, row: 1 }
      ];
      this.wires = [
        {
          id: "dw1",
          from: { kind: "board_in", nodeId: "0", pinIndex: 0 },
          to: { kind: "gate_in", nodeId: "demo_and", pinIndex: 0 }
        },
        {
          id: "dw2",
          from: { kind: "board_in", nodeId: "1", pinIndex: 0 },
          to: { kind: "gate_in", nodeId: "demo_not", pinIndex: 0 }
        },
        {
          id: "dw3",
          from: { kind: "gate_out", nodeId: "demo_not", pinIndex: 0 },
          to: { kind: "gate_in", nodeId: "demo_and", pinIndex: 1 }
        },
        {
          id: "dw4",
          from: { kind: "gate_out", nodeId: "demo_and", pinIndex: 0 },
          to: { kind: "board_out", nodeId: "0", pinIndex: 0 }
        }
      ];
      this.refreshHudAndTruthTable();
    }
    startGame(levelIndex) {
      this.sound.unlockAndStartBgm();
      this.sound.playUi();
      this.screen = "playing";
      document.body.classList.remove("on-title");
      this.elTitleOverlay.classList.add("hidden");
      this.elVictoryModal.classList.add("hidden");
      this.elLevelsModal.classList.add("hidden");
      const idx = levelIndex ?? Math.min(this.saveData.unlockedLevel - 1, LEVELS.length - 1);
      this.loadLevel(Math.max(0, Math.min(LEVELS.length - 1, idx)));
    }
    loadLevel(index) {
      this.levelIdx = Math.max(0, Math.min(LEVELS.length - 1, index));
      const lvl = this.currentLevel;
      this.gates = [];
      this.wires = [];
      this.undoStack = [];
      this.inputBits = lvl.inputs.map(() => 0);
      if (lvl.id === 1 && this.inputBits.length >= 2) {
        this.inputBits[0] = 1;
        this.inputBits[1] = 0;
      }
      this.selectedGateId = null;
      this.activeWireStart = null;
      this.draggingGate = null;
      this.toolMode = "select";
      this.levelElapsedSec = 0;
      this.verifying = false;
      this.verifyHighlightedRow = -1;
      this.verifyRowStates = [];
      this.sparks = [];
      this.toasts = [];
      this.elHintBox.classList.add("hidden");
      this.elVictoryModal.classList.add("hidden");
      this.elLevelsModal.classList.add("hidden");
      this.screen = "playing";
      this.handleResize();
      this.renderGateDock();
      this.refreshHudAndTruthTable();
    }
    pushUndo() {
      this.undoStack.push({
        gates: this.gates.map((g) => ({ ...g })),
        wires: this.wires.map((w) => ({
          id: w.id,
          from: { ...w.from },
          to: { ...w.to }
        }))
      });
      if (this.undoStack.length > 40) this.undoStack.shift();
    }
    undo() {
      if (this.verifying || this.undoStack.length === 0) return;
      const prev = this.undoStack.pop();
      this.gates = prev.gates;
      this.wires = prev.wires;
      this.selectedGateId = null;
      this.activeWireStart = null;
      this.resetVerifyVisuals();
      this.sound.playWireRemove();
      this.refreshHudAndTruthTable();
    }
    clearBoard() {
      if (this.verifying) return;
      if (this.gates.length === 0 && this.wires.length === 0) return;
      this.pushUndo();
      this.gates = [];
      this.wires = [];
      this.selectedGateId = null;
      this.activeWireStart = null;
      this.resetVerifyVisuals();
      this.sound.playWireRemove();
      this.refreshHudAndTruthTable();
    }
    resetVerifyVisuals() {
      this.verifying = false;
      this.verifyHighlightedRow = -1;
      this.verifyRowStates = [];
      this.elVerifyBtn.disabled = false;
      this.elVerifyBtn.textContent = "VERIFY CIRCUIT";
    }
    renderGateDock() {
      const lvl = this.currentLevel;
      this.elGateDock.innerHTML = "";
      const selectBtn = this.makeToolButton("select", "WIRE", "Connect pins & drag gates");
      this.elGateDock.appendChild(selectBtn);
      for (const gt of lvl.allowedGates) {
        const btn = this.makeGateButton(gt);
        this.elGateDock.appendChild(btn);
      }
      const div = document.createElement("div");
      div.className = "dock-divider";
      this.elGateDock.appendChild(div);
      const eraseBtn = this.makeToolButton("erase", "ERASE", "Click gate or wire to remove");
      this.elGateDock.appendChild(eraseBtn);
      const undoBtn = document.createElement("button");
      undoBtn.className = "dock-btn action-btn";
      undoBtn.textContent = "UNDO";
      undoBtn.title = "Undo last edit (Ctrl+Z)";
      undoBtn.addEventListener("click", () => this.undo());
      this.elGateDock.appendChild(undoBtn);
      const clearBtn = document.createElement("button");
      clearBtn.className = "dock-btn action-btn";
      clearBtn.textContent = "CLEAR";
      clearBtn.title = "Clear breadboard";
      clearBtn.addEventListener("click", () => this.clearBoard());
      this.elGateDock.appendChild(clearBtn);
      this.updateDockActiveStyles();
    }
    makeToolButton(mode, label, title) {
      const btn = document.createElement("button");
      btn.className = "dock-btn";
      btn.dataset.mode = mode;
      btn.title = title;
      btn.innerHTML = `<span class="dock-label">${label}</span>`;
      btn.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUi();
        this.toolMode = mode;
        this.activeWireStart = null;
        this.updateDockActiveStyles();
      });
      return btn;
    }
    makeGateButton(type) {
      const btn = document.createElement("button");
      btn.className = "dock-btn gate-btn";
      btn.dataset.mode = type;
      btn.title = `Place ${type} gate (click or drag onto board)`;
      btn.innerHTML = `<span class="gate-chip-mini">${this.gateMiniSvg(type)}</span><span class="dock-label">${type}</span>`;
      btn.addEventListener("pointerdown", (e) => {
        if (this.screen !== "playing" || this.verifying) return;
        this.sound.unlockAndStartBgm();
        this.toolMode = type;
        this.activeWireStart = null;
        this.updateDockActiveStyles();
        const pt = this.clientToCanvas(e.clientX, e.clientY);
        this.draggingGate = {
          gateId: null,
          type,
          x: pt.x,
          y: pt.y,
          snapCell: this.renderer.pointToCell(pt, this.currentLevel),
          canDrop: false
        };
        this.updateDragSnap(pt);
      });
      return btn;
    }
    gateMiniSvg(type) {
      switch (type) {
        case "AND":
          return `<svg viewBox="0 0 36 22" width="28" height="17"><path d="M5 3 H18 A8 8 0 0 1 18 19 H5 Z" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
        case "NAND":
          return `<svg viewBox="0 0 38 22" width="30" height="17"><path d="M4 3 H16 A8 8 0 0 1 16 19 H4 Z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="28" cy="11" r="3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
        case "OR":
          return `<svg viewBox="0 0 36 22" width="28" height="17"><path d="M5 3 Q19 3 30 11 Q19 19 5 19 Q12 11 5 3 Z" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
        case "XOR":
          return `<svg viewBox="0 0 38 22" width="30" height="17"><path d="M4 3 Q10 11 4 19" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M9 3 Q22 3 32 11 Q22 19 9 19 Q15 11 9 3 Z" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
        case "NOT":
          return `<svg viewBox="0 0 36 22" width="28" height="17"><path d="M6 3 L23 11 L6 19 Z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="27" cy="11" r="3" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>`;
      }
    }
    updateDockActiveStyles() {
      const btns = this.elGateDock.querySelectorAll(".dock-btn[data-mode]");
      btns.forEach((b) => {
        b.classList.toggle("active", b.dataset.mode === this.toolMode);
      });
    }
    bindEvents() {
      const startBtn = document.getElementById("btn-start");
      startBtn?.addEventListener("click", () => this.startGame());
      this.elTitleOverlay.addEventListener("click", (e) => {
        if (e.target === this.elTitleOverlay) this.startGame();
      });
      this.elMuteBtn.addEventListener("click", () => {
        this.sound.toggleMute();
        this.updateMuteUi();
      });
      document.getElementById("btn-levels")?.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUi();
        this.openLevelsModal();
      });
      document.getElementById("btn-hint")?.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUi();
        this.elHintBox.textContent = `HINT: ${this.currentLevel.hint}`;
        this.elHintBox.classList.toggle("hidden");
      });
      this.elVerifyBtn.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.startVerification();
      });
      this.elTruthToggleBtn.addEventListener("click", () => {
        this.sound.playUi();
        this.elTruthPanel.classList.toggle("drawer-open");
      });
      document.getElementById("btn-next-level")?.addEventListener("click", () => {
        this.sound.playUi();
        if (this.levelIdx + 1 < LEVELS.length) {
          this.loadLevel(this.levelIdx + 1);
        } else {
          this.openLevelsModal();
        }
      });
      document.getElementById("btn-replay-level")?.addEventListener("click", () => {
        this.sound.playUi();
        this.loadLevel(this.levelIdx);
      });
      document.getElementById("btn-close-levels")?.addEventListener("click", () => {
        this.sound.playUi();
        this.elLevelsModal.classList.add("hidden");
      });
      this.canvas.addEventListener("pointerdown", (e) => this.onCanvasPointerDown(e));
      window.addEventListener("pointermove", (e) => this.onWindowPointerMove(e));
      window.addEventListener("pointerup", (e) => this.onWindowPointerUp(e));
      this.canvas.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        this.onCanvasRightClick(e);
      });
      window.addEventListener("keydown", (e) => {
        if (this.screen === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.startGame();
          return;
        }
        if (this.screen !== "playing") return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
          e.preventDefault();
          this.undo();
        } else if (e.key === "Escape") {
          this.activeWireStart = null;
          this.draggingGate = null;
          this.toolMode = "select";
          this.updateDockActiveStyles();
        } else if ((e.key === "Delete" || e.key === "Backspace") && this.selectedGateId) {
          this.removeGate(this.selectedGateId);
        } else if (e.key === "Enter" && !this.verifying) {
          this.startVerification();
        }
      });
      window.addEventListener("resize", () => this.handleResize());
    }
    handleResize() {
      const stage = this.canvas.parentElement;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      this.renderer.resize(rect.width, rect.height, this.currentLevel);
      this.updateWireLengthDisplay();
    }
    clientToCanvas(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top
      };
    }
    isCellOccupied(col, row, ignoreGateId = null) {
      return this.gates.some(
        (g) => g.col === col && g.row === row && g.id !== ignoreGateId
      );
    }
    updateDragSnap(pt) {
      if (!this.draggingGate) return;
      this.draggingGate.x = pt.x;
      this.draggingGate.y = pt.y;
      const cell = this.renderer.pointToCell(pt, this.currentLevel);
      this.draggingGate.snapCell = cell;
      this.draggingGate.canDrop = cell !== null && !this.isCellOccupied(cell.col, cell.row, this.draggingGate.gateId);
    }
    onCanvasPointerDown(e) {
      if (e.button === 2) return;
      if (this.screen !== "playing" || this.verifying) return;
      this.sound.unlockAndStartBgm();
      const pt = this.clientToCanvas(e.clientX, e.clientY);
      this.pointerPos = pt;
      this.pointerDownPos = pt;
      const pin = this.renderer.hitTestPin(pt, this.currentLevel, this.gates);
      if (pin && this.toolMode !== "erase") {
        if (this.activeWireStart) {
          this.attemptConnectPins(this.activeWireStart, pin, pt);
          this.activeWireStart = null;
          this.pointerDownPin = null;
        } else {
          this.activeWireStart = pin;
          this.pointerDownPin = pin;
          this.sound.playWireStart();
        }
        return;
      }
      const switchIdx = this.renderer.hitTestInputSwitch(pt, this.currentLevel);
      if (switchIdx >= 0) {
        this.activeWireStart = null;
        this.inputBits[switchIdx] = this.inputBits[switchIdx] ? 0 : 1;
        this.sound.playToggle(this.inputBits[switchIdx] === 1);
        this.refreshHudAndTruthTable();
        return;
      }
      if (this.toolMode === "erase") {
        const hitGate2 = this.renderer.hitTestGate(pt, this.gates);
        if (hitGate2) {
          this.removeGate(hitGate2.id);
          return;
        }
        const hitWire = this.renderer.hitTestWire(pt, this.currentLevel, this.gates, this.wires);
        if (hitWire) {
          this.removeWire(hitWire.id);
          return;
        }
        return;
      }
      const hitGate = this.renderer.hitTestGate(pt, this.gates);
      if (hitGate) {
        this.activeWireStart = null;
        this.selectedGateId = hitGate.id;
        this.draggingGate = {
          gateId: hitGate.id,
          type: hitGate.type,
          x: pt.x,
          y: pt.y,
          snapCell: { col: hitGate.col, row: hitGate.row },
          canDrop: true
        };
        return;
      }
      if (this.activeWireStart) {
        this.activeWireStart = null;
        return;
      }
      if (this.toolMode !== "select") {
        const cell = this.renderer.pointToCell(pt, this.currentLevel);
        if (cell && !this.isCellOccupied(cell.col, cell.row)) {
          this.placeNewGate(this.toolMode, cell.col, cell.row);
        } else if (cell) {
          this.spawnSparks(pt.x, pt.y, "CELL OCCUPIED", "#ff9e2c");
          this.sound.playSpark();
        }
        return;
      }
      this.selectedGateId = null;
    }
    onWindowPointerMove(e) {
      if (this.screen !== "playing") return;
      const pt = this.clientToCanvas(e.clientX, e.clientY);
      this.pointerPos = pt;
      if (this.draggingGate) {
        this.updateDragSnap(pt);
        return;
      }
      this.hoveredPin = this.renderer.hitTestPin(pt, this.currentLevel, this.gates);
      this.hoveredGateId = this.hoveredPin ? null : this.renderer.hitTestGate(pt, this.gates)?.id ?? null;
      this.hoveredWireId = this.hoveredPin || this.hoveredGateId ? null : this.renderer.hitTestWire(pt, this.currentLevel, this.gates, this.wires)?.id ?? null;
      this.hoveredCell = this.renderer.pointToCell(pt, this.currentLevel);
    }
    onWindowPointerUp(e) {
      if (this.screen !== "playing") return;
      const pt = this.clientToCanvas(e.clientX, e.clientY);
      if (this.draggingGate) {
        this.updateDragSnap(pt);
        const drag = this.draggingGate;
        this.draggingGate = null;
        if (drag.snapCell && drag.canDrop) {
          if (drag.gateId) {
            const existing = this.gates.find((g) => g.id === drag.gateId);
            if (existing && (existing.col !== drag.snapCell.col || existing.row !== drag.snapCell.row)) {
              this.pushUndo();
              existing.col = drag.snapCell.col;
              existing.row = drag.snapCell.row;
              this.sound.playSnap();
              this.refreshHudAndTruthTable();
            }
          } else {
            this.placeNewGate(drag.type, drag.snapCell.col, drag.snapCell.row);
          }
        }
        return;
      }
      if (this.activeWireStart && this.pointerDownPin) {
        const targetPin = this.renderer.hitTestPin(pt, this.currentLevel, this.gates);
        const movedDist = this.pointerDownPos ? Math.hypot(pt.x - this.pointerDownPos.x, pt.y - this.pointerDownPos.y) : 0;
        if (targetPin && !pinsEqual(targetPin, this.activeWireStart)) {
          this.attemptConnectPins(this.activeWireStart, targetPin, pt);
          this.activeWireStart = null;
        } else if (movedDist > 22 && !targetPin) {
          this.activeWireStart = null;
        }
        this.pointerDownPin = null;
      }
    }
    onCanvasRightClick(e) {
      if (this.screen !== "playing" || this.verifying) return;
      const pt = this.clientToCanvas(e.clientX, e.clientY);
      if (this.activeWireStart) {
        this.activeWireStart = null;
        return;
      }
      const hitGate = this.renderer.hitTestGate(pt, this.gates);
      if (hitGate) {
        this.removeGate(hitGate.id);
        return;
      }
      const hitWire = this.renderer.hitTestWire(pt, this.currentLevel, this.gates, this.wires);
      if (hitWire) {
        this.removeWire(hitWire.id);
      }
    }
    placeNewGate(type, col, row) {
      this.pushUndo();
      const id = `g_${this.nextGateId++}`;
      this.gates.push({ id, type, col, row });
      this.selectedGateId = id;
      this.resetVerifyVisuals();
      this.sound.playSnap();
      this.refreshHudAndTruthTable();
    }
    removeGate(gateId) {
      this.pushUndo();
      this.gates = this.gates.filter((g) => g.id !== gateId);
      this.wires = this.wires.filter(
        (w) => w.from.nodeId !== gateId && w.to.nodeId !== gateId
      );
      if (this.selectedGateId === gateId) this.selectedGateId = null;
      this.resetVerifyVisuals();
      this.sound.playWireRemove();
      this.refreshHudAndTruthTable();
    }
    removeWire(wireId) {
      this.pushUndo();
      this.wires = this.wires.filter((w) => w.id !== wireId);
      this.resetVerifyVisuals();
      this.sound.playWireRemove();
      this.refreshHudAndTruthTable();
    }
    attemptConnectPins(a, b, fallbackPt) {
      const res = validateWireConnection(a, b, this.wires);
      if (!res.ok || !res.normalizedFrom || !res.normalizedTo) {
        const pos = this.renderer.getPinPosition(b, this.currentLevel, this.gates) ?? fallbackPt;
        this.spawnSparks(pos.x, pos.y, res.message ?? "SHORT CIRCUIT", "#ff8c3a");
        this.sound.playSpark();
        navigator.vibrate?.(20);
        return;
      }
      this.pushUndo();
      this.wires = this.wires.filter((w) => !pinsEqual(w.to, res.normalizedTo));
      this.wires.push({
        id: `w_${this.nextWireId++}`,
        from: res.normalizedFrom,
        to: res.normalizedTo
      });
      this.resetVerifyVisuals();
      this.sound.playWireConnect();
      this.refreshHudAndTruthTable();
    }
    spawnSparks(x, y, message, color) {
      for (let i = 0; i < 16; i++) {
        const angle = Math.PI * 2 * i / 16 + (Math.random() - 0.5) * 0.4;
        const speed = 55 + Math.random() * 115;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.32 + Math.random() * 0.24,
          maxLife: 0.56,
          size: 2.2 + Math.random() * 2.5,
          color: i % 3 === 0 ? "#ffffff" : color
        });
      }
      this.toasts.push({
        x,
        y: y - 16,
        text: message,
        color,
        life: 1.45,
        maxLife: 1.45
      });
    }
    startVerification() {
      if (this.screen !== "playing" || this.verifying) return;
      this.activeWireStart = null;
      this.draggingGate = null;
      this.verifyResults = evaluateTruthTable(this.currentLevel, this.gates, this.wires);
      this.verifying = true;
      this.verifyRowIndex = 0;
      this.verifyTimer = 0;
      this.verifyHighlightedRow = -1;
      this.verifyRowStates = this.verifyResults.map(() => "pending");
      this.elVerifyBtn.disabled = true;
      this.elVerifyBtn.textContent = "TESTING...";
      this.stepVerificationRow();
    }
    stepVerificationRow() {
      if (this.verifyRowIndex >= this.verifyResults.length) {
        const allPassed = this.verifyResults.every((r) => r.passed);
        this.verifying = false;
        this.verifyHighlightedRow = -1;
        this.elVerifyBtn.disabled = false;
        this.elVerifyBtn.textContent = "VERIFY CIRCUIT";
        if (allPassed) {
          this.onLevelComplete();
        } else {
          this.sound.playVerifyFail();
          const layout = this.renderer.getLayout();
          this.toasts.push({
            x: layout.width * 0.5,
            y: layout.gridY + 26,
            text: "OUTPUT MISMATCH \u2014 CHECK RED ROWS",
            color: "#ff6b6b",
            life: 1.8,
            maxLife: 1.8
          });
        }
        this.refreshHudAndTruthTable();
        return;
      }
      const row = this.verifyResults[this.verifyRowIndex];
      this.inputBits = [...row.inputs];
      this.verifyHighlightedRow = this.verifyRowIndex;
      this.verifyRowStates[this.verifyRowIndex] = row.passed ? "pass" : "fail";
      if (row.passed) {
        this.sound.playVerifyPass(this.verifyRowIndex);
      } else {
        this.sound.playVerifyFail();
      }
      this.refreshHudAndTruthTable();
      this.verifyRowIndex++;
      this.verifyTimer = 0.28;
    }
    onLevelComplete() {
      this.sound.playWin();
      const lvl = this.currentLevel;
      const wireUnits = this.renderer.computeTotalWireUnits(lvl, this.gates, this.wires);
      const timeSec = Math.round(this.levelElapsedSec * 10) / 10;
      let stars = 1;
      if (timeSec <= lvl.parTimeSec) stars++;
      if (wireUnits <= lvl.parWireUnits) stars++;
      const timeBonus = Math.max(0, Math.round((lvl.parTimeSec - timeSec) * 10));
      const wireBonus = Math.max(0, Math.round((lvl.parWireUnits - wireUnits) * 15));
      const levelPoints = 500 + timeBonus + wireBonus + stars * 100;
      const prev = this.saveData.levels[lvl.id];
      const prevStars = prev?.bestStars ?? 0;
      if (!prev?.completed) {
        this.saveData.totalScore += levelPoints;
      } else if (stars > prevStars) {
        this.saveData.totalScore += (stars - prevStars) * 100;
      }
      this.saveData.unlockedLevel = Math.max(
        this.saveData.unlockedLevel,
        Math.min(LEVELS.length, lvl.id + 1)
      );
      this.saveData.levels[lvl.id] = {
        completed: true,
        bestStars: Math.max(prevStars, stars),
        bestTimeSec: prev?.bestTimeSec != null ? Math.min(prev.bestTimeSec, timeSec) : timeSec,
        bestWireUnits: prev?.bestWireUnits != null ? Math.min(prev.bestWireUnits, wireUnits) : wireUnits
      };
      this.persistSave();
      this.elScore.textContent = String(this.saveData.totalScore);
      const elTitle = document.getElementById("vic-title");
      const elStars = document.getElementById("vic-stars");
      const elTime = document.getElementById("vic-time");
      const elWire = document.getElementById("vic-wire");
      const elBonus = document.getElementById("vic-bonus");
      const elNext = document.getElementById("btn-next-level");
      if (elTitle) elTitle.textContent = `CIRCUIT VERIFIED: ${lvl.title.toUpperCase()}`;
      if (elStars) elStars.textContent = "\u2605".repeat(stars) + "\u2606".repeat(3 - stars);
      if (elTime) {
        elTime.textContent = `${timeSec.toFixed(1)}s (Par ${lvl.parTimeSec}s)`;
      }
      if (elWire) {
        elWire.textContent = `${wireUnits.toFixed(1)}u (Par ${lvl.parWireUnits}u)`;
      }
      if (elBonus) elBonus.textContent = `+${levelPoints} PTS`;
      if (elNext) {
        elNext.textContent = this.levelIdx + 1 < LEVELS.length ? "NEXT CIRCUIT \u2192" : "ALL CIRCUITS";
      }
      this.elVictoryModal.classList.remove("hidden");
    }
    openLevelsModal() {
      this.elLevelsGrid.innerHTML = "";
      LEVELS.forEach((lvl, idx) => {
        const prog = this.saveData.levels[lvl.id];
        const unlocked = lvl.id <= this.saveData.unlockedLevel || Boolean(prog?.completed);
        const card = document.createElement("button");
        card.className = `level-card${idx === this.levelIdx ? " current" : ""}${prog?.completed ? " done" : ""}`;
        card.disabled = !unlocked;
        const stars = prog?.bestStars ?? 0;
        card.innerHTML = `
        <div class="lc-top">
          <span class="lc-num">0${lvl.id}</span>
          <span class="lc-stars">${"\u2605".repeat(stars)}${"\u2606".repeat(3 - stars)}</span>
        </div>
        <div class="lc-title">${lvl.title}</div>
        <div class="lc-formula">${lvl.specFormula}</div>
      `;
        card.addEventListener("click", () => {
          this.sound.playUi();
          this.loadLevel(idx);
        });
        this.elLevelsGrid.appendChild(card);
      });
      this.elLevelsModal.classList.remove("hidden");
    }
    refreshHudAndTruthTable() {
      const lvl = this.currentLevel;
      this.elLevelBadge.textContent = `LVL ${lvl.id}/${LEVELS.length}`;
      this.elLevelTitle.textContent = lvl.title;
      this.elSpecFormula.textContent = lvl.specFormula;
      this.elScore.textContent = String(this.saveData.totalScore);
      this.updateWireLengthDisplay();
      const inHeaders = lvl.inputs.map((inp) => `<th>${inp.shortLabel}</th>`).join("");
      this.elTruthHead.innerHTML = `<tr>${inHeaders}<th>EXP</th><th>OUT</th><th>OK</th></tr>`;
      const rows = evaluateTruthTable(lvl, this.gates, this.wires);
      const passCount = rows.filter((r) => r.passed).length;
      this.elTruthSummary.textContent = `${passCount}/${rows.length} PASS`;
      this.elTruthSummary.className = `truth-badge ${passCount === rows.length ? "all-pass" : ""}`;
      this.elTruthToggleBtn.textContent = `TABLE ${passCount}/${rows.length}`;
      const activeBitsKey = this.inputBits.join(",");
      this.elTruthBody.innerHTML = rows.map((row, idx) => {
        const isCurrent = row.inputs.join(",") === activeBitsKey;
        const verifyState = this.verifyRowStates[idx];
        let rowClass = isCurrent ? "active-row " : "";
        if (this.verifyHighlightedRow === idx) rowClass += "testing-row ";
        if (verifyState === "pass") rowClass += "row-pass";
        else if (verifyState === "fail") rowClass += "row-fail";
        const inCells = row.inputs.map((b) => `<td class="${b ? "bit-hi" : "bit-lo"}">${b}</td>`).join("");
        const expVal = row.expected[0];
        const actVal = row.actual[0];
        const okIcon = row.passed ? "\u2713" : "\xB7";
        return `<tr class="${rowClass}" data-row-idx="${idx}">
          ${inCells}
          <td class="${expVal ? "bit-hi" : "bit-lo"}">${expVal}</td>
          <td class="${actVal ? "bit-hi" : "bit-lo"}">${actVal}</td>
          <td class="${row.passed ? "ok-pass" : "ok-miss"}">${okIcon}</td>
        </tr>`;
      }).join("");
      this.elTruthBody.querySelectorAll("tr").forEach((tr) => {
        tr.addEventListener("click", () => {
          if (this.verifying || this.screen !== "playing") return;
          const rIdx = Number(tr.dataset.rowIdx);
          if (rows[rIdx]) {
            this.sound.unlockAndStartBgm();
            this.inputBits = [...rows[rIdx].inputs];
            this.sound.playToggle(true);
            this.refreshHudAndTruthTable();
          }
        });
      });
    }
    updateWireLengthDisplay() {
      const units = this.renderer.computeTotalWireUnits(
        this.currentLevel,
        this.gates,
        this.wires
      );
      this.elWireLen.textContent = `${units.toFixed(1)}u`;
    }
    updateMuteUi() {
      const muted = this.sound.isMuted();
      this.elMuteBtn.textContent = muted ? "AUDIO: OFF" : "AUDIO: ON";
      this.elMuteBtn.classList.toggle("muted", muted);
    }
    step(dt) {
      if (this.paused) return;
      this.timeSec += dt;
      if (this.screen === "playing" && !this.verifying && this.elVictoryModal.classList.contains("hidden")) {
        this.levelElapsedSec += dt;
        this.elTimer.textContent = `${this.levelElapsedSec.toFixed(1)}s`;
      }
      if (this.screen === "title") {
        const phase = Math.floor(this.timeSec / 2.2) % 4;
        this.inputBits = [phase >> 1 & 1, phase & 1];
      }
      if (this.verifying) {
        this.verifyTimer -= dt;
        if (this.verifyTimer <= 0) {
          this.stepVerificationRow();
        }
      }
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          this.sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.pow(0.08, dt);
        s.vy *= Math.pow(0.08, dt);
      }
      for (let i = this.toasts.length - 1; i >= 0; i--) {
        this.toasts[i].life -= dt;
        if (this.toasts[i].life <= 0) {
          this.toasts.splice(i, 1);
        }
      }
    }
    renderFrame() {
      const snapshot = evaluateCircuit(
        this.currentLevel,
        this.inputBits,
        this.gates,
        this.wires
      );
      let wirePreviewValid = null;
      if (this.activeWireStart && this.hoveredPin && !pinsEqual(this.hoveredPin, this.activeWireStart)) {
        wirePreviewValid = validateWireConnection(
          this.activeWireStart,
          this.hoveredPin,
          this.wires
        ).ok;
      }
      this.renderer.render({
        level: this.currentLevel,
        gates: this.gates,
        wires: this.wires,
        inputBits: this.inputBits,
        snapshot,
        timeSec: this.timeSec,
        toolMode: this.toolMode,
        selectedGateId: this.selectedGateId,
        hoveredGateId: this.hoveredGateId,
        hoveredWireId: this.hoveredWireId,
        hoveredPin: this.hoveredPin,
        hoveredCell: this.hoveredCell,
        activeWireStart: this.activeWireStart,
        pointerPos: this.pointerPos,
        wirePreviewValid,
        draggingGate: this.draggingGate,
        sparks: this.sparks,
        toasts: this.toasts,
        verifyPulseProgress: this.verifying ? 1 : 0,
        verifying: this.verifying,
        titleDemoMode: this.screen === "title"
      });
    }
    loop = (nowMs) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - this.lastFrameMs) / 1e3));
      this.lastFrameMs = nowMs;
      this.step(dt);
      this.renderFrame();
      this.rafId = requestAnimationFrame(this.loop);
    };
    registerWindowHandle() {
      const self = this;
      const handle = {
        get state() {
          const rows = evaluateTruthTable(self.currentLevel, self.gates, self.wires);
          return {
            screen: self.screen,
            score: self.saveData.totalScore,
            lives: 3,
            level: self.currentLevel.id,
            levelTitle: self.currentLevel.title,
            gateCount: self.gates.length,
            wireCount: self.wires.length,
            wireLength: self.renderer.computeTotalWireUnits(
              self.currentLevel,
              self.gates,
              self.wires
            ),
            elapsedSec: Math.round(self.levelElapsedSec * 10) / 10,
            verifying: self.verifying,
            passingRows: rows.filter((r) => r.passed).length,
            totalRows: rows.length,
            muted: self.sound.isMuted(),
            player: { x: 0, y: 0 }
          };
        },
        sim(seconds) {
          const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            self.step(dt);
          }
          self.renderFrame();
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
        },
        loadLevel(idx) {
          self.loadLevel(idx);
        },
        verify() {
          self.startVerification();
        },
        startGame() {
          self.startGame();
        }
      };
      window.game = handle;
    }
    dispose() {
      cancelAnimationFrame(this.rafId);
      this.unsubscribeAutoSave?.();
      this.sound.dispose();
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
    const canvas = document.getElementById("board-canvas");
    if (!canvas) {
      throw new Error("Missing #board-canvas element");
    }
    const game = new BinaryGreenhouseGame(canvas);
    await game.init();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      void bootstrap();
    });
  } else {
    void bootstrap();
  }
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvY2lyY3VpdC50cyIsICIuLi9zcmMvYm9hcmRSZW5kZXJlci50cyIsICIuLi9zcmMvbGV2ZWxzLnRzIiwgIi4uL3NyYy9nYW1lLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmNvbnN0IFRSQUNLUzogUmVjb3JkPHN0cmluZywgc3RyaW5nPiA9IHtcbiAgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbS5tcDMnLFxuICBzbmFwOiAnYXNzZXRzL2F1ZGlvL3NmeF9zbmFwLndhdicsXG4gIHdpcmVfc3RhcnQ6ICdhc3NldHMvYXVkaW8vc2Z4X3dpcmVfc3RhcnQud2F2JyxcbiAgd2lyZV9jb25uZWN0OiAnYXNzZXRzL2F1ZGlvL3NmeF93aXJlX2Nvbm5lY3Qud2F2JyxcbiAgd2lyZV9yZW1vdmU6ICdhc3NldHMvYXVkaW8vc2Z4X3dpcmVfcmVtb3ZlLndhdicsXG4gIHRvZ2dsZTogJ2Fzc2V0cy9hdWRpby9zZnhfdG9nZ2xlLndhdicsXG4gIHNwYXJrOiAnYXNzZXRzL2F1ZGlvL3NmeF9zcGFyay53YXYnLFxuICB2ZXJpZnlfcGFzczogJ2Fzc2V0cy9hdWRpby9zZnhfdmVyaWZ5X3Bhc3Mud2F2JyxcbiAgdmVyaWZ5X2ZhaWw6ICdhc3NldHMvYXVkaW8vc2Z4X3ZlcmlmeV9mYWlsLndhdicsXG4gIHdpbjogJ2Fzc2V0cy9hdWRpby9zZnhfd2luLndhdicsXG4gIHVpOiAnYXNzZXRzL2F1ZGlvL3NmeF91aS53YXYnLFxufTtcblxuZXhwb3J0IGNsYXNzIFNvdW5kQ29udHJvbGxlciB7XG4gIHByaXZhdGUgbWdyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWdyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjM0LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjcyLFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdiaW5hcnlfZ3JlZW5ob3VzZV9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDM1LFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgaW5pdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IHRoaXMubWdyLmxvYWQoVFJBQ0tTKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIE5vbi1mYXRhbCBpbiBoZWFkbGVzcyBlbnZpcm9ubWVudHNcbiAgICB9XG4gIH1cblxuICB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLm1nci51bmxvY2soKTtcbiAgICBpZiAoIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMubWdyLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjM0LCBmYWRlTXM6IDYwMCB9KTtcbiAgICB9XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1nci5pc011dGVkKCk7XG4gIH1cblxuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHRoaXMubWdyLnVubG9jaygpO1xuICAgIHJldHVybiB0aGlzLm1nci50b2dnbGVNdXRlKCk7XG4gIH1cblxuICBwbGF5U25hcCgpOiB2b2lkIHtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdzbmFwJywgeyB2b2x1bWU6IDAuNzUsIGppdHRlcjogMC4wNCB9KTtcbiAgfVxuXG4gIHBsYXlXaXJlU3RhcnQoKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnd2lyZV9zdGFydCcsIHsgdm9sdW1lOiAwLjU1LCBqaXR0ZXI6IDAuMDUgfSk7XG4gIH1cblxuICBwbGF5V2lyZUNvbm5lY3QoKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnd2lyZV9jb25uZWN0JywgeyB2b2x1bWU6IDAuNzUsIGppdHRlcjogMC4wNCB9KTtcbiAgfVxuXG4gIHBsYXlXaXJlUmVtb3ZlKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3dpcmVfcmVtb3ZlJywgeyB2b2x1bWU6IDAuNjUsIGppdHRlcjogMC4wNSB9KTtcbiAgfVxuXG4gIHBsYXlUb2dnbGUoaXNIaWdoOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCgndG9nZ2xlJywgeyB2b2x1bWU6IDAuNywgcmF0ZTogaXNIaWdoID8gMS4xOCA6IDAuODYgfSk7XG4gIH1cblxuICBwbGF5U3BhcmsoKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnc3BhcmsnLCB7IHZvbHVtZTogMC44LCBqaXR0ZXI6IDAuMDYgfSk7XG4gIH1cblxuICBwbGF5VmVyaWZ5UGFzcyhzdGVwSW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHJhdGUgPSAwLjkyICsgTWF0aC5taW4oc3RlcEluZGV4LCA4KSAqIDAuMDc7XG4gICAgdGhpcy5tZ3IucGxheVNmeCgndmVyaWZ5X3Bhc3MnLCB7IHZvbHVtZTogMC43LCByYXRlLCBtaW5HYXBNczogMjAgfSk7XG4gIH1cblxuICBwbGF5VmVyaWZ5RmFpbCgpOiB2b2lkIHtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCd2ZXJpZnlfZmFpbCcsIHsgdm9sdW1lOiAwLjc1LCBtaW5HYXBNczogNDAgfSk7XG4gIH1cblxuICBwbGF5V2luKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3dpbicsIHsgdm9sdW1lOiAwLjg1LCBtaW5HYXBNczogMTAwIH0pO1xuICB9XG5cbiAgcGxheVVpKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3VpJywgeyB2b2x1bWU6IDAuNTUsIGppdHRlcjogMC4wMyB9KTtcbiAgfVxuXG4gIGRpc3Bvc2UoKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IuZGlzcG9zZSgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUge1xuICBHYXRlVHlwZSxcbiAgTGV2ZWxEZWYsXG4gIFBpblJlZixcbiAgUGxhY2VkR2F0ZSxcbiAgVHJ1dGhSb3dSZXN1bHQsXG4gIFdpcmUsXG4gIFdpcmVWYWxpZGF0aW9uUmVzdWx0LFxufSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGZ1bmN0aW9uIGdhdGVJbnB1dENvdW50KHR5cGU6IEdhdGVUeXBlKTogbnVtYmVyIHtcbiAgcmV0dXJuIHR5cGUgPT09ICdOT1QnID8gMSA6IDI7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc091dHB1dFBpbihwaW46IFBpblJlZik6IGJvb2xlYW4ge1xuICByZXR1cm4gcGluLmtpbmQgPT09ICdib2FyZF9pbicgfHwgcGluLmtpbmQgPT09ICdnYXRlX291dCc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc0lucHV0UGluKHBpbjogUGluUmVmKTogYm9vbGVhbiB7XG4gIHJldHVybiBwaW4ua2luZCA9PT0gJ2dhdGVfaW4nIHx8IHBpbi5raW5kID09PSAnYm9hcmRfb3V0Jztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBpbktleShwaW46IFBpblJlZik6IHN0cmluZyB7XG4gIHJldHVybiBgJHtwaW4ua2luZH06JHtwaW4ubm9kZUlkfToke3Bpbi5waW5JbmRleH1gO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGluc0VxdWFsKGE6IFBpblJlZiwgYjogUGluUmVmKTogYm9vbGVhbiB7XG4gIHJldHVybiBhLmtpbmQgPT09IGIua2luZCAmJiBhLm5vZGVJZCA9PT0gYi5ub2RlSWQgJiYgYS5waW5JbmRleCA9PT0gYi5waW5JbmRleDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGV2YWx1YXRlR2F0ZSh0eXBlOiBHYXRlVHlwZSwgaW5wdXRzOiBudW1iZXJbXSk6IG51bWJlciB7XG4gIGNvbnN0IGEgPSBpbnB1dHNbMF0gPyAxIDogMDtcbiAgY29uc3QgYiA9IGlucHV0c1sxXSA/IDEgOiAwO1xuICBzd2l0Y2ggKHR5cGUpIHtcbiAgICBjYXNlICdBTkQnOlxuICAgICAgcmV0dXJuIGEgJiYgYiA/IDEgOiAwO1xuICAgIGNhc2UgJ09SJzpcbiAgICAgIHJldHVybiBhIHx8IGIgPyAxIDogMDtcbiAgICBjYXNlICdOT1QnOlxuICAgICAgcmV0dXJuIGEgPyAwIDogMTtcbiAgICBjYXNlICdYT1InOlxuICAgICAgcmV0dXJuIGEgIT09IGIgPyAxIDogMDtcbiAgICBjYXNlICdOQU5EJzpcbiAgICAgIHJldHVybiBhICYmIGIgPyAwIDogMTtcbiAgfVxufVxuXG4vKipcbiAqIENoZWNrcyB3aGV0aGVyIGFkZGluZyBhIGRpcmVjdGVkIHdpcmUgZnJvbSAtPiB0byB3b3VsZCBpbnRyb2R1Y2UgYSBjeWNsZVxuICogaW4gdGhlIGdhdGUgZGVwZW5kZW5jeSBncmFwaC5cbiAqL1xuZnVuY3Rpb24gY3JlYXRlc0N5Y2xlKGZyb21Ob2RlSWQ6IHN0cmluZywgdG9Ob2RlSWQ6IHN0cmluZywgd2lyZXM6IFdpcmVbXSk6IGJvb2xlYW4ge1xuICBpZiAoZnJvbU5vZGVJZCA9PT0gdG9Ob2RlSWQpIHJldHVybiB0cnVlO1xuICAvLyBCdWlsZCBhZGphY2VuY3k6IHNvdXJjZSBnYXRlIC0+IHRhcmdldCBnYXRlc1xuICBjb25zdCBhZGogPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nW10+KCk7XG4gIGZvciAoY29uc3QgdyBvZiB3aXJlcykge1xuICAgIGlmICh3LmZyb20ua2luZCA9PT0gJ2dhdGVfb3V0JyAmJiB3LnRvLmtpbmQgPT09ICdnYXRlX2luJykge1xuICAgICAgY29uc3QgbGlzdCA9IGFkai5nZXQody5mcm9tLm5vZGVJZCkgPz8gW107XG4gICAgICBsaXN0LnB1c2gody50by5ub2RlSWQpO1xuICAgICAgYWRqLnNldCh3LmZyb20ubm9kZUlkLCBsaXN0KTtcbiAgICB9XG4gIH1cbiAgLy8gQ2hlY2sgaWYgZnJvbU5vZGVJZCBpcyByZWFjaGFibGUgc3RhcnRpbmcgZnJvbSB0b05vZGVJZFxuICBjb25zdCB2aXNpdGVkID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHN0YWNrID0gW3RvTm9kZUlkXTtcbiAgd2hpbGUgKHN0YWNrLmxlbmd0aCA+IDApIHtcbiAgICBjb25zdCBjdXJyID0gc3RhY2sucG9wKCkhO1xuICAgIGlmIChjdXJyID09PSBmcm9tTm9kZUlkKSByZXR1cm4gdHJ1ZTtcbiAgICBpZiAodmlzaXRlZC5oYXMoY3VycikpIGNvbnRpbnVlO1xuICAgIHZpc2l0ZWQuYWRkKGN1cnIpO1xuICAgIGNvbnN0IG5leHRzID0gYWRqLmdldChjdXJyKTtcbiAgICBpZiAobmV4dHMpIHtcbiAgICAgIGZvciAoY29uc3QgbiBvZiBuZXh0cykgc3RhY2sucHVzaChuKTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGZhbHNlO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdmFsaWRhdGVXaXJlQ29ubmVjdGlvbihcbiAgYTogUGluUmVmLFxuICBiOiBQaW5SZWYsXG4gIHdpcmVzOiBXaXJlW10sXG4pOiBXaXJlVmFsaWRhdGlvblJlc3VsdCB7XG4gIGlmIChwaW5zRXF1YWwoYSwgYikpIHtcbiAgICByZXR1cm4geyBvazogZmFsc2UsIHJlYXNvbjogJ3NlbGZfbG9vcCcsIG1lc3NhZ2U6ICdTQU1FIFBJTicgfTtcbiAgfVxuICBjb25zdCBhT3V0ID0gaXNPdXRwdXRQaW4oYSk7XG4gIGNvbnN0IGJPdXQgPSBpc091dHB1dFBpbihiKTtcblxuICBpZiAoYU91dCAmJiBiT3V0KSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIG9rOiBmYWxzZSxcbiAgICAgIHJlYXNvbjogJ3Nob3J0X2NpcmN1aXQnLFxuICAgICAgbWVzc2FnZTogJ1NIT1JUIENJUkNVSVQ6IE9VVCBcdTIxOTIgT1VUJyxcbiAgICB9O1xuICB9XG4gIGlmICghYU91dCAmJiAhYk91dCkge1xuICAgIHJldHVybiB7XG4gICAgICBvazogZmFsc2UsXG4gICAgICByZWFzb246ICdpbnB1dF90b19pbnB1dCcsXG4gICAgICBtZXNzYWdlOiAnTk8gRFJJVkVSOiBJTiBcdTIxOTIgSU4nLFxuICAgIH07XG4gIH1cblxuICBjb25zdCBmcm9tID0gYU91dCA/IGEgOiBiO1xuICBjb25zdCB0byA9IGFPdXQgPyBiIDogYTtcblxuICBpZiAoZnJvbS5raW5kID09PSAnZ2F0ZV9vdXQnICYmIHRvLmtpbmQgPT09ICdnYXRlX2luJykge1xuICAgIGlmIChmcm9tLm5vZGVJZCA9PT0gdG8ubm9kZUlkKSB7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBvazogZmFsc2UsXG4gICAgICAgIHJlYXNvbjogJ3NlbGZfbG9vcCcsXG4gICAgICAgIG1lc3NhZ2U6ICdTSE9SVCBDSVJDVUlUOiBTRUxGIExPT1AnLFxuICAgICAgfTtcbiAgICB9XG4gICAgaWYgKGNyZWF0ZXNDeWNsZShmcm9tLm5vZGVJZCwgdG8ubm9kZUlkLCB3aXJlcykpIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIG9rOiBmYWxzZSxcbiAgICAgICAgcmVhc29uOiAnZmVlZGJhY2tfbG9vcCcsXG4gICAgICAgIG1lc3NhZ2U6ICdTSE9SVCBDSVJDVUlUOiBGRUVEQkFDSyBMT09QJyxcbiAgICAgIH07XG4gICAgfVxuICB9XG5cbiAgLy8gRHVwbGljYXRlIGV4YWN0IHdpcmUgY2hlY2tcbiAgaWYgKHdpcmVzLnNvbWUoKHcpID0+IHBpbnNFcXVhbCh3LmZyb20sIGZyb20pICYmIHBpbnNFcXVhbCh3LnRvLCB0bykpKSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIG9rOiBmYWxzZSxcbiAgICAgIHJlYXNvbjogJ2R1cGxpY2F0ZScsXG4gICAgICBtZXNzYWdlOiAnQUxSRUFEWSBDT05ORUNURUQnLFxuICAgIH07XG4gIH1cblxuICByZXR1cm4ge1xuICAgIG9rOiB0cnVlLFxuICAgIG5vcm1hbGl6ZWRGcm9tOiBmcm9tLFxuICAgIG5vcm1hbGl6ZWRUbzogdG8sXG4gIH07XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQ2lyY3VpdFNuYXBzaG90IHtcbiAgLyoqIFNpZ25hbCB2YWx1ZSAoMCBvciAxKSBmb3IgZXZlcnkgZHJpdmVuIHBpbktleSAqL1xuICBwaW5WYWx1ZXM6IE1hcDxzdHJpbmcsIG51bWJlcj47XG4gIC8qKiBXaGV0aGVyIGEgcGluIGhhcyBhbiBhY3RpdmUgZHJpdmluZyBjb25uZWN0aW9uICovXG4gIGRyaXZlblBpbnM6IFNldDxzdHJpbmc+O1xuICAvKiogU2lnbmFsIHZhbHVlICgwIG9yIDEpIHBlciB3aXJlLmlkICovXG4gIHdpcmVWYWx1ZXM6IE1hcDxzdHJpbmcsIG51bWJlcj47XG4gIC8qKiBPdXRwdXQgbm9kZSB2YWx1ZXMgKDAgb3IgMSkgaW5kZXhlZCBieSBsZXZlbC5vdXRwdXRzIG9yZGVyICovXG4gIG91dHB1dFZhbHVlczogbnVtYmVyW107XG4gIC8qKiBXaGV0aGVyIGVhY2ggb3V0cHV0IG5vZGUgaXMgYWN0dWFsbHkgd2lyZWQgKi9cbiAgb3V0cHV0RHJpdmVuOiBib29sZWFuW107XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBldmFsdWF0ZUNpcmN1aXQoXG4gIGxldmVsOiBMZXZlbERlZixcbiAgaW5wdXRCaXRzOiBudW1iZXJbXSxcbiAgZ2F0ZXM6IFBsYWNlZEdhdGVbXSxcbiAgd2lyZXM6IFdpcmVbXSxcbik6IENpcmN1aXRTbmFwc2hvdCB7XG4gIGNvbnN0IHBpblZhbHVlcyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gIGNvbnN0IGRyaXZlblBpbnMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3Qgd2lyZVZhbHVlcyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgLy8gU2VlZCBib2FyZCBpbnB1dHNcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBsZXZlbC5pbnB1dHMubGVuZ3RoOyBpKyspIHtcbiAgICBjb25zdCB2YWwgPSBpbnB1dEJpdHNbaV0gPyAxIDogMDtcbiAgICBjb25zdCBrZXkgPSBwaW5LZXkoeyBraW5kOiAnYm9hcmRfaW4nLCBub2RlSWQ6IFN0cmluZyhpKSwgcGluSW5kZXg6IDAgfSk7XG4gICAgcGluVmFsdWVzLnNldChrZXksIHZhbCk7XG4gICAgZHJpdmVuUGlucy5hZGQoa2V5KTtcbiAgfVxuXG4gIC8vIE1hcCBpbmNvbWluZyB3aXJlIHBlciBpbnB1dCBwaW5cbiAgY29uc3QgaW5jb21pbmdXaXJlID0gbmV3IE1hcDxzdHJpbmcsIFdpcmU+KCk7XG4gIGZvciAoY29uc3QgdyBvZiB3aXJlcykge1xuICAgIGluY29taW5nV2lyZS5zZXQocGluS2V5KHcudG8pLCB3KTtcbiAgfVxuXG4gIC8vIFRvcG9sb2dpY2FsIC8gaXRlcmF0aXZlIHJlbGF4YXRpb24gKERBRyBpcyBhY3ljbGljLCBhdCBtb3N0IGdhdGVzLmxlbmd0aCArIDIgcGFzc2VzKVxuICBjb25zdCBtYXhQYXNzZXMgPSBNYXRoLm1heCgyLCBnYXRlcy5sZW5ndGggKyAyKTtcbiAgZm9yIChsZXQgcGFzcyA9IDA7IHBhc3MgPCBtYXhQYXNzZXM7IHBhc3MrKykge1xuICAgIGxldCBjaGFuZ2VkID0gZmFsc2U7XG5cbiAgICAvLyBQcm9wYWdhdGUgYWxvbmcgd2lyZXNcbiAgICBmb3IgKGNvbnN0IHcgb2Ygd2lyZXMpIHtcbiAgICAgIGNvbnN0IGZyb21LZXkgPSBwaW5LZXkody5mcm9tKTtcbiAgICAgIGNvbnN0IHRvS2V5ID0gcGluS2V5KHcudG8pO1xuICAgICAgaWYgKGRyaXZlblBpbnMuaGFzKGZyb21LZXkpKSB7XG4gICAgICAgIGNvbnN0IHZhbCA9IHBpblZhbHVlcy5nZXQoZnJvbUtleSkgPz8gMDtcbiAgICAgICAgaWYgKHBpblZhbHVlcy5nZXQodG9LZXkpICE9PSB2YWwgfHwgIWRyaXZlblBpbnMuaGFzKHRvS2V5KSkge1xuICAgICAgICAgIHBpblZhbHVlcy5zZXQodG9LZXksIHZhbCk7XG4gICAgICAgICAgZHJpdmVuUGlucy5hZGQodG9LZXkpO1xuICAgICAgICAgIGNoYW5nZWQgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICAgIHdpcmVWYWx1ZXMuc2V0KHcuaWQsIHZhbCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB3aXJlVmFsdWVzLnNldCh3LmlkLCAwKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBFdmFsdWF0ZSBnYXRlc1xuICAgIGZvciAoY29uc3QgZyBvZiBnYXRlcykge1xuICAgICAgY29uc3QgY291bnQgPSBnYXRlSW5wdXRDb3VudChnLnR5cGUpO1xuICAgICAgY29uc3QgaW5WYWxzOiBudW1iZXJbXSA9IFtdO1xuICAgICAgbGV0IGFueURyaXZlbiA9IGZhbHNlO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGsgPSBwaW5LZXkoeyBraW5kOiAnZ2F0ZV9pbicsIG5vZGVJZDogZy5pZCwgcGluSW5kZXg6IGkgfSk7XG4gICAgICAgIGlmIChkcml2ZW5QaW5zLmhhcyhrKSkge1xuICAgICAgICAgIGFueURyaXZlbiA9IHRydWU7XG4gICAgICAgICAgaW5WYWxzLnB1c2gocGluVmFsdWVzLmdldChrKSA/PyAwKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBpblZhbHMucHVzaCgwKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgY29uc3Qgb3V0S2V5ID0gcGluS2V5KHsga2luZDogJ2dhdGVfb3V0Jywgbm9kZUlkOiBnLmlkLCBwaW5JbmRleDogMCB9KTtcbiAgICAgIGNvbnN0IG91dFZhbCA9IGV2YWx1YXRlR2F0ZShnLnR5cGUsIGluVmFscyk7XG4gICAgICAvLyBHYXRlIG91dHB1dCBpcyBhbHdheXMgbG9naWNhbGx5IGRyaXZlbiB3aGVuIHBsYWNlZCAod2l0aCBmbG9hdGluZyBpbnB1dHMgdHJlYXRlZCBhcyAwKVxuICAgICAgaWYgKHBpblZhbHVlcy5nZXQob3V0S2V5KSAhPT0gb3V0VmFsIHx8ICFkcml2ZW5QaW5zLmhhcyhvdXRLZXkpKSB7XG4gICAgICAgIHBpblZhbHVlcy5zZXQob3V0S2V5LCBvdXRWYWwpO1xuICAgICAgICBkcml2ZW5QaW5zLmFkZChvdXRLZXkpO1xuICAgICAgICBjaGFuZ2VkID0gdHJ1ZTtcbiAgICAgIH1cbiAgICAgIHZvaWQgYW55RHJpdmVuO1xuICAgIH1cblxuICAgIGlmICghY2hhbmdlZCkgYnJlYWs7XG4gIH1cblxuICBjb25zdCBvdXRwdXRWYWx1ZXM6IG51bWJlcltdID0gW107XG4gIGNvbnN0IG91dHB1dERyaXZlbjogYm9vbGVhbltdID0gW107XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgbGV2ZWwub3V0cHV0cy5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IGtleSA9IHBpbktleSh7IGtpbmQ6ICdib2FyZF9vdXQnLCBub2RlSWQ6IFN0cmluZyhpKSwgcGluSW5kZXg6IDAgfSk7XG4gICAgY29uc3QgaXNXaXJlZCA9IGluY29taW5nV2lyZS5oYXMoa2V5KSAmJiBkcml2ZW5QaW5zLmhhcyhrZXkpO1xuICAgIG91dHB1dERyaXZlbi5wdXNoKGlzV2lyZWQpO1xuICAgIG91dHB1dFZhbHVlcy5wdXNoKGlzV2lyZWQgPyAocGluVmFsdWVzLmdldChrZXkpID8/IDApIDogMCk7XG4gIH1cblxuICByZXR1cm4geyBwaW5WYWx1ZXMsIGRyaXZlblBpbnMsIHdpcmVWYWx1ZXMsIG91dHB1dFZhbHVlcywgb3V0cHV0RHJpdmVuIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZW5lcmF0ZUlucHV0Q29tYmluYXRpb25zKG51bUlucHV0czogbnVtYmVyKTogbnVtYmVyW11bXSB7XG4gIGNvbnN0IHRvdGFsID0gMSA8PCBudW1JbnB1dHM7XG4gIGNvbnN0IHJvd3M6IG51bWJlcltdW10gPSBbXTtcbiAgZm9yIChsZXQgbWFzayA9IDA7IG1hc2sgPCB0b3RhbDsgbWFzaysrKSB7XG4gICAgY29uc3QgYml0czogbnVtYmVyW10gPSBbXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IG51bUlucHV0czsgaSsrKSB7XG4gICAgICBiaXRzLnB1c2goKG1hc2sgPj4gKG51bUlucHV0cyAtIDEgLSBpKSkgJiAxKTtcbiAgICB9XG4gICAgcm93cy5wdXNoKGJpdHMpO1xuICB9XG4gIHJldHVybiByb3dzO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZXZhbHVhdGVUcnV0aFRhYmxlKFxuICBsZXZlbDogTGV2ZWxEZWYsXG4gIGdhdGVzOiBQbGFjZWRHYXRlW10sXG4gIHdpcmVzOiBXaXJlW10sXG4pOiBUcnV0aFJvd1Jlc3VsdFtdIHtcbiAgY29uc3QgY29tYm9zID0gZ2VuZXJhdGVJbnB1dENvbWJpbmF0aW9ucyhsZXZlbC5pbnB1dHMubGVuZ3RoKTtcbiAgcmV0dXJuIGNvbWJvcy5tYXAoKGlucHV0cykgPT4ge1xuICAgIGNvbnN0IGV4cGVjdGVkID0gbGV2ZWwuZXZhbHVhdGVFeHBlY3RlZChpbnB1dHMpO1xuICAgIGNvbnN0IHNuYXAgPSBldmFsdWF0ZUNpcmN1aXQobGV2ZWwsIGlucHV0cywgZ2F0ZXMsIHdpcmVzKTtcbiAgICBjb25zdCBhbGxEcml2ZW4gPSBzbmFwLm91dHB1dERyaXZlbi5ldmVyeShCb29sZWFuKTtcbiAgICBjb25zdCBwYXNzZWQgPVxuICAgICAgYWxsRHJpdmVuICYmXG4gICAgICBleHBlY3RlZC5sZW5ndGggPT09IHNuYXAub3V0cHV0VmFsdWVzLmxlbmd0aCAmJlxuICAgICAgZXhwZWN0ZWQuZXZlcnkoKHYsIGlkeCkgPT4gdiA9PT0gc25hcC5vdXRwdXRWYWx1ZXNbaWR4XSk7XG4gICAgcmV0dXJuIHtcbiAgICAgIGlucHV0cyxcbiAgICAgIGV4cGVjdGVkLFxuICAgICAgYWN0dWFsOiBzbmFwLm91dHB1dFZhbHVlcyxcbiAgICAgIHBhc3NlZCxcbiAgICB9O1xuICB9KTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBQb2ludDJEIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG59XG5cbi8qKlxuICogQ29tcHV0ZXMgYSBjbGVhbiBvcnRob2dvbmFsIFBDQiB0cmFjZSB3aXRoIDQ1LWRlZ3JlZSBjaGFtZmVyZWQgY29ybmVyc1xuICogYmV0d2VlbiB0d28gcGluIGNvb3JkaW5hdGVzLCB3aXRoIGEgc2xpZ2h0IGxhbmUgb2Zmc2V0IHBlciB3aXJlIGluZGV4IHRvIHJlZHVjZSBvdmVybGFwLlxuICovXG5leHBvcnQgZnVuY3Rpb24gY29tcHV0ZVBjYlRyYWNlKFxuICBzdGFydDogUG9pbnQyRCxcbiAgZW5kOiBQb2ludDJELFxuICBsYW5lT2Zmc2V0ID0gMCxcbik6IFBvaW50MkRbXSB7XG4gIGNvbnN0IGR4ID0gZW5kLnggLSBzdGFydC54O1xuICBjb25zdCBkeSA9IGVuZC55IC0gc3RhcnQueTtcblxuICAvLyBBbG1vc3Qgc3RyYWlnaHQgaG9yaXpvbnRhbCBsaW5lXG4gIGlmIChNYXRoLmFicyhkeSkgPCA0ICYmIGR4ID4gMCkge1xuICAgIHJldHVybiBbc3RhcnQsIGVuZF07XG4gIH1cblxuICBjb25zdCBzdHViID0gMTg7XG4gIGNvbnN0IGNoYW1mZXIgPSBNYXRoLm1pbigxMiwgTWF0aC5hYnMoZHkpICogMC4zNSk7XG5cbiAgaWYgKGR4ID49IHN0dWIgKiAyICsgOCkge1xuICAgIC8vIEZvcndhcmQgTWFuaGF0dGFuIHJvdXRlIHdpdGggNDUtZGVnIGNoYW1mZXJzXG4gICAgY29uc3QgbWlkWCA9IHN0YXJ0LnggKyBkeCAqIDAuNSArIGxhbmVPZmZzZXQ7XG4gICAgY29uc3QgY2xhbXBlZE1pZFggPSBNYXRoLm1heChzdGFydC54ICsgc3R1YiwgTWF0aC5taW4oZW5kLnggLSBzdHViLCBtaWRYKSk7XG4gICAgY29uc3QgZGlyWSA9IGR5ID49IDAgPyAxIDogLTE7XG4gICAgY29uc3QgYyA9IE1hdGgubWluKGNoYW1mZXIsIE1hdGguYWJzKGNsYW1wZWRNaWRYIC0gc3RhcnQueCkgKiAwLjQsIE1hdGguYWJzKGVuZC54IC0gY2xhbXBlZE1pZFgpICogMC40KTtcbiAgICBpZiAoYyA8IDMpIHtcbiAgICAgIHJldHVybiBbXG4gICAgICAgIHN0YXJ0LFxuICAgICAgICB7IHg6IGNsYW1wZWRNaWRYLCB5OiBzdGFydC55IH0sXG4gICAgICAgIHsgeDogY2xhbXBlZE1pZFgsIHk6IGVuZC55IH0sXG4gICAgICAgIGVuZCxcbiAgICAgIF07XG4gICAgfVxuICAgIHJldHVybiBbXG4gICAgICBzdGFydCxcbiAgICAgIHsgeDogY2xhbXBlZE1pZFggLSBjLCB5OiBzdGFydC55IH0sXG4gICAgICB7IHg6IGNsYW1wZWRNaWRYLCB5OiBzdGFydC55ICsgZGlyWSAqIGMgfSxcbiAgICAgIHsgeDogY2xhbXBlZE1pZFgsIHk6IGVuZC55IC0gZGlyWSAqIGMgfSxcbiAgICAgIHsgeDogY2xhbXBlZE1pZFggKyBjLCB5OiBlbmQueSB9LFxuICAgICAgZW5kLFxuICAgIF07XG4gIH0gZWxzZSB7XG4gICAgLy8gV3JhcC1hcm91bmQgcm91dGUgd2hlbiB0YXJnZXQgaXMgdG8gdGhlIGxlZnQgb3IgdmVyeSBjbG9zZSBob3Jpem9udGFsbHlcbiAgICBjb25zdCByb3V0ZVkgPVxuICAgICAgTWF0aC5hYnMoZHkpID4gMzZcbiAgICAgICAgPyAoc3RhcnQueSArIGVuZC55KSAqIDAuNSArIGxhbmVPZmZzZXRcbiAgICAgICAgOiBzdGFydC55ICsgKGR5ID49IDAgPyA0NCA6IC00NCkgKyBsYW5lT2Zmc2V0O1xuICAgIGNvbnN0IHgxID0gc3RhcnQueCArIHN0dWI7XG4gICAgY29uc3QgeDIgPSBlbmQueCAtIHN0dWI7XG4gICAgcmV0dXJuIFtcbiAgICAgIHN0YXJ0LFxuICAgICAgeyB4OiB4MSwgeTogc3RhcnQueSB9LFxuICAgICAgeyB4OiB4MSwgeTogcm91dGVZIH0sXG4gICAgICB7IHg6IHgyLCB5OiByb3V0ZVkgfSxcbiAgICAgIHsgeDogeDIsIHk6IGVuZC55IH0sXG4gICAgICBlbmQsXG4gICAgXTtcbiAgfVxufVxuXG5leHBvcnQgZnVuY3Rpb24gdHJhY2VQaXhlbExlbmd0aChwdHM6IFBvaW50MkRbXSk6IG51bWJlciB7XG4gIGxldCBsZW4gPSAwO1xuICBmb3IgKGxldCBpID0gMTsgaSA8IHB0cy5sZW5ndGg7IGkrKykge1xuICAgIGxlbiArPSBNYXRoLmh5cG90KHB0c1tpXS54IC0gcHRzW2kgLSAxXS54LCBwdHNbaV0ueSAtIHB0c1tpIC0gMV0ueSk7XG4gIH1cbiAgcmV0dXJuIGxlbjtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGRpc3RhbmNlVG9Qb2x5bGluZShwOiBQb2ludDJELCBwdHM6IFBvaW50MkRbXSk6IG51bWJlciB7XG4gIGxldCBiZXN0ID0gSW5maW5pdHk7XG4gIGZvciAobGV0IGkgPSAxOyBpIDwgcHRzLmxlbmd0aDsgaSsrKSB7XG4gICAgY29uc3QgYSA9IHB0c1tpIC0gMV07XG4gICAgY29uc3QgYiA9IHB0c1tpXTtcbiAgICBjb25zdCB2eCA9IGIueCAtIGEueDtcbiAgICBjb25zdCB2eSA9IGIueSAtIGEueTtcbiAgICBjb25zdCBsMiA9IHZ4ICogdnggKyB2eSAqIHZ5O1xuICAgIGxldCB0ID0gMDtcbiAgICBpZiAobDIgPiAwKSB7XG4gICAgICB0ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgKChwLnggLSBhLngpICogdnggKyAocC55IC0gYS55KSAqIHZ5KSAvIGwyKSk7XG4gICAgfVxuICAgIGNvbnN0IHB4ID0gYS54ICsgdCAqIHZ4O1xuICAgIGNvbnN0IHB5ID0gYS55ICsgdCAqIHZ5O1xuICAgIGNvbnN0IGQgPSBNYXRoLmh5cG90KHAueCAtIHB4LCBwLnkgLSBweSk7XG4gICAgaWYgKGQgPCBiZXN0KSBiZXN0ID0gZDtcbiAgfVxuICByZXR1cm4gYmVzdDtcbn1cbiIsICJpbXBvcnQge1xuICBjb21wdXRlUGNiVHJhY2UsXG4gIGRpc3RhbmNlVG9Qb2x5bGluZSxcbiAgZ2F0ZUlucHV0Q291bnQsXG4gIHBpbktleSxcbiAgcGluc0VxdWFsLFxuICB0cmFjZVBpeGVsTGVuZ3RoLFxuICB0eXBlIENpcmN1aXRTbmFwc2hvdCxcbiAgdHlwZSBQb2ludDJELFxufSBmcm9tICcuL2NpcmN1aXQnO1xuaW1wb3J0IHR5cGUge1xuICBGbG9hdGluZ1RvYXN0LFxuICBHYXRlVHlwZSxcbiAgTGV2ZWxEZWYsXG4gIFBpblJlZixcbiAgUGxhY2VkR2F0ZSxcbiAgU3BhcmtQYXJ0aWNsZSxcbiAgVG9vbE1vZGUsXG4gIFdpcmUsXG59IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEJvYXJkTGF5b3V0IHtcbiAgd2lkdGg6IG51bWJlcjtcbiAgaGVpZ2h0OiBudW1iZXI7XG4gIGdyaWRYOiBudW1iZXI7XG4gIGdyaWRZOiBudW1iZXI7XG4gIGdyaWRXOiBudW1iZXI7XG4gIGdyaWRIOiBudW1iZXI7XG4gIGNlbGxXOiBudW1iZXI7XG4gIGNlbGxIOiBudW1iZXI7XG4gIGNoaXBXOiBudW1iZXI7XG4gIGNoaXBIOiBudW1iZXI7XG4gIGxlZnRSYWlsWDogbnVtYmVyO1xuICByaWdodFJhaWxYOiBudW1iZXI7XG4gIHJhaWxXOiBudW1iZXI7XG4gIHBpblJhZGl1czogbnVtYmVyO1xuICBwaW5IaXRSYWRpdXM6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSZW5kZXJTdGF0ZSB7XG4gIGxldmVsOiBMZXZlbERlZjtcbiAgZ2F0ZXM6IFBsYWNlZEdhdGVbXTtcbiAgd2lyZXM6IFdpcmVbXTtcbiAgaW5wdXRCaXRzOiBudW1iZXJbXTtcbiAgc25hcHNob3Q6IENpcmN1aXRTbmFwc2hvdDtcbiAgdGltZVNlYzogbnVtYmVyO1xuICB0b29sTW9kZTogVG9vbE1vZGU7XG4gIHNlbGVjdGVkR2F0ZUlkOiBzdHJpbmcgfCBudWxsO1xuICBob3ZlcmVkR2F0ZUlkOiBzdHJpbmcgfCBudWxsO1xuICBob3ZlcmVkV2lyZUlkOiBzdHJpbmcgfCBudWxsO1xuICBob3ZlcmVkUGluOiBQaW5SZWYgfCBudWxsO1xuICBob3ZlcmVkQ2VsbDogeyBjb2w6IG51bWJlcjsgcm93OiBudW1iZXIgfSB8IG51bGw7XG4gIGFjdGl2ZVdpcmVTdGFydDogUGluUmVmIHwgbnVsbDtcbiAgcG9pbnRlclBvczogUG9pbnQyRCB8IG51bGw7XG4gIHdpcmVQcmV2aWV3VmFsaWQ6IGJvb2xlYW4gfCBudWxsO1xuICBkcmFnZ2luZ0dhdGU6IHtcbiAgICBnYXRlSWQ6IHN0cmluZyB8IG51bGw7XG4gICAgdHlwZTogR2F0ZVR5cGU7XG4gICAgeDogbnVtYmVyO1xuICAgIHk6IG51bWJlcjtcbiAgICBzbmFwQ2VsbDogeyBjb2w6IG51bWJlcjsgcm93OiBudW1iZXIgfSB8IG51bGw7XG4gICAgY2FuRHJvcDogYm9vbGVhbjtcbiAgfSB8IG51bGw7XG4gIHNwYXJrczogU3BhcmtQYXJ0aWNsZVtdO1xuICB0b2FzdHM6IEZsb2F0aW5nVG9hc3RbXTtcbiAgdmVyaWZ5UHVsc2VQcm9ncmVzczogbnVtYmVyOyAvLyAwLi4xIHdoZW4gdmVyaWZ5aW5nXG4gIHZlcmlmeWluZzogYm9vbGVhbjtcbiAgdGl0bGVEZW1vTW9kZTogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGNsYXNzIEJvYXJkUmVuZGVyZXIge1xuICBwcml2YXRlIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gIHByaXZhdGUgcGNiUGF0dGVybjogQ2FudmFzUGF0dGVybiB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHBjYkltYWdlOiBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGF5b3V0OiBCb2FyZExheW91dDtcbiAgcHJpdmF0ZSBkcHIgPSAxO1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCcyRCBjb250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgdGhpcy5jdHggPSBjdHg7XG4gICAgdGhpcy5sYXlvdXQgPSB0aGlzLmNvbXB1dGVMYXlvdXQoODAwLCA1MDAsIDYsIDQpO1xuICAgIHRoaXMubG9hZFBjYlRleHR1cmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9hZFBjYlRleHR1cmUoKTogdm9pZCB7XG4gICAgY29uc3QgaW1nID0gbmV3IEltYWdlKCk7XG4gICAgaW1nLnNyYyA9ICdhc3NldHMvcGNiX2JnLnBuZyc7XG4gICAgaW1nLm9ubG9hZCA9ICgpID0+IHtcbiAgICAgIHRoaXMucGNiSW1hZ2UgPSBpbWc7XG4gICAgICAvLyBDcmVhdGUgYSBzY2FsZWQtZG93biBvZmZzY3JlZW4gdGlsZSBzbyB0aGUgUENCIG1pY3JvLXRyYWNlcyBsb29rIGNyaXNwIGFuZCBmaW5lXG4gICAgICBjb25zdCB0aWxlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gICAgICB0aWxlLndpZHRoID0gMjU2O1xuICAgICAgdGlsZS5oZWlnaHQgPSAyNTY7XG4gICAgICBjb25zdCB0Y3R4ID0gdGlsZS5nZXRDb250ZXh0KCcyZCcpO1xuICAgICAgaWYgKHRjdHgpIHtcbiAgICAgICAgdGN0eC5kcmF3SW1hZ2UoaW1nLCAwLCAwLCAyNTYsIDI1Nik7XG4gICAgICAgIHRoaXMucGNiUGF0dGVybiA9IHRoaXMuY3R4LmNyZWF0ZVBhdHRlcm4odGlsZSwgJ3JlcGVhdCcpO1xuICAgICAgfVxuICAgIH07XG4gIH1cblxuICByZXNpemUoY3NzV2lkdGg6IG51bWJlciwgY3NzSGVpZ2h0OiBudW1iZXIsIGxldmVsOiBMZXZlbERlZik6IEJvYXJkTGF5b3V0IHtcbiAgICBjb25zdCB3ID0gTWF0aC5tYXgoMzAwLCBNYXRoLmZsb29yKGNzc1dpZHRoKSk7XG4gICAgY29uc3QgaCA9IE1hdGgubWF4KDIwMCwgTWF0aC5mbG9vcihjc3NIZWlnaHQpKTtcbiAgICB0aGlzLmRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5mbG9vcih3ICogdGhpcy5kcHIpO1xuICAgIHRoaXMuY2FudmFzLmhlaWdodCA9IE1hdGguZmxvb3IoaCAqIHRoaXMuZHByKTtcbiAgICB0aGlzLmxheW91dCA9IHRoaXMuY29tcHV0ZUxheW91dCh3LCBoLCBsZXZlbC5ncmlkQ29scywgbGV2ZWwuZ3JpZFJvd3MpO1xuICAgIHJldHVybiB0aGlzLmxheW91dDtcbiAgfVxuXG4gIGdldExheW91dCgpOiBCb2FyZExheW91dCB7XG4gICAgcmV0dXJuIHRoaXMubGF5b3V0O1xuICB9XG5cbiAgcHJpdmF0ZSBjb21wdXRlTGF5b3V0KFxuICAgIHdpZHRoOiBudW1iZXIsXG4gICAgaGVpZ2h0OiBudW1iZXIsXG4gICAgY29sczogbnVtYmVyLFxuICAgIHJvd3M6IG51bWJlcixcbiAgKTogQm9hcmRMYXlvdXQge1xuICAgIGNvbnN0IGNvbXBhY3QgPSB3aWR0aCA8IDY0MCB8fCBoZWlnaHQgPCAzNjA7XG4gICAgY29uc3QgcGFkWCA9IGNvbXBhY3QgPyAxMCA6IDIwO1xuICAgIGNvbnN0IHBhZFkgPSBjb21wYWN0ID8gMTQgOiAyMjtcbiAgICBjb25zdCByYWlsVyA9IGNvbXBhY3QgPyBNYXRoLm1heCg3NiwgTWF0aC5taW4oOTYsIHdpZHRoICogMC4xNykpIDogTWF0aC5tYXgoMTA2LCBNYXRoLm1pbigxMzIsIHdpZHRoICogMC4xNikpO1xuICAgIGNvbnN0IHJhaWxHYXAgPSBjb21wYWN0ID8gMTQgOiAyNjtcblxuICAgIGNvbnN0IGF2YWlsVyA9IE1hdGgubWF4KDE4MCwgd2lkdGggLSBwYWRYICogMiAtIHJhaWxXICogMiAtIHJhaWxHYXAgKiAyKTtcbiAgICBjb25zdCBhdmFpbEggPSBNYXRoLm1heCgxNjAsIGhlaWdodCAtIHBhZFkgKiAyKTtcblxuICAgIGNvbnN0IGNlbGxXID0gYXZhaWxXIC8gY29scztcbiAgICBjb25zdCBjZWxsSCA9IGF2YWlsSCAvIHJvd3M7XG5cbiAgICBjb25zdCBncmlkVyA9IGNlbGxXICogY29scztcbiAgICBjb25zdCBncmlkSCA9IGNlbGxIICogcm93cztcbiAgICBjb25zdCBncmlkWCA9IHBhZFggKyByYWlsVyArIHJhaWxHYXA7XG4gICAgY29uc3QgZ3JpZFkgPSAoaGVpZ2h0IC0gZ3JpZEgpICogMC41O1xuXG4gICAgY29uc3QgY2hpcFcgPSBNYXRoLm1heCg1MiwgTWF0aC5taW4oY2VsbFcgKiAwLjcyLCA5MikpO1xuICAgIGNvbnN0IGNoaXBIID0gTWF0aC5tYXgoNDIsIE1hdGgubWluKGNlbGxIICogMC43MiwgNjgpKTtcblxuICAgIHJldHVybiB7XG4gICAgICB3aWR0aCxcbiAgICAgIGhlaWdodCxcbiAgICAgIGdyaWRYLFxuICAgICAgZ3JpZFksXG4gICAgICBncmlkVyxcbiAgICAgIGdyaWRILFxuICAgICAgY2VsbFcsXG4gICAgICBjZWxsSCxcbiAgICAgIGNoaXBXLFxuICAgICAgY2hpcEgsXG4gICAgICBsZWZ0UmFpbFg6IHBhZFgsXG4gICAgICByaWdodFJhaWxYOiBncmlkWCArIGdyaWRXICsgcmFpbEdhcCxcbiAgICAgIHJhaWxXLFxuICAgICAgcGluUmFkaXVzOiBjb21wYWN0ID8gNS41IDogNi41LFxuICAgICAgcGluSGl0UmFkaXVzOiBjb21wYWN0ID8gMjAgOiAxOCxcbiAgICB9O1xuICB9XG5cbiAgZ2V0Q2VsbENlbnRlcihjb2w6IG51bWJlciwgcm93OiBudW1iZXIpOiBQb2ludDJEIHtcbiAgICBjb25zdCBsID0gdGhpcy5sYXlvdXQ7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IGwuZ3JpZFggKyAoY29sICsgMC41KSAqIGwuY2VsbFcsXG4gICAgICB5OiBsLmdyaWRZICsgKHJvdyArIDAuNSkgKiBsLmNlbGxILFxuICAgIH07XG4gIH1cblxuICBwb2ludFRvQ2VsbChwOiBQb2ludDJELCBsZXZlbDogTGV2ZWxEZWYpOiB7IGNvbDogbnVtYmVyOyByb3c6IG51bWJlciB9IHwgbnVsbCB7XG4gICAgY29uc3QgbCA9IHRoaXMubGF5b3V0O1xuICAgIGNvbnN0IGNvbCA9IE1hdGguZmxvb3IoKHAueCAtIGwuZ3JpZFgpIC8gbC5jZWxsVyk7XG4gICAgY29uc3Qgcm93ID0gTWF0aC5mbG9vcigocC55IC0gbC5ncmlkWSkgLyBsLmNlbGxIKTtcbiAgICBpZiAoY29sIDwgMCB8fCBjb2wgPj0gbGV2ZWwuZ3JpZENvbHMgfHwgcm93IDwgMCB8fCByb3cgPj0gbGV2ZWwuZ3JpZFJvd3MpIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgICByZXR1cm4geyBjb2wsIHJvdyB9O1xuICB9XG5cbiAgZ2V0Qm9hcmRJbnB1dFJlY3QoaW5kZXg6IG51bWJlciwgdG90YWw6IG51bWJlcik6IHsgeDogbnVtYmVyOyB5OiBudW1iZXI7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0ge1xuICAgIGNvbnN0IGwgPSB0aGlzLmxheW91dDtcbiAgICBjb25zdCBoID0gTWF0aC5taW4oNjQsIE1hdGgubWF4KDQ0LCAobC5ncmlkSCAvIE1hdGgubWF4KHRvdGFsLCAxKSkgKiAwLjYyKSk7XG4gICAgY29uc3Qgc3BhY2luZyA9IGwuZ3JpZEggLyAodG90YWwgKyAxKTtcbiAgICBjb25zdCBjeSA9IGwuZ3JpZFkgKyBzcGFjaW5nICogKGluZGV4ICsgMSk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IGwubGVmdFJhaWxYLFxuICAgICAgeTogY3kgLSBoICogMC41LFxuICAgICAgdzogbC5yYWlsVyAtIDgsXG4gICAgICBoLFxuICAgIH07XG4gIH1cblxuICBnZXRCb2FyZE91dHB1dFJlY3QoaW5kZXg6IG51bWJlciwgdG90YWw6IG51bWJlcik6IHsgeDogbnVtYmVyOyB5OiBudW1iZXI7IHc6IG51bWJlcjsgaDogbnVtYmVyIH0ge1xuICAgIGNvbnN0IGwgPSB0aGlzLmxheW91dDtcbiAgICBjb25zdCBoID0gTWF0aC5taW4oNzIsIE1hdGgubWF4KDQ4LCAobC5ncmlkSCAvIE1hdGgubWF4KHRvdGFsLCAxKSkgKiAwLjY2KSk7XG4gICAgY29uc3Qgc3BhY2luZyA9IGwuZ3JpZEggLyAodG90YWwgKyAxKTtcbiAgICBjb25zdCBjeSA9IGwuZ3JpZFkgKyBzcGFjaW5nICogKGluZGV4ICsgMSk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IGwucmlnaHRSYWlsWCArIDgsXG4gICAgICB5OiBjeSAtIGggKiAwLjUsXG4gICAgICB3OiBsLnJhaWxXIC0gOCxcbiAgICAgIGgsXG4gICAgfTtcbiAgfVxuXG4gIGdldFBpblBvc2l0aW9uKHBpbjogUGluUmVmLCBsZXZlbDogTGV2ZWxEZWYsIGdhdGVzOiBQbGFjZWRHYXRlW10pOiBQb2ludDJEIHwgbnVsbCB7XG4gICAgY29uc3QgbCA9IHRoaXMubGF5b3V0O1xuICAgIGlmIChwaW4ua2luZCA9PT0gJ2JvYXJkX2luJykge1xuICAgICAgY29uc3QgaWR4ID0gTnVtYmVyKHBpbi5ub2RlSWQpO1xuICAgICAgaWYgKGlkeCA8IDAgfHwgaWR4ID49IGxldmVsLmlucHV0cy5sZW5ndGgpIHJldHVybiBudWxsO1xuICAgICAgY29uc3QgciA9IHRoaXMuZ2V0Qm9hcmRJbnB1dFJlY3QoaWR4LCBsZXZlbC5pbnB1dHMubGVuZ3RoKTtcbiAgICAgIHJldHVybiB7IHg6IHIueCArIHIudyArIDcsIHk6IHIueSArIHIuaCAqIDAuNSB9O1xuICAgIH1cbiAgICBpZiAocGluLmtpbmQgPT09ICdib2FyZF9vdXQnKSB7XG4gICAgICBjb25zdCBpZHggPSBOdW1iZXIocGluLm5vZGVJZCk7XG4gICAgICBpZiAoaWR4IDwgMCB8fCBpZHggPj0gbGV2ZWwub3V0cHV0cy5sZW5ndGgpIHJldHVybiBudWxsO1xuICAgICAgY29uc3QgciA9IHRoaXMuZ2V0Qm9hcmRPdXRwdXRSZWN0KGlkeCwgbGV2ZWwub3V0cHV0cy5sZW5ndGgpO1xuICAgICAgcmV0dXJuIHsgeDogci54IC0gNywgeTogci55ICsgci5oICogMC41IH07XG4gICAgfVxuICAgIGNvbnN0IGdhdGUgPSBnYXRlcy5maW5kKChnKSA9PiBnLmlkID09PSBwaW4ubm9kZUlkKTtcbiAgICBpZiAoIWdhdGUpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGMgPSB0aGlzLmdldENlbGxDZW50ZXIoZ2F0ZS5jb2wsIGdhdGUucm93KTtcbiAgICBjb25zdCBoYWxmVyA9IGwuY2hpcFcgKiAwLjU7XG4gICAgY29uc3QgaGFsZkggPSBsLmNoaXBIICogMC41O1xuICAgIGlmIChwaW4ua2luZCA9PT0gJ2dhdGVfb3V0Jykge1xuICAgICAgcmV0dXJuIHsgeDogYy54ICsgaGFsZlcgKyA4LCB5OiBjLnkgfTtcbiAgICB9XG4gICAgY29uc3QgY291bnQgPSBnYXRlSW5wdXRDb3VudChnYXRlLnR5cGUpO1xuICAgIGlmIChjb3VudCA9PT0gMSkge1xuICAgICAgcmV0dXJuIHsgeDogYy54IC0gaGFsZlcgLSA4LCB5OiBjLnkgfTtcbiAgICB9XG4gICAgY29uc3Qgb2Zmc2V0ID0gcGluLnBpbkluZGV4ID09PSAwID8gLWhhbGZIICogMC40NCA6IGhhbGZIICogMC40NDtcbiAgICByZXR1cm4geyB4OiBjLnggLSBoYWxmVyAtIDgsIHk6IGMueSArIG9mZnNldCB9O1xuICB9XG5cbiAgZ2V0QWxsUGlucyhsZXZlbDogTGV2ZWxEZWYsIGdhdGVzOiBQbGFjZWRHYXRlW10pOiBBcnJheTx7IHBpbjogUGluUmVmOyBwb3M6IFBvaW50MkQgfT4ge1xuICAgIGNvbnN0IGxpc3Q6IEFycmF5PHsgcGluOiBQaW5SZWY7IHBvczogUG9pbnQyRCB9PiA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbGV2ZWwuaW5wdXRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBwaW46IFBpblJlZiA9IHsga2luZDogJ2JvYXJkX2luJywgbm9kZUlkOiBTdHJpbmcoaSksIHBpbkluZGV4OiAwIH07XG4gICAgICBjb25zdCBwb3MgPSB0aGlzLmdldFBpblBvc2l0aW9uKHBpbiwgbGV2ZWwsIGdhdGVzKTtcbiAgICAgIGlmIChwb3MpIGxpc3QucHVzaCh7IHBpbiwgcG9zIH0pO1xuICAgIH1cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxldmVsLm91dHB1dHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IHBpbjogUGluUmVmID0geyBraW5kOiAnYm9hcmRfb3V0Jywgbm9kZUlkOiBTdHJpbmcoaSksIHBpbkluZGV4OiAwIH07XG4gICAgICBjb25zdCBwb3MgPSB0aGlzLmdldFBpblBvc2l0aW9uKHBpbiwgbGV2ZWwsIGdhdGVzKTtcbiAgICAgIGlmIChwb3MpIGxpc3QucHVzaCh7IHBpbiwgcG9zIH0pO1xuICAgIH1cbiAgICBmb3IgKGNvbnN0IGcgb2YgZ2F0ZXMpIHtcbiAgICAgIGNvbnN0IG91dFBpbjogUGluUmVmID0geyBraW5kOiAnZ2F0ZV9vdXQnLCBub2RlSWQ6IGcuaWQsIHBpbkluZGV4OiAwIH07XG4gICAgICBjb25zdCBvdXRQb3MgPSB0aGlzLmdldFBpblBvc2l0aW9uKG91dFBpbiwgbGV2ZWwsIGdhdGVzKTtcbiAgICAgIGlmIChvdXRQb3MpIGxpc3QucHVzaCh7IHBpbjogb3V0UGluLCBwb3M6IG91dFBvcyB9KTtcbiAgICAgIGNvbnN0IGNvdW50ID0gZ2F0ZUlucHV0Q291bnQoZy50eXBlKTtcbiAgICAgIGZvciAobGV0IGlkeCA9IDA7IGlkeCA8IGNvdW50OyBpZHgrKykge1xuICAgICAgICBjb25zdCBpblBpbjogUGluUmVmID0geyBraW5kOiAnZ2F0ZV9pbicsIG5vZGVJZDogZy5pZCwgcGluSW5kZXg6IGlkeCB9O1xuICAgICAgICBjb25zdCBpblBvcyA9IHRoaXMuZ2V0UGluUG9zaXRpb24oaW5QaW4sIGxldmVsLCBnYXRlcyk7XG4gICAgICAgIGlmIChpblBvcykgbGlzdC5wdXNoKHsgcGluOiBpblBpbiwgcG9zOiBpblBvcyB9KTtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIGxpc3Q7XG4gIH1cblxuICBoaXRUZXN0UGluKHA6IFBvaW50MkQsIGxldmVsOiBMZXZlbERlZiwgZ2F0ZXM6IFBsYWNlZEdhdGVbXSk6IFBpblJlZiB8IG51bGwge1xuICAgIGNvbnN0IGFsbCA9IHRoaXMuZ2V0QWxsUGlucyhsZXZlbCwgZ2F0ZXMpO1xuICAgIGxldCBiZXN0UGluOiBQaW5SZWYgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgYmVzdERpc3QgPSB0aGlzLmxheW91dC5waW5IaXRSYWRpdXM7XG4gICAgZm9yIChjb25zdCBpdGVtIG9mIGFsbCkge1xuICAgICAgY29uc3QgZCA9IE1hdGguaHlwb3QocC54IC0gaXRlbS5wb3MueCwgcC55IC0gaXRlbS5wb3MueSk7XG4gICAgICBpZiAoZCA8PSBiZXN0RGlzdCkge1xuICAgICAgICBiZXN0RGlzdCA9IGQ7XG4gICAgICAgIGJlc3RQaW4gPSBpdGVtLnBpbjtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIGJlc3RQaW47XG4gIH1cblxuICBoaXRUZXN0SW5wdXRTd2l0Y2gocDogUG9pbnQyRCwgbGV2ZWw6IExldmVsRGVmKTogbnVtYmVyIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxldmVsLmlucHV0cy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgciA9IHRoaXMuZ2V0Qm9hcmRJbnB1dFJlY3QoaSwgbGV2ZWwuaW5wdXRzLmxlbmd0aCk7XG4gICAgICBpZiAocC54ID49IHIueCAmJiBwLnggPD0gci54ICsgci53ICYmIHAueSA+PSByLnkgJiYgcC55IDw9IHIueSArIHIuaCkge1xuICAgICAgICByZXR1cm4gaTtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIC0xO1xuICB9XG5cbiAgaGl0VGVzdEdhdGUocDogUG9pbnQyRCwgZ2F0ZXM6IFBsYWNlZEdhdGVbXSk6IFBsYWNlZEdhdGUgfCBudWxsIHtcbiAgICBjb25zdCBsID0gdGhpcy5sYXlvdXQ7XG4gICAgZm9yIChsZXQgaSA9IGdhdGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBnID0gZ2F0ZXNbaV07XG4gICAgICBjb25zdCBjID0gdGhpcy5nZXRDZWxsQ2VudGVyKGcuY29sLCBnLnJvdyk7XG4gICAgICBpZiAoXG4gICAgICAgIE1hdGguYWJzKHAueCAtIGMueCkgPD0gbC5jaGlwVyAqIDAuNSArIDIgJiZcbiAgICAgICAgTWF0aC5hYnMocC55IC0gYy55KSA8PSBsLmNoaXBIICogMC41ICsgMlxuICAgICAgKSB7XG4gICAgICAgIHJldHVybiBnO1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIGdldFdpcmVUcmFjZSh3aXJlOiBXaXJlLCB3aXJlSWR4OiBudW1iZXIsIGxldmVsOiBMZXZlbERlZiwgZ2F0ZXM6IFBsYWNlZEdhdGVbXSk6IFBvaW50MkRbXSB7XG4gICAgY29uc3Qgc3RhcnQgPSB0aGlzLmdldFBpblBvc2l0aW9uKHdpcmUuZnJvbSwgbGV2ZWwsIGdhdGVzKTtcbiAgICBjb25zdCBlbmQgPSB0aGlzLmdldFBpblBvc2l0aW9uKHdpcmUudG8sIGxldmVsLCBnYXRlcyk7XG4gICAgaWYgKCFzdGFydCB8fCAhZW5kKSByZXR1cm4gW107XG4gICAgY29uc3QgbGFuZSA9ICgod2lyZUlkeCAlIDUpIC0gMikgKiA3O1xuICAgIHJldHVybiBjb21wdXRlUGNiVHJhY2Uoc3RhcnQsIGVuZCwgbGFuZSk7XG4gIH1cblxuICBoaXRUZXN0V2lyZShwOiBQb2ludDJELCBsZXZlbDogTGV2ZWxEZWYsIGdhdGVzOiBQbGFjZWRHYXRlW10sIHdpcmVzOiBXaXJlW10pOiBXaXJlIHwgbnVsbCB7XG4gICAgbGV0IGJlc3Q6IFdpcmUgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgYmVzdERpc3QgPSAxMTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHdpcmVzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBwdHMgPSB0aGlzLmdldFdpcmVUcmFjZSh3aXJlc1tpXSwgaSwgbGV2ZWwsIGdhdGVzKTtcbiAgICAgIGlmIChwdHMubGVuZ3RoIDwgMikgY29udGludWU7XG4gICAgICBjb25zdCBkID0gZGlzdGFuY2VUb1BvbHlsaW5lKHAsIHB0cyk7XG4gICAgICBpZiAoZCA8IGJlc3REaXN0KSB7XG4gICAgICAgIGJlc3REaXN0ID0gZDtcbiAgICAgICAgYmVzdCA9IHdpcmVzW2ldO1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gYmVzdDtcbiAgfVxuXG4gIGNvbXB1dGVUb3RhbFdpcmVVbml0cyhsZXZlbDogTGV2ZWxEZWYsIGdhdGVzOiBQbGFjZWRHYXRlW10sIHdpcmVzOiBXaXJlW10pOiBudW1iZXIge1xuICAgIGNvbnN0IHVuaXRQeCA9IE1hdGgubWF4KDI0LCAodGhpcy5sYXlvdXQuY2VsbFcgKyB0aGlzLmxheW91dC5jZWxsSCkgKiAwLjUpO1xuICAgIGxldCB0b3RhbCA9IDA7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB3aXJlcy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgcHRzID0gdGhpcy5nZXRXaXJlVHJhY2Uod2lyZXNbaV0sIGksIGxldmVsLCBnYXRlcyk7XG4gICAgICB0b3RhbCArPSB0cmFjZVBpeGVsTGVuZ3RoKHB0cykgLyB1bml0UHg7XG4gICAgfVxuICAgIHJldHVybiBNYXRoLnJvdW5kKHRvdGFsICogMTApIC8gMTA7XG4gIH1cblxuICByZW5kZXIoc3RhdGU6IFJlbmRlclN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgbCA9IHRoaXMubGF5b3V0O1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnNjYWxlKHRoaXMuZHByLCB0aGlzLmRwcik7XG5cbiAgICAvLyAxLiBEYXJrIFBDQiBzdWJzdHJhdGUgYmFja2dyb3VuZFxuICAgIHRoaXMuZHJhd0JhY2tncm91bmQoY3R4LCBsKTtcblxuICAgIC8vIDIuIEJyZWFkYm9hcmQgZ3JpZCAmIHNvbGRlciBwYWRzXG4gICAgdGhpcy5kcmF3R3JpZChjdHgsIGwsIHN0YXRlKTtcblxuICAgIC8vIDMuIFdpcmVzIChiZWhpbmQgY2hpcHMgJiBwaW5zIHNvIHRyYWNlcyB0dWNrIGNsZWFubHkgaW50byBwYWRzKVxuICAgIHRoaXMuZHJhd1dpcmVzKGN0eCwgc3RhdGUpO1xuXG4gICAgLy8gNC4gTGl2ZSB3aXJlIGRyYWcgcHJldmlld1xuICAgIHRoaXMuZHJhd1dpcmVQcmV2aWV3KGN0eCwgc3RhdGUpO1xuXG4gICAgLy8gNS4gTGVmdCByYWlsIElucHV0IFN3aXRjaGVzICYgUmlnaHQgcmFpbCBPdXRwdXQgQWN0dWF0b3JzXG4gICAgdGhpcy5kcmF3SW5wdXRTd2l0Y2hlcyhjdHgsIHN0YXRlKTtcbiAgICB0aGlzLmRyYXdPdXRwdXRBY3R1YXRvcnMoY3R4LCBzdGF0ZSk7XG5cbiAgICAvLyA2LiBQbGFjZWQgTG9naWMgR2F0ZSBDaGlwc1xuICAgIGZvciAoY29uc3QgZyBvZiBzdGF0ZS5nYXRlcykge1xuICAgICAgaWYgKHN0YXRlLmRyYWdnaW5nR2F0ZSAmJiBzdGF0ZS5kcmFnZ2luZ0dhdGUuZ2F0ZUlkID09PSBnLmlkKSBjb250aW51ZTtcbiAgICAgIHRoaXMuZHJhd0dhdGVDaGlwKGN0eCwgZywgc3RhdGUpO1xuICAgIH1cblxuICAgIC8vIDcuIERyYWdnaW5nIGdhdGUgZ2hvc3QgJiBzbmFwcGVkIHByZXZpZXdcbiAgICBpZiAoc3RhdGUuZHJhZ2dpbmdHYXRlKSB7XG4gICAgICB0aGlzLmRyYXdEcmFnZ2luZ0dhdGUoY3R4LCBzdGF0ZSk7XG4gICAgfVxuXG4gICAgLy8gOC4gU2hvcnQtY2lyY3VpdCBzcGFyayBwYXJ0aWNsZXMgJiBmbG9hdGluZyBtaWNyby10b2FzdHNcbiAgICB0aGlzLmRyYXdTcGFya3NBbmRUb2FzdHMoY3R4LCBzdGF0ZSk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QmFja2dyb3VuZChjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgbDogQm9hcmRMYXlvdXQpOiB2b2lkIHtcbiAgICBjdHguZmlsbFN0eWxlID0gJyMwODEwMTcnO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCBsLndpZHRoLCBsLmhlaWdodCk7XG5cbiAgICBpZiAodGhpcy5wY2JQYXR0ZXJuKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMC4yODtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSB0aGlzLnBjYlBhdHRlcm47XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMCwgbC53aWR0aCwgbC5oZWlnaHQpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMucGNiSW1hZ2UpIHtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSAwLjIyO1xuICAgICAgY3R4LmRyYXdJbWFnZSh0aGlzLnBjYkltYWdlLCAwLCAwLCBsLndpZHRoLCBsLmhlaWdodCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIFN1YnRsZSByYWRpYWwgdmlnbmV0dGUgZm9jdXNpbmcgZXllIG9uIHRoZSBhY3RpdmUgYnJlYWRib2FyZFxuICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoXG4gICAgICBsLndpZHRoICogMC41LFxuICAgICAgbC5oZWlnaHQgKiAwLjUsXG4gICAgICBNYXRoLm1pbihsLndpZHRoLCBsLmhlaWdodCkgKiAwLjE1LFxuICAgICAgbC53aWR0aCAqIDAuNSxcbiAgICAgIGwuaGVpZ2h0ICogMC41LFxuICAgICAgTWF0aC5tYXgobC53aWR0aCwgbC5oZWlnaHQpICogMC43MixcbiAgICApO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDAsIDE4MCwgMjEwLCAwLjA0KScpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDMsIDgsIDEzLCAwLjU4KScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCBsLndpZHRoLCBsLmhlaWdodCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdHcmlkKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBsOiBCb2FyZExheW91dCwgc3RhdGU6IFJlbmRlclN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgeyBsZXZlbCwgaG92ZXJlZENlbGwsIHRvb2xNb2RlLCBkcmFnZ2luZ0dhdGUgfSA9IHN0YXRlO1xuXG4gICAgLy8gT3V0ZXIgYnJlYWRib2FyZCBmcmFtZVxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDEwLCAyMCwgMjksIDAuNjIpJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgwLCAyNDAsIDI1NSwgMC4xOCknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCBsLmdyaWRYIC0gNiwgbC5ncmlkWSAtIDYsIGwuZ3JpZFcgKyAxMiwgbC5ncmlkSCArIDEyLCAxMCk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBTdWJ0bGUgaW50ZXJuYWwgZ3JpZCBsaW5lc1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDU2LCAxMjgsIDE1OCwgMC4xNCknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGZvciAobGV0IGMgPSAxOyBjIDwgbGV2ZWwuZ3JpZENvbHM7IGMrKykge1xuICAgICAgY29uc3QgeCA9IGwuZ3JpZFggKyBjICogbC5jZWxsVztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oeCwgbC5ncmlkWSk7XG4gICAgICBjdHgubGluZVRvKHgsIGwuZ3JpZFkgKyBsLmdyaWRIKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG4gICAgZm9yIChsZXQgciA9IDE7IHIgPCBsZXZlbC5ncmlkUm93czsgcisrKSB7XG4gICAgICBjb25zdCB5ID0gbC5ncmlkWSArIHIgKiBsLmNlbGxIO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhsLmdyaWRYLCB5KTtcbiAgICAgIGN0eC5saW5lVG8obC5ncmlkWCArIGwuZ3JpZFcsIHkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIEdvbGQvdGVhbCBzb2xkZXIgdmlhIGRvdHMgYXQgY2VsbCBjZW50ZXJzXG4gICAgZm9yIChsZXQgciA9IDA7IHIgPCBsZXZlbC5ncmlkUm93czsgcisrKSB7XG4gICAgICBmb3IgKGxldCBjID0gMDsgYyA8IGxldmVsLmdyaWRDb2xzOyBjKyspIHtcbiAgICAgICAgY29uc3QgcHQgPSB0aGlzLmdldENlbGxDZW50ZXIoYywgcik7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyMTIsIDE2OCwgODYsIDAuMjIpJztcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKHB0LngsIHB0LnksIDIuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEhpZ2hsaWdodCBob3ZlcmVkIGNlbGwgd2hlbiBwbGFjaW5nIGEgZ2F0ZVxuICAgIGNvbnN0IGlzUGxhY2luZ0dhdGUgPVxuICAgICAgdG9vbE1vZGUgIT09ICdzZWxlY3QnICYmIHRvb2xNb2RlICE9PSAnZXJhc2UnICYmICFkcmFnZ2luZ0dhdGUgJiYgaG92ZXJlZENlbGw7XG4gICAgaWYgKGlzUGxhY2luZ0dhdGUgJiYgaG92ZXJlZENlbGwpIHtcbiAgICAgIGNvbnN0IG9jY3VwaWVkID0gc3RhdGUuZ2F0ZXMuc29tZShcbiAgICAgICAgKGcpID0+IGcuY29sID09PSBob3ZlcmVkQ2VsbC5jb2wgJiYgZy5yb3cgPT09IGhvdmVyZWRDZWxsLnJvdyxcbiAgICAgICk7XG4gICAgICBjb25zdCBjeCA9IGwuZ3JpZFggKyBob3ZlcmVkQ2VsbC5jb2wgKiBsLmNlbGxXO1xuICAgICAgY29uc3QgY3kgPSBsLmdyaWRZICsgaG92ZXJlZENlbGwucm93ICogbC5jZWxsSDtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBvY2N1cGllZCA/ICdyZ2JhKDI1NSwgOTAsIDkwLCAwLjE0KScgOiAncmdiYSgwLCAyNDAsIDI1NSwgMC4xMiknO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gb2NjdXBpZWQgPyAncmdiYSgyNTUsIDkwLCA5MCwgMC42KScgOiAncmdiYSgwLCAyNDAsIDI1NSwgMC42NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbNSwgNF0pO1xuICAgICAgdGhpcy5yb3VuZFJlY3QoY3R4LCBjeCArIDQsIGN5ICsgNCwgbC5jZWxsVyAtIDgsIGwuY2VsbEggLSA4LCA4KTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goW10pO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdXaXJlcyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgc3RhdGU6IFJlbmRlclN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgeyBsZXZlbCwgZ2F0ZXMsIHdpcmVzLCBzbmFwc2hvdCwgaG92ZXJlZFdpcmVJZCwgdG9vbE1vZGUsIHRpbWVTZWMgfSA9IHN0YXRlO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB3aXJlcy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3Qgd2lyZSA9IHdpcmVzW2ldO1xuICAgICAgY29uc3QgcHRzID0gdGhpcy5nZXRXaXJlVHJhY2Uod2lyZSwgaSwgbGV2ZWwsIGdhdGVzKTtcbiAgICAgIGlmIChwdHMubGVuZ3RoIDwgMikgY29udGludWU7XG5cbiAgICAgIGNvbnN0IHZhbCA9IHNuYXBzaG90LndpcmVWYWx1ZXMuZ2V0KHdpcmUuaWQpID8/IDA7XG4gICAgICBjb25zdCBpc0hpZ2ggPSB2YWwgPT09IDE7XG4gICAgICBjb25zdCBpc0hvdmVyZWQgPSBob3ZlcmVkV2lyZUlkID09PSB3aXJlLmlkO1xuICAgICAgY29uc3QgZXJhc2VIb3ZlciA9IGlzSG92ZXJlZCAmJiB0b29sTW9kZSA9PT0gJ2VyYXNlJztcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5saW5lQ2FwID0gJ3JvdW5kJztcbiAgICAgIGN0eC5saW5lSm9pbiA9ICdyb3VuZCc7XG5cbiAgICAgIC8vIE91dGVyIGdsb3dcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocHRzWzBdLngsIHB0c1swXS55KTtcbiAgICAgIGZvciAobGV0IGsgPSAxOyBrIDwgcHRzLmxlbmd0aDsgaysrKSBjdHgubGluZVRvKHB0c1trXS54LCBwdHNba10ueSk7XG5cbiAgICAgIGlmIChlcmFzZUhvdmVyKSB7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1NSwgODIsIDgyLCAwLjQ1KSc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAxMDtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2ZmNmI2Yic7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAzLjI7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIH0gZWxzZSBpZiAoaXNIaWdoKSB7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzSG92ZXJlZCA/ICdyZ2JhKDAsIDI0MCwgMjU1LCAwLjQ1KScgOiAncmdiYSgwLCAyNDAsIDI1NSwgMC4yNiknO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gaXNIb3ZlcmVkID8gMTEgOiA5O1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMwMGYwZmYnO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMy4xO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjEwLCAyNTIsIDI1NSwgMC44NSknO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMS4xO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc0hvdmVyZWQgPyAncmdiYSgyNTUsIDE2NSwgNjAsIDAuMzUpJyA6ICdyZ2JhKDI1NSwgMTU4LCA0NCwgMC4xNCknO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gaXNIb3ZlcmVkID8gOSA6IDc7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc0hvdmVyZWQgPyAnI2ZmYjM1NycgOiAnI2I4NmIyNCc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAyLjY7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIH1cblxuICAgICAgLy8gVHJhdmVsaW5nIGJpbmFyeSBzaWduYWwgcHVsc2UgYmVhZHMgYWxvbmcgdHJhY2VcbiAgICAgIGNvbnN0IHRvdGFsTGVuID0gdHJhY2VQaXhlbExlbmd0aChwdHMpO1xuICAgICAgaWYgKHRvdGFsTGVuID4gMTIpIHtcbiAgICAgICAgY29uc3Qgc3BlZWQgPSBpc0hpZ2ggPyA5MiA6IDM0OyAvLyBweC9zZWMgXHUyMDE0IEhJR0ggcHVsc2VzIG5vdGljZWFibHkgZmFzdGVyIHRoYW4gTE9XXG4gICAgICAgIGNvbnN0IHNwYWNpbmcgPSBpc0hpZ2ggPyA1NCA6IDc4O1xuICAgICAgICBjb25zdCBjb3VudCA9IE1hdGgubWF4KDEsIE1hdGguZmxvb3IodG90YWxMZW4gLyBzcGFjaW5nKSk7XG4gICAgICAgIGNvbnN0IGJhc2VPZmZzZXQgPSAodGltZVNlYyAqIHNwZWVkKSAlIHNwYWNpbmc7XG5cbiAgICAgICAgZm9yIChsZXQgYiA9IDA7IGIgPCBjb3VudDsgYisrKSB7XG4gICAgICAgICAgY29uc3QgZGlzdCA9IGJhc2VPZmZzZXQgKyBiICogc3BhY2luZztcbiAgICAgICAgICBpZiAoZGlzdCA+IHRvdGFsTGVuKSBjb250aW51ZTtcbiAgICAgICAgICBjb25zdCBwb3MgPSB0aGlzLnNhbXBsZVBvbHlsaW5lKHB0cywgZGlzdCk7XG4gICAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICAgIGlmIChpc0hpZ2gpIHtcbiAgICAgICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyMTUsIDI1NCwgMjU1LCAwLjk1KSc7XG4gICAgICAgICAgICBjdHguc2hhZG93Q29sb3IgPSAnIzAwZjBmZic7XG4gICAgICAgICAgICBjdHguc2hhZG93Qmx1ciA9IDEwO1xuICAgICAgICAgICAgY3R4LmFyYyhwb3MueCwgcG9zLnksIDMuMywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjU1LCAxNzgsIDg2LCAwLjcpJztcbiAgICAgICAgICAgIGN0eC5zaGFkb3dDb2xvciA9ICcjZmY5ZTJjJztcbiAgICAgICAgICAgIGN0eC5zaGFkb3dCbHVyID0gNTtcbiAgICAgICAgICAgIGN0eC5hcmMocG9zLngsIHBvcy55LCAyLjIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1dpcmVQcmV2aWV3KGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBzdGF0ZTogUmVuZGVyU3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCB7IGFjdGl2ZVdpcmVTdGFydCwgcG9pbnRlclBvcywgaG92ZXJlZFBpbiwgd2lyZVByZXZpZXdWYWxpZCwgbGV2ZWwsIGdhdGVzIH0gPSBzdGF0ZTtcbiAgICBpZiAoIWFjdGl2ZVdpcmVTdGFydCB8fCAhcG9pbnRlclBvcykgcmV0dXJuO1xuXG4gICAgY29uc3Qgc3RhcnQgPSB0aGlzLmdldFBpblBvc2l0aW9uKGFjdGl2ZVdpcmVTdGFydCwgbGV2ZWwsIGdhdGVzKTtcbiAgICBpZiAoIXN0YXJ0KSByZXR1cm47XG4gICAgbGV0IGVuZCA9IHBvaW50ZXJQb3M7XG4gICAgaWYgKGhvdmVyZWRQaW4gJiYgIXBpbnNFcXVhbChob3ZlcmVkUGluLCBhY3RpdmVXaXJlU3RhcnQpKSB7XG4gICAgICBjb25zdCBzbmFwcGVkID0gdGhpcy5nZXRQaW5Qb3NpdGlvbihob3ZlcmVkUGluLCBsZXZlbCwgZ2F0ZXMpO1xuICAgICAgaWYgKHNuYXBwZWQpIGVuZCA9IHNuYXBwZWQ7XG4gICAgfVxuXG4gICAgY29uc3QgcHRzID0gY29tcHV0ZVBjYlRyYWNlKHN0YXJ0LCBlbmQsIDApO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuICAgIGN0eC5saW5lSm9pbiA9ICdyb3VuZCc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8ocHRzWzBdLngsIHB0c1swXS55KTtcbiAgICBmb3IgKGxldCBrID0gMTsgayA8IHB0cy5sZW5ndGg7IGsrKykgY3R4LmxpbmVUbyhwdHNba10ueCwgcHRzW2tdLnkpO1xuXG4gICAgaWYgKHdpcmVQcmV2aWV3VmFsaWQgPT09IGZhbHNlKSB7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNTUsIDkyLCA3MiwgMC44NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgICBjdHguc2V0TGluZURhc2goWzYsIDVdKTtcbiAgICB9IGVsc2UgaWYgKHdpcmVQcmV2aWV3VmFsaWQgPT09IHRydWUpIHtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDAsIDI0MCwgMjU1LCAwLjk1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMy4yO1xuICAgICAgY3R4LnNldExpbmVEYXNoKFs4LCA0XSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDEzMCwgMjMyLCAyNTUsIDAuNjUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyLjU7XG4gICAgICBjdHguc2V0TGluZURhc2goWzYsIDZdKTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0lucHV0U3dpdGNoZXMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHN0YXRlOiBSZW5kZXJTdGF0ZSk6IHZvaWQge1xuICAgIGNvbnN0IHsgbGV2ZWwsIGlucHV0Qml0cywgaG92ZXJlZFBpbiwgYWN0aXZlV2lyZVN0YXJ0IH0gPSBzdGF0ZTtcbiAgICBjb25zdCB0b3RhbCA9IGxldmVsLmlucHV0cy5sZW5ndGg7XG4gICAgY29uc3QgbCA9IHRoaXMubGF5b3V0O1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0b3RhbDsgaSsrKSB7XG4gICAgICBjb25zdCBzcGVjID0gbGV2ZWwuaW5wdXRzW2ldO1xuICAgICAgY29uc3QgdmFsID0gaW5wdXRCaXRzW2ldID8gMSA6IDA7XG4gICAgICBjb25zdCBpc0hpZ2ggPSB2YWwgPT09IDE7XG4gICAgICBjb25zdCByID0gdGhpcy5nZXRCb2FyZElucHV0UmVjdChpLCB0b3RhbCk7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICAvLyBNb2R1bGUgaG91c2luZ1xuICAgICAgY29uc3QgYmdHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHIueCwgci55LCByLngsIHIueSArIHIuaCk7XG4gICAgICBiZ0dyYWQuYWRkQ29sb3JTdG9wKDAsIGlzSGlnaCA/ICcjMGQyYjM2JyA6ICcjMTYxYjIyJyk7XG4gICAgICBiZ0dyYWQuYWRkQ29sb3JTdG9wKDEsIGlzSGlnaCA/ICcjMDgxZTI4JyA6ICcjMGYxNDFhJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYmdHcmFkO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNIaWdoID8gJyMwMGYwZmYnIDogJyM4YTU4MjInO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IGlzSGlnaCA/IDIgOiAxLjQ7XG4gICAgICBpZiAoaXNIaWdoKSB7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9ICdyZ2JhKDAsIDI0MCwgMjU1LCAwLjM1KSc7XG4gICAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTI7XG4gICAgICB9XG4gICAgICB0aGlzLnJvdW5kUmVjdChjdHgsIHIueCwgci55LCByLncsIHIuaCwgOCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuXG4gICAgICAvLyBMYWJlbFxuICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzSGlnaCA/ICcjZDZmY2ZmJyA6ICcjZDZiNDhhJztcbiAgICAgIGN0eC5mb250ID0gYDcwMCAke3IudyA8IDg0ID8gMTEgOiAxMn1weCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmYDtcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgICBjdHguZmlsbFRleHQoc3BlYy5zaG9ydExhYmVsLCByLnggKyA4LCByLnkgKyA3KTtcblxuICAgICAgLy8gVG9nZ2xlIHBpbGwgKyAwLzEgaW5kaWNhdG9yXG4gICAgICBjb25zdCBwaWxsVyA9IE1hdGgubWluKDQ0LCByLncgKiAwLjQ4KTtcbiAgICAgIGNvbnN0IHBpbGxIID0gMjA7XG4gICAgICBjb25zdCBwaWxsWCA9IHIueCArIDg7XG4gICAgICBjb25zdCBwaWxsWSA9IHIueSArIHIuaCAtIHBpbGxIIC0gODtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzSGlnaCA/ICdyZ2JhKDAsIDI0MCwgMjU1LCAwLjIyKScgOiAncmdiYSgyNTUsIDE1OCwgNDQsIDAuMTQpJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzSGlnaCA/ICcjMDBmMGZmJyA6ICcjYTg2OTI3JztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjI7XG4gICAgICB0aGlzLnJvdW5kUmVjdChjdHgsIHBpbGxYLCBwaWxsWSwgcGlsbFcsIHBpbGxILCAxMCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBLbm9iIGluc2lkZSB0b2dnbGVcbiAgICAgIGNvbnN0IGtub2JSID0gNztcbiAgICAgIGNvbnN0IGtub2JYID0gaXNIaWdoID8gcGlsbFggKyBwaWxsVyAtIGtub2JSIC0gMyA6IHBpbGxYICsga25vYlIgKyAzO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzSGlnaCA/ICcjMDBmMGZmJyA6ICcjZmY5ZTJjJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoa25vYlgsIHBpbGxZICsgcGlsbEggKiAwLjUsIGtub2JSLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICAvLyBMYXJnZSBiaW5hcnkgMC8xIHJlYWRvdXRcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBpc0hpZ2ggPyAnIzAwZjBmZicgOiAnI2ZmOWUyYyc7XG4gICAgICBjdHguZm9udCA9IGA3MDAgJHtyLncgPCA4NCA/IDE2IDogMTl9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ3JpZ2h0JztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgIGN0eC5maWxsVGV4dChTdHJpbmcodmFsKSwgci54ICsgci53IC0gOCwgci55ICsgci5oICogMC41OCk7XG5cbiAgICAgIC8vIFBpbiBsZWFkICsgc29sZGVyIHBhZFxuICAgICAgY29uc3QgcGluOiBQaW5SZWYgPSB7IGtpbmQ6ICdib2FyZF9pbicsIG5vZGVJZDogU3RyaW5nKGkpLCBwaW5JbmRleDogMCB9O1xuICAgICAgY29uc3QgcGluUG9zID0gdGhpcy5nZXRQaW5Qb3NpdGlvbihwaW4sIGxldmVsLCBzdGF0ZS5nYXRlcykhO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNIaWdoID8gJyMwMGYwZmYnIDogJyM5YzY2MjknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oci54ICsgci53LCBwaW5Qb3MueSk7XG4gICAgICBjdHgubGluZVRvKHBpblBvcy54LCBwaW5Qb3MueSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIHRoaXMuZHJhd1BpblBhZChcbiAgICAgICAgY3R4LFxuICAgICAgICBwaW5Qb3MsXG4gICAgICAgIGwucGluUmFkaXVzLFxuICAgICAgICB2YWwsXG4gICAgICAgIHRydWUsXG4gICAgICAgIGhvdmVyZWRQaW4gIT09IG51bGwgJiYgcGluc0VxdWFsKGhvdmVyZWRQaW4sIHBpbiksXG4gICAgICAgIGFjdGl2ZVdpcmVTdGFydCAhPT0gbnVsbCAmJiBwaW5zRXF1YWwoYWN0aXZlV2lyZVN0YXJ0LCBwaW4pLFxuICAgICAgKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3T3V0cHV0QWN0dWF0b3JzKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBzdGF0ZTogUmVuZGVyU3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCB7IGxldmVsLCBzbmFwc2hvdCwgaG92ZXJlZFBpbiwgYWN0aXZlV2lyZVN0YXJ0IH0gPSBzdGF0ZTtcbiAgICBjb25zdCB0b3RhbCA9IGxldmVsLm91dHB1dHMubGVuZ3RoO1xuICAgIGNvbnN0IGwgPSB0aGlzLmxheW91dDtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdG90YWw7IGkrKykge1xuICAgICAgY29uc3Qgc3BlYyA9IGxldmVsLm91dHB1dHNbaV07XG4gICAgICBjb25zdCBkcml2ZW4gPSBzbmFwc2hvdC5vdXRwdXREcml2ZW5baV0gPz8gZmFsc2U7XG4gICAgICBjb25zdCB2YWwgPSBzbmFwc2hvdC5vdXRwdXRWYWx1ZXNbaV0gPz8gMDtcbiAgICAgIGNvbnN0IGlzSGlnaCA9IGRyaXZlbiAmJiB2YWwgPT09IDE7XG4gICAgICBjb25zdCByID0gdGhpcy5nZXRCb2FyZE91dHB1dFJlY3QoaSwgdG90YWwpO1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY29uc3QgYmdHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHIueCwgci55LCByLngsIHIueSArIHIuaCk7XG4gICAgICBiZ0dyYWQuYWRkQ29sb3JTdG9wKDAsIGlzSGlnaCA/ICcjMGEzMzNjJyA6ICcjMTQxYTIyJyk7XG4gICAgICBiZ0dyYWQuYWRkQ29sb3JTdG9wKDEsIGlzSGlnaCA/ICcjMDYyMTI5JyA6ICcjMGQxMjE4Jyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYmdHcmFkO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNIaWdoID8gJyMwMGYwZmYnIDogZHJpdmVuID8gJyNiNTcxMjgnIDogJyMyZDQ0NTQnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IGlzSGlnaCA/IDIuMiA6IDEuNTtcbiAgICAgIGlmIChpc0hpZ2gpIHtcbiAgICAgICAgY3R4LnNoYWRvd0NvbG9yID0gJ3JnYmEoMCwgMjQwLCAyNTUsIDAuNDUpJztcbiAgICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxNjtcbiAgICAgIH1cbiAgICAgIHRoaXMucm91bmRSZWN0KGN0eCwgci54LCByLnksIHIudywgci5oLCA5KTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDA7XG5cbiAgICAgIC8vIExhYmVsXG4gICAgICBjdHguZmlsbFN0eWxlID0gaXNIaWdoID8gJyNkOGZkZmYnIDogJyM5YWI0YzInO1xuICAgICAgY3R4LmZvbnQgPSBgNzAwICR7ci53IDwgODQgPyAxMCA6IDExfXB4IFwiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWZgO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICAgICAgY3R4LmZpbGxUZXh0KHNwZWMuc2hvcnRMYWJlbCwgci54ICsgci53ICogMC41LCByLnkgKyA3KTtcblxuICAgICAgLy8gR2xvd2luZyBiZWFjb24gY2lyY2xlICsgdmFsdWVcbiAgICAgIGNvbnN0IGN5ID0gci55ICsgci5oICogMC42MjtcbiAgICAgIGNvbnN0IGN4ID0gci54ICsgci53ICogMC41O1xuICAgICAgY29uc3QgYmVhY29uUiA9IE1hdGgubWluKDE3LCByLmggKiAwLjI3KTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzSGlnaFxuICAgICAgICA/ICdyZ2JhKDAsIDI0MCwgMjU1LCAwLjI1KSdcbiAgICAgICAgOiBkcml2ZW5cbiAgICAgICAgICA/ICdyZ2JhKDI1NSwgMTU4LCA0NCwgMC4xNCknXG4gICAgICAgICAgOiAncmdiYSg0MCwgNjIsIDc4LCAwLjI1KSc7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc0hpZ2ggPyAnIzAwZjBmZicgOiBkcml2ZW4gPyAnI2ZmOWUyYycgOiAnIzNkNTg2Yic7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS44O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhjeCwgY3ksIGJlYWNvblIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSBpc0hpZ2ggPyAnI2ZmZmZmZicgOiBkcml2ZW4gPyAnI2ZmYjQ1YycgOiAnIzY0ODA5NCc7XG4gICAgICBjdHguZm9udCA9IGA3MDAgJHtyLncgPCA4NCA/IDEzIDogMTV9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICBjdHguZmlsbFRleHQoZHJpdmVuID8gU3RyaW5nKHZhbCkgOiAnLS0nLCBjeCwgY3kgKyAxKTtcblxuICAgICAgLy8gUGluIGxlYWQgKyBzb2xkZXIgcGFkXG4gICAgICBjb25zdCBwaW46IFBpblJlZiA9IHsga2luZDogJ2JvYXJkX291dCcsIG5vZGVJZDogU3RyaW5nKGkpLCBwaW5JbmRleDogMCB9O1xuICAgICAgY29uc3QgcGluUG9zID0gdGhpcy5nZXRQaW5Qb3NpdGlvbihwaW4sIGxldmVsLCBzdGF0ZS5nYXRlcykhO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNIaWdoID8gJyMwMGYwZmYnIDogZHJpdmVuID8gJyNhNjY5MjcnIDogJyMzYzU1NjYnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oci54LCBwaW5Qb3MueSk7XG4gICAgICBjdHgubGluZVRvKHBpblBvcy54LCBwaW5Qb3MueSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIHRoaXMuZHJhd1BpblBhZChcbiAgICAgICAgY3R4LFxuICAgICAgICBwaW5Qb3MsXG4gICAgICAgIGwucGluUmFkaXVzLFxuICAgICAgICB2YWwsXG4gICAgICAgIGRyaXZlbixcbiAgICAgICAgaG92ZXJlZFBpbiAhPT0gbnVsbCAmJiBwaW5zRXF1YWwoaG92ZXJlZFBpbiwgcGluKSxcbiAgICAgICAgYWN0aXZlV2lyZVN0YXJ0ICE9PSBudWxsICYmIHBpbnNFcXVhbChhY3RpdmVXaXJlU3RhcnQsIHBpbiksXG4gICAgICApO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdHYXRlQ2hpcChjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgZ2F0ZTogUGxhY2VkR2F0ZSwgc3RhdGU6IFJlbmRlclN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgbCA9IHRoaXMubGF5b3V0O1xuICAgIGNvbnN0IGMgPSB0aGlzLmdldENlbGxDZW50ZXIoZ2F0ZS5jb2wsIGdhdGUucm93KTtcbiAgICBjb25zdCBvdXRLZXkgPSBwaW5LZXkoeyBraW5kOiAnZ2F0ZV9vdXQnLCBub2RlSWQ6IGdhdGUuaWQsIHBpbkluZGV4OiAwIH0pO1xuICAgIGNvbnN0IG91dFZhbCA9IHN0YXRlLnNuYXBzaG90LnBpblZhbHVlcy5nZXQob3V0S2V5KSA/PyAwO1xuICAgIGNvbnN0IGlzSGlnaCA9IG91dFZhbCA9PT0gMTtcbiAgICBjb25zdCBpc1NlbGVjdGVkID0gc3RhdGUuc2VsZWN0ZWRHYXRlSWQgPT09IGdhdGUuaWQ7XG4gICAgY29uc3QgaXNIb3ZlcmVkID0gc3RhdGUuaG92ZXJlZEdhdGVJZCA9PT0gZ2F0ZS5pZDtcbiAgICBjb25zdCBlcmFzZUhvdmVyID0gaXNIb3ZlcmVkICYmIHN0YXRlLnRvb2xNb2RlID09PSAnZXJhc2UnO1xuXG4gICAgdGhpcy5kcmF3Q2hpcEJvZHkoY3R4LCBjLngsIGMueSwgbC5jaGlwVywgbC5jaGlwSCwgZ2F0ZS50eXBlLCBpc0hpZ2gsIGlzU2VsZWN0ZWQsIGlzSG92ZXJlZCwgZXJhc2VIb3ZlciwgMSk7XG5cbiAgICAvLyBEcmF3IHBpbnMgJiBsZWFkc1xuICAgIGNvbnN0IGNvdW50ID0gZ2F0ZUlucHV0Q291bnQoZ2F0ZS50eXBlKTtcbiAgICBjb25zdCB4TGVmdCA9IGMueCAtIGwuY2hpcFcgKiAwLjU7XG4gICAgY29uc3QgeFJpZ2h0ID0gYy54ICsgbC5jaGlwVyAqIDAuNTtcblxuICAgIGZvciAobGV0IGlkeCA9IDA7IGlkeCA8IGNvdW50OyBpZHgrKykge1xuICAgICAgY29uc3QgcGluOiBQaW5SZWYgPSB7IGtpbmQ6ICdnYXRlX2luJywgbm9kZUlkOiBnYXRlLmlkLCBwaW5JbmRleDogaWR4IH07XG4gICAgICBjb25zdCBwb3MgPSB0aGlzLmdldFBpblBvc2l0aW9uKHBpbiwgc3RhdGUubGV2ZWwsIHN0YXRlLmdhdGVzKSE7XG4gICAgICBjb25zdCBrID0gcGluS2V5KHBpbik7XG4gICAgICBjb25zdCBkcml2ZW4gPSBzdGF0ZS5zbmFwc2hvdC5kcml2ZW5QaW5zLmhhcyhrKTtcbiAgICAgIGNvbnN0IHZhbCA9IHN0YXRlLnNuYXBzaG90LnBpblZhbHVlcy5nZXQoaykgPz8gMDtcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gZHJpdmVuID8gKHZhbCA/ICcjMDBmMGZmJyA6ICcjYjg2ZTI1JykgOiAnIzRhNjg3Yyc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMi40O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh4TGVmdCwgcG9zLnkpO1xuICAgICAgY3R4LmxpbmVUbyhwb3MueCwgcG9zLnkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICB0aGlzLmRyYXdQaW5QYWQoXG4gICAgICAgIGN0eCxcbiAgICAgICAgcG9zLFxuICAgICAgICBsLnBpblJhZGl1cyxcbiAgICAgICAgdmFsLFxuICAgICAgICBkcml2ZW4sXG4gICAgICAgIHN0YXRlLmhvdmVyZWRQaW4gIT09IG51bGwgJiYgcGluc0VxdWFsKHN0YXRlLmhvdmVyZWRQaW4sIHBpbiksXG4gICAgICAgIHN0YXRlLmFjdGl2ZVdpcmVTdGFydCAhPT0gbnVsbCAmJiBwaW5zRXF1YWwoc3RhdGUuYWN0aXZlV2lyZVN0YXJ0LCBwaW4pLFxuICAgICAgKTtcbiAgICB9XG5cbiAgICBjb25zdCBvdXRQaW46IFBpblJlZiA9IHsga2luZDogJ2dhdGVfb3V0Jywgbm9kZUlkOiBnYXRlLmlkLCBwaW5JbmRleDogMCB9O1xuICAgIGNvbnN0IG91dFBvcyA9IHRoaXMuZ2V0UGluUG9zaXRpb24ob3V0UGluLCBzdGF0ZS5sZXZlbCwgc3RhdGUuZ2F0ZXMpITtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc0hpZ2ggPyAnIzAwZjBmZicgOiAnI2I4NmUyNSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDIuNDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh4UmlnaHQsIG91dFBvcy55KTtcbiAgICBjdHgubGluZVRvKG91dFBvcy54LCBvdXRQb3MueSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgdGhpcy5kcmF3UGluUGFkKFxuICAgICAgY3R4LFxuICAgICAgb3V0UG9zLFxuICAgICAgbC5waW5SYWRpdXMsXG4gICAgICBvdXRWYWwsXG4gICAgICB0cnVlLFxuICAgICAgc3RhdGUuaG92ZXJlZFBpbiAhPT0gbnVsbCAmJiBwaW5zRXF1YWwoc3RhdGUuaG92ZXJlZFBpbiwgb3V0UGluKSxcbiAgICAgIHN0YXRlLmFjdGl2ZVdpcmVTdGFydCAhPT0gbnVsbCAmJiBwaW5zRXF1YWwoc3RhdGUuYWN0aXZlV2lyZVN0YXJ0LCBvdXRQaW4pLFxuICAgICk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDaGlwQm9keShcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBjeDogbnVtYmVyLFxuICAgIGN5OiBudW1iZXIsXG4gICAgdzogbnVtYmVyLFxuICAgIGg6IG51bWJlcixcbiAgICB0eXBlOiBHYXRlVHlwZSxcbiAgICBpc0hpZ2g6IGJvb2xlYW4sXG4gICAgaXNTZWxlY3RlZDogYm9vbGVhbixcbiAgICBpc0hvdmVyZWQ6IGJvb2xlYW4sXG4gICAgZXJhc2VIb3ZlcjogYm9vbGVhbixcbiAgICBhbHBoYTogbnVtYmVyLFxuICApOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IGFscGhhO1xuICAgIGNvbnN0IHggPSBjeCAtIHcgKiAwLjU7XG4gICAgY29uc3QgeSA9IGN5IC0gaCAqIDAuNTtcblxuICAgIC8vIElDIHBhY2thZ2Ugc2hhZG93ICYgZ3JhZGllbnRcbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHgsIHksIHgsIHkgKyBoKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAnIzE2MjQzMCcpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICcjMGMxNTFlJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG5cbiAgICBpZiAoZXJhc2VIb3Zlcikge1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmZjVlNWUnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuMjtcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9ICdyZ2JhKDI1NSwgODIsIDgyLCAwLjQpJztcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTA7XG4gICAgfSBlbHNlIGlmIChpc1NlbGVjdGVkKSB7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzAwZjBmZic7XG4gICAgICBjdHgubGluZVdpZHRoID0gMi4yO1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gJ3JnYmEoMCwgMjQwLCAyNTUsIDAuNDUpJztcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTI7XG4gICAgfSBlbHNlIGlmIChpc0hvdmVyZWQpIHtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjNTdkOGViJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjg7XG4gICAgfSBlbHNlIHtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzSGlnaCA/ICdyZ2JhKDAsIDI0MCwgMjU1LCAwLjY1KScgOiAncmdiYSgxMjIsIDE2NSwgMTkwLCAwLjQyKSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgIH1cblxuICAgIHRoaXMuY2hhbWZlclJlY3QoY3R4LCB4LCB5LCB3LCBoLCA3KTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguc2hhZG93Qmx1ciA9IDA7XG5cbiAgICAvLyBUb3AtcmlnaHQgTEVEIHN0YXR1cyBkb3RcbiAgICBjdHguZmlsbFN0eWxlID0gaXNIaWdoID8gJyMwMGYwZmYnIDogJyNjOTc4MjYnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHggKyB3IC0gOSwgeSArIDksIDMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gRHJhdyBzdGFuZGFyZCBJRUVFIGxvZ2ljIGdhdGUgc3ltYm9sIGNlbnRlcmVkIGluIHVwcGVyLW1pZCBib2R5XG4gICAgY29uc3Qgc3ltVyA9IE1hdGgubWluKDM0LCB3ICogMC40Nik7XG4gICAgY29uc3Qgc3ltSCA9IE1hdGgubWluKDIyLCBoICogMC4zOCk7XG4gICAgdGhpcy5kcmF3R2F0ZVN5bWJvbChjdHgsIGN4IC0gMiwgY3kgLSA2LCBzeW1XLCBzeW1ILCB0eXBlLCBpc0hpZ2ggPyAnIzdkZjhmZicgOiAnI2QyZTJlYycpO1xuXG4gICAgLy8gQ3Jpc3AgZ2F0ZSBsYWJlbCBhdCBib3R0b20gb2YgSUMgcGFja2FnZVxuICAgIGN0eC5maWxsU3R5bGUgPSBpc0hpZ2ggPyAnIzAwZjBmZicgOiAnIzlmYzBkNCc7XG4gICAgY3R4LmZvbnQgPSBgNzAwICR7dyA8IDY0ID8gMTAgOiAxMX1weCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmYDtcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdib3R0b20nO1xuICAgIGN0eC5maWxsVGV4dCh0eXBlLCBjeCwgeSArIGggLSA0KTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdHYXRlU3ltYm9sKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIGN4OiBudW1iZXIsXG4gICAgY3k6IG51bWJlcixcbiAgICB3OiBudW1iZXIsXG4gICAgaDogbnVtYmVyLFxuICAgIHR5cGU6IEdhdGVUeXBlLFxuICAgIHN0cm9rZUNvbG9yOiBzdHJpbmcsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGh3ID0gdyAqIDAuNTtcbiAgICBjb25zdCBoaCA9IGggKiAwLjU7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBzdHJva2VDb2xvcjtcbiAgICBjdHgubGluZVdpZHRoID0gMS45O1xuICAgIGN0eC5saW5lQ2FwID0gJ3JvdW5kJztcbiAgICBjdHgubGluZUpvaW4gPSAncm91bmQnO1xuXG4gICAgaWYgKHR5cGUgPT09ICdBTkQnIHx8IHR5cGUgPT09ICdOQU5EJykge1xuICAgICAgY29uc3QgYm9keVcgPSB0eXBlID09PSAnTkFORCcgPyB3IC0gNiA6IHc7XG4gICAgICBjb25zdCB4MCA9IGN4IC0gaHc7XG4gICAgICBjb25zdCBhcmNYID0geDAgKyBib2R5VyAtIGhoO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh4MCwgY3kgLSBoaCk7XG4gICAgICBjdHgubGluZVRvKGFyY1gsIGN5IC0gaGgpO1xuICAgICAgY3R4LmFyYyhhcmNYLCBjeSwgaGgsIC1NYXRoLlBJICogMC41LCBNYXRoLlBJICogMC41KTtcbiAgICAgIGN0eC5saW5lVG8oeDAsIGN5ICsgaGgpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgaWYgKHR5cGUgPT09ICdOQU5EJykge1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMoeDAgKyBib2R5VyArIDMuMiwgY3ksIDMuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0eXBlID09PSAnT1InIHx8IHR5cGUgPT09ICdYT1InKSB7XG4gICAgICBjb25zdCBzaGlmdCA9IHR5cGUgPT09ICdYT1InID8gMyA6IDA7XG4gICAgICBjb25zdCB4MCA9IGN4IC0gaHcgKyBzaGlmdDtcbiAgICAgIGNvbnN0IHgxID0gY3ggKyBodztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oeDAsIGN5IC0gaGgpO1xuICAgICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oeDAgKyB3ICogMC41NSwgY3kgLSBoaCwgeDEsIGN5KTtcbiAgICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHgwICsgdyAqIDAuNTUsIGN5ICsgaGgsIHgwLCBjeSArIGhoKTtcbiAgICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHgwICsgdyAqIDAuMjQsIGN5LCB4MCwgY3kgLSBoaCk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBpZiAodHlwZSA9PT0gJ1hPUicpIHtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgubW92ZVRvKHgwIC0gNC41LCBjeSAtIGhoKTtcbiAgICAgICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oeDAgLSA0LjUgKyB3ICogMC4yNCwgY3ksIHgwIC0gNC41LCBjeSArIGhoKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodHlwZSA9PT0gJ05PVCcpIHtcbiAgICAgIGNvbnN0IHgwID0gY3ggLSBodyArIDI7XG4gICAgICBjb25zdCB0aXBYID0gY3ggKyBodyAtIDY7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHgwLCBjeSAtIGhoKTtcbiAgICAgIGN0eC5saW5lVG8odGlwWCwgY3kpO1xuICAgICAgY3R4LmxpbmVUbyh4MCwgY3kgKyBoaCk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHRpcFggKyAzLjUsIGN5LCAzLjMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3RHJhZ2dpbmdHYXRlKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBzdGF0ZTogUmVuZGVyU3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCBkcmFnID0gc3RhdGUuZHJhZ2dpbmdHYXRlO1xuICAgIGlmICghZHJhZykgcmV0dXJuO1xuICAgIGNvbnN0IGwgPSB0aGlzLmxheW91dDtcblxuICAgIC8vIFNuYXAgY2VsbCBpbmRpY2F0b3JcbiAgICBpZiAoZHJhZy5zbmFwQ2VsbCkge1xuICAgICAgY29uc3Qgc3ggPSBsLmdyaWRYICsgZHJhZy5zbmFwQ2VsbC5jb2wgKiBsLmNlbGxXO1xuICAgICAgY29uc3Qgc3kgPSBsLmdyaWRZICsgZHJhZy5zbmFwQ2VsbC5yb3cgKiBsLmNlbGxIO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBkcmFnLmNhbkRyb3AgPyAncmdiYSgwLCAyNDAsIDI1NSwgMC4xNCknIDogJ3JnYmEoMjU1LCA4NSwgODUsIDAuMTYpJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGRyYWcuY2FuRHJvcCA/ICcjMDBmMGZmJyA6ICcjZmY1ZTVlJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjg7XG4gICAgICBjdHguc2V0TGluZURhc2goWzUsIDRdKTtcbiAgICAgIHRoaXMucm91bmRSZWN0KGN0eCwgc3ggKyA0LCBzeSArIDQsIGwuY2VsbFcgLSA4LCBsLmNlbGxIIC0gOCwgOCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnNldExpbmVEYXNoKFtdKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgdGhpcy5kcmF3Q2hpcEJvZHkoXG4gICAgICBjdHgsXG4gICAgICBkcmFnLngsXG4gICAgICBkcmFnLnksXG4gICAgICBsLmNoaXBXLFxuICAgICAgbC5jaGlwSCxcbiAgICAgIGRyYWcudHlwZSxcbiAgICAgIGZhbHNlLFxuICAgICAgdHJ1ZSxcbiAgICAgIGZhbHNlLFxuICAgICAgIWRyYWcuY2FuRHJvcCAmJiBkcmFnLnNuYXBDZWxsICE9PSBudWxsLFxuICAgICAgMC44NixcbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UGluUGFkKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHBvczogUG9pbnQyRCxcbiAgICByYWRpdXM6IG51bWJlcixcbiAgICB2YWw6IG51bWJlcixcbiAgICBkcml2ZW46IGJvb2xlYW4sXG4gICAgaG92ZXJlZDogYm9vbGVhbixcbiAgICBhY3RpdmVTdGFydDogYm9vbGVhbixcbiAgKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBpZiAoaG92ZXJlZCB8fCBhY3RpdmVTdGFydCkge1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYWN0aXZlU3RhcnQgPyAnI2ZmZmZmZicgOiAnIzAwZjBmZic7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocG9zLngsIHBvcy55LCByYWRpdXMgKyA0LjUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJyMwYTE0MWQnO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGRyaXZlbiA/ICh2YWwgPyAnIzAwZjBmZicgOiAnI2ZmOWUyYycpIDogJyNkNGE2NTYnO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjI7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMocG9zLngsIHBvcy55LCByYWRpdXMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGlmIChkcml2ZW4pIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSB2YWwgPyAnIzAwZjBmZicgOiAnI2ZmOWUyYyc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHBvcy54LCBwb3MueSwgcmFkaXVzICogMC40NSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1NwYXJrc0FuZFRvYXN0cyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgc3RhdGU6IFJlbmRlclN0YXRlKTogdm9pZCB7XG4gICAgLy8gU3BhcmtzXG4gICAgZm9yIChjb25zdCBzIG9mIHN0YXRlLnNwYXJrcykge1xuICAgICAgY29uc3QgdCA9IE1hdGgubWF4KDAsIHMubGlmZSAvIHMubWF4TGlmZSk7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gdDtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBzLmNvbG9yO1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gcy5jb2xvcjtcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gODtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocy54LCBzLnksIHMuc2l6ZSAqICgwLjQgKyAwLjYgKiB0KSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gRmxvYXRpbmcgd2FybmluZy9zdGF0dXMgbWljcm8tdG9hc3RzXG4gICAgZm9yIChjb25zdCB0b2FzdCBvZiBzdGF0ZS50b2FzdHMpIHtcbiAgICAgIGNvbnN0IHQgPSBNYXRoLm1heCgwLCB0b2FzdC5saWZlIC8gdG9hc3QubWF4TGlmZSk7XG4gICAgICBjb25zdCBhbHBoYSA9IE1hdGgubWluKDEsIHQgKiAyLjIpO1xuICAgICAgY29uc3QgeSA9IHRvYXN0LnkgLSAoMSAtIHQpICogMjY7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gYWxwaGE7XG4gICAgICBjdHguZm9udCA9ICc3MDAgMTJweCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmJztcbiAgICAgIGNvbnN0IHcgPSBjdHgubWVhc3VyZVRleHQodG9hc3QudGV4dCkud2lkdGggKyAxODtcbiAgICAgIGNvbnN0IHggPSBNYXRoLm1heCh3ICogMC41ICsgOCwgTWF0aC5taW4odGhpcy5sYXlvdXQud2lkdGggLSB3ICogMC41IC0gOCwgdG9hc3QueCkpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE2LCAxMiwgMTYsIDAuOSknO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gdG9hc3QuY29sb3I7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS40O1xuICAgICAgdGhpcy5yb3VuZFJlY3QoY3R4LCB4IC0gdyAqIDAuNSwgeSAtIDEzLCB3LCAyNiwgNik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gdG9hc3QuY29sb3I7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICBjdHguZmlsbFRleHQodG9hc3QudGV4dCwgeCwgeSArIDAuNSk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc2FtcGxlUG9seWxpbmUocHRzOiBQb2ludDJEW10sIGRpc3Q6IG51bWJlcik6IFBvaW50MkQge1xuICAgIGxldCBhY2MgPSAwO1xuICAgIGZvciAobGV0IGkgPSAxOyBpIDwgcHRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBzZWcgPSBNYXRoLmh5cG90KHB0c1tpXS54IC0gcHRzW2kgLSAxXS54LCBwdHNbaV0ueSAtIHB0c1tpIC0gMV0ueSk7XG4gICAgICBpZiAoYWNjICsgc2VnID49IGRpc3QgJiYgc2VnID4gMCkge1xuICAgICAgICBjb25zdCBmID0gKGRpc3QgLSBhY2MpIC8gc2VnO1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgIHg6IHB0c1tpIC0gMV0ueCArIChwdHNbaV0ueCAtIHB0c1tpIC0gMV0ueCkgKiBmLFxuICAgICAgICAgIHk6IHB0c1tpIC0gMV0ueSArIChwdHNbaV0ueSAtIHB0c1tpIC0gMV0ueSkgKiBmLFxuICAgICAgICB9O1xuICAgICAgfVxuICAgICAgYWNjICs9IHNlZztcbiAgICB9XG4gICAgcmV0dXJuIHB0c1twdHMubGVuZ3RoIC0gMV07XG4gIH1cblxuICBwcml2YXRlIHJvdW5kUmVjdChcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICB4OiBudW1iZXIsXG4gICAgeTogbnVtYmVyLFxuICAgIHc6IG51bWJlcixcbiAgICBoOiBudW1iZXIsXG4gICAgcjogbnVtYmVyLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCByYWQgPSBNYXRoLm1pbihyLCB3ICogMC41LCBoICogMC41KTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh4ICsgcmFkLCB5KTtcbiAgICBjdHgubGluZVRvKHggKyB3IC0gcmFkLCB5KTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyh4ICsgdywgeSwgeCArIHcsIHkgKyByYWQpO1xuICAgIGN0eC5saW5lVG8oeCArIHcsIHkgKyBoIC0gcmFkKTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyh4ICsgdywgeSArIGgsIHggKyB3IC0gcmFkLCB5ICsgaCk7XG4gICAgY3R4LmxpbmVUbyh4ICsgcmFkLCB5ICsgaCk7XG4gICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oeCwgeSArIGgsIHgsIHkgKyBoIC0gcmFkKTtcbiAgICBjdHgubGluZVRvKHgsIHkgKyByYWQpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHgsIHksIHggKyByYWQsIHkpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgfVxuXG4gIHByaXZhdGUgY2hhbWZlclJlY3QoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgeDogbnVtYmVyLFxuICAgIHk6IG51bWJlcixcbiAgICB3OiBudW1iZXIsXG4gICAgaDogbnVtYmVyLFxuICAgIGM6IG51bWJlcixcbiAgKTogdm9pZCB7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oeCArIGMsIHkpO1xuICAgIGN0eC5saW5lVG8oeCArIHcgLSBjLCB5KTtcbiAgICBjdHgubGluZVRvKHggKyB3LCB5ICsgYyk7XG4gICAgY3R4LmxpbmVUbyh4ICsgdywgeSArIGggLSBjKTtcbiAgICBjdHgubGluZVRvKHggKyB3IC0gYywgeSArIGgpO1xuICAgIGN0eC5saW5lVG8oeCArIGMsIHkgKyBoKTtcbiAgICBjdHgubGluZVRvKHgsIHkgKyBoIC0gYyk7XG4gICAgY3R4LmxpbmVUbyh4LCB5ICsgYyk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBMZXZlbERlZiB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgTEVWRUxTOiBMZXZlbERlZltdID0gW1xuICB7XG4gICAgaWQ6IDEsXG4gICAgdGl0bGU6ICdEcnkgU29pbCBDaGVjaycsXG4gICAgc3VidGl0bGU6ICdBdXRvbWF0ZWQgU3ByaW5rbGVyIENvbnRyb2wnLFxuICAgIHNwZWNGb3JtdWxhOiAnU1BSSU5LTEVSID0gRFJZIEFORCAoTk9UIFJBSU4pJyxcbiAgICBoaW50OiAnSW52ZXJ0IFJBSU4gd2l0aCBhIE5PVCBnYXRlIGZpcnN0LCB0aGVuIGZlZWQgRFJZIGFuZCB0aGUgaW52ZXJ0ZWQgc2lnbmFsIGludG8gYW4gQU5EIGdhdGUuJyxcbiAgICBpbnB1dHM6IFtcbiAgICAgIHsgaWQ6ICdpbl8wJywgc2hvcnRMYWJlbDogJ0RSWScsIG5hbWU6ICdTb2lsIERyeScsIGljb246ICdkcm9wbGV0JyB9LFxuICAgICAgeyBpZDogJ2luXzEnLCBzaG9ydExhYmVsOiAnUkFJTicsIG5hbWU6ICdSYWluaW5nJywgaWNvbjogJ3JhaW4nIH0sXG4gICAgXSxcbiAgICBvdXRwdXRzOiBbXG4gICAgICB7IGlkOiAnb3V0XzAnLCBzaG9ydExhYmVsOiAnU1BSSU5LTEVSJywgbmFtZTogJ1Nwcmlua2xlciBWYWx2ZScsIGljb246ICdzcHJpbmtsZXInIH0sXG4gICAgXSxcbiAgICBhbGxvd2VkR2F0ZXM6IFsnQU5EJywgJ05PVCddLFxuICAgIGV2YWx1YXRlRXhwZWN0ZWQ6IChbZHJ5LCByYWluXSkgPT4gW2RyeSA9PT0gMSAmJiByYWluID09PSAwID8gMSA6IDBdLFxuICAgIHBhclRpbWVTZWM6IDQwLFxuICAgIHBhcldpcmVVbml0czogMTQsXG4gICAgZ3JpZENvbHM6IDYsXG4gICAgZ3JpZFJvd3M6IDQsXG4gIH0sXG4gIHtcbiAgICBpZDogMixcbiAgICB0aXRsZTogJ0dyZWVuaG91c2UgVmVudCcsXG4gICAgc3VidGl0bGU6ICdUaGVybWFsICYgSHVtaWRpdHkgUmVsaWVmJyxcbiAgICBzcGVjRm9ybXVsYTogJ1ZFTlQgPSBURU1QIE9SIEhVTUlEJyxcbiAgICBoaW50OiAnQ29ubmVjdCBib3RoIFRFTVAgYW5kIEhVTUlEIGRpcmVjdGx5IHRvIGEgc2luZ2xlIE9SIGdhdGUsIHRoZW4gcm91dGUgaXRzIG91dHB1dCB0byBWRU5ULicsXG4gICAgaW5wdXRzOiBbXG4gICAgICB7IGlkOiAnaW5fMCcsIHNob3J0TGFiZWw6ICdURU1QJywgbmFtZTogJ1RlbXAgSGlnaCcsIGljb246ICd0ZW1wJyB9LFxuICAgICAgeyBpZDogJ2luXzEnLCBzaG9ydExhYmVsOiAnSFVNSUQnLCBuYW1lOiAnSHVtaWRpdHkgSGlnaCcsIGljb246ICdodW1pZCcgfSxcbiAgICBdLFxuICAgIG91dHB1dHM6IFtcbiAgICAgIHsgaWQ6ICdvdXRfMCcsIHNob3J0TGFiZWw6ICdWRU5UJywgbmFtZTogJ1Jvb2YgVmVudCcsIGljb246ICd2ZW50JyB9LFxuICAgIF0sXG4gICAgYWxsb3dlZEdhdGVzOiBbJ09SJywgJ0FORCcsICdOT1QnXSxcbiAgICBldmFsdWF0ZUV4cGVjdGVkOiAoW3RlbXAsIGh1bWlkXSkgPT4gW3RlbXAgPT09IDEgfHwgaHVtaWQgPT09IDEgPyAxIDogMF0sXG4gICAgcGFyVGltZVNlYzogMzAsXG4gICAgcGFyV2lyZVVuaXRzOiAxMSxcbiAgICBncmlkQ29sczogNixcbiAgICBncmlkUm93czogNCxcbiAgfSxcbiAge1xuICAgIGlkOiAzLFxuICAgIHRpdGxlOiAnRHVhbC1TZW5zb3IgQWxhcm0nLFxuICAgIHN1YnRpdGxlOiAnRmF1bHQgTWlzbWF0Y2ggRGV0ZWN0b3InLFxuICAgIHNwZWNGb3JtdWxhOiAnQUxBUk0gPSBTRU5TIEEgWE9SIFNFTlMgQicsXG4gICAgaGludDogJ1VzZSBhbiBYT1IgZ2F0ZSBzbyB0aGUgYWxhcm0gZmlyZXMgb25seSB3aGVuIGV4YWN0bHkgT05FIG9mIHRoZSB0d28gc2Vuc29ycyBpcyBISUdILicsXG4gICAgaW5wdXRzOiBbXG4gICAgICB7IGlkOiAnaW5fMCcsIHNob3J0TGFiZWw6ICdTRU5TIEEnLCBuYW1lOiAnU2Vuc29yIEEnLCBpY29uOiAnc2Vuc29yJyB9LFxuICAgICAgeyBpZDogJ2luXzEnLCBzaG9ydExhYmVsOiAnU0VOUyBCJywgbmFtZTogJ1NlbnNvciBCJywgaWNvbjogJ3NlbnNvcicgfSxcbiAgICBdLFxuICAgIG91dHB1dHM6IFtcbiAgICAgIHsgaWQ6ICdvdXRfMCcsIHNob3J0TGFiZWw6ICdBTEFSTScsIG5hbWU6ICdGYXVsdCBBbGFybScsIGljb246ICdhbGFybScgfSxcbiAgICBdLFxuICAgIGFsbG93ZWRHYXRlczogWydYT1InLCAnQU5EJywgJ09SJywgJ05PVCddLFxuICAgIGV2YWx1YXRlRXhwZWN0ZWQ6IChbYSwgYl0pID0+IFthICE9PSBiID8gMSA6IDBdLFxuICAgIHBhclRpbWVTZWM6IDMwLFxuICAgIHBhcldpcmVVbml0czogMTEsXG4gICAgZ3JpZENvbHM6IDYsXG4gICAgZ3JpZFJvd3M6IDQsXG4gIH0sXG4gIHtcbiAgICBpZDogNCxcbiAgICB0aXRsZTogJ0Zyb3N0IEhlYXRlcicsXG4gICAgc3VidGl0bGU6ICdOaWdodHRpbWUgRnJlZXplIFByb3RlY3Rpb24nLFxuICAgIHNwZWNGb3JtdWxhOiAnSEVBVEVSID0gQ09MRCBBTkQgKE5PVCBTVU4pJyxcbiAgICBoaW50OiAnUnVuIFNVTiB0aHJvdWdoIGEgTk9UIGdhdGUsIHRoZW4gY29tYmluZSBDT0xEIHdpdGggTk9UIFNVTiB1c2luZyBhbiBBTkQgZ2F0ZS4nLFxuICAgIGlucHV0czogW1xuICAgICAgeyBpZDogJ2luXzAnLCBzaG9ydExhYmVsOiAnQ09MRCcsIG5hbWU6ICdGcm9zdCBBbGVydCcsIGljb246ICdmcm9zdCcgfSxcbiAgICAgIHsgaWQ6ICdpbl8xJywgc2hvcnRMYWJlbDogJ1NVTicsIG5hbWU6ICdTdW5saWdodCcsIGljb246ICdzdW4nIH0sXG4gICAgXSxcbiAgICBvdXRwdXRzOiBbXG4gICAgICB7IGlkOiAnb3V0XzAnLCBzaG9ydExhYmVsOiAnSEVBVEVSJywgbmFtZTogJ0hlYXQgTGFtcCcsIGljb246ICdoZWF0ZXInIH0sXG4gICAgXSxcbiAgICBhbGxvd2VkR2F0ZXM6IFsnQU5EJywgJ05PVCcsICdPUicsICdYT1InXSxcbiAgICBldmFsdWF0ZUV4cGVjdGVkOiAoW2NvbGQsIHN1bl0pID0+IFtjb2xkID09PSAxICYmIHN1biA9PT0gMCA/IDEgOiAwXSxcbiAgICBwYXJUaW1lU2VjOiAzNSxcbiAgICBwYXJXaXJlVW5pdHM6IDE0LFxuICAgIGdyaWRDb2xzOiA2LFxuICAgIGdyaWRSb3dzOiA0LFxuICB9LFxuICB7XG4gICAgaWQ6IDUsXG4gICAgdGl0bGU6ICdTbWFydCBPdmVycmlkZScsXG4gICAgc3VidGl0bGU6ICdQcmlvcml0eSBJcnJpZ2F0aW9uIEJ1cycsXG4gICAgc3BlY0Zvcm11bGE6ICdTUFJJTktMRVIgPSAoRFJZIEFORCBOT1QgUkFJTikgT1IgT1ZSRCcsXG4gICAgaGludDogJ0J1aWxkIChEUlkgQU5EIE5PVCBSQUlOKSBmaXJzdCwgdGhlbiBjb21iaW5lIGl0cyBvdXRwdXQgd2l0aCBPVlJEIHRocm91Z2ggYW4gT1IgZ2F0ZS4nLFxuICAgIGlucHV0czogW1xuICAgICAgeyBpZDogJ2luXzAnLCBzaG9ydExhYmVsOiAnRFJZJywgbmFtZTogJ1NvaWwgRHJ5JywgaWNvbjogJ2Ryb3BsZXQnIH0sXG4gICAgICB7IGlkOiAnaW5fMScsIHNob3J0TGFiZWw6ICdSQUlOJywgbmFtZTogJ1JhaW5pbmcnLCBpY29uOiAncmFpbicgfSxcbiAgICAgIHsgaWQ6ICdpbl8yJywgc2hvcnRMYWJlbDogJ09WUkQnLCBuYW1lOiAnTWFudWFsIE92ZXJyaWRlJywgaWNvbjogJ292ZXJyaWRlJyB9LFxuICAgIF0sXG4gICAgb3V0cHV0czogW1xuICAgICAgeyBpZDogJ291dF8wJywgc2hvcnRMYWJlbDogJ1NQUklOS0xFUicsIG5hbWU6ICdTcHJpbmtsZXIgVmFsdmUnLCBpY29uOiAnc3ByaW5rbGVyJyB9LFxuICAgIF0sXG4gICAgYWxsb3dlZEdhdGVzOiBbJ0FORCcsICdPUicsICdOT1QnLCAnWE9SJ10sXG4gICAgZXZhbHVhdGVFeHBlY3RlZDogKFtkcnksIHJhaW4sIG92cmRdKSA9PiBbKGRyeSA9PT0gMSAmJiByYWluID09PSAwKSB8fCBvdnJkID09PSAxID8gMSA6IDBdLFxuICAgIHBhclRpbWVTZWM6IDU1LFxuICAgIHBhcldpcmVVbml0czogMjAsXG4gICAgZ3JpZENvbHM6IDcsXG4gICAgZ3JpZFJvd3M6IDUsXG4gIH0sXG4gIHtcbiAgICBpZDogNixcbiAgICB0aXRsZTogJ1NhZmV0eSBMb2Nrb3V0JyxcbiAgICBzdWJ0aXRsZTogJ01hc3RlciBQcmVzc3VyZSBJbnRlcmxvY2snLFxuICAgIHNwZWNGb3JtdWxhOiAnVkFMVkUgPSBSRVEgQU5EIChQUkVTUyBOQU5EIFRFTVApJyxcbiAgICBoaW50OiAnV2lyZSBQUkVTUyBhbmQgVEVNUCBpbnRvIGEgTkFORCBnYXRlIHRvIGRldGVjdCBzYWZlIGNvbmRpdGlvbnMsIHRoZW4gQU5EIGl0IHdpdGggUkVRLicsXG4gICAgaW5wdXRzOiBbXG4gICAgICB7IGlkOiAnaW5fMCcsIHNob3J0TGFiZWw6ICdQUkVTUycsIG5hbWU6ICdPdmVycHJlc3N1cmUnLCBpY29uOiAncHJlc3N1cmUnIH0sXG4gICAgICB7IGlkOiAnaW5fMScsIHNob3J0TGFiZWw6ICdURU1QJywgbmFtZTogJ092ZXJ0ZW1wJywgaWNvbjogJ3RlbXAnIH0sXG4gICAgICB7IGlkOiAnaW5fMicsIHNob3J0TGFiZWw6ICdSRVEnLCBuYW1lOiAnVmFsdmUgUmVxdWVzdCcsIGljb246ICdsb2NrJyB9LFxuICAgIF0sXG4gICAgb3V0cHV0czogW1xuICAgICAgeyBpZDogJ291dF8wJywgc2hvcnRMYWJlbDogJ1ZBTFZFJywgbmFtZTogJ01hc3RlciBWYWx2ZScsIGljb246ICd2YWx2ZScgfSxcbiAgICBdLFxuICAgIGFsbG93ZWRHYXRlczogWydOQU5EJywgJ0FORCcsICdPUicsICdOT1QnLCAnWE9SJ10sXG4gICAgZXZhbHVhdGVFeHBlY3RlZDogKFtwcmVzcywgdGVtcCwgcmVxXSkgPT4ge1xuICAgICAgY29uc3Qgc2FmZSA9ICEocHJlc3MgPT09IDEgJiYgdGVtcCA9PT0gMSkgPyAxIDogMDtcbiAgICAgIHJldHVybiBbcmVxID09PSAxICYmIHNhZmUgPT09IDEgPyAxIDogMF07XG4gICAgfSxcbiAgICBwYXJUaW1lU2VjOiA2MCxcbiAgICBwYXJXaXJlVW5pdHM6IDE5LFxuICAgIGdyaWRDb2xzOiA3LFxuICAgIGdyaWRSb3dzOiA1LFxuICB9LFxuXTtcbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHJlZ2lzdGVyQXV0b1NhdmUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgU291bmRDb250cm9sbGVyIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBCb2FyZFJlbmRlcmVyIH0gZnJvbSAnLi9ib2FyZFJlbmRlcmVyJztcbmltcG9ydCB7XG4gIGV2YWx1YXRlQ2lyY3VpdCxcbiAgZXZhbHVhdGVUcnV0aFRhYmxlLFxuICBwaW5zRXF1YWwsXG4gIHZhbGlkYXRlV2lyZUNvbm5lY3Rpb24sXG4gIHR5cGUgUG9pbnQyRCxcbn0gZnJvbSAnLi9jaXJjdWl0JztcbmltcG9ydCB7IExFVkVMUyB9IGZyb20gJy4vbGV2ZWxzJztcbmltcG9ydCB0eXBlIHtcbiAgRmxvYXRpbmdUb2FzdCxcbiAgR2FtZUhhbmRsZSxcbiAgR2F0ZVR5cGUsXG4gIExldmVsRGVmLFxuICBQaW5SZWYsXG4gIFBsYWNlZEdhdGUsXG4gIFNhdmVEYXRhLFxuICBTcGFya1BhcnRpY2xlLFxuICBUb29sTW9kZSxcbiAgVHJ1dGhSb3dSZXN1bHQsXG4gIFdpcmUsXG59IGZyb20gJy4vdHlwZXMnO1xuXG5jb25zdCBERUZBVUxUX1NBVkU6IFNhdmVEYXRhID0ge1xuICBzY2hlbWFWZXJzaW9uOiAxLFxuICB1bmxvY2tlZExldmVsOiAxLFxuICB0b3RhbFNjb3JlOiAwLFxuICBsZXZlbHM6IHt9LFxufTtcblxuaW50ZXJmYWNlIFVuZG9TbmFwc2hvdCB7XG4gIGdhdGVzOiBQbGFjZWRHYXRlW107XG4gIHdpcmVzOiBXaXJlW107XG59XG5cbmV4cG9ydCBjbGFzcyBCaW5hcnlHcmVlbmhvdXNlR2FtZSB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSByZW5kZXJlcjogQm9hcmRSZW5kZXJlcjtcbiAgcHJpdmF0ZSBzb3VuZDogU291bmRDb250cm9sbGVyO1xuXG4gIHByaXZhdGUgc2NyZWVuOiAndGl0bGUnIHwgJ3BsYXlpbmcnIHwgJ2dhbWVvdmVyJyA9ICd0aXRsZSc7XG4gIHByaXZhdGUgcGF1c2VkID0gZmFsc2U7XG4gIHByaXZhdGUgbGV2ZWxJZHggPSAwO1xuICBwcml2YXRlIGdhdGVzOiBQbGFjZWRHYXRlW10gPSBbXTtcbiAgcHJpdmF0ZSB3aXJlczogV2lyZVtdID0gW107XG4gIHByaXZhdGUgdW5kb1N0YWNrOiBVbmRvU25hcHNob3RbXSA9IFtdO1xuICBwcml2YXRlIGlucHV0Qml0czogbnVtYmVyW10gPSBbXTtcbiAgcHJpdmF0ZSB0b29sTW9kZTogVG9vbE1vZGUgPSAnc2VsZWN0JztcbiAgcHJpdmF0ZSBuZXh0R2F0ZUlkID0gMTtcbiAgcHJpdmF0ZSBuZXh0V2lyZUlkID0gMTtcblxuICBwcml2YXRlIHNlbGVjdGVkR2F0ZUlkOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBob3ZlcmVkR2F0ZUlkOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBob3ZlcmVkV2lyZUlkOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBob3ZlcmVkUGluOiBQaW5SZWYgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBob3ZlcmVkQ2VsbDogeyBjb2w6IG51bWJlcjsgcm93OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGFjdGl2ZVdpcmVTdGFydDogUGluUmVmIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcG9pbnRlclBvczogUG9pbnQyRCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHBvaW50ZXJEb3duUG9zOiBQb2ludDJEIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcG9pbnRlckRvd25QaW46IFBpblJlZiB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRyYWdnaW5nR2F0ZToge1xuICAgIGdhdGVJZDogc3RyaW5nIHwgbnVsbDtcbiAgICB0eXBlOiBHYXRlVHlwZTtcbiAgICB4OiBudW1iZXI7XG4gICAgeTogbnVtYmVyO1xuICAgIHNuYXBDZWxsOiB7IGNvbDogbnVtYmVyOyByb3c6IG51bWJlciB9IHwgbnVsbDtcbiAgICBjYW5Ecm9wOiBib29sZWFuO1xuICB9IHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSBzcGFya3M6IFNwYXJrUGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIHRvYXN0czogRmxvYXRpbmdUb2FzdFtdID0gW107XG4gIHByaXZhdGUgdGltZVNlYyA9IDA7XG4gIHByaXZhdGUgbGV2ZWxFbGFwc2VkU2VjID0gMDtcbiAgcHJpdmF0ZSBsYXN0RnJhbWVNcyA9IDA7XG4gIHByaXZhdGUgcmFmSWQgPSAwO1xuXG4gIC8vIFZlcmlmaWNhdGlvbiBhbmltYXRpb24gc3RhdGVcbiAgcHJpdmF0ZSB2ZXJpZnlpbmcgPSBmYWxzZTtcbiAgcHJpdmF0ZSB2ZXJpZnlSb3dJbmRleCA9IDA7XG4gIHByaXZhdGUgdmVyaWZ5VGltZXIgPSAwO1xuICBwcml2YXRlIHZlcmlmeVJlc3VsdHM6IFRydXRoUm93UmVzdWx0W10gPSBbXTtcbiAgcHJpdmF0ZSB2ZXJpZnlIaWdobGlnaHRlZFJvdyA9IC0xO1xuICBwcml2YXRlIHZlcmlmeVJvd1N0YXRlczogQXJyYXk8J3BlbmRpbmcnIHwgJ3Bhc3MnIHwgJ2ZhaWwnPiA9IFtdO1xuXG4gIHByaXZhdGUgc2F2ZURhdGE6IFNhdmVEYXRhID0gc3RydWN0dXJlZENsb25lKERFRkFVTFRfU0FWRSk7XG4gIHByaXZhdGUgdW5zdWJzY3JpYmVBdXRvU2F2ZTogKCgpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG5cbiAgLy8gRE9NIEVsZW1lbnRzXG4gIHByaXZhdGUgZWxUaXRsZU92ZXJsYXkhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbExldmVsQmFkZ2UhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbExldmVsVGl0bGUhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFNwZWNGb3JtdWxhITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxUaW1lciE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsV2lyZUxlbiE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsU2NvcmUhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFRydXRoQm9keSE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsVHJ1dGhIZWFkITogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxUcnV0aFN1bW1hcnkhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFZlcmlmeUJ0biE6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsR2F0ZURvY2shOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbE11dGVCdG4hOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEhpbnRCb3ghOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFZpY3RvcnlNb2RhbCE6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsTGV2ZWxzTW9kYWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbExldmVsc0dyaWQhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFRydXRoUGFuZWwhOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFRydXRoVG9nZ2xlQnRuITogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIHRoaXMucmVuZGVyZXIgPSBuZXcgQm9hcmRSZW5kZXJlcihjYW52YXMpO1xuICAgIHRoaXMuc291bmQgPSBuZXcgU291bmRDb250cm9sbGVyKCk7XG4gICAgdGhpcy5iaW5kRG9tKCk7XG4gICAgdGhpcy5zZXR1cERlbW9Cb2FyZCgpO1xuICAgIHRoaXMuYmluZEV2ZW50cygpO1xuICAgIHRoaXMucmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0IGN1cnJlbnRMZXZlbCgpOiBMZXZlbERlZiB7XG4gICAgcmV0dXJuIExFVkVMU1t0aGlzLmxldmVsSWR4XTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZERvbSgpOiB2b2lkIHtcbiAgICBjb25zdCBxID0gPFQgZXh0ZW5kcyBIVE1MRWxlbWVudD4oaWQ6IHN0cmluZyk6IFQgPT4ge1xuICAgICAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gICAgICBpZiAoIWVsKSB0aHJvdyBuZXcgRXJyb3IoYE1pc3NpbmcgRE9NIGVsZW1lbnQgIyR7aWR9YCk7XG4gICAgICByZXR1cm4gZWwgYXMgVDtcbiAgICB9O1xuICAgIHRoaXMuZWxUaXRsZU92ZXJsYXkgPSBxKCd0aXRsZS1vdmVybGF5Jyk7XG4gICAgdGhpcy5lbExldmVsQmFkZ2UgPSBxKCdodWQtbGV2ZWwtYmFkZ2UnKTtcbiAgICB0aGlzLmVsTGV2ZWxUaXRsZSA9IHEoJ2h1ZC1sZXZlbC10aXRsZScpO1xuICAgIHRoaXMuZWxTcGVjRm9ybXVsYSA9IHEoJ2h1ZC1zcGVjLWZvcm11bGEnKTtcbiAgICB0aGlzLmVsVGltZXIgPSBxKCdodWQtdGltZXInKTtcbiAgICB0aGlzLmVsV2lyZUxlbiA9IHEoJ2h1ZC13aXJlLWxlbicpO1xuICAgIHRoaXMuZWxTY29yZSA9IHEoJ2h1ZC1zY29yZScpO1xuICAgIHRoaXMuZWxUcnV0aEhlYWQgPSBxKCd0cnV0aC10aGVhZCcpO1xuICAgIHRoaXMuZWxUcnV0aEJvZHkgPSBxKCd0cnV0aC10Ym9keScpO1xuICAgIHRoaXMuZWxUcnV0aFN1bW1hcnkgPSBxKCd0cnV0aC1zdW1tYXJ5Jyk7XG4gICAgdGhpcy5lbFZlcmlmeUJ0biA9IHE8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tdmVyaWZ5Jyk7XG4gICAgdGhpcy5lbEdhdGVEb2NrID0gcSgnZ2F0ZS1kb2NrJyk7XG4gICAgdGhpcy5lbE11dGVCdG4gPSBxPEhUTUxCdXR0b25FbGVtZW50PignYnRuLW11dGUnKTtcbiAgICB0aGlzLmVsSGludEJveCA9IHEoJ2hpbnQtYmFubmVyJyk7XG4gICAgdGhpcy5lbFZpY3RvcnlNb2RhbCA9IHEoJ3ZpY3RvcnktbW9kYWwnKTtcbiAgICB0aGlzLmVsTGV2ZWxzTW9kYWwgPSBxKCdsZXZlbHMtbW9kYWwnKTtcbiAgICB0aGlzLmVsTGV2ZWxzR3JpZCA9IHEoJ2xldmVscy1ncmlkJyk7XG4gICAgdGhpcy5lbFRydXRoUGFuZWwgPSBxKCd0cnV0aC1wYW5lbCcpO1xuICAgIHRoaXMuZWxUcnV0aFRvZ2dsZUJ0biA9IHE8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tdHJ1dGgtdG9nZ2xlJyk7XG4gIH1cblxuICBhc3luYyBpbml0KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuc291bmQuaW5pdCgpO1xuICAgIGF3YWl0IHRoaXMuaHlkcmF0ZVNhdmUoKTtcbiAgICB0aGlzLnVwZGF0ZU11dGVVaSgpO1xuXG4gICAgdGhpcy51bnN1YnNjcmliZUF1dG9TYXZlID0gcmVnaXN0ZXJBdXRvU2F2ZSgoKSA9PiAoe1xuICAgICAgYmluYXJ5X2dyZWVuaG91c2Vfc2F2ZTogdGhpcy5zYXZlRGF0YSxcbiAgICB9KSwgeyBpbnRlcnZhbE1zOiAxMDAwMCB9KTtcblxuICAgIGNvbnN0IHN0YWdlID0gdGhpcy5jYW52YXMucGFyZW50RWxlbWVudDtcbiAgICBpZiAoc3RhZ2UgJiYgdHlwZW9mIFJlc2l6ZU9ic2VydmVyICE9PSAndW5kZWZpbmVkJykge1xuICAgICAgY29uc3Qgcm8gPSBuZXcgUmVzaXplT2JzZXJ2ZXIoKCkgPT4gdGhpcy5oYW5kbGVSZXNpemUoKSk7XG4gICAgICByby5vYnNlcnZlKHN0YWdlKTtcbiAgICB9XG5cbiAgICB0aGlzLmhhbmRsZVJlc2l6ZSgpO1xuICAgIHRoaXMubGFzdEZyYW1lTXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICB0aGlzLmxvb3AodGhpcy5sYXN0RnJhbWVNcyk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGh5ZHJhdGVTYXZlKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByYXcgPSBhd2FpdCBsb2FkU3RhdGU8UGFydGlhbDxTYXZlRGF0YT4+KCdiaW5hcnlfZ3JlZW5ob3VzZV9zYXZlJywgREVGQVVMVF9TQVZFKTtcbiAgICAgIGlmIChyYXcgJiYgdHlwZW9mIHJhdyA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgdGhpcy5zYXZlRGF0YSA9IHtcbiAgICAgICAgICBzY2hlbWFWZXJzaW9uOiAxLFxuICAgICAgICAgIHVubG9ja2VkTGV2ZWw6IE51bWJlci5pc0Zpbml0ZShyYXcudW5sb2NrZWRMZXZlbClcbiAgICAgICAgICAgID8gTWF0aC5tYXgoMSwgTWF0aC5taW4oTEVWRUxTLmxlbmd0aCwgTnVtYmVyKHJhdy51bmxvY2tlZExldmVsKSkpXG4gICAgICAgICAgICA6IDEsXG4gICAgICAgICAgdG90YWxTY29yZTogTnVtYmVyLmlzRmluaXRlKHJhdy50b3RhbFNjb3JlKSA/IE51bWJlcihyYXcudG90YWxTY29yZSkgOiAwLFxuICAgICAgICAgIGxldmVsczogcmF3LmxldmVscyAmJiB0eXBlb2YgcmF3LmxldmVscyA9PT0gJ29iamVjdCcgPyB7IC4uLnJhdy5sZXZlbHMgfSA6IHt9LFxuICAgICAgICB9O1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgdGhpcy5zYXZlRGF0YSA9IHN0cnVjdHVyZWRDbG9uZShERUZBVUxUX1NBVkUpO1xuICAgIH1cbiAgICB0aGlzLmVsU2NvcmUudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5zYXZlRGF0YS50b3RhbFNjb3JlKTtcbiAgfVxuXG4gIHByaXZhdGUgcGVyc2lzdFNhdmUoKTogdm9pZCB7XG4gICAgc2F2ZVN0YXRlKCdiaW5hcnlfZ3JlZW5ob3VzZV9zYXZlJywgdGhpcy5zYXZlRGF0YSkuY2F0Y2goKCkgPT4ge30pO1xuICB9XG5cbiAgLyoqIFNldHMgdXAgYSBsaXZlIGFuaW1hdGVkIGRlbW8gY2lyY3VpdCBvbiB0aGUgYm9hcmQgYmVoaW5kIHRoZSB0aXRsZSBvdmVybGF5ICovXG4gIHByaXZhdGUgc2V0dXBEZW1vQm9hcmQoKTogdm9pZCB7XG4gICAgZG9jdW1lbnQuYm9keS5jbGFzc0xpc3QuYWRkKCdvbi10aXRsZScpO1xuICAgIHRoaXMubGV2ZWxJZHggPSAwO1xuICAgIHRoaXMuaW5wdXRCaXRzID0gWzEsIDBdO1xuICAgIHRoaXMuZ2F0ZXMgPSBbXG4gICAgICB7IGlkOiAnZGVtb19ub3QnLCB0eXBlOiAnTk9UJywgY29sOiAxLCByb3c6IDIgfSxcbiAgICAgIHsgaWQ6ICdkZW1vX2FuZCcsIHR5cGU6ICdBTkQnLCBjb2w6IDMsIHJvdzogMSB9LFxuICAgIF07XG4gICAgdGhpcy53aXJlcyA9IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdkdzEnLFxuICAgICAgICBmcm9tOiB7IGtpbmQ6ICdib2FyZF9pbicsIG5vZGVJZDogJzAnLCBwaW5JbmRleDogMCB9LFxuICAgICAgICB0bzogeyBraW5kOiAnZ2F0ZV9pbicsIG5vZGVJZDogJ2RlbW9fYW5kJywgcGluSW5kZXg6IDAgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnZHcyJyxcbiAgICAgICAgZnJvbTogeyBraW5kOiAnYm9hcmRfaW4nLCBub2RlSWQ6ICcxJywgcGluSW5kZXg6IDAgfSxcbiAgICAgICAgdG86IHsga2luZDogJ2dhdGVfaW4nLCBub2RlSWQ6ICdkZW1vX25vdCcsIHBpbkluZGV4OiAwIH0sXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2R3MycsXG4gICAgICAgIGZyb206IHsga2luZDogJ2dhdGVfb3V0Jywgbm9kZUlkOiAnZGVtb19ub3QnLCBwaW5JbmRleDogMCB9LFxuICAgICAgICB0bzogeyBraW5kOiAnZ2F0ZV9pbicsIG5vZGVJZDogJ2RlbW9fYW5kJywgcGluSW5kZXg6IDEgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnZHc0JyxcbiAgICAgICAgZnJvbTogeyBraW5kOiAnZ2F0ZV9vdXQnLCBub2RlSWQ6ICdkZW1vX2FuZCcsIHBpbkluZGV4OiAwIH0sXG4gICAgICAgIHRvOiB7IGtpbmQ6ICdib2FyZF9vdXQnLCBub2RlSWQ6ICcwJywgcGluSW5kZXg6IDAgfSxcbiAgICAgIH0sXG4gICAgXTtcbiAgICB0aGlzLnJlZnJlc2hIdWRBbmRUcnV0aFRhYmxlKCk7XG4gIH1cblxuICBzdGFydEdhbWUobGV2ZWxJbmRleD86IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLnNvdW5kLnBsYXlVaSgpO1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIGRvY3VtZW50LmJvZHkuY2xhc3NMaXN0LnJlbW92ZSgnb24tdGl0bGUnKTtcbiAgICB0aGlzLmVsVGl0bGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZWxWaWN0b3J5TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5lbExldmVsc01vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIGNvbnN0IGlkeCA9IGxldmVsSW5kZXggPz8gTWF0aC5taW4odGhpcy5zYXZlRGF0YS51bmxvY2tlZExldmVsIC0gMSwgTEVWRUxTLmxlbmd0aCAtIDEpO1xuICAgIHRoaXMubG9hZExldmVsKE1hdGgubWF4KDAsIE1hdGgubWluKExFVkVMUy5sZW5ndGggLSAxLCBpZHgpKSk7XG4gIH1cblxuICBsb2FkTGV2ZWwoaW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMubGV2ZWxJZHggPSBNYXRoLm1heCgwLCBNYXRoLm1pbihMRVZFTFMubGVuZ3RoIC0gMSwgaW5kZXgpKTtcbiAgICBjb25zdCBsdmwgPSB0aGlzLmN1cnJlbnRMZXZlbDtcbiAgICB0aGlzLmdhdGVzID0gW107XG4gICAgdGhpcy53aXJlcyA9IFtdO1xuICAgIHRoaXMudW5kb1N0YWNrID0gW107XG4gICAgdGhpcy5pbnB1dEJpdHMgPSBsdmwuaW5wdXRzLm1hcCgoKSA9PiAwKTtcbiAgICAvLyBTdGFydCBsZXZlbCAxIHdpdGggRFJZPTEsIFJBSU49MCBzbyBwbGF5ZXIgaW1tZWRpYXRlbHkgc2VlcyBsaXZlIGN5YW4gdnMgYW1iZXIgaW5wdXRzXG4gICAgaWYgKGx2bC5pZCA9PT0gMSAmJiB0aGlzLmlucHV0Qml0cy5sZW5ndGggPj0gMikge1xuICAgICAgdGhpcy5pbnB1dEJpdHNbMF0gPSAxO1xuICAgICAgdGhpcy5pbnB1dEJpdHNbMV0gPSAwO1xuICAgIH1cbiAgICB0aGlzLnNlbGVjdGVkR2F0ZUlkID0gbnVsbDtcbiAgICB0aGlzLmFjdGl2ZVdpcmVTdGFydCA9IG51bGw7XG4gICAgdGhpcy5kcmFnZ2luZ0dhdGUgPSBudWxsO1xuICAgIHRoaXMudG9vbE1vZGUgPSAnc2VsZWN0JztcbiAgICB0aGlzLmxldmVsRWxhcHNlZFNlYyA9IDA7XG4gICAgdGhpcy52ZXJpZnlpbmcgPSBmYWxzZTtcbiAgICB0aGlzLnZlcmlmeUhpZ2hsaWdodGVkUm93ID0gLTE7XG4gICAgdGhpcy52ZXJpZnlSb3dTdGF0ZXMgPSBbXTtcbiAgICB0aGlzLnNwYXJrcyA9IFtdO1xuICAgIHRoaXMudG9hc3RzID0gW107XG4gICAgdGhpcy5lbEhpbnRCb3guY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5lbFZpY3RvcnlNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsTGV2ZWxzTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG5cbiAgICB0aGlzLmhhbmRsZVJlc2l6ZSgpO1xuICAgIHRoaXMucmVuZGVyR2F0ZURvY2soKTtcbiAgICB0aGlzLnJlZnJlc2hIdWRBbmRUcnV0aFRhYmxlKCk7XG4gIH1cblxuICBwcml2YXRlIHB1c2hVbmRvKCk6IHZvaWQge1xuICAgIHRoaXMudW5kb1N0YWNrLnB1c2goe1xuICAgICAgZ2F0ZXM6IHRoaXMuZ2F0ZXMubWFwKChnKSA9PiAoeyAuLi5nIH0pKSxcbiAgICAgIHdpcmVzOiB0aGlzLndpcmVzLm1hcCgodykgPT4gKHtcbiAgICAgICAgaWQ6IHcuaWQsXG4gICAgICAgIGZyb206IHsgLi4udy5mcm9tIH0sXG4gICAgICAgIHRvOiB7IC4uLncudG8gfSxcbiAgICAgIH0pKSxcbiAgICB9KTtcbiAgICBpZiAodGhpcy51bmRvU3RhY2subGVuZ3RoID4gNDApIHRoaXMudW5kb1N0YWNrLnNoaWZ0KCk7XG4gIH1cblxuICBwcml2YXRlIHVuZG8oKTogdm9pZCB7XG4gICAgaWYgKHRoaXMudmVyaWZ5aW5nIHx8IHRoaXMudW5kb1N0YWNrLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuICAgIGNvbnN0IHByZXYgPSB0aGlzLnVuZG9TdGFjay5wb3AoKSE7XG4gICAgdGhpcy5nYXRlcyA9IHByZXYuZ2F0ZXM7XG4gICAgdGhpcy53aXJlcyA9IHByZXYud2lyZXM7XG4gICAgdGhpcy5zZWxlY3RlZEdhdGVJZCA9IG51bGw7XG4gICAgdGhpcy5hY3RpdmVXaXJlU3RhcnQgPSBudWxsO1xuICAgIHRoaXMucmVzZXRWZXJpZnlWaXN1YWxzKCk7XG4gICAgdGhpcy5zb3VuZC5wbGF5V2lyZVJlbW92ZSgpO1xuICAgIHRoaXMucmVmcmVzaEh1ZEFuZFRydXRoVGFibGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJCb2FyZCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy52ZXJpZnlpbmcpIHJldHVybjtcbiAgICBpZiAodGhpcy5nYXRlcy5sZW5ndGggPT09IDAgJiYgdGhpcy53aXJlcy5sZW5ndGggPT09IDApIHJldHVybjtcbiAgICB0aGlzLnB1c2hVbmRvKCk7XG4gICAgdGhpcy5nYXRlcyA9IFtdO1xuICAgIHRoaXMud2lyZXMgPSBbXTtcbiAgICB0aGlzLnNlbGVjdGVkR2F0ZUlkID0gbnVsbDtcbiAgICB0aGlzLmFjdGl2ZVdpcmVTdGFydCA9IG51bGw7XG4gICAgdGhpcy5yZXNldFZlcmlmeVZpc3VhbHMoKTtcbiAgICB0aGlzLnNvdW5kLnBsYXlXaXJlUmVtb3ZlKCk7XG4gICAgdGhpcy5yZWZyZXNoSHVkQW5kVHJ1dGhUYWJsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZXNldFZlcmlmeVZpc3VhbHMoKTogdm9pZCB7XG4gICAgdGhpcy52ZXJpZnlpbmcgPSBmYWxzZTtcbiAgICB0aGlzLnZlcmlmeUhpZ2hsaWdodGVkUm93ID0gLTE7XG4gICAgdGhpcy52ZXJpZnlSb3dTdGF0ZXMgPSBbXTtcbiAgICB0aGlzLmVsVmVyaWZ5QnRuLmRpc2FibGVkID0gZmFsc2U7XG4gICAgdGhpcy5lbFZlcmlmeUJ0bi50ZXh0Q29udGVudCA9ICdWRVJJRlkgQ0lSQ1VJVCc7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckdhdGVEb2NrKCk6IHZvaWQge1xuICAgIGNvbnN0IGx2bCA9IHRoaXMuY3VycmVudExldmVsO1xuICAgIHRoaXMuZWxHYXRlRG9jay5pbm5lckhUTUwgPSAnJztcblxuICAgIC8vIFBvaW50ZXIgLyBXaXJlIHNlbGVjdCB0b29sXG4gICAgY29uc3Qgc2VsZWN0QnRuID0gdGhpcy5tYWtlVG9vbEJ1dHRvbignc2VsZWN0JywgJ1dJUkUnLCAnQ29ubmVjdCBwaW5zICYgZHJhZyBnYXRlcycpO1xuICAgIHRoaXMuZWxHYXRlRG9jay5hcHBlbmRDaGlsZChzZWxlY3RCdG4pO1xuXG4gICAgLy8gQWxsb3dlZCBsb2dpYyBnYXRlc1xuICAgIGZvciAoY29uc3QgZ3Qgb2YgbHZsLmFsbG93ZWRHYXRlcykge1xuICAgICAgY29uc3QgYnRuID0gdGhpcy5tYWtlR2F0ZUJ1dHRvbihndCk7XG4gICAgICB0aGlzLmVsR2F0ZURvY2suYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICB9XG5cbiAgICAvLyBEaXZpZGVyXG4gICAgY29uc3QgZGl2ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgZGl2LmNsYXNzTmFtZSA9ICdkb2NrLWRpdmlkZXInO1xuICAgIHRoaXMuZWxHYXRlRG9jay5hcHBlbmRDaGlsZChkaXYpO1xuXG4gICAgLy8gRXJhc2UgdG9vbFxuICAgIGNvbnN0IGVyYXNlQnRuID0gdGhpcy5tYWtlVG9vbEJ1dHRvbignZXJhc2UnLCAnRVJBU0UnLCAnQ2xpY2sgZ2F0ZSBvciB3aXJlIHRvIHJlbW92ZScpO1xuICAgIHRoaXMuZWxHYXRlRG9jay5hcHBlbmRDaGlsZChlcmFzZUJ0bik7XG5cbiAgICAvLyBVbmRvICYgQ2xlYXIgYWN0aW9uIGJ1dHRvbnNcbiAgICBjb25zdCB1bmRvQnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgdW5kb0J0bi5jbGFzc05hbWUgPSAnZG9jay1idG4gYWN0aW9uLWJ0bic7XG4gICAgdW5kb0J0bi50ZXh0Q29udGVudCA9ICdVTkRPJztcbiAgICB1bmRvQnRuLnRpdGxlID0gJ1VuZG8gbGFzdCBlZGl0IChDdHJsK1opJztcbiAgICB1bmRvQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy51bmRvKCkpO1xuICAgIHRoaXMuZWxHYXRlRG9jay5hcHBlbmRDaGlsZCh1bmRvQnRuKTtcblxuICAgIGNvbnN0IGNsZWFyQnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgY2xlYXJCdG4uY2xhc3NOYW1lID0gJ2RvY2stYnRuIGFjdGlvbi1idG4nO1xuICAgIGNsZWFyQnRuLnRleHRDb250ZW50ID0gJ0NMRUFSJztcbiAgICBjbGVhckJ0bi50aXRsZSA9ICdDbGVhciBicmVhZGJvYXJkJztcbiAgICBjbGVhckJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2xlYXJCb2FyZCgpKTtcbiAgICB0aGlzLmVsR2F0ZURvY2suYXBwZW5kQ2hpbGQoY2xlYXJCdG4pO1xuXG4gICAgdGhpcy51cGRhdGVEb2NrQWN0aXZlU3R5bGVzKCk7XG4gIH1cblxuICBwcml2YXRlIG1ha2VUb29sQnV0dG9uKG1vZGU6IFRvb2xNb2RlLCBsYWJlbDogc3RyaW5nLCB0aXRsZTogc3RyaW5nKTogSFRNTEJ1dHRvbkVsZW1lbnQge1xuICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgIGJ0bi5jbGFzc05hbWUgPSAnZG9jay1idG4nO1xuICAgIGJ0bi5kYXRhc2V0Lm1vZGUgPSBtb2RlO1xuICAgIGJ0bi50aXRsZSA9IHRpdGxlO1xuICAgIGJ0bi5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJkb2NrLWxhYmVsXCI+JHtsYWJlbH08L3NwYW4+YDtcbiAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaSgpO1xuICAgICAgdGhpcy50b29sTW9kZSA9IG1vZGU7XG4gICAgICB0aGlzLmFjdGl2ZVdpcmVTdGFydCA9IG51bGw7XG4gICAgICB0aGlzLnVwZGF0ZURvY2tBY3RpdmVTdHlsZXMoKTtcbiAgICB9KTtcbiAgICByZXR1cm4gYnRuO1xuICB9XG5cbiAgcHJpdmF0ZSBtYWtlR2F0ZUJ1dHRvbih0eXBlOiBHYXRlVHlwZSk6IEhUTUxCdXR0b25FbGVtZW50IHtcbiAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICBidG4uY2xhc3NOYW1lID0gJ2RvY2stYnRuIGdhdGUtYnRuJztcbiAgICBidG4uZGF0YXNldC5tb2RlID0gdHlwZTtcbiAgICBidG4udGl0bGUgPSBgUGxhY2UgJHt0eXBlfSBnYXRlIChjbGljayBvciBkcmFnIG9udG8gYm9hcmQpYDtcbiAgICBidG4uaW5uZXJIVE1MID0gYDxzcGFuIGNsYXNzPVwiZ2F0ZS1jaGlwLW1pbmlcIj4ke3RoaXMuZ2F0ZU1pbmlTdmcodHlwZSl9PC9zcGFuPjxzcGFuIGNsYXNzPVwiZG9jay1sYWJlbFwiPiR7dHlwZX08L3NwYW4+YDtcblxuICAgIC8vIFN1cHBvcnQgYm90aCBjbGljay10by1zZWxlY3QgQU5EIGRpcmVjdCBkcmFnLXRvLWJvYXJkXG4gICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMudmVyaWZ5aW5nKSByZXR1cm47XG4gICAgICB0aGlzLnNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLnRvb2xNb2RlID0gdHlwZTtcbiAgICAgIHRoaXMuYWN0aXZlV2lyZVN0YXJ0ID0gbnVsbDtcbiAgICAgIHRoaXMudXBkYXRlRG9ja0FjdGl2ZVN0eWxlcygpO1xuICAgICAgY29uc3QgcHQgPSB0aGlzLmNsaWVudFRvQ2FudmFzKGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICAgIHRoaXMuZHJhZ2dpbmdHYXRlID0ge1xuICAgICAgICBnYXRlSWQ6IG51bGwsXG4gICAgICAgIHR5cGUsXG4gICAgICAgIHg6IHB0LngsXG4gICAgICAgIHk6IHB0LnksXG4gICAgICAgIHNuYXBDZWxsOiB0aGlzLnJlbmRlcmVyLnBvaW50VG9DZWxsKHB0LCB0aGlzLmN1cnJlbnRMZXZlbCksXG4gICAgICAgIGNhbkRyb3A6IGZhbHNlLFxuICAgICAgfTtcbiAgICAgIHRoaXMudXBkYXRlRHJhZ1NuYXAocHQpO1xuICAgIH0pO1xuXG4gICAgcmV0dXJuIGJ0bjtcbiAgfVxuXG4gIHByaXZhdGUgZ2F0ZU1pbmlTdmcodHlwZTogR2F0ZVR5cGUpOiBzdHJpbmcge1xuICAgIHN3aXRjaCAodHlwZSkge1xuICAgICAgY2FzZSAnQU5EJzpcbiAgICAgICAgcmV0dXJuIGA8c3ZnIHZpZXdCb3g9XCIwIDAgMzYgMjJcIiB3aWR0aD1cIjI4XCIgaGVpZ2h0PVwiMTdcIj48cGF0aCBkPVwiTTUgMyBIMTggQTggOCAwIDAgMSAxOCAxOSBINSBaXCIgZmlsbD1cIm5vbmVcIiBzdHJva2U9XCJjdXJyZW50Q29sb3JcIiBzdHJva2Utd2lkdGg9XCIyLjJcIi8+PC9zdmc+YDtcbiAgICAgIGNhc2UgJ05BTkQnOlxuICAgICAgICByZXR1cm4gYDxzdmcgdmlld0JveD1cIjAgMCAzOCAyMlwiIHdpZHRoPVwiMzBcIiBoZWlnaHQ9XCIxN1wiPjxwYXRoIGQ9XCJNNCAzIEgxNiBBOCA4IDAgMCAxIDE2IDE5IEg0IFpcIiBmaWxsPVwibm9uZVwiIHN0cm9rZT1cImN1cnJlbnRDb2xvclwiIHN0cm9rZS13aWR0aD1cIjIuMlwiLz48Y2lyY2xlIGN4PVwiMjhcIiBjeT1cIjExXCIgcj1cIjNcIiBmaWxsPVwibm9uZVwiIHN0cm9rZT1cImN1cnJlbnRDb2xvclwiIHN0cm9rZS13aWR0aD1cIjIuMlwiLz48L3N2Zz5gO1xuICAgICAgY2FzZSAnT1InOlxuICAgICAgICByZXR1cm4gYDxzdmcgdmlld0JveD1cIjAgMCAzNiAyMlwiIHdpZHRoPVwiMjhcIiBoZWlnaHQ9XCIxN1wiPjxwYXRoIGQ9XCJNNSAzIFExOSAzIDMwIDExIFExOSAxOSA1IDE5IFExMiAxMSA1IDMgWlwiIGZpbGw9XCJub25lXCIgc3Ryb2tlPVwiY3VycmVudENvbG9yXCIgc3Ryb2tlLXdpZHRoPVwiMi4yXCIvPjwvc3ZnPmA7XG4gICAgICBjYXNlICdYT1InOlxuICAgICAgICByZXR1cm4gYDxzdmcgdmlld0JveD1cIjAgMCAzOCAyMlwiIHdpZHRoPVwiMzBcIiBoZWlnaHQ9XCIxN1wiPjxwYXRoIGQ9XCJNNCAzIFExMCAxMSA0IDE5XCIgZmlsbD1cIm5vbmVcIiBzdHJva2U9XCJjdXJyZW50Q29sb3JcIiBzdHJva2Utd2lkdGg9XCIyLjJcIi8+PHBhdGggZD1cIk05IDMgUTIyIDMgMzIgMTEgUTIyIDE5IDkgMTkgUTE1IDExIDkgMyBaXCIgZmlsbD1cIm5vbmVcIiBzdHJva2U9XCJjdXJyZW50Q29sb3JcIiBzdHJva2Utd2lkdGg9XCIyLjJcIi8+PC9zdmc+YDtcbiAgICAgIGNhc2UgJ05PVCc6XG4gICAgICAgIHJldHVybiBgPHN2ZyB2aWV3Qm94PVwiMCAwIDM2IDIyXCIgd2lkdGg9XCIyOFwiIGhlaWdodD1cIjE3XCI+PHBhdGggZD1cIk02IDMgTDIzIDExIEw2IDE5IFpcIiBmaWxsPVwibm9uZVwiIHN0cm9rZT1cImN1cnJlbnRDb2xvclwiIHN0cm9rZS13aWR0aD1cIjIuMlwiLz48Y2lyY2xlIGN4PVwiMjdcIiBjeT1cIjExXCIgcj1cIjNcIiBmaWxsPVwibm9uZVwiIHN0cm9rZT1cImN1cnJlbnRDb2xvclwiIHN0cm9rZS13aWR0aD1cIjIuMlwiLz48L3N2Zz5gO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlRG9ja0FjdGl2ZVN0eWxlcygpOiB2b2lkIHtcbiAgICBjb25zdCBidG5zID0gdGhpcy5lbEdhdGVEb2NrLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcuZG9jay1idG5bZGF0YS1tb2RlXScpO1xuICAgIGJ0bnMuZm9yRWFjaCgoYikgPT4ge1xuICAgICAgYi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBiLmRhdGFzZXQubW9kZSA9PT0gdGhpcy50b29sTW9kZSk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRFdmVudHMoKTogdm9pZCB7XG4gICAgLy8gVGl0bGUgQ1RBXG4gICAgY29uc3Qgc3RhcnRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0Jyk7XG4gICAgc3RhcnRCdG4/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdGFydEdhbWUoKSk7XG4gICAgdGhpcy5lbFRpdGxlT3ZlcmxheS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICBpZiAoZS50YXJnZXQgPT09IHRoaXMuZWxUaXRsZU92ZXJsYXkpIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgfSk7XG5cbiAgICAvLyBUb3AgYmFyIGNvbnRyb2xzXG4gICAgdGhpcy5lbE11dGVCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMudXBkYXRlTXV0ZVVpKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWxldmVscycpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuc291bmQucGxheVVpKCk7XG4gICAgICB0aGlzLm9wZW5MZXZlbHNNb2RhbCgpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1oaW50Jyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWkoKTtcbiAgICAgIHRoaXMuZWxIaW50Qm94LnRleHRDb250ZW50ID0gYEhJTlQ6ICR7dGhpcy5jdXJyZW50TGV2ZWwuaGludH1gO1xuICAgICAgdGhpcy5lbEhpbnRCb3guY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJyk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVsVmVyaWZ5QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zdGFydFZlcmlmaWNhdGlvbigpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbFRydXRoVG9nZ2xlQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWkoKTtcbiAgICAgIHRoaXMuZWxUcnV0aFBhbmVsLmNsYXNzTGlzdC50b2dnbGUoJ2RyYXdlci1vcGVuJyk7XG4gICAgfSk7XG5cbiAgICAvLyBWaWN0b3J5IG1vZGFsIGJ1dHRvbnNcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW5leHQtbGV2ZWwnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaSgpO1xuICAgICAgaWYgKHRoaXMubGV2ZWxJZHggKyAxIDwgTEVWRUxTLmxlbmd0aCkge1xuICAgICAgICB0aGlzLmxvYWRMZXZlbCh0aGlzLmxldmVsSWR4ICsgMSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLm9wZW5MZXZlbHNNb2RhbCgpO1xuICAgICAgfVxuICAgIH0pO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVwbGF5LWxldmVsJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWkoKTtcbiAgICAgIHRoaXMubG9hZExldmVsKHRoaXMubGV2ZWxJZHgpO1xuICAgIH0pO1xuXG4gICAgLy8gQ2xvc2UgbGV2ZWxzIG1vZGFsXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1jbG9zZS1sZXZlbHMnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaSgpO1xuICAgICAgdGhpcy5lbExldmVsc01vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH0pO1xuXG4gICAgLy8gQ2FudmFzIHBvaW50ZXIgZXZlbnRzXG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4gdGhpcy5vbkNhbnZhc1BvaW50ZXJEb3duKGUpKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCAoZSkgPT4gdGhpcy5vbldpbmRvd1BvaW50ZXJNb3ZlKGUpKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgKGUpID0+IHRoaXMub25XaW5kb3dQb2ludGVyVXAoZSkpO1xuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ2NvbnRleHRtZW51JywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHRoaXMub25DYW52YXNSaWdodENsaWNrKGUpO1xuICAgIH0pO1xuXG4gICAgLy8gS2V5Ym9hcmQgc2hvcnRjdXRzXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICBpZiAoKGUuY3RybEtleSB8fCBlLm1ldGFLZXkpICYmIGUua2V5LnRvTG93ZXJDYXNlKCkgPT09ICd6Jykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMudW5kbygpO1xuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0VzY2FwZScpIHtcbiAgICAgICAgdGhpcy5hY3RpdmVXaXJlU3RhcnQgPSBudWxsO1xuICAgICAgICB0aGlzLmRyYWdnaW5nR2F0ZSA9IG51bGw7XG4gICAgICAgIHRoaXMudG9vbE1vZGUgPSAnc2VsZWN0JztcbiAgICAgICAgdGhpcy51cGRhdGVEb2NrQWN0aXZlU3R5bGVzKCk7XG4gICAgICB9IGVsc2UgaWYgKChlLmtleSA9PT0gJ0RlbGV0ZScgfHwgZS5rZXkgPT09ICdCYWNrc3BhY2UnKSAmJiB0aGlzLnNlbGVjdGVkR2F0ZUlkKSB7XG4gICAgICAgIHRoaXMucmVtb3ZlR2F0ZSh0aGlzLnNlbGVjdGVkR2F0ZUlkKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdFbnRlcicgJiYgIXRoaXMudmVyaWZ5aW5nKSB7XG4gICAgICAgIHRoaXMuc3RhcnRWZXJpZmljYXRpb24oKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCAoKSA9PiB0aGlzLmhhbmRsZVJlc2l6ZSgpKTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IHN0YWdlID0gdGhpcy5jYW52YXMucGFyZW50RWxlbWVudDtcbiAgICBpZiAoIXN0YWdlKSByZXR1cm47XG4gICAgY29uc3QgcmVjdCA9IHN0YWdlLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIHRoaXMucmVuZGVyZXIucmVzaXplKHJlY3Qud2lkdGgsIHJlY3QuaGVpZ2h0LCB0aGlzLmN1cnJlbnRMZXZlbCk7XG4gICAgdGhpcy51cGRhdGVXaXJlTGVuZ3RoRGlzcGxheSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGllbnRUb0NhbnZhcyhjbGllbnRYOiBudW1iZXIsIGNsaWVudFk6IG51bWJlcik6IFBvaW50MkQge1xuICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICByZXR1cm4ge1xuICAgICAgeDogY2xpZW50WCAtIHJlY3QubGVmdCxcbiAgICAgIHk6IGNsaWVudFkgLSByZWN0LnRvcCxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBpc0NlbGxPY2N1cGllZChjb2w6IG51bWJlciwgcm93OiBudW1iZXIsIGlnbm9yZUdhdGVJZDogc3RyaW5nIHwgbnVsbCA9IG51bGwpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5nYXRlcy5zb21lKFxuICAgICAgKGcpID0+IGcuY29sID09PSBjb2wgJiYgZy5yb3cgPT09IHJvdyAmJiBnLmlkICE9PSBpZ25vcmVHYXRlSWQsXG4gICAgKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlRHJhZ1NuYXAocHQ6IFBvaW50MkQpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuZHJhZ2dpbmdHYXRlKSByZXR1cm47XG4gICAgdGhpcy5kcmFnZ2luZ0dhdGUueCA9IHB0Lng7XG4gICAgdGhpcy5kcmFnZ2luZ0dhdGUueSA9IHB0Lnk7XG4gICAgY29uc3QgY2VsbCA9IHRoaXMucmVuZGVyZXIucG9pbnRUb0NlbGwocHQsIHRoaXMuY3VycmVudExldmVsKTtcbiAgICB0aGlzLmRyYWdnaW5nR2F0ZS5zbmFwQ2VsbCA9IGNlbGw7XG4gICAgdGhpcy5kcmFnZ2luZ0dhdGUuY2FuRHJvcCA9XG4gICAgICBjZWxsICE9PSBudWxsICYmICF0aGlzLmlzQ2VsbE9jY3VwaWVkKGNlbGwuY29sLCBjZWxsLnJvdywgdGhpcy5kcmFnZ2luZ0dhdGUuZ2F0ZUlkKTtcbiAgfVxuXG4gIHByaXZhdGUgb25DYW52YXNQb2ludGVyRG93bihlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAoZS5idXR0b24gPT09IDIpIHJldHVybjsgLy8gaGFuZGxlZCBieSBjb250ZXh0bWVudVxuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMudmVyaWZ5aW5nKSByZXR1cm47XG4gICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuXG4gICAgY29uc3QgcHQgPSB0aGlzLmNsaWVudFRvQ2FudmFzKGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB0aGlzLnBvaW50ZXJQb3MgPSBwdDtcbiAgICB0aGlzLnBvaW50ZXJEb3duUG9zID0gcHQ7XG5cbiAgICAvLyAxLiBDaGVjayBwaW4gaGl0IGZpcnN0IChhbHdheXMgYWxsb3dzIHdpcmluZyBldmVuIGlmIGEgZ2F0ZSB0b29sIHdhcyBzZWxlY3RlZCwgdW5sZXNzIEVyYXNlIG1vZGUpXG4gICAgY29uc3QgcGluID0gdGhpcy5yZW5kZXJlci5oaXRUZXN0UGluKHB0LCB0aGlzLmN1cnJlbnRMZXZlbCwgdGhpcy5nYXRlcyk7XG4gICAgaWYgKHBpbiAmJiB0aGlzLnRvb2xNb2RlICE9PSAnZXJhc2UnKSB7XG4gICAgICBpZiAodGhpcy5hY3RpdmVXaXJlU3RhcnQpIHtcbiAgICAgICAgdGhpcy5hdHRlbXB0Q29ubmVjdFBpbnModGhpcy5hY3RpdmVXaXJlU3RhcnQsIHBpbiwgcHQpO1xuICAgICAgICB0aGlzLmFjdGl2ZVdpcmVTdGFydCA9IG51bGw7XG4gICAgICAgIHRoaXMucG9pbnRlckRvd25QaW4gPSBudWxsO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5hY3RpdmVXaXJlU3RhcnQgPSBwaW47XG4gICAgICAgIHRoaXMucG9pbnRlckRvd25QaW4gPSBwaW47XG4gICAgICAgIHRoaXMuc291bmQucGxheVdpcmVTdGFydCgpO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIDIuIENoZWNrIGxlZnQtcmFpbCBpbnB1dCBzd2l0Y2ggdG9nZ2xlXG4gICAgY29uc3Qgc3dpdGNoSWR4ID0gdGhpcy5yZW5kZXJlci5oaXRUZXN0SW5wdXRTd2l0Y2gocHQsIHRoaXMuY3VycmVudExldmVsKTtcbiAgICBpZiAoc3dpdGNoSWR4ID49IDApIHtcbiAgICAgIHRoaXMuYWN0aXZlV2lyZVN0YXJ0ID0gbnVsbDtcbiAgICAgIHRoaXMuaW5wdXRCaXRzW3N3aXRjaElkeF0gPSB0aGlzLmlucHV0Qml0c1tzd2l0Y2hJZHhdID8gMCA6IDE7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlUb2dnbGUodGhpcy5pbnB1dEJpdHNbc3dpdGNoSWR4XSA9PT0gMSk7XG4gICAgICB0aGlzLnJlZnJlc2hIdWRBbmRUcnV0aFRhYmxlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gMy4gRXJhc2UgbW9kZTogcmVtb3ZlIGdhdGUgb3Igd2lyZVxuICAgIGlmICh0aGlzLnRvb2xNb2RlID09PSAnZXJhc2UnKSB7XG4gICAgICBjb25zdCBoaXRHYXRlID0gdGhpcy5yZW5kZXJlci5oaXRUZXN0R2F0ZShwdCwgdGhpcy5nYXRlcyk7XG4gICAgICBpZiAoaGl0R2F0ZSkge1xuICAgICAgICB0aGlzLnJlbW92ZUdhdGUoaGl0R2F0ZS5pZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IGhpdFdpcmUgPSB0aGlzLnJlbmRlcmVyLmhpdFRlc3RXaXJlKHB0LCB0aGlzLmN1cnJlbnRMZXZlbCwgdGhpcy5nYXRlcywgdGhpcy53aXJlcyk7XG4gICAgICBpZiAoaGl0V2lyZSkge1xuICAgICAgICB0aGlzLnJlbW92ZVdpcmUoaGl0V2lyZS5pZCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyA0LiBDbGlja2luZyBhbiBleGlzdGluZyBnYXRlIC0+IHNlbGVjdCAmIGJlZ2luIGRyYWcgbW92ZVxuICAgIGNvbnN0IGhpdEdhdGUgPSB0aGlzLnJlbmRlcmVyLmhpdFRlc3RHYXRlKHB0LCB0aGlzLmdhdGVzKTtcbiAgICBpZiAoaGl0R2F0ZSkge1xuICAgICAgdGhpcy5hY3RpdmVXaXJlU3RhcnQgPSBudWxsO1xuICAgICAgdGhpcy5zZWxlY3RlZEdhdGVJZCA9IGhpdEdhdGUuaWQ7XG4gICAgICB0aGlzLmRyYWdnaW5nR2F0ZSA9IHtcbiAgICAgICAgZ2F0ZUlkOiBoaXRHYXRlLmlkLFxuICAgICAgICB0eXBlOiBoaXRHYXRlLnR5cGUsXG4gICAgICAgIHg6IHB0LngsXG4gICAgICAgIHk6IHB0LnksXG4gICAgICAgIHNuYXBDZWxsOiB7IGNvbDogaGl0R2F0ZS5jb2wsIHJvdzogaGl0R2F0ZS5yb3cgfSxcbiAgICAgICAgY2FuRHJvcDogdHJ1ZSxcbiAgICAgIH07XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gNS4gQ2xpY2tpbmcgYSB3aXJlIGluIHNlbGVjdCBtb2RlIHdoZW4gbm8gd2lyZSBpcyBhY3RpdmU/IENhbmNlbCBhY3RpdmUgd2lyZSwgb3IgcGxhY2UgZ2F0ZSBpZiBnYXRlIHRvb2wgYWN0aXZlXG4gICAgaWYgKHRoaXMuYWN0aXZlV2lyZVN0YXJ0KSB7XG4gICAgICB0aGlzLmFjdGl2ZVdpcmVTdGFydCA9IG51bGw7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMudG9vbE1vZGUgIT09ICdzZWxlY3QnKSB7XG4gICAgICBjb25zdCBjZWxsID0gdGhpcy5yZW5kZXJlci5wb2ludFRvQ2VsbChwdCwgdGhpcy5jdXJyZW50TGV2ZWwpO1xuICAgICAgaWYgKGNlbGwgJiYgIXRoaXMuaXNDZWxsT2NjdXBpZWQoY2VsbC5jb2wsIGNlbGwucm93KSkge1xuICAgICAgICB0aGlzLnBsYWNlTmV3R2F0ZSh0aGlzLnRvb2xNb2RlLCBjZWxsLmNvbCwgY2VsbC5yb3cpO1xuICAgICAgfSBlbHNlIGlmIChjZWxsKSB7XG4gICAgICAgIHRoaXMuc3Bhd25TcGFya3MocHQueCwgcHQueSwgJ0NFTEwgT0NDVVBJRUQnLCAnI2ZmOWUyYycpO1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlTcGFyaygpO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIHRoaXMuc2VsZWN0ZWRHYXRlSWQgPSBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBvbldpbmRvd1BvaW50ZXJNb3ZlKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgY29uc3QgcHQgPSB0aGlzLmNsaWVudFRvQ2FudmFzKGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB0aGlzLnBvaW50ZXJQb3MgPSBwdDtcblxuICAgIGlmICh0aGlzLmRyYWdnaW5nR2F0ZSkge1xuICAgICAgdGhpcy51cGRhdGVEcmFnU25hcChwdCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgdGhpcy5ob3ZlcmVkUGluID0gdGhpcy5yZW5kZXJlci5oaXRUZXN0UGluKHB0LCB0aGlzLmN1cnJlbnRMZXZlbCwgdGhpcy5nYXRlcyk7XG4gICAgdGhpcy5ob3ZlcmVkR2F0ZUlkID0gdGhpcy5ob3ZlcmVkUGluXG4gICAgICA/IG51bGxcbiAgICAgIDogKHRoaXMucmVuZGVyZXIuaGl0VGVzdEdhdGUocHQsIHRoaXMuZ2F0ZXMpPy5pZCA/PyBudWxsKTtcbiAgICB0aGlzLmhvdmVyZWRXaXJlSWQgPVxuICAgICAgdGhpcy5ob3ZlcmVkUGluIHx8IHRoaXMuaG92ZXJlZEdhdGVJZFxuICAgICAgICA/IG51bGxcbiAgICAgICAgOiAodGhpcy5yZW5kZXJlci5oaXRUZXN0V2lyZShwdCwgdGhpcy5jdXJyZW50TGV2ZWwsIHRoaXMuZ2F0ZXMsIHRoaXMud2lyZXMpPy5pZCA/PyBudWxsKTtcbiAgICB0aGlzLmhvdmVyZWRDZWxsID0gdGhpcy5yZW5kZXJlci5wb2ludFRvQ2VsbChwdCwgdGhpcy5jdXJyZW50TGV2ZWwpO1xuICB9XG5cbiAgcHJpdmF0ZSBvbldpbmRvd1BvaW50ZXJVcChlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IHB0ID0gdGhpcy5jbGllbnRUb0NhbnZhcyhlLmNsaWVudFgsIGUuY2xpZW50WSk7XG5cbiAgICAvLyBGaW5pc2ggZ2F0ZSBkcmFnLWFuZC1kcm9wXG4gICAgaWYgKHRoaXMuZHJhZ2dpbmdHYXRlKSB7XG4gICAgICB0aGlzLnVwZGF0ZURyYWdTbmFwKHB0KTtcbiAgICAgIGNvbnN0IGRyYWcgPSB0aGlzLmRyYWdnaW5nR2F0ZTtcbiAgICAgIHRoaXMuZHJhZ2dpbmdHYXRlID0gbnVsbDtcblxuICAgICAgaWYgKGRyYWcuc25hcENlbGwgJiYgZHJhZy5jYW5Ecm9wKSB7XG4gICAgICAgIGlmIChkcmFnLmdhdGVJZCkge1xuICAgICAgICAgIGNvbnN0IGV4aXN0aW5nID0gdGhpcy5nYXRlcy5maW5kKChnKSA9PiBnLmlkID09PSBkcmFnLmdhdGVJZCk7XG4gICAgICAgICAgaWYgKGV4aXN0aW5nICYmIChleGlzdGluZy5jb2wgIT09IGRyYWcuc25hcENlbGwuY29sIHx8IGV4aXN0aW5nLnJvdyAhPT0gZHJhZy5zbmFwQ2VsbC5yb3cpKSB7XG4gICAgICAgICAgICB0aGlzLnB1c2hVbmRvKCk7XG4gICAgICAgICAgICBleGlzdGluZy5jb2wgPSBkcmFnLnNuYXBDZWxsLmNvbDtcbiAgICAgICAgICAgIGV4aXN0aW5nLnJvdyA9IGRyYWcuc25hcENlbGwucm93O1xuICAgICAgICAgICAgdGhpcy5zb3VuZC5wbGF5U25hcCgpO1xuICAgICAgICAgICAgdGhpcy5yZWZyZXNoSHVkQW5kVHJ1dGhUYWJsZSgpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLnBsYWNlTmV3R2F0ZShkcmFnLnR5cGUsIGRyYWcuc25hcENlbGwuY29sLCBkcmFnLnNuYXBDZWxsLnJvdyk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBGaW5pc2ggZHJhZy10by13aXJlIGlmIHBvaW50ZXIgbW92ZWQgdG8gYW5vdGhlciBwaW5cbiAgICBpZiAodGhpcy5hY3RpdmVXaXJlU3RhcnQgJiYgdGhpcy5wb2ludGVyRG93blBpbikge1xuICAgICAgY29uc3QgdGFyZ2V0UGluID0gdGhpcy5yZW5kZXJlci5oaXRUZXN0UGluKHB0LCB0aGlzLmN1cnJlbnRMZXZlbCwgdGhpcy5nYXRlcyk7XG4gICAgICBjb25zdCBtb3ZlZERpc3QgPSB0aGlzLnBvaW50ZXJEb3duUG9zXG4gICAgICAgID8gTWF0aC5oeXBvdChwdC54IC0gdGhpcy5wb2ludGVyRG93blBvcy54LCBwdC55IC0gdGhpcy5wb2ludGVyRG93blBvcy55KVxuICAgICAgICA6IDA7XG4gICAgICBpZiAodGFyZ2V0UGluICYmICFwaW5zRXF1YWwodGFyZ2V0UGluLCB0aGlzLmFjdGl2ZVdpcmVTdGFydCkpIHtcbiAgICAgICAgdGhpcy5hdHRlbXB0Q29ubmVjdFBpbnModGhpcy5hY3RpdmVXaXJlU3RhcnQsIHRhcmdldFBpbiwgcHQpO1xuICAgICAgICB0aGlzLmFjdGl2ZVdpcmVTdGFydCA9IG51bGw7XG4gICAgICB9IGVsc2UgaWYgKG1vdmVkRGlzdCA+IDIyICYmICF0YXJnZXRQaW4pIHtcbiAgICAgICAgLy8gUmVsZWFzZWQgZHJhZyBpbiBlbXB0eSBzcGFjZSAtPiBjYW5jZWwgd2lyZSBkcmFnIGNsZWFubHlcbiAgICAgICAgdGhpcy5hY3RpdmVXaXJlU3RhcnQgPSBudWxsO1xuICAgICAgfVxuICAgICAgdGhpcy5wb2ludGVyRG93blBpbiA9IG51bGw7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBvbkNhbnZhc1JpZ2h0Q2xpY2soZTogTW91c2VFdmVudCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMudmVyaWZ5aW5nKSByZXR1cm47XG4gICAgY29uc3QgcHQgPSB0aGlzLmNsaWVudFRvQ2FudmFzKGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICBpZiAodGhpcy5hY3RpdmVXaXJlU3RhcnQpIHtcbiAgICAgIHRoaXMuYWN0aXZlV2lyZVN0YXJ0ID0gbnVsbDtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgaGl0R2F0ZSA9IHRoaXMucmVuZGVyZXIuaGl0VGVzdEdhdGUocHQsIHRoaXMuZ2F0ZXMpO1xuICAgIGlmIChoaXRHYXRlKSB7XG4gICAgICB0aGlzLnJlbW92ZUdhdGUoaGl0R2F0ZS5pZCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IGhpdFdpcmUgPSB0aGlzLnJlbmRlcmVyLmhpdFRlc3RXaXJlKHB0LCB0aGlzLmN1cnJlbnRMZXZlbCwgdGhpcy5nYXRlcywgdGhpcy53aXJlcyk7XG4gICAgaWYgKGhpdFdpcmUpIHtcbiAgICAgIHRoaXMucmVtb3ZlV2lyZShoaXRXaXJlLmlkKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHBsYWNlTmV3R2F0ZSh0eXBlOiBHYXRlVHlwZSwgY29sOiBudW1iZXIsIHJvdzogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5wdXNoVW5kbygpO1xuICAgIGNvbnN0IGlkID0gYGdfJHt0aGlzLm5leHRHYXRlSWQrK31gO1xuICAgIHRoaXMuZ2F0ZXMucHVzaCh7IGlkLCB0eXBlLCBjb2wsIHJvdyB9KTtcbiAgICB0aGlzLnNlbGVjdGVkR2F0ZUlkID0gaWQ7XG4gICAgdGhpcy5yZXNldFZlcmlmeVZpc3VhbHMoKTtcbiAgICB0aGlzLnNvdW5kLnBsYXlTbmFwKCk7XG4gICAgdGhpcy5yZWZyZXNoSHVkQW5kVHJ1dGhUYWJsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW1vdmVHYXRlKGdhdGVJZDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5wdXNoVW5kbygpO1xuICAgIHRoaXMuZ2F0ZXMgPSB0aGlzLmdhdGVzLmZpbHRlcigoZykgPT4gZy5pZCAhPT0gZ2F0ZUlkKTtcbiAgICB0aGlzLndpcmVzID0gdGhpcy53aXJlcy5maWx0ZXIoXG4gICAgICAodykgPT4gdy5mcm9tLm5vZGVJZCAhPT0gZ2F0ZUlkICYmIHcudG8ubm9kZUlkICE9PSBnYXRlSWQsXG4gICAgKTtcbiAgICBpZiAodGhpcy5zZWxlY3RlZEdhdGVJZCA9PT0gZ2F0ZUlkKSB0aGlzLnNlbGVjdGVkR2F0ZUlkID0gbnVsbDtcbiAgICB0aGlzLnJlc2V0VmVyaWZ5VmlzdWFscygpO1xuICAgIHRoaXMuc291bmQucGxheVdpcmVSZW1vdmUoKTtcbiAgICB0aGlzLnJlZnJlc2hIdWRBbmRUcnV0aFRhYmxlKCk7XG4gIH1cblxuICBwcml2YXRlIHJlbW92ZVdpcmUod2lyZUlkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLnB1c2hVbmRvKCk7XG4gICAgdGhpcy53aXJlcyA9IHRoaXMud2lyZXMuZmlsdGVyKCh3KSA9PiB3LmlkICE9PSB3aXJlSWQpO1xuICAgIHRoaXMucmVzZXRWZXJpZnlWaXN1YWxzKCk7XG4gICAgdGhpcy5zb3VuZC5wbGF5V2lyZVJlbW92ZSgpO1xuICAgIHRoaXMucmVmcmVzaEh1ZEFuZFRydXRoVGFibGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgYXR0ZW1wdENvbm5lY3RQaW5zKGE6IFBpblJlZiwgYjogUGluUmVmLCBmYWxsYmFja1B0OiBQb2ludDJEKTogdm9pZCB7XG4gICAgY29uc3QgcmVzID0gdmFsaWRhdGVXaXJlQ29ubmVjdGlvbihhLCBiLCB0aGlzLndpcmVzKTtcbiAgICBpZiAoIXJlcy5vayB8fCAhcmVzLm5vcm1hbGl6ZWRGcm9tIHx8ICFyZXMubm9ybWFsaXplZFRvKSB7XG4gICAgICBjb25zdCBwb3MgPSB0aGlzLnJlbmRlcmVyLmdldFBpblBvc2l0aW9uKGIsIHRoaXMuY3VycmVudExldmVsLCB0aGlzLmdhdGVzKSA/PyBmYWxsYmFja1B0O1xuICAgICAgdGhpcy5zcGF3blNwYXJrcyhwb3MueCwgcG9zLnksIHJlcy5tZXNzYWdlID8/ICdTSE9SVCBDSVJDVUlUJywgJyNmZjhjM2EnKTtcbiAgICAgIHRoaXMuc291bmQucGxheVNwYXJrKCk7XG4gICAgICBuYXZpZ2F0b3IudmlicmF0ZT8uKDIwKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLnB1c2hVbmRvKCk7XG4gICAgLy8gUmVwbGFjZSBhbnkgZXhpc3Rpbmcgd2lyZSBmZWVkaW5nIHRoZSBleGFjdCBzYW1lIGlucHV0IHBpbiAoY2xlYW4gc2luZ2xlLWRyaXZlciBydWxlKVxuICAgIHRoaXMud2lyZXMgPSB0aGlzLndpcmVzLmZpbHRlcigodykgPT4gIXBpbnNFcXVhbCh3LnRvLCByZXMubm9ybWFsaXplZFRvISkpO1xuICAgIHRoaXMud2lyZXMucHVzaCh7XG4gICAgICBpZDogYHdfJHt0aGlzLm5leHRXaXJlSWQrK31gLFxuICAgICAgZnJvbTogcmVzLm5vcm1hbGl6ZWRGcm9tLFxuICAgICAgdG86IHJlcy5ub3JtYWxpemVkVG8sXG4gICAgfSk7XG4gICAgdGhpcy5yZXNldFZlcmlmeVZpc3VhbHMoKTtcbiAgICB0aGlzLnNvdW5kLnBsYXlXaXJlQ29ubmVjdCgpO1xuICAgIHRoaXMucmVmcmVzaEh1ZEFuZFRydXRoVGFibGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25TcGFya3MoeDogbnVtYmVyLCB5OiBudW1iZXIsIG1lc3NhZ2U6IHN0cmluZywgY29sb3I6IHN0cmluZyk6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTY7IGkrKykge1xuICAgICAgY29uc3QgYW5nbGUgPSAoTWF0aC5QSSAqIDIgKiBpKSAvIDE2ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMC40O1xuICAgICAgY29uc3Qgc3BlZWQgPSA1NSArIE1hdGgucmFuZG9tKCkgKiAxMTU7XG4gICAgICB0aGlzLnNwYXJrcy5wdXNoKHtcbiAgICAgICAgeCxcbiAgICAgICAgeSxcbiAgICAgICAgdng6IE1hdGguY29zKGFuZ2xlKSAqIHNwZWVkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nbGUpICogc3BlZWQsXG4gICAgICAgIGxpZmU6IDAuMzIgKyBNYXRoLnJhbmRvbSgpICogMC4yNCxcbiAgICAgICAgbWF4TGlmZTogMC41NixcbiAgICAgICAgc2l6ZTogMi4yICsgTWF0aC5yYW5kb20oKSAqIDIuNSxcbiAgICAgICAgY29sb3I6IGkgJSAzID09PSAwID8gJyNmZmZmZmYnIDogY29sb3IsXG4gICAgICB9KTtcbiAgICB9XG4gICAgdGhpcy50b2FzdHMucHVzaCh7XG4gICAgICB4LFxuICAgICAgeTogeSAtIDE2LFxuICAgICAgdGV4dDogbWVzc2FnZSxcbiAgICAgIGNvbG9yLFxuICAgICAgbGlmZTogMS40NSxcbiAgICAgIG1heExpZmU6IDEuNDUsXG4gICAgfSk7XG4gIH1cblxuICBzdGFydFZlcmlmaWNhdGlvbigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnZlcmlmeWluZykgcmV0dXJuO1xuICAgIHRoaXMuYWN0aXZlV2lyZVN0YXJ0ID0gbnVsbDtcbiAgICB0aGlzLmRyYWdnaW5nR2F0ZSA9IG51bGw7XG4gICAgdGhpcy52ZXJpZnlSZXN1bHRzID0gZXZhbHVhdGVUcnV0aFRhYmxlKHRoaXMuY3VycmVudExldmVsLCB0aGlzLmdhdGVzLCB0aGlzLndpcmVzKTtcbiAgICB0aGlzLnZlcmlmeWluZyA9IHRydWU7XG4gICAgdGhpcy52ZXJpZnlSb3dJbmRleCA9IDA7XG4gICAgdGhpcy52ZXJpZnlUaW1lciA9IDA7XG4gICAgdGhpcy52ZXJpZnlIaWdobGlnaHRlZFJvdyA9IC0xO1xuICAgIHRoaXMudmVyaWZ5Um93U3RhdGVzID0gdGhpcy52ZXJpZnlSZXN1bHRzLm1hcCgoKSA9PiAncGVuZGluZycpO1xuICAgIHRoaXMuZWxWZXJpZnlCdG4uZGlzYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMuZWxWZXJpZnlCdG4udGV4dENvbnRlbnQgPSAnVEVTVElORy4uLic7XG4gICAgdGhpcy5zdGVwVmVyaWZpY2F0aW9uUm93KCk7XG4gIH1cblxuICBwcml2YXRlIHN0ZXBWZXJpZmljYXRpb25Sb3coKTogdm9pZCB7XG4gICAgaWYgKHRoaXMudmVyaWZ5Um93SW5kZXggPj0gdGhpcy52ZXJpZnlSZXN1bHRzLmxlbmd0aCkge1xuICAgICAgLy8gRmluaXNoZWQgYWxsIHJvd3NcbiAgICAgIGNvbnN0IGFsbFBhc3NlZCA9IHRoaXMudmVyaWZ5UmVzdWx0cy5ldmVyeSgocikgPT4gci5wYXNzZWQpO1xuICAgICAgdGhpcy52ZXJpZnlpbmcgPSBmYWxzZTtcbiAgICAgIHRoaXMudmVyaWZ5SGlnaGxpZ2h0ZWRSb3cgPSAtMTtcbiAgICAgIHRoaXMuZWxWZXJpZnlCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMuZWxWZXJpZnlCdG4udGV4dENvbnRlbnQgPSAnVkVSSUZZIENJUkNVSVQnO1xuICAgICAgaWYgKGFsbFBhc3NlZCkge1xuICAgICAgICB0aGlzLm9uTGV2ZWxDb21wbGV0ZSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zb3VuZC5wbGF5VmVyaWZ5RmFpbCgpO1xuICAgICAgICBjb25zdCBsYXlvdXQgPSB0aGlzLnJlbmRlcmVyLmdldExheW91dCgpO1xuICAgICAgICB0aGlzLnRvYXN0cy5wdXNoKHtcbiAgICAgICAgICB4OiBsYXlvdXQud2lkdGggKiAwLjUsXG4gICAgICAgICAgeTogbGF5b3V0LmdyaWRZICsgMjYsXG4gICAgICAgICAgdGV4dDogJ09VVFBVVCBNSVNNQVRDSCBcdTIwMTQgQ0hFQ0sgUkVEIFJPV1MnLFxuICAgICAgICAgIGNvbG9yOiAnI2ZmNmI2YicsXG4gICAgICAgICAgbGlmZTogMS44LFxuICAgICAgICAgIG1heExpZmU6IDEuOCxcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgICB0aGlzLnJlZnJlc2hIdWRBbmRUcnV0aFRhYmxlKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3Qgcm93ID0gdGhpcy52ZXJpZnlSZXN1bHRzW3RoaXMudmVyaWZ5Um93SW5kZXhdO1xuICAgIHRoaXMuaW5wdXRCaXRzID0gWy4uLnJvdy5pbnB1dHNdO1xuICAgIHRoaXMudmVyaWZ5SGlnaGxpZ2h0ZWRSb3cgPSB0aGlzLnZlcmlmeVJvd0luZGV4O1xuICAgIHRoaXMudmVyaWZ5Um93U3RhdGVzW3RoaXMudmVyaWZ5Um93SW5kZXhdID0gcm93LnBhc3NlZCA/ICdwYXNzJyA6ICdmYWlsJztcbiAgICBpZiAocm93LnBhc3NlZCkge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VmVyaWZ5UGFzcyh0aGlzLnZlcmlmeVJvd0luZGV4KTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VmVyaWZ5RmFpbCgpO1xuICAgIH1cbiAgICB0aGlzLnJlZnJlc2hIdWRBbmRUcnV0aFRhYmxlKCk7XG4gICAgdGhpcy52ZXJpZnlSb3dJbmRleCsrO1xuICAgIHRoaXMudmVyaWZ5VGltZXIgPSAwLjI4O1xuICB9XG5cbiAgcHJpdmF0ZSBvbkxldmVsQ29tcGxldGUoKTogdm9pZCB7XG4gICAgdGhpcy5zb3VuZC5wbGF5V2luKCk7XG4gICAgY29uc3QgbHZsID0gdGhpcy5jdXJyZW50TGV2ZWw7XG4gICAgY29uc3Qgd2lyZVVuaXRzID0gdGhpcy5yZW5kZXJlci5jb21wdXRlVG90YWxXaXJlVW5pdHMobHZsLCB0aGlzLmdhdGVzLCB0aGlzLndpcmVzKTtcbiAgICBjb25zdCB0aW1lU2VjID0gTWF0aC5yb3VuZCh0aGlzLmxldmVsRWxhcHNlZFNlYyAqIDEwKSAvIDEwO1xuXG4gICAgLy8gMSBzdGFyIGZvciBzb2x2aW5nLCArMSBmb3IgcGFyIHRpbWUsICsxIGZvciBjb21wYWN0IHdpcmUgbGVuZ3RoXG4gICAgbGV0IHN0YXJzID0gMTtcbiAgICBpZiAodGltZVNlYyA8PSBsdmwucGFyVGltZVNlYykgc3RhcnMrKztcbiAgICBpZiAod2lyZVVuaXRzIDw9IGx2bC5wYXJXaXJlVW5pdHMpIHN0YXJzKys7XG5cbiAgICBjb25zdCB0aW1lQm9udXMgPSBNYXRoLm1heCgwLCBNYXRoLnJvdW5kKChsdmwucGFyVGltZVNlYyAtIHRpbWVTZWMpICogMTApKTtcbiAgICBjb25zdCB3aXJlQm9udXMgPSBNYXRoLm1heCgwLCBNYXRoLnJvdW5kKChsdmwucGFyV2lyZVVuaXRzIC0gd2lyZVVuaXRzKSAqIDE1KSk7XG4gICAgY29uc3QgbGV2ZWxQb2ludHMgPSA1MDAgKyB0aW1lQm9udXMgKyB3aXJlQm9udXMgKyBzdGFycyAqIDEwMDtcblxuICAgIGNvbnN0IHByZXYgPSB0aGlzLnNhdmVEYXRhLmxldmVsc1tsdmwuaWRdO1xuICAgIGNvbnN0IHByZXZTdGFycyA9IHByZXY/LmJlc3RTdGFycyA/PyAwO1xuICAgIGlmICghcHJldj8uY29tcGxldGVkKSB7XG4gICAgICB0aGlzLnNhdmVEYXRhLnRvdGFsU2NvcmUgKz0gbGV2ZWxQb2ludHM7XG4gICAgfSBlbHNlIGlmIChzdGFycyA+IHByZXZTdGFycykge1xuICAgICAgdGhpcy5zYXZlRGF0YS50b3RhbFNjb3JlICs9IChzdGFycyAtIHByZXZTdGFycykgKiAxMDA7XG4gICAgfVxuICAgIHRoaXMuc2F2ZURhdGEudW5sb2NrZWRMZXZlbCA9IE1hdGgubWF4KFxuICAgICAgdGhpcy5zYXZlRGF0YS51bmxvY2tlZExldmVsLFxuICAgICAgTWF0aC5taW4oTEVWRUxTLmxlbmd0aCwgbHZsLmlkICsgMSksXG4gICAgKTtcbiAgICB0aGlzLnNhdmVEYXRhLmxldmVsc1tsdmwuaWRdID0ge1xuICAgICAgY29tcGxldGVkOiB0cnVlLFxuICAgICAgYmVzdFN0YXJzOiBNYXRoLm1heChwcmV2U3RhcnMsIHN0YXJzKSxcbiAgICAgIGJlc3RUaW1lU2VjOiBwcmV2Py5iZXN0VGltZVNlYyAhPSBudWxsID8gTWF0aC5taW4ocHJldi5iZXN0VGltZVNlYywgdGltZVNlYykgOiB0aW1lU2VjLFxuICAgICAgYmVzdFdpcmVVbml0czpcbiAgICAgICAgcHJldj8uYmVzdFdpcmVVbml0cyAhPSBudWxsID8gTWF0aC5taW4ocHJldi5iZXN0V2lyZVVuaXRzLCB3aXJlVW5pdHMpIDogd2lyZVVuaXRzLFxuICAgIH07XG4gICAgdGhpcy5wZXJzaXN0U2F2ZSgpO1xuICAgIHRoaXMuZWxTY29yZS50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnNhdmVEYXRhLnRvdGFsU2NvcmUpO1xuXG4gICAgLy8gUG9wdWxhdGUgdmljdG9yeSBtb2RhbFxuICAgIGNvbnN0IGVsVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmljLXRpdGxlJyk7XG4gICAgY29uc3QgZWxTdGFycyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2aWMtc3RhcnMnKTtcbiAgICBjb25zdCBlbFRpbWUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmljLXRpbWUnKTtcbiAgICBjb25zdCBlbFdpcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmljLXdpcmUnKTtcbiAgICBjb25zdCBlbEJvbnVzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZpYy1ib251cycpO1xuICAgIGNvbnN0IGVsTmV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbmV4dC1sZXZlbCcpIGFzIEhUTUxCdXR0b25FbGVtZW50IHwgbnVsbDtcblxuICAgIGlmIChlbFRpdGxlKSBlbFRpdGxlLnRleHRDb250ZW50ID0gYENJUkNVSVQgVkVSSUZJRUQ6ICR7bHZsLnRpdGxlLnRvVXBwZXJDYXNlKCl9YDtcbiAgICBpZiAoZWxTdGFycykgZWxTdGFycy50ZXh0Q29udGVudCA9ICdcdTI2MDUnLnJlcGVhdChzdGFycykgKyAnXHUyNjA2Jy5yZXBlYXQoMyAtIHN0YXJzKTtcbiAgICBpZiAoZWxUaW1lKSB7XG4gICAgICBlbFRpbWUudGV4dENvbnRlbnQgPSBgJHt0aW1lU2VjLnRvRml4ZWQoMSl9cyAoUGFyICR7bHZsLnBhclRpbWVTZWN9cylgO1xuICAgIH1cbiAgICBpZiAoZWxXaXJlKSB7XG4gICAgICBlbFdpcmUudGV4dENvbnRlbnQgPSBgJHt3aXJlVW5pdHMudG9GaXhlZCgxKX11IChQYXIgJHtsdmwucGFyV2lyZVVuaXRzfXUpYDtcbiAgICB9XG4gICAgaWYgKGVsQm9udXMpIGVsQm9udXMudGV4dENvbnRlbnQgPSBgKyR7bGV2ZWxQb2ludHN9IFBUU2A7XG4gICAgaWYgKGVsTmV4dCkge1xuICAgICAgZWxOZXh0LnRleHRDb250ZW50ID1cbiAgICAgICAgdGhpcy5sZXZlbElkeCArIDEgPCBMRVZFTFMubGVuZ3RoID8gJ05FWFQgQ0lSQ1VJVCBcdTIxOTInIDogJ0FMTCBDSVJDVUlUUyc7XG4gICAgfVxuXG4gICAgdGhpcy5lbFZpY3RvcnlNb2RhbC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHByaXZhdGUgb3BlbkxldmVsc01vZGFsKCk6IHZvaWQge1xuICAgIHRoaXMuZWxMZXZlbHNHcmlkLmlubmVySFRNTCA9ICcnO1xuICAgIExFVkVMUy5mb3JFYWNoKChsdmwsIGlkeCkgPT4ge1xuICAgICAgY29uc3QgcHJvZyA9IHRoaXMuc2F2ZURhdGEubGV2ZWxzW2x2bC5pZF07XG4gICAgICBjb25zdCB1bmxvY2tlZCA9IGx2bC5pZCA8PSB0aGlzLnNhdmVEYXRhLnVubG9ja2VkTGV2ZWwgfHwgQm9vbGVhbihwcm9nPy5jb21wbGV0ZWQpO1xuICAgICAgY29uc3QgY2FyZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgY2FyZC5jbGFzc05hbWUgPSBgbGV2ZWwtY2FyZCR7aWR4ID09PSB0aGlzLmxldmVsSWR4ID8gJyBjdXJyZW50JyA6ICcnfSR7cHJvZz8uY29tcGxldGVkID8gJyBkb25lJyA6ICcnfWA7XG4gICAgICBjYXJkLmRpc2FibGVkID0gIXVubG9ja2VkO1xuICAgICAgY29uc3Qgc3RhcnMgPSBwcm9nPy5iZXN0U3RhcnMgPz8gMDtcbiAgICAgIGNhcmQuaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwibGMtdG9wXCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJsYy1udW1cIj4wJHtsdmwuaWR9PC9zcGFuPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwibGMtc3RhcnNcIj4keydcdTI2MDUnLnJlcGVhdChzdGFycyl9JHsnXHUyNjA2Jy5yZXBlYXQoMyAtIHN0YXJzKX08L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwibGMtdGl0bGVcIj4ke2x2bC50aXRsZX08L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cImxjLWZvcm11bGFcIj4ke2x2bC5zcGVjRm9ybXVsYX08L2Rpdj5cbiAgICAgIGA7XG4gICAgICBjYXJkLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlVaSgpO1xuICAgICAgICB0aGlzLmxvYWRMZXZlbChpZHgpO1xuICAgICAgfSk7XG4gICAgICB0aGlzLmVsTGV2ZWxzR3JpZC5hcHBlbmRDaGlsZChjYXJkKTtcbiAgICB9KTtcbiAgICB0aGlzLmVsTGV2ZWxzTW9kYWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gIH1cblxuICBwcml2YXRlIHJlZnJlc2hIdWRBbmRUcnV0aFRhYmxlKCk6IHZvaWQge1xuICAgIGNvbnN0IGx2bCA9IHRoaXMuY3VycmVudExldmVsO1xuICAgIHRoaXMuZWxMZXZlbEJhZGdlLnRleHRDb250ZW50ID0gYExWTCAke2x2bC5pZH0vJHtMRVZFTFMubGVuZ3RofWA7XG4gICAgdGhpcy5lbExldmVsVGl0bGUudGV4dENvbnRlbnQgPSBsdmwudGl0bGU7XG4gICAgdGhpcy5lbFNwZWNGb3JtdWxhLnRleHRDb250ZW50ID0gbHZsLnNwZWNGb3JtdWxhO1xuICAgIHRoaXMuZWxTY29yZS50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnNhdmVEYXRhLnRvdGFsU2NvcmUpO1xuICAgIHRoaXMudXBkYXRlV2lyZUxlbmd0aERpc3BsYXkoKTtcblxuICAgIC8vIFRydXRoIHRhYmxlIGhlYWRlclxuICAgIGNvbnN0IGluSGVhZGVycyA9IGx2bC5pbnB1dHMubWFwKChpbnApID0+IGA8dGg+JHtpbnAuc2hvcnRMYWJlbH08L3RoPmApLmpvaW4oJycpO1xuICAgIHRoaXMuZWxUcnV0aEhlYWQuaW5uZXJIVE1MID0gYDx0cj4ke2luSGVhZGVyc308dGg+RVhQPC90aD48dGg+T1VUPC90aD48dGg+T0s8L3RoPjwvdHI+YDtcblxuICAgIC8vIFRydXRoIHRhYmxlIHJvd3NcbiAgICBjb25zdCByb3dzID0gZXZhbHVhdGVUcnV0aFRhYmxlKGx2bCwgdGhpcy5nYXRlcywgdGhpcy53aXJlcyk7XG4gICAgY29uc3QgcGFzc0NvdW50ID0gcm93cy5maWx0ZXIoKHIpID0+IHIucGFzc2VkKS5sZW5ndGg7XG4gICAgdGhpcy5lbFRydXRoU3VtbWFyeS50ZXh0Q29udGVudCA9IGAke3Bhc3NDb3VudH0vJHtyb3dzLmxlbmd0aH0gUEFTU2A7XG4gICAgdGhpcy5lbFRydXRoU3VtbWFyeS5jbGFzc05hbWUgPSBgdHJ1dGgtYmFkZ2UgJHtwYXNzQ291bnQgPT09IHJvd3MubGVuZ3RoID8gJ2FsbC1wYXNzJyA6ICcnfWA7XG4gICAgdGhpcy5lbFRydXRoVG9nZ2xlQnRuLnRleHRDb250ZW50ID0gYFRBQkxFICR7cGFzc0NvdW50fS8ke3Jvd3MubGVuZ3RofWA7XG5cbiAgICBjb25zdCBhY3RpdmVCaXRzS2V5ID0gdGhpcy5pbnB1dEJpdHMuam9pbignLCcpO1xuICAgIHRoaXMuZWxUcnV0aEJvZHkuaW5uZXJIVE1MID0gcm93c1xuICAgICAgLm1hcCgocm93LCBpZHgpID0+IHtcbiAgICAgICAgY29uc3QgaXNDdXJyZW50ID0gcm93LmlucHV0cy5qb2luKCcsJykgPT09IGFjdGl2ZUJpdHNLZXk7XG4gICAgICAgIGNvbnN0IHZlcmlmeVN0YXRlID0gdGhpcy52ZXJpZnlSb3dTdGF0ZXNbaWR4XTtcbiAgICAgICAgbGV0IHJvd0NsYXNzID0gaXNDdXJyZW50ID8gJ2FjdGl2ZS1yb3cgJyA6ICcnO1xuICAgICAgICBpZiAodGhpcy52ZXJpZnlIaWdobGlnaHRlZFJvdyA9PT0gaWR4KSByb3dDbGFzcyArPSAndGVzdGluZy1yb3cgJztcbiAgICAgICAgaWYgKHZlcmlmeVN0YXRlID09PSAncGFzcycpIHJvd0NsYXNzICs9ICdyb3ctcGFzcyc7XG4gICAgICAgIGVsc2UgaWYgKHZlcmlmeVN0YXRlID09PSAnZmFpbCcpIHJvd0NsYXNzICs9ICdyb3ctZmFpbCc7XG5cbiAgICAgICAgY29uc3QgaW5DZWxscyA9IHJvdy5pbnB1dHNcbiAgICAgICAgICAubWFwKChiKSA9PiBgPHRkIGNsYXNzPVwiJHtiID8gJ2JpdC1oaScgOiAnYml0LWxvJ31cIj4ke2J9PC90ZD5gKVxuICAgICAgICAgIC5qb2luKCcnKTtcbiAgICAgICAgY29uc3QgZXhwVmFsID0gcm93LmV4cGVjdGVkWzBdO1xuICAgICAgICBjb25zdCBhY3RWYWwgPSByb3cuYWN0dWFsWzBdO1xuICAgICAgICBjb25zdCBva0ljb24gPSByb3cucGFzc2VkID8gJ1x1MjcxMycgOiAnXHUwMEI3JztcbiAgICAgICAgcmV0dXJuIGA8dHIgY2xhc3M9XCIke3Jvd0NsYXNzfVwiIGRhdGEtcm93LWlkeD1cIiR7aWR4fVwiPlxuICAgICAgICAgICR7aW5DZWxsc31cbiAgICAgICAgICA8dGQgY2xhc3M9XCIke2V4cFZhbCA/ICdiaXQtaGknIDogJ2JpdC1sbyd9XCI+JHtleHBWYWx9PC90ZD5cbiAgICAgICAgICA8dGQgY2xhc3M9XCIke2FjdFZhbCA/ICdiaXQtaGknIDogJ2JpdC1sbyd9XCI+JHthY3RWYWx9PC90ZD5cbiAgICAgICAgICA8dGQgY2xhc3M9XCIke3Jvdy5wYXNzZWQgPyAnb2stcGFzcycgOiAnb2stbWlzcyd9XCI+JHtva0ljb259PC90ZD5cbiAgICAgICAgPC90cj5gO1xuICAgICAgfSlcbiAgICAgIC5qb2luKCcnKTtcblxuICAgIC8vIENsaWNraW5nIGFueSB0cnV0aC10YWJsZSByb3cgbG9hZHMgdGhvc2UgaW5wdXQgYml0cyBvbnRvIHRoZSBib2FyZCBmb3IgaW5zdGFudCB0ZXN0aW5nIVxuICAgIHRoaXMuZWxUcnV0aEJvZHkucXVlcnlTZWxlY3RvckFsbDxIVE1MVGFibGVSb3dFbGVtZW50PigndHInKS5mb3JFYWNoKCh0cikgPT4ge1xuICAgICAgdHIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLnZlcmlmeWluZyB8fCB0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHJJZHggPSBOdW1iZXIodHIuZGF0YXNldC5yb3dJZHgpO1xuICAgICAgICBpZiAocm93c1tySWR4XSkge1xuICAgICAgICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgICB0aGlzLmlucHV0Qml0cyA9IFsuLi5yb3dzW3JJZHhdLmlucHV0c107XG4gICAgICAgICAgdGhpcy5zb3VuZC5wbGF5VG9nZ2xlKHRydWUpO1xuICAgICAgICAgIHRoaXMucmVmcmVzaEh1ZEFuZFRydXRoVGFibGUoKTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVdpcmVMZW5ndGhEaXNwbGF5KCk6IHZvaWQge1xuICAgIGNvbnN0IHVuaXRzID0gdGhpcy5yZW5kZXJlci5jb21wdXRlVG90YWxXaXJlVW5pdHMoXG4gICAgICB0aGlzLmN1cnJlbnRMZXZlbCxcbiAgICAgIHRoaXMuZ2F0ZXMsXG4gICAgICB0aGlzLndpcmVzLFxuICAgICk7XG4gICAgdGhpcy5lbFdpcmVMZW4udGV4dENvbnRlbnQgPSBgJHt1bml0cy50b0ZpeGVkKDEpfXVgO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVNdXRlVWkoKTogdm9pZCB7XG4gICAgY29uc3QgbXV0ZWQgPSB0aGlzLnNvdW5kLmlzTXV0ZWQoKTtcbiAgICB0aGlzLmVsTXV0ZUJ0bi50ZXh0Q29udGVudCA9IG11dGVkID8gJ0FVRElPOiBPRkYnIDogJ0FVRElPOiBPTic7XG4gICAgdGhpcy5lbE11dGVCdG4uY2xhc3NMaXN0LnRvZ2dsZSgnbXV0ZWQnLCBtdXRlZCk7XG4gIH1cblxuICBwcml2YXRlIHN0ZXAoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBhdXNlZCkgcmV0dXJuO1xuICAgIHRoaXMudGltZVNlYyArPSBkdDtcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmICF0aGlzLnZlcmlmeWluZyAmJiB0aGlzLmVsVmljdG9yeU1vZGFsLmNsYXNzTGlzdC5jb250YWlucygnaGlkZGVuJykpIHtcbiAgICAgIHRoaXMubGV2ZWxFbGFwc2VkU2VjICs9IGR0O1xuICAgICAgdGhpcy5lbFRpbWVyLnRleHRDb250ZW50ID0gYCR7dGhpcy5sZXZlbEVsYXBzZWRTZWMudG9GaXhlZCgxKX1zYDtcbiAgICB9XG5cbiAgICAvLyBBbmltYXRlIHRpdGxlIGRlbW8gaW5wdXRzIGV2ZXJ5IDIuMnMgc28gbGl2ZSBwdWxzZXMgc2hpZnQgYmV0d2VlbiBjeWFuICYgYW1iZXJcbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIGNvbnN0IHBoYXNlID0gTWF0aC5mbG9vcih0aGlzLnRpbWVTZWMgLyAyLjIpICUgNDtcbiAgICAgIHRoaXMuaW5wdXRCaXRzID0gWyhwaGFzZSA+PiAxKSAmIDEsIHBoYXNlICYgMV07XG4gICAgfVxuXG4gICAgLy8gU3RlcCB2ZXJpZmljYXRpb24gd2F2ZVxuICAgIGlmICh0aGlzLnZlcmlmeWluZykge1xuICAgICAgdGhpcy52ZXJpZnlUaW1lciAtPSBkdDtcbiAgICAgIGlmICh0aGlzLnZlcmlmeVRpbWVyIDw9IDApIHtcbiAgICAgICAgdGhpcy5zdGVwVmVyaWZpY2F0aW9uUm93KCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIHNwYXJrIHBhcnRpY2xlc1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnNwYXJrcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcyA9IHRoaXMuc3BhcmtzW2ldO1xuICAgICAgcy5saWZlIC09IGR0O1xuICAgICAgaWYgKHMubGlmZSA8PSAwKSB7XG4gICAgICAgIHRoaXMuc3BhcmtzLnNwbGljZShpLCAxKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBzLnggKz0gcy52eCAqIGR0O1xuICAgICAgcy55ICs9IHMudnkgKiBkdDtcbiAgICAgIHMudnggKj0gTWF0aC5wb3coMC4wOCwgZHQpO1xuICAgICAgcy52eSAqPSBNYXRoLnBvdygwLjA4LCBkdCk7XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIGZsb2F0aW5nIHRvYXN0c1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnRvYXN0cy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgdGhpcy50b2FzdHNbaV0ubGlmZSAtPSBkdDtcbiAgICAgIGlmICh0aGlzLnRvYXN0c1tpXS5saWZlIDw9IDApIHtcbiAgICAgICAgdGhpcy50b2FzdHMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyRnJhbWUoKTogdm9pZCB7XG4gICAgY29uc3Qgc25hcHNob3QgPSBldmFsdWF0ZUNpcmN1aXQoXG4gICAgICB0aGlzLmN1cnJlbnRMZXZlbCxcbiAgICAgIHRoaXMuaW5wdXRCaXRzLFxuICAgICAgdGhpcy5nYXRlcyxcbiAgICAgIHRoaXMud2lyZXMsXG4gICAgKTtcblxuICAgIGxldCB3aXJlUHJldmlld1ZhbGlkOiBib29sZWFuIHwgbnVsbCA9IG51bGw7XG4gICAgaWYgKFxuICAgICAgdGhpcy5hY3RpdmVXaXJlU3RhcnQgJiZcbiAgICAgIHRoaXMuaG92ZXJlZFBpbiAmJlxuICAgICAgIXBpbnNFcXVhbCh0aGlzLmhvdmVyZWRQaW4sIHRoaXMuYWN0aXZlV2lyZVN0YXJ0KVxuICAgICkge1xuICAgICAgd2lyZVByZXZpZXdWYWxpZCA9IHZhbGlkYXRlV2lyZUNvbm5lY3Rpb24oXG4gICAgICAgIHRoaXMuYWN0aXZlV2lyZVN0YXJ0LFxuICAgICAgICB0aGlzLmhvdmVyZWRQaW4sXG4gICAgICAgIHRoaXMud2lyZXMsXG4gICAgICApLm9rO1xuICAgIH1cblxuICAgIHRoaXMucmVuZGVyZXIucmVuZGVyKHtcbiAgICAgIGxldmVsOiB0aGlzLmN1cnJlbnRMZXZlbCxcbiAgICAgIGdhdGVzOiB0aGlzLmdhdGVzLFxuICAgICAgd2lyZXM6IHRoaXMud2lyZXMsXG4gICAgICBpbnB1dEJpdHM6IHRoaXMuaW5wdXRCaXRzLFxuICAgICAgc25hcHNob3QsXG4gICAgICB0aW1lU2VjOiB0aGlzLnRpbWVTZWMsXG4gICAgICB0b29sTW9kZTogdGhpcy50b29sTW9kZSxcbiAgICAgIHNlbGVjdGVkR2F0ZUlkOiB0aGlzLnNlbGVjdGVkR2F0ZUlkLFxuICAgICAgaG92ZXJlZEdhdGVJZDogdGhpcy5ob3ZlcmVkR2F0ZUlkLFxuICAgICAgaG92ZXJlZFdpcmVJZDogdGhpcy5ob3ZlcmVkV2lyZUlkLFxuICAgICAgaG92ZXJlZFBpbjogdGhpcy5ob3ZlcmVkUGluLFxuICAgICAgaG92ZXJlZENlbGw6IHRoaXMuaG92ZXJlZENlbGwsXG4gICAgICBhY3RpdmVXaXJlU3RhcnQ6IHRoaXMuYWN0aXZlV2lyZVN0YXJ0LFxuICAgICAgcG9pbnRlclBvczogdGhpcy5wb2ludGVyUG9zLFxuICAgICAgd2lyZVByZXZpZXdWYWxpZCxcbiAgICAgIGRyYWdnaW5nR2F0ZTogdGhpcy5kcmFnZ2luZ0dhdGUsXG4gICAgICBzcGFya3M6IHRoaXMuc3BhcmtzLFxuICAgICAgdG9hc3RzOiB0aGlzLnRvYXN0cyxcbiAgICAgIHZlcmlmeVB1bHNlUHJvZ3Jlc3M6IHRoaXMudmVyaWZ5aW5nID8gMSA6IDAsXG4gICAgICB2ZXJpZnlpbmc6IHRoaXMudmVyaWZ5aW5nLFxuICAgICAgdGl0bGVEZW1vTW9kZTogdGhpcy5zY3JlZW4gPT09ICd0aXRsZScsXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGxvb3AgPSAobm93TXM6IG51bWJlcik6IHZvaWQgPT4ge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4wNSwgTWF0aC5tYXgoMCwgKG5vd01zIC0gdGhpcy5sYXN0RnJhbWVNcykgLyAxMDAwKSk7XG4gICAgdGhpcy5sYXN0RnJhbWVNcyA9IG5vd01zO1xuICAgIHRoaXMuc3RlcChkdCk7XG4gICAgdGhpcy5yZW5kZXJGcmFtZSgpO1xuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGhpcy5sb29wKTtcbiAgfTtcblxuICBwcml2YXRlIHJlZ2lzdGVyV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHNlbGYgPSB0aGlzO1xuICAgIGNvbnN0IGhhbmRsZTogR2FtZUhhbmRsZSA9IHtcbiAgICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgICAgY29uc3Qgcm93cyA9IGV2YWx1YXRlVHJ1dGhUYWJsZShzZWxmLmN1cnJlbnRMZXZlbCwgc2VsZi5nYXRlcywgc2VsZi53aXJlcyk7XG4gICAgICAgIHJldHVybiB7XG4gICAgICAgICAgc2NyZWVuOiBzZWxmLnNjcmVlbixcbiAgICAgICAgICBzY29yZTogc2VsZi5zYXZlRGF0YS50b3RhbFNjb3JlLFxuICAgICAgICAgIGxpdmVzOiAzLFxuICAgICAgICAgIGxldmVsOiBzZWxmLmN1cnJlbnRMZXZlbC5pZCxcbiAgICAgICAgICBsZXZlbFRpdGxlOiBzZWxmLmN1cnJlbnRMZXZlbC50aXRsZSxcbiAgICAgICAgICBnYXRlQ291bnQ6IHNlbGYuZ2F0ZXMubGVuZ3RoLFxuICAgICAgICAgIHdpcmVDb3VudDogc2VsZi53aXJlcy5sZW5ndGgsXG4gICAgICAgICAgd2lyZUxlbmd0aDogc2VsZi5yZW5kZXJlci5jb21wdXRlVG90YWxXaXJlVW5pdHMoXG4gICAgICAgICAgICBzZWxmLmN1cnJlbnRMZXZlbCxcbiAgICAgICAgICAgIHNlbGYuZ2F0ZXMsXG4gICAgICAgICAgICBzZWxmLndpcmVzLFxuICAgICAgICAgICksXG4gICAgICAgICAgZWxhcHNlZFNlYzogTWF0aC5yb3VuZChzZWxmLmxldmVsRWxhcHNlZFNlYyAqIDEwKSAvIDEwLFxuICAgICAgICAgIHZlcmlmeWluZzogc2VsZi52ZXJpZnlpbmcsXG4gICAgICAgICAgcGFzc2luZ1Jvd3M6IHJvd3MuZmlsdGVyKChyKSA9PiByLnBhc3NlZCkubGVuZ3RoLFxuICAgICAgICAgIHRvdGFsUm93czogcm93cy5sZW5ndGgsXG4gICAgICAgICAgbXV0ZWQ6IHNlbGYuc291bmQuaXNNdXRlZCgpLFxuICAgICAgICAgIHBsYXllcjogeyB4OiAwLCB5OiAwIH0sXG4gICAgICAgIH07XG4gICAgICB9LFxuICAgICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGguY2VpbChzZWNvbmRzIC8gKDEgLyA2MCkpKTtcbiAgICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHNlbGYuc3RlcChkdCk7XG4gICAgICAgIH1cbiAgICAgICAgc2VsZi5yZW5kZXJGcmFtZSgpO1xuICAgICAgfSxcbiAgICAgIHBhdXNlKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIGxvYWRMZXZlbChpZHg6IG51bWJlcikge1xuICAgICAgICBzZWxmLmxvYWRMZXZlbChpZHgpO1xuICAgICAgfSxcbiAgICAgIHZlcmlmeSgpIHtcbiAgICAgICAgc2VsZi5zdGFydFZlcmlmaWNhdGlvbigpO1xuICAgICAgfSxcbiAgICAgIHN0YXJ0R2FtZSgpIHtcbiAgICAgICAgc2VsZi5zdGFydEdhbWUoKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgICB3aW5kb3cuZ2FtZSA9IGhhbmRsZTtcbiAgfVxuXG4gIGRpc3Bvc2UoKTogdm9pZCB7XG4gICAgY2FuY2VsQW5pbWF0aW9uRnJhbWUodGhpcy5yYWZJZCk7XG4gICAgdGhpcy51bnN1YnNjcmliZUF1dG9TYXZlPy4oKTtcbiAgICB0aGlzLnNvdW5kLmRpc3Bvc2UoKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IEJpbmFyeUdyZWVuaG91c2VHYW1lIH0gZnJvbSAnLi9nYW1lJztcblxuYXN5bmMgZnVuY3Rpb24gYm9vdHN0cmFwKCk6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZG9jdW1lbnQuZm9udHMgJiYgZG9jdW1lbnQuZm9udHMucmVhZHkpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgZG9jdW1lbnQuZm9udHMucmVhZHk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBJZ25vcmUgZm9udCByZWFkaW5lc3MgZmFpbHVyZXNcbiAgICB9XG4gIH1cblxuICBjb25zdCBjYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYm9hcmQtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQgfCBudWxsO1xuICBpZiAoIWNhbnZhcykge1xuICAgIHRocm93IG5ldyBFcnJvcignTWlzc2luZyAjYm9hcmQtY2FudmFzIGVsZW1lbnQnKTtcbiAgfVxuXG4gIGNvbnN0IGdhbWUgPSBuZXcgQmluYXJ5R3JlZW5ob3VzZUdhbWUoY2FudmFzKTtcbiAgYXdhaXQgZ2FtZS5pbml0KCk7XG59XG5cbmlmIChkb2N1bWVudC5yZWFkeVN0YXRlID09PSAnbG9hZGluZycpIHtcbiAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignRE9NQ29udGVudExvYWRlZCcsICgpID0+IHtcbiAgICB2b2lkIGJvb3RzdHJhcCgpO1xuICB9KTtcbn0gZWxzZSB7XG4gIHZvaWQgYm9vdHN0cmFwKCk7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOztBQTREQSxNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFDekQ7QUFFQSxXQUFTLGdCQUNQLFNBQ0EsSUFDWTtBQUNaLFFBQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLGFBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLElBQzNEO0FBQ0EsV0FBTyxJQUFJLFFBQVcsQ0FBQyxTQUFTLFdBQVc7QUFDekMsVUFBSSxVQUFVO0FBQ2QsWUFBTSxRQUFRLFdBQVcsTUFBTTtBQUM3QixZQUFJLFFBQVM7QUFDYixrQkFBVTtBQUNWLHlCQUFpQixJQUFJLE9BQU87QUFDNUIsZ0JBQVE7QUFBQSxVQUNOO0FBQUEsUUFDRjtBQUNBLGVBQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsTUFDNUMsR0FBRyx1QkFBdUI7QUFFMUIsY0FBUSxRQUFRLEVBQ2IsS0FBSyxFQUFFLEVBQ1A7QUFBQSxRQUNDLENBQUMsVUFBVTtBQUNULHVCQUFhLEtBQUs7QUFDbEIsY0FBSSxDQUFDLFNBQVM7QUFDWixzQkFBVTtBQUNWLG9CQUFRLEtBQUs7QUFBQSxVQUNmO0FBQUEsUUFDRjtBQUFBLFFBQ0EsQ0FBQyxRQUFRO0FBQ1AsdUJBQWEsS0FBSztBQUNsQixjQUFJLENBQUMsU0FBUztBQUNaLHNCQUFVO0FBQ1YsbUJBQU8sR0FBRztBQUFBLFVBQ1o7QUFBQSxRQUNGO0FBQUEsTUFDRjtBQUFBLElBQ0osQ0FBQztBQUFBLEVBQ0g7QUFFQSxXQUFTLGlCQUFvQixLQUFhLGNBQW9CO0FBQzVELFFBQUk7QUFDRixZQUFNLE1BQU0sV0FBVyxjQUFjLFFBQVEsR0FBRztBQUNoRCxVQUFJLFFBQVEsUUFBUSxRQUFRLE9BQVcsUUFBTztBQUM5QyxhQUFPLEtBQUssTUFBTSxHQUFHO0FBQUEsSUFDdkIsUUFBUTtBQUNOLGFBQU87QUFBQSxJQUNUO0FBQUEsRUFDRjtBQUVBLFdBQVMsa0JBQWtCLEtBQWEsT0FBc0I7QUFDNUQsUUFBSTtBQUNGLFVBQUksVUFBVSxRQUFXO0FBQ3ZCLG1CQUFXLGNBQWMsV0FBVyxHQUFHO0FBQ3ZDO0FBQUEsTUFDRjtBQUNBLFlBQU0sYUFBYSxLQUFLLFVBQVUsS0FBSztBQUN2QyxVQUFJLGVBQWUsUUFBVztBQUM1QixtQkFBVyxjQUFjLFFBQVEsS0FBSyxVQUFVO0FBQUEsTUFDbEQ7QUFBQSxJQUNGLFFBQVE7QUFBQSxJQUVSO0FBQUEsRUFDRjtBQU1BLGlCQUFzQixVQUFhLEtBQWEsY0FBNkI7QUFDM0UsVUFBTSxVQUFVLGNBQWMsR0FBRztBQUNqQyxRQUFJLFNBQVMsS0FBSztBQUNoQixVQUFJO0FBQ0YsY0FBTSxRQUFRLE1BQU07QUFBQSxVQUFnQjtBQUFBLFVBQVMsTUFDM0MsUUFBUSxJQUFPLEtBQUssWUFBWTtBQUFBLFFBQ2xDO0FBQ0EsZUFBTyxVQUFVLFFBQVEsVUFBVSxTQUFZLGVBQWU7QUFBQSxNQUNoRSxRQUFRO0FBQUEsTUFFUjtBQUFBLElBQ0Y7QUFDQSxXQUFPLGlCQUFpQixLQUFLLFlBQVk7QUFBQSxFQUMzQztBQU1BLGlCQUFzQixVQUFhLEtBQWEsT0FBc0I7QUFDcEUsVUFBTSxVQUFVLGNBQWMsR0FBRztBQUNqQyxRQUFJLFNBQVMsS0FBSztBQUNoQixVQUFJO0FBQ0YsZUFBTyxNQUFNLGdCQUFnQixTQUFTLE1BQU0sUUFBUSxJQUFJLEtBQUssS0FBSyxDQUFDO0FBQUEsTUFDckUsUUFBUTtBQUFBLE1BRVI7QUFBQSxJQUNGO0FBQ0Esc0JBQWtCLEtBQUssS0FBSztBQUM1QixXQUFPO0FBQUEsRUFDVDtBQW9CQSxXQUFTLDZCQUNQLE1BQ0EsU0FDTTtBQUNOLFFBQUksU0FBUyxVQUFhLFNBQVMsS0FBTTtBQUN6QyxRQUFJLFFBQVEsS0FBSztBQUNmLHdCQUFrQixRQUFRLEtBQUssSUFBSTtBQUFBLElBQ3JDLFdBQVcsT0FBTyxTQUFTLFlBQVksQ0FBQyxNQUFNLFFBQVEsSUFBSSxHQUFHO0FBQzNELGlCQUFXLENBQUMsR0FBRyxDQUFDLEtBQUssT0FBTyxRQUFRLElBQStCLEdBQUc7QUFDcEUsWUFBSSxNQUFNLE9BQVcsbUJBQWtCLEdBQUcsQ0FBQztBQUFBLE1BQzdDO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFFQSxpQkFBZSxzQkFDYixNQUNBLFNBQ2U7QUFDZixRQUFJLFNBQVMsVUFBYSxTQUFTLEtBQU07QUFDekMsUUFBSSxRQUFRLEtBQUs7QUFDZixZQUFNLFVBQVUsUUFBUSxLQUFLLElBQUk7QUFBQSxJQUNuQyxXQUFXLE9BQU8sU0FBUyxZQUFZLENBQUMsTUFBTSxRQUFRLElBQUksR0FBRztBQUMzRCxZQUFNLFFBQVE7QUFBQSxRQUNaLE9BQU8sUUFBUSxJQUErQixFQUMzQyxPQUFPLENBQUMsQ0FBQyxFQUFFLENBQUMsTUFBTSxNQUFNLE1BQVMsRUFDakMsSUFBSSxDQUFDLENBQUMsR0FBRyxDQUFDLE1BQU0sVUFBVSxHQUFHLENBQUMsQ0FBQztBQUFBLE1BQ3BDO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFPTyxXQUFTLGlCQUNkLFVBQ0EsVUFBMkIsQ0FBQyxHQUNoQjtBQUNaLFVBQU0sVUFBVSxjQUFjLEdBQUc7QUFDakMsUUFBSSxTQUFTLGNBQWMsQ0FBQyxpQkFBaUIsSUFBSSxPQUFPLEdBQUc7QUFDekQsYUFBTyxRQUFRLFdBQVcsT0FBTyxXQUFXO0FBQzFDLGNBQU0sT0FBTyxNQUFNLFNBQVMsTUFBTTtBQUNsQyxZQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxnQkFBTSxzQkFBc0IsTUFBTSxPQUFPO0FBQ3pDLGlCQUFPO0FBQUEsUUFDVDtBQUlBLHFDQUE2QixNQUFNLE9BQU87QUFDMUMsZUFBTztBQUFBLE1BQ1QsR0FBRyxPQUFPO0FBQUEsSUFDWjtBQUVBLFFBQUksV0FBVztBQUNmLFVBQU0sTUFBTSxPQUFPLFdBQW1CO0FBQ3BDLFVBQUksU0FBVTtBQUNkLFVBQUk7QUFDRixjQUFNLE9BQU8sTUFBTSxTQUFTLE1BQU07QUFDbEMsY0FBTSxzQkFBc0IsTUFBTSxPQUFPO0FBQUEsTUFDM0MsU0FBUyxPQUFPO0FBQ2QsZ0JBQVEsTUFBTSx3QkFBd0IsS0FBSztBQUFBLE1BQzdDO0FBQUEsSUFDRjtBQUVBLFVBQU0sUUFBUSxJQUFJLGdCQUFnQjtBQUNsQyxVQUFNLGVBQWUsRUFBQyxRQUFRLE1BQU0sT0FBTTtBQUMxQyxVQUFNLE1BQU8sV0FBcUM7QUFDbEQsVUFBTSxNQUFPLFdBQWlDO0FBQzlDLFNBQUs7QUFBQSxNQUNIO0FBQUEsTUFDQSxNQUFNO0FBQ0osWUFBSSxLQUFLLG9CQUFvQixTQUFVLE1BQUssSUFBSSxrQkFBa0I7QUFBQSxNQUNwRTtBQUFBLE1BQ0E7QUFBQSxJQUNGO0FBQ0EsU0FBSyxpQkFBaUIsWUFBWSxNQUFNLEtBQUssSUFBSSxVQUFVLEdBQUcsWUFBWTtBQUUxRSxVQUFNLGNBQWMsUUFBUSxjQUFjO0FBQzFDLFFBQUksUUFBK0M7QUFDbkQsUUFBSSxPQUFPLFNBQVMsV0FBVyxLQUFLLGNBQWMsR0FBRztBQUNuRCxZQUFNLFlBQVksS0FBSyxJQUFJLEtBQU0sV0FBVztBQUM1QyxjQUFRLFlBQVksTUFBTSxLQUFLLElBQUksVUFBVSxHQUFHLFNBQVM7QUFBQSxJQUMzRDtBQUVBLFdBQU8sTUFBTTtBQUNYLGlCQUFXO0FBQ1gsWUFBTSxNQUFNO0FBQ1osVUFBSSxVQUFVLEtBQU0sZUFBYyxLQUFLO0FBQUEsSUFDekM7QUFBQSxFQUNGOzs7QUN2TUEsV0FBUyxRQUFRLEdBQW1CO0FBQ2xDLFdBQU8sT0FBTyxTQUFTLENBQUMsSUFBSSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksR0FBRyxDQUFDLENBQUMsSUFBSTtBQUFBLEVBQzVEO0FBRUEsaUJBQWUsY0FBYyxLQUFzQztBQUNqRSxVQUFNLE1BQU0sTUFBTSxVQUEwQixLQUFLLElBQUk7QUFDckQsV0FBTyxPQUFPLFFBQVEsWUFBWSxNQUFNO0FBQUEsRUFDMUM7QUFFQSxXQUFTLGVBQWUsS0FBYSxPQUFzQjtBQUN6RCxTQUFLLFVBQVUsS0FBSyxLQUFLO0FBQUEsRUFDM0I7QUFHTyxXQUFTLFlBQVksVUFBd0IsQ0FBQyxHQUFpQjtBQUNwRSxRQUFJLFlBQVksUUFBUSxRQUFRLGFBQWEsR0FBRztBQUNoRCxRQUFJLFlBQVksUUFBUSxRQUFRLGFBQWEsR0FBRztBQUNoRCxRQUFJLFFBQVEsUUFBUSxRQUFRLFNBQVMsS0FBSztBQUMxQyxVQUFNLGlCQUFpQixRQUFRO0FBQy9CLFVBQU0scUJBQXFCLEtBQUssSUFBSSxHQUFHLFFBQVEsc0JBQXNCLEVBQUU7QUFDdkUsVUFBTSxNQUFNLFFBQVEsUUFBUSxNQUFNLFlBQVksSUFBSTtBQUVsRCxRQUFJLE1BQTJCO0FBQy9CLFFBQUksYUFBOEI7QUFDbEMsUUFBSSxVQUEyQjtBQUMvQixRQUFJLFVBQTJCO0FBQy9CLFFBQUksV0FBVztBQUNmLFFBQUksb0JBQW9CO0FBRXhCLFVBQU0sV0FBVyxvQkFBSSxJQUF5QjtBQUM5QyxVQUFNLFVBQVUsb0JBQUksSUFBeUI7QUFDN0MsVUFBTSxlQUFlLG9CQUFJLElBQTJCO0FBQ3BELFVBQU0saUJBQWlCLG9CQUFJLElBQVk7QUFDdkMsVUFBTSxpQkFBaUIsb0JBQUksSUFBeUM7QUFDcEUsVUFBTSxZQUFZLG9CQUFJLElBQW9CO0FBRTFDLFFBQUksYUFJTztBQUNYLFFBQUksYUFBeUQ7QUFDN0QsUUFBSSxnQkFBK0I7QUFDbkMsUUFBSSxnQkFBZ0I7QUFFcEIsUUFBSSxnQkFBZ0I7QUFDbEIsV0FBSyxjQUFjLGNBQWMsRUFBRSxLQUFLLENBQUMsVUFBVTtBQUNqRCxZQUFJLENBQUMsWUFBWSxDQUFDLHFCQUFxQixVQUFVLE1BQU07QUFDckQsa0JBQVE7QUFDUixvQkFBVTtBQUFBLFFBQ1o7QUFBQSxNQUNGLENBQUM7QUFBQSxJQUNIO0FBRUEsYUFBUyxZQUFrQjtBQUN6QixVQUFJLFdBQVksWUFBVyxLQUFLLFFBQVEsUUFBUSxJQUFJO0FBQ3BELFVBQUksUUFBUyxTQUFRLEtBQUssUUFBUTtBQUNsQyxVQUFJLFFBQVMsU0FBUSxLQUFLLFFBQVE7QUFBQSxJQUNwQztBQUVBLGFBQVMsZ0JBQXFDO0FBQzVDLFVBQUksU0FBVSxRQUFPO0FBQ3JCLFVBQUksSUFBSyxRQUFPO0FBQ2hCLFlBQU0sT0FDSixRQUFRLGtCQUNQLE1BQU07QUFDTCxjQUFNLFdBQ0osV0FBVyxnQkFDVixXQUNFO0FBQ0wsWUFBSSxDQUFDLFNBQVUsT0FBTSxJQUFJLE1BQU0sMEJBQTBCO0FBQ3pELGVBQU8sSUFBSSxTQUFTO0FBQUEsTUFDdEI7QUFDRixVQUFJO0FBQ0YsY0FBTSxLQUFLO0FBQ1gscUJBQWEsSUFBSSxXQUFXO0FBQzVCLGtCQUFVLElBQUksV0FBVztBQUN6QixrQkFBVSxJQUFJLFdBQVc7QUFDekIsZ0JBQVEsUUFBUSxVQUFVO0FBQzFCLGdCQUFRLFFBQVEsVUFBVTtBQUMxQixtQkFBVyxRQUFRLElBQUksV0FBVztBQUNsQyxrQkFBVTtBQUNWLGVBQU87QUFBQSxNQUNULFFBQVE7QUFDTixjQUFNO0FBQ04sZUFBTztBQUFBLE1BQ1Q7QUFBQSxJQUNGO0FBRUEsbUJBQWUsV0FBVyxLQUFnRDtBQUN4RSxVQUFJO0FBRUYsY0FBTSxNQUFNLE1BQU0sTUFBTSxPQUFPLEdBQUcsQ0FBQztBQUNuQyxZQUFJLENBQUMsSUFBSSxHQUFJLFFBQU87QUFDcEIsZUFBTyxNQUFNLElBQUksWUFBWTtBQUFBLE1BQy9CLFFBQVE7QUFDTixlQUFPO0FBQUEsTUFDVDtBQUFBLElBQ0Y7QUFFQSxtQkFBZSxjQUFjLFVBQStDO0FBQzFFLFVBQUksU0FBVSxRQUFPO0FBQ3JCLFlBQU0sU0FBUyxRQUFRLElBQUksUUFBUTtBQUNuQyxVQUFJLE9BQVEsUUFBTztBQUNuQixZQUFNLFdBQVcsZUFBZSxJQUFJLFFBQVE7QUFDNUMsVUFBSSxTQUFVLFFBQU87QUFFckIsWUFBTSxRQUFRLFlBQVk7QUFDeEIsWUFBSTtBQUNGLGdCQUFNLGNBQWMsYUFBYSxJQUFJLFFBQVE7QUFDN0MsY0FBSSxhQUFhO0FBQ2Ysa0JBQU07QUFDTixnQkFBSSxTQUFVLFFBQU87QUFDckIsa0JBQU0sWUFBWSxRQUFRLElBQUksUUFBUTtBQUN0QyxnQkFBSSxVQUFXLFFBQU87QUFBQSxVQUN4QjtBQUNBLGdCQUFNLFdBQVcsY0FBYztBQUMvQixjQUFJLENBQUMsU0FBVSxRQUFPO0FBQ3RCLGNBQUksUUFBUSxTQUFTLElBQUksUUFBUTtBQUNqQyxjQUFJLENBQUMsT0FBTztBQUNWLGdCQUFJLGVBQWUsSUFBSSxRQUFRLEVBQUcsUUFBTztBQUN6QyxrQkFBTSxVQUFVLE1BQU0sV0FBVyxRQUFRO0FBQ3pDLGdCQUFJLENBQUMsV0FBVyxTQUFVLFFBQU87QUFDakMsb0JBQVE7QUFBQSxVQUNWO0FBRUEsZ0JBQU0sTUFBTSxNQUFNLFNBQVMsZ0JBQWdCLE1BQU0sTUFBTSxDQUFDLENBQUM7QUFDekQsY0FBSSxTQUFVLFFBQU87QUFDckIsbUJBQVMsT0FBTyxRQUFRO0FBQ3hCLGtCQUFRLElBQUksVUFBVSxHQUFHO0FBQ3pCLGlCQUFPO0FBQUEsUUFDVCxRQUFRO0FBQ04sbUJBQVMsT0FBTyxRQUFRO0FBQ3hCLGlCQUFPO0FBQUEsUUFDVCxVQUFFO0FBQ0EseUJBQWUsT0FBTyxRQUFRO0FBQUEsUUFDaEM7QUFBQSxNQUNGLEdBQUc7QUFDSCxxQkFBZSxJQUFJLFVBQVUsSUFBSTtBQUNqQyxhQUFPO0FBQUEsSUFDVDtBQUVBLGFBQVMsUUFBUSxTQUFTLEdBQVM7QUFDakM7QUFDQSxtQkFBYTtBQUNiLHNCQUFnQjtBQUNoQixVQUFJLENBQUMsV0FBWTtBQUNqQixZQUFNLFNBQVM7QUFDZixtQkFBYTtBQUNiLFVBQUk7QUFDRixZQUFJLFNBQVMsS0FBSyxPQUFPLE9BQU8sS0FBSyxLQUFLLHlCQUF5QjtBQUNqRSxnQkFBTSxJQUFJLElBQUk7QUFDZCxpQkFBTyxLQUFLLEtBQUssd0JBQXdCLENBQUM7QUFDMUMsaUJBQU8sS0FBSyxLQUFLLGlCQUFpQixPQUFPLEtBQUssS0FBSyxPQUFPLENBQUM7QUFDM0QsaUJBQU8sS0FBSyxLQUFLLHdCQUF3QixHQUFHLElBQUksU0FBUyxHQUFJO0FBQzdELGlCQUFPLE9BQU8sS0FBSyxJQUFJLFNBQVMsR0FBSTtBQUFBLFFBQ3RDLE9BQU87QUFDTCxpQkFBTyxPQUFPLEtBQUs7QUFBQSxRQUNyQjtBQUFBLE1BQ0YsUUFBUTtBQUFBLE1BRVI7QUFBQSxJQUNGO0FBRUEsYUFBUyxZQUFZLEtBQWEsTUFBc0IsS0FBbUI7QUFDekUsc0JBQWdCO0FBQ2hCLFdBQUssY0FBYyxHQUFHLEVBQUUsS0FBSyxDQUFDLFdBQVc7QUFDdkMsWUFBSSxRQUFRLGlCQUFpQixrQkFBa0IsS0FBSztBQUNsRCwwQkFBZ0I7QUFBQSxRQUNsQjtBQUNBLFlBQUksWUFBWSxRQUFRLGlCQUFpQixDQUFDLFVBQVUsQ0FBQyxPQUFPLENBQUMsU0FBUztBQUNwRTtBQUFBLFFBQ0Y7QUFDQSxZQUFJLElBQUksVUFBVSxhQUFhO0FBQzdCLHVCQUFhLEVBQUMsS0FBSyxLQUFJO0FBQ3ZCO0FBQUEsUUFDRjtBQUNBLGNBQU0sU0FBUyxJQUFJLG1CQUFtQjtBQUN0QyxjQUFNLE9BQU8sSUFBSSxXQUFXO0FBQzVCLGNBQU0sWUFBWSxRQUFRLEtBQUssVUFBVSxDQUFDO0FBQzFDLGVBQU8sU0FBUztBQUNoQixlQUFPLE9BQU8sS0FBSyxRQUFRO0FBQzNCLGVBQU8sUUFBUSxJQUFJO0FBQ25CLGFBQUssUUFBUSxPQUFPO0FBQ3BCLGNBQU0sU0FBUyxLQUFLLElBQUksR0FBRyxLQUFLLFVBQVUsQ0FBQztBQUMzQyxZQUFJLFNBQVMsS0FBSyxLQUFLLEtBQUsseUJBQXlCO0FBQ25ELGdCQUFNLElBQUksSUFBSTtBQUNkLGVBQUssS0FBSyxpQkFBaUIsR0FBRyxDQUFDO0FBQy9CLGVBQUssS0FBSyx3QkFBd0IsV0FBVyxJQUFJLFNBQVMsR0FBSTtBQUFBLFFBQ2hFLE9BQU87QUFDTCxlQUFLLEtBQUssUUFBUTtBQUFBLFFBQ3BCO0FBQ0EsZUFBTyxVQUFVLE1BQU07QUFDckIsY0FBSSxZQUFZLFdBQVcsUUFBUTtBQUNqQyx5QkFBYTtBQUFBLFVBQ2Y7QUFBQSxRQUNGO0FBQ0EsZUFBTyxNQUFNO0FBQ2IscUJBQWEsRUFBQyxLQUFLLFFBQVEsS0FBSTtBQUFBLE1BQ2pDLENBQUM7QUFBQSxJQUNIO0FBRUEsYUFBUyxRQUFRLFVBQWtCLE9BQXVCLENBQUMsR0FBUztBQUNsRSxVQUFJLFNBQVU7QUFDZCxVQUFJLFlBQVksUUFBUSxZQUFZLGtCQUFrQixTQUFVO0FBQ2hFLGNBQVEsS0FBSyxVQUFVLENBQUM7QUFDeEIsWUFBTSxNQUFNLEVBQUU7QUFDZCxZQUFNLFdBQVcsY0FBYztBQUMvQixVQUFJLENBQUMsWUFBWSxTQUFTLFVBQVUsYUFBYTtBQUMvQyxxQkFBYSxFQUFDLEtBQUssVUFBVSxLQUFJO0FBQ2pDO0FBQUEsTUFDRjtBQUNBLGtCQUFZLFVBQVUsTUFBTSxHQUFHO0FBQUEsSUFDakM7QUFFQSxtQkFBZSxTQUF3QjtBQUNyQyxVQUFJLFNBQVU7QUFDZCxZQUFNLFdBQVcsY0FBYztBQUMvQixVQUFJLENBQUMsU0FBVTtBQUNmLFVBQUksU0FBUyxVQUFVLGFBQWE7QUFDbEMsWUFBSTtBQUNGLGdCQUFNLFNBQVMsT0FBTztBQUFBLFFBQ3hCLFFBQVE7QUFDTjtBQUFBLFFBQ0Y7QUFBQSxNQUNGO0FBQ0EsVUFBSSxTQUFTLFVBQVUsV0FBVztBQUNoQyxjQUFNLE1BQU07QUFDWixZQUFJLGNBQWMsQ0FBQyxVQUFVO0FBQzNCLGdCQUFNLEVBQUMsS0FBSyxLQUFJLElBQUk7QUFDcEIsdUJBQWE7QUFDYixzQkFBWSxLQUFLLE1BQU0sYUFBYTtBQUFBLFFBQ3RDO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFFQSxVQUFNLFFBQVEsSUFBSSxnQkFBZ0I7QUFDbEMsVUFBTSxNQUFPLFdBQWlDO0FBQzlDLFFBQUksS0FBSyxrQkFBa0I7QUFDekIsWUFBTSxZQUFZLE1BQU07QUFDdEIsYUFBSyxPQUFPO0FBQUEsTUFDZDtBQUNBLFVBQUksaUJBQWlCLGVBQWUsV0FBVyxFQUFDLFFBQVEsTUFBTSxPQUFNLENBQUM7QUFDckUsVUFBSSxpQkFBaUIsV0FBVyxXQUFXLEVBQUMsUUFBUSxNQUFNLE9BQU0sQ0FBQztBQUFBLElBQ25FO0FBRUEsV0FBTztBQUFBLE1BQ0wsSUFBSSxVQUFVO0FBQ1osZUFBTztBQUFBLE1BQ1Q7QUFBQSxNQUNBLElBQUksVUFBVTtBQUNaLGVBQU87QUFBQSxNQUNUO0FBQUEsTUFDQSxJQUFJLFVBQVU7QUFDWixlQUFPO0FBQUEsTUFDVDtBQUFBLE1BQ0E7QUFBQSxNQUNBLE1BQU0sS0FBSyxRQUFRO0FBQ2pCLFlBQUksU0FBVSxRQUFPLEVBQUMsUUFBUSxDQUFDLEdBQUcsUUFBUSxPQUFPLEtBQUssTUFBTSxFQUFDO0FBQzdELGNBQU0sU0FBbUIsQ0FBQztBQUMxQixjQUFNLFNBQW1CLENBQUM7QUFDMUIsY0FBTSxRQUFRO0FBQUEsVUFDWixPQUFPLFFBQVEsTUFBTSxFQUFFLElBQUksQ0FBQyxDQUFDLEtBQUssR0FBRyxNQUFNO0FBQ3pDLDJCQUFlLElBQUksR0FBRztBQUN0QixrQkFBTSxRQUFRLFlBQVk7QUFDeEIsb0JBQU0sUUFBUSxNQUFNLFdBQVcsR0FBRztBQUNsQyxrQkFBSSxDQUFDLFNBQVMsVUFBVTtBQUN0Qix1QkFBTyxLQUFLLEdBQUc7QUFDZjtBQUFBLGNBQ0Y7QUFDQSxrQkFBSSxLQUFLO0FBQ1Asb0JBQUk7QUFDRix3QkFBTSxNQUFNLE1BQU0sSUFBSSxnQkFBZ0IsTUFBTSxNQUFNLENBQUMsQ0FBQztBQUNwRCxzQkFBSSxVQUFVO0FBQ1osMkJBQU8sS0FBSyxHQUFHO0FBQ2Y7QUFBQSxrQkFDRjtBQUNBLDBCQUFRLElBQUksS0FBSyxHQUFHO0FBQ3BCLHlCQUFPLEtBQUssR0FBRztBQUNmO0FBQUEsZ0JBQ0YsUUFBUTtBQUNOLHlCQUFPLEtBQUssR0FBRztBQUNmO0FBQUEsZ0JBQ0Y7QUFBQSxjQUNGO0FBQ0EsdUJBQVMsSUFBSSxLQUFLLEtBQUs7QUFDdkIscUJBQU8sS0FBSyxHQUFHO0FBQUEsWUFDakIsR0FBRztBQUNILGtCQUFNLFVBQVUsS0FBSyxRQUFRLE1BQU07QUFDakMsa0JBQUksYUFBYSxJQUFJLEdBQUcsTUFBTSxTQUFTO0FBQ3JDLDZCQUFhLE9BQU8sR0FBRztBQUFBLGNBQ3pCO0FBQUEsWUFDRixDQUFDO0FBQ0QseUJBQWEsSUFBSSxLQUFLLE9BQU87QUFDN0IsbUJBQU87QUFBQSxVQUNULENBQUM7QUFBQSxRQUNIO0FBQ0EsZUFBTyxFQUFDLFFBQVEsT0FBTTtBQUFBLE1BQ3hCO0FBQUEsTUFDQTtBQUFBLE1BQ0E7QUFBQSxNQUNBLFFBQVEsVUFBVSxPQUFPLENBQUMsR0FBRztBQUMzQixZQUFJLFlBQVksTUFBTztBQUN2QixjQUFNLFdBQVcsY0FBYztBQUMvQixZQUFJLENBQUMsWUFBWSxTQUFTLFVBQVUsZUFBZSxDQUFDLFFBQVM7QUFDN0QsY0FBTSxTQUFTLEtBQUssWUFBWTtBQUNoQyxjQUFNLElBQUksSUFBSTtBQUNkLGNBQU0sT0FBTyxVQUFVLElBQUksUUFBUTtBQUNuQyxZQUFJLFNBQVMsS0FBSyxTQUFTLFVBQWEsSUFBSSxPQUFPLE9BQVE7QUFDM0Qsa0JBQVUsSUFBSSxVQUFVLENBQUM7QUFFekIsYUFBSyxjQUFjLFFBQVEsRUFBRSxLQUFLLENBQUMsV0FBVztBQUM1QyxjQUFJLFlBQVksU0FBUyxDQUFDLFVBQVUsQ0FBQyxPQUFPLENBQUMsUUFBUztBQUN0RCxnQkFBTSxTQUFTLElBQUksbUJBQW1CO0FBQ3RDLGdCQUFNLE9BQU8sSUFBSSxXQUFXO0FBQzVCLGlCQUFPLFNBQVM7QUFDaEIsZ0JBQU0sV0FBVyxLQUFLLFFBQVE7QUFDOUIsZ0JBQU0sU0FBUyxLQUFLLFVBQVU7QUFDOUIsY0FBSSxPQUFPLGNBQWM7QUFDdkIsbUJBQU8sYUFBYSxRQUNsQixTQUFTLElBQ0wsS0FBSyxJQUFJLE1BQU0sWUFBWSxLQUFLLE9BQU8sSUFBSSxJQUFJLEtBQUssTUFBTSxJQUMxRDtBQUFBLFVBQ1I7QUFDQSxlQUFLLEtBQUssUUFBUSxRQUFRLEtBQUssVUFBVSxDQUFDO0FBQzFDLGlCQUFPLFFBQVEsSUFBSTtBQUNuQixlQUFLLFFBQVEsT0FBTztBQUNwQixpQkFBTyxNQUFNO0FBQUEsUUFDZixDQUFDO0FBQUEsTUFDSDtBQUFBLE1BQ0EsU0FBUyxNQUFNO0FBQ2IsNEJBQW9CO0FBQ3BCLGdCQUFRLFFBQVEsSUFBSTtBQUNwQixrQkFBVTtBQUNWLFlBQUksZUFBZ0IsZ0JBQWUsZ0JBQWdCLEtBQUs7QUFBQSxNQUMxRDtBQUFBLE1BQ0EsYUFBYTtBQUNYLDRCQUFvQjtBQUNwQixnQkFBUSxDQUFDO0FBQ1Qsa0JBQVU7QUFDVixZQUFJLGVBQWdCLGdCQUFlLGdCQUFnQixLQUFLO0FBQ3hELGVBQU87QUFBQSxNQUNUO0FBQUEsTUFDQSxTQUFTLE1BQU07QUFBQSxNQUNmLGFBQWEsUUFBUTtBQUNuQixvQkFBWSxRQUFRLE1BQU07QUFDMUIsa0JBQVU7QUFBQSxNQUNaO0FBQUEsTUFDQSxhQUFhLFFBQVE7QUFDbkIsb0JBQVksUUFBUSxNQUFNO0FBQzFCLGtCQUFVO0FBQUEsTUFDWjtBQUFBLE1BQ0EsVUFBVTtBQUNSLG1CQUFXO0FBQ1gsZ0JBQVE7QUFDUixjQUFNLE1BQU07QUFDWixjQUFNLFVBQVU7QUFDaEIsY0FBTTtBQUNOLHFCQUFhO0FBQ2Isa0JBQVU7QUFDVixrQkFBVTtBQUNWLGFBQUssU0FBUyxRQUFRLEVBQUUsTUFBTSxNQUFNO0FBQUEsUUFBQyxDQUFDO0FBQUEsTUFDeEM7QUFBQSxJQUNGO0FBQUEsRUFDRjs7O0FDMWJBLE1BQU0sU0FBaUM7QUFBQSxJQUNyQyxLQUFLO0FBQUEsSUFDTCxNQUFNO0FBQUEsSUFDTixZQUFZO0FBQUEsSUFDWixjQUFjO0FBQUEsSUFDZCxhQUFhO0FBQUEsSUFDYixRQUFRO0FBQUEsSUFDUixPQUFPO0FBQUEsSUFDUCxhQUFhO0FBQUEsSUFDYixhQUFhO0FBQUEsSUFDYixLQUFLO0FBQUEsSUFDTCxJQUFJO0FBQUEsRUFDTjtBQUVPLE1BQU0sa0JBQU4sTUFBc0I7QUFBQSxJQUNuQjtBQUFBLElBQ0EsU0FBUztBQUFBLElBQ1QsYUFBYTtBQUFBLElBRXJCLGNBQWM7QUFDWixXQUFLLE1BQU0sWUFBWTtBQUFBLFFBQ3JCLFdBQVc7QUFBQSxRQUNYLFdBQVc7QUFBQSxRQUNYLGdCQUFnQjtBQUFBLFFBQ2hCLG9CQUFvQjtBQUFBLE1BQ3RCLENBQUM7QUFBQSxJQUNIO0FBQUEsSUFFQSxNQUFNLE9BQXNCO0FBQzFCLFVBQUksS0FBSyxPQUFRO0FBQ2pCLFdBQUssU0FBUztBQUNkLFVBQUk7QUFDRixjQUFNLEtBQUssSUFBSSxLQUFLLE1BQU07QUFBQSxNQUM1QixRQUFRO0FBQUEsTUFFUjtBQUFBLElBQ0Y7QUFBQSxJQUVBLG9CQUEwQjtBQUN4QixXQUFLLElBQUksT0FBTztBQUNoQixVQUFJLENBQUMsS0FBSyxZQUFZO0FBQ3BCLGFBQUssYUFBYTtBQUNsQixhQUFLLElBQUksUUFBUSxPQUFPLEVBQUUsTUFBTSxNQUFNLFFBQVEsTUFBTSxRQUFRLElBQUksQ0FBQztBQUFBLE1BQ25FO0FBQUEsSUFDRjtBQUFBLElBRUEsVUFBbUI7QUFDakIsYUFBTyxLQUFLLElBQUksUUFBUTtBQUFBLElBQzFCO0FBQUEsSUFFQSxhQUFzQjtBQUNwQixXQUFLLElBQUksT0FBTztBQUNoQixhQUFPLEtBQUssSUFBSSxXQUFXO0FBQUEsSUFDN0I7QUFBQSxJQUVBLFdBQWlCO0FBQ2YsV0FBSyxJQUFJLFFBQVEsUUFBUSxFQUFFLFFBQVEsTUFBTSxRQUFRLEtBQUssQ0FBQztBQUFBLElBQ3pEO0FBQUEsSUFFQSxnQkFBc0I7QUFDcEIsV0FBSyxJQUFJLFFBQVEsY0FBYyxFQUFFLFFBQVEsTUFBTSxRQUFRLEtBQUssQ0FBQztBQUFBLElBQy9EO0FBQUEsSUFFQSxrQkFBd0I7QUFDdEIsV0FBSyxJQUFJLFFBQVEsZ0JBQWdCLEVBQUUsUUFBUSxNQUFNLFFBQVEsS0FBSyxDQUFDO0FBQUEsSUFDakU7QUFBQSxJQUVBLGlCQUF1QjtBQUNyQixXQUFLLElBQUksUUFBUSxlQUFlLEVBQUUsUUFBUSxNQUFNLFFBQVEsS0FBSyxDQUFDO0FBQUEsSUFDaEU7QUFBQSxJQUVBLFdBQVcsUUFBdUI7QUFDaEMsV0FBSyxJQUFJLFFBQVEsVUFBVSxFQUFFLFFBQVEsS0FBSyxNQUFNLFNBQVMsT0FBTyxLQUFLLENBQUM7QUFBQSxJQUN4RTtBQUFBLElBRUEsWUFBa0I7QUFDaEIsV0FBSyxJQUFJLFFBQVEsU0FBUyxFQUFFLFFBQVEsS0FBSyxRQUFRLEtBQUssQ0FBQztBQUFBLElBQ3pEO0FBQUEsSUFFQSxlQUFlLFdBQXlCO0FBQ3RDLFlBQU0sT0FBTyxPQUFPLEtBQUssSUFBSSxXQUFXLENBQUMsSUFBSTtBQUM3QyxXQUFLLElBQUksUUFBUSxlQUFlLEVBQUUsUUFBUSxLQUFLLE1BQU0sVUFBVSxHQUFHLENBQUM7QUFBQSxJQUNyRTtBQUFBLElBRUEsaUJBQXVCO0FBQ3JCLFdBQUssSUFBSSxRQUFRLGVBQWUsRUFBRSxRQUFRLE1BQU0sVUFBVSxHQUFHLENBQUM7QUFBQSxJQUNoRTtBQUFBLElBRUEsVUFBZ0I7QUFDZCxXQUFLLElBQUksUUFBUSxPQUFPLEVBQUUsUUFBUSxNQUFNLFVBQVUsSUFBSSxDQUFDO0FBQUEsSUFDekQ7QUFBQSxJQUVBLFNBQWU7QUFDYixXQUFLLElBQUksUUFBUSxNQUFNLEVBQUUsUUFBUSxNQUFNLFFBQVEsS0FBSyxDQUFDO0FBQUEsSUFDdkQ7QUFBQSxJQUVBLFVBQWdCO0FBQ2QsV0FBSyxJQUFJLFFBQVE7QUFBQSxJQUNuQjtBQUFBLEVBQ0Y7OztBQzNGTyxXQUFTLGVBQWUsTUFBd0I7QUFDckQsV0FBTyxTQUFTLFFBQVEsSUFBSTtBQUFBLEVBQzlCO0FBRU8sV0FBUyxZQUFZLEtBQXNCO0FBQ2hELFdBQU8sSUFBSSxTQUFTLGNBQWMsSUFBSSxTQUFTO0FBQUEsRUFDakQ7QUFNTyxXQUFTLE9BQU8sS0FBcUI7QUFDMUMsV0FBTyxHQUFHLElBQUksSUFBSSxJQUFJLElBQUksTUFBTSxJQUFJLElBQUksUUFBUTtBQUFBLEVBQ2xEO0FBRU8sV0FBUyxVQUFVLEdBQVcsR0FBb0I7QUFDdkQsV0FBTyxFQUFFLFNBQVMsRUFBRSxRQUFRLEVBQUUsV0FBVyxFQUFFLFVBQVUsRUFBRSxhQUFhLEVBQUU7QUFBQSxFQUN4RTtBQUVPLFdBQVMsYUFBYSxNQUFnQixRQUEwQjtBQUNyRSxVQUFNLElBQUksT0FBTyxDQUFDLElBQUksSUFBSTtBQUMxQixVQUFNLElBQUksT0FBTyxDQUFDLElBQUksSUFBSTtBQUMxQixZQUFRLE1BQU07QUFBQSxNQUNaLEtBQUs7QUFDSCxlQUFPLEtBQUssSUFBSSxJQUFJO0FBQUEsTUFDdEIsS0FBSztBQUNILGVBQU8sS0FBSyxJQUFJLElBQUk7QUFBQSxNQUN0QixLQUFLO0FBQ0gsZUFBTyxJQUFJLElBQUk7QUFBQSxNQUNqQixLQUFLO0FBQ0gsZUFBTyxNQUFNLElBQUksSUFBSTtBQUFBLE1BQ3ZCLEtBQUs7QUFDSCxlQUFPLEtBQUssSUFBSSxJQUFJO0FBQUEsSUFDeEI7QUFBQSxFQUNGO0FBTUEsV0FBUyxhQUFhLFlBQW9CLFVBQWtCLE9BQXdCO0FBQ2xGLFFBQUksZUFBZSxTQUFVLFFBQU87QUFFcEMsVUFBTSxNQUFNLG9CQUFJLElBQXNCO0FBQ3RDLGVBQVcsS0FBSyxPQUFPO0FBQ3JCLFVBQUksRUFBRSxLQUFLLFNBQVMsY0FBYyxFQUFFLEdBQUcsU0FBUyxXQUFXO0FBQ3pELGNBQU0sT0FBTyxJQUFJLElBQUksRUFBRSxLQUFLLE1BQU0sS0FBSyxDQUFDO0FBQ3hDLGFBQUssS0FBSyxFQUFFLEdBQUcsTUFBTTtBQUNyQixZQUFJLElBQUksRUFBRSxLQUFLLFFBQVEsSUFBSTtBQUFBLE1BQzdCO0FBQUEsSUFDRjtBQUVBLFVBQU0sVUFBVSxvQkFBSSxJQUFZO0FBQ2hDLFVBQU0sUUFBUSxDQUFDLFFBQVE7QUFDdkIsV0FBTyxNQUFNLFNBQVMsR0FBRztBQUN2QixZQUFNLE9BQU8sTUFBTSxJQUFJO0FBQ3ZCLFVBQUksU0FBUyxXQUFZLFFBQU87QUFDaEMsVUFBSSxRQUFRLElBQUksSUFBSSxFQUFHO0FBQ3ZCLGNBQVEsSUFBSSxJQUFJO0FBQ2hCLFlBQU0sUUFBUSxJQUFJLElBQUksSUFBSTtBQUMxQixVQUFJLE9BQU87QUFDVCxtQkFBVyxLQUFLLE1BQU8sT0FBTSxLQUFLLENBQUM7QUFBQSxNQUNyQztBQUFBLElBQ0Y7QUFDQSxXQUFPO0FBQUEsRUFDVDtBQUVPLFdBQVMsdUJBQ2QsR0FDQSxHQUNBLE9BQ3NCO0FBQ3RCLFFBQUksVUFBVSxHQUFHLENBQUMsR0FBRztBQUNuQixhQUFPLEVBQUUsSUFBSSxPQUFPLFFBQVEsYUFBYSxTQUFTLFdBQVc7QUFBQSxJQUMvRDtBQUNBLFVBQU0sT0FBTyxZQUFZLENBQUM7QUFDMUIsVUFBTSxPQUFPLFlBQVksQ0FBQztBQUUxQixRQUFJLFFBQVEsTUFBTTtBQUNoQixhQUFPO0FBQUEsUUFDTCxJQUFJO0FBQUEsUUFDSixRQUFRO0FBQUEsUUFDUixTQUFTO0FBQUEsTUFDWDtBQUFBLElBQ0Y7QUFDQSxRQUFJLENBQUMsUUFBUSxDQUFDLE1BQU07QUFDbEIsYUFBTztBQUFBLFFBQ0wsSUFBSTtBQUFBLFFBQ0osUUFBUTtBQUFBLFFBQ1IsU0FBUztBQUFBLE1BQ1g7QUFBQSxJQUNGO0FBRUEsVUFBTSxPQUFPLE9BQU8sSUFBSTtBQUN4QixVQUFNLEtBQUssT0FBTyxJQUFJO0FBRXRCLFFBQUksS0FBSyxTQUFTLGNBQWMsR0FBRyxTQUFTLFdBQVc7QUFDckQsVUFBSSxLQUFLLFdBQVcsR0FBRyxRQUFRO0FBQzdCLGVBQU87QUFBQSxVQUNMLElBQUk7QUFBQSxVQUNKLFFBQVE7QUFBQSxVQUNSLFNBQVM7QUFBQSxRQUNYO0FBQUEsTUFDRjtBQUNBLFVBQUksYUFBYSxLQUFLLFFBQVEsR0FBRyxRQUFRLEtBQUssR0FBRztBQUMvQyxlQUFPO0FBQUEsVUFDTCxJQUFJO0FBQUEsVUFDSixRQUFRO0FBQUEsVUFDUixTQUFTO0FBQUEsUUFDWDtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBR0EsUUFBSSxNQUFNLEtBQUssQ0FBQyxNQUFNLFVBQVUsRUFBRSxNQUFNLElBQUksS0FBSyxVQUFVLEVBQUUsSUFBSSxFQUFFLENBQUMsR0FBRztBQUNyRSxhQUFPO0FBQUEsUUFDTCxJQUFJO0FBQUEsUUFDSixRQUFRO0FBQUEsUUFDUixTQUFTO0FBQUEsTUFDWDtBQUFBLElBQ0Y7QUFFQSxXQUFPO0FBQUEsTUFDTCxJQUFJO0FBQUEsTUFDSixnQkFBZ0I7QUFBQSxNQUNoQixjQUFjO0FBQUEsSUFDaEI7QUFBQSxFQUNGO0FBZU8sV0FBUyxnQkFDZCxPQUNBLFdBQ0EsT0FDQSxPQUNpQjtBQUNqQixVQUFNLFlBQVksb0JBQUksSUFBb0I7QUFDMUMsVUFBTSxhQUFhLG9CQUFJLElBQVk7QUFDbkMsVUFBTSxhQUFhLG9CQUFJLElBQW9CO0FBRzNDLGFBQVMsSUFBSSxHQUFHLElBQUksTUFBTSxPQUFPLFFBQVEsS0FBSztBQUM1QyxZQUFNLE1BQU0sVUFBVSxDQUFDLElBQUksSUFBSTtBQUMvQixZQUFNLE1BQU0sT0FBTyxFQUFFLE1BQU0sWUFBWSxRQUFRLE9BQU8sQ0FBQyxHQUFHLFVBQVUsRUFBRSxDQUFDO0FBQ3ZFLGdCQUFVLElBQUksS0FBSyxHQUFHO0FBQ3RCLGlCQUFXLElBQUksR0FBRztBQUFBLElBQ3BCO0FBR0EsVUFBTSxlQUFlLG9CQUFJLElBQWtCO0FBQzNDLGVBQVcsS0FBSyxPQUFPO0FBQ3JCLG1CQUFhLElBQUksT0FBTyxFQUFFLEVBQUUsR0FBRyxDQUFDO0FBQUEsSUFDbEM7QUFHQSxVQUFNLFlBQVksS0FBSyxJQUFJLEdBQUcsTUFBTSxTQUFTLENBQUM7QUFDOUMsYUFBUyxPQUFPLEdBQUcsT0FBTyxXQUFXLFFBQVE7QUFDM0MsVUFBSSxVQUFVO0FBR2QsaUJBQVcsS0FBSyxPQUFPO0FBQ3JCLGNBQU0sVUFBVSxPQUFPLEVBQUUsSUFBSTtBQUM3QixjQUFNLFFBQVEsT0FBTyxFQUFFLEVBQUU7QUFDekIsWUFBSSxXQUFXLElBQUksT0FBTyxHQUFHO0FBQzNCLGdCQUFNLE1BQU0sVUFBVSxJQUFJLE9BQU8sS0FBSztBQUN0QyxjQUFJLFVBQVUsSUFBSSxLQUFLLE1BQU0sT0FBTyxDQUFDLFdBQVcsSUFBSSxLQUFLLEdBQUc7QUFDMUQsc0JBQVUsSUFBSSxPQUFPLEdBQUc7QUFDeEIsdUJBQVcsSUFBSSxLQUFLO0FBQ3BCLHNCQUFVO0FBQUEsVUFDWjtBQUNBLHFCQUFXLElBQUksRUFBRSxJQUFJLEdBQUc7QUFBQSxRQUMxQixPQUFPO0FBQ0wscUJBQVcsSUFBSSxFQUFFLElBQUksQ0FBQztBQUFBLFFBQ3hCO0FBQUEsTUFDRjtBQUdBLGlCQUFXLEtBQUssT0FBTztBQUNyQixjQUFNLFFBQVEsZUFBZSxFQUFFLElBQUk7QUFDbkMsY0FBTSxTQUFtQixDQUFDO0FBQzFCLFlBQUksWUFBWTtBQUNoQixpQkFBUyxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUs7QUFDOUIsZ0JBQU0sSUFBSSxPQUFPLEVBQUUsTUFBTSxXQUFXLFFBQVEsRUFBRSxJQUFJLFVBQVUsRUFBRSxDQUFDO0FBQy9ELGNBQUksV0FBVyxJQUFJLENBQUMsR0FBRztBQUNyQix3QkFBWTtBQUNaLG1CQUFPLEtBQUssVUFBVSxJQUFJLENBQUMsS0FBSyxDQUFDO0FBQUEsVUFDbkMsT0FBTztBQUNMLG1CQUFPLEtBQUssQ0FBQztBQUFBLFVBQ2Y7QUFBQSxRQUNGO0FBQ0EsY0FBTSxTQUFTLE9BQU8sRUFBRSxNQUFNLFlBQVksUUFBUSxFQUFFLElBQUksVUFBVSxFQUFFLENBQUM7QUFDckUsY0FBTSxTQUFTLGFBQWEsRUFBRSxNQUFNLE1BQU07QUFFMUMsWUFBSSxVQUFVLElBQUksTUFBTSxNQUFNLFVBQVUsQ0FBQyxXQUFXLElBQUksTUFBTSxHQUFHO0FBQy9ELG9CQUFVLElBQUksUUFBUSxNQUFNO0FBQzVCLHFCQUFXLElBQUksTUFBTTtBQUNyQixvQkFBVTtBQUFBLFFBQ1o7QUFDQSxhQUFLO0FBQUEsTUFDUDtBQUVBLFVBQUksQ0FBQyxRQUFTO0FBQUEsSUFDaEI7QUFFQSxVQUFNLGVBQXlCLENBQUM7QUFDaEMsVUFBTSxlQUEwQixDQUFDO0FBQ2pDLGFBQVMsSUFBSSxHQUFHLElBQUksTUFBTSxRQUFRLFFBQVEsS0FBSztBQUM3QyxZQUFNLE1BQU0sT0FBTyxFQUFFLE1BQU0sYUFBYSxRQUFRLE9BQU8sQ0FBQyxHQUFHLFVBQVUsRUFBRSxDQUFDO0FBQ3hFLFlBQU0sVUFBVSxhQUFhLElBQUksR0FBRyxLQUFLLFdBQVcsSUFBSSxHQUFHO0FBQzNELG1CQUFhLEtBQUssT0FBTztBQUN6QixtQkFBYSxLQUFLLFVBQVcsVUFBVSxJQUFJLEdBQUcsS0FBSyxJQUFLLENBQUM7QUFBQSxJQUMzRDtBQUVBLFdBQU8sRUFBRSxXQUFXLFlBQVksWUFBWSxjQUFjLGFBQWE7QUFBQSxFQUN6RTtBQUVPLFdBQVMsMEJBQTBCLFdBQStCO0FBQ3ZFLFVBQU0sUUFBUSxLQUFLO0FBQ25CLFVBQU0sT0FBbUIsQ0FBQztBQUMxQixhQUFTLE9BQU8sR0FBRyxPQUFPLE9BQU8sUUFBUTtBQUN2QyxZQUFNLE9BQWlCLENBQUM7QUFDeEIsZUFBUyxJQUFJLEdBQUcsSUFBSSxXQUFXLEtBQUs7QUFDbEMsYUFBSyxLQUFNLFFBQVMsWUFBWSxJQUFJLElBQU0sQ0FBQztBQUFBLE1BQzdDO0FBQ0EsV0FBSyxLQUFLLElBQUk7QUFBQSxJQUNoQjtBQUNBLFdBQU87QUFBQSxFQUNUO0FBRU8sV0FBUyxtQkFDZCxPQUNBLE9BQ0EsT0FDa0I7QUFDbEIsVUFBTSxTQUFTLDBCQUEwQixNQUFNLE9BQU8sTUFBTTtBQUM1RCxXQUFPLE9BQU8sSUFBSSxDQUFDLFdBQVc7QUFDNUIsWUFBTSxXQUFXLE1BQU0saUJBQWlCLE1BQU07QUFDOUMsWUFBTSxPQUFPLGdCQUFnQixPQUFPLFFBQVEsT0FBTyxLQUFLO0FBQ3hELFlBQU0sWUFBWSxLQUFLLGFBQWEsTUFBTSxPQUFPO0FBQ2pELFlBQU0sU0FDSixhQUNBLFNBQVMsV0FBVyxLQUFLLGFBQWEsVUFDdEMsU0FBUyxNQUFNLENBQUMsR0FBRyxRQUFRLE1BQU0sS0FBSyxhQUFhLEdBQUcsQ0FBQztBQUN6RCxhQUFPO0FBQUEsUUFDTDtBQUFBLFFBQ0E7QUFBQSxRQUNBLFFBQVEsS0FBSztBQUFBLFFBQ2I7QUFBQSxNQUNGO0FBQUEsSUFDRixDQUFDO0FBQUEsRUFDSDtBQVdPLFdBQVMsZ0JBQ2QsT0FDQSxLQUNBLGFBQWEsR0FDRjtBQUNYLFVBQU0sS0FBSyxJQUFJLElBQUksTUFBTTtBQUN6QixVQUFNLEtBQUssSUFBSSxJQUFJLE1BQU07QUFHekIsUUFBSSxLQUFLLElBQUksRUFBRSxJQUFJLEtBQUssS0FBSyxHQUFHO0FBQzlCLGFBQU8sQ0FBQyxPQUFPLEdBQUc7QUFBQSxJQUNwQjtBQUVBLFVBQU0sT0FBTztBQUNiLFVBQU0sVUFBVSxLQUFLLElBQUksSUFBSSxLQUFLLElBQUksRUFBRSxJQUFJLElBQUk7QUFFaEQsUUFBSSxNQUFNLE9BQU8sSUFBSSxHQUFHO0FBRXRCLFlBQU0sT0FBTyxNQUFNLElBQUksS0FBSyxNQUFNO0FBQ2xDLFlBQU0sY0FBYyxLQUFLLElBQUksTUFBTSxJQUFJLE1BQU0sS0FBSyxJQUFJLElBQUksSUFBSSxNQUFNLElBQUksQ0FBQztBQUN6RSxZQUFNLE9BQU8sTUFBTSxJQUFJLElBQUk7QUFDM0IsWUFBTSxJQUFJLEtBQUssSUFBSSxTQUFTLEtBQUssSUFBSSxjQUFjLE1BQU0sQ0FBQyxJQUFJLEtBQUssS0FBSyxJQUFJLElBQUksSUFBSSxXQUFXLElBQUksR0FBRztBQUN0RyxVQUFJLElBQUksR0FBRztBQUNULGVBQU87QUFBQSxVQUNMO0FBQUEsVUFDQSxFQUFFLEdBQUcsYUFBYSxHQUFHLE1BQU0sRUFBRTtBQUFBLFVBQzdCLEVBQUUsR0FBRyxhQUFhLEdBQUcsSUFBSSxFQUFFO0FBQUEsVUFDM0I7QUFBQSxRQUNGO0FBQUEsTUFDRjtBQUNBLGFBQU87QUFBQSxRQUNMO0FBQUEsUUFDQSxFQUFFLEdBQUcsY0FBYyxHQUFHLEdBQUcsTUFBTSxFQUFFO0FBQUEsUUFDakMsRUFBRSxHQUFHLGFBQWEsR0FBRyxNQUFNLElBQUksT0FBTyxFQUFFO0FBQUEsUUFDeEMsRUFBRSxHQUFHLGFBQWEsR0FBRyxJQUFJLElBQUksT0FBTyxFQUFFO0FBQUEsUUFDdEMsRUFBRSxHQUFHLGNBQWMsR0FBRyxHQUFHLElBQUksRUFBRTtBQUFBLFFBQy9CO0FBQUEsTUFDRjtBQUFBLElBQ0YsT0FBTztBQUVMLFlBQU0sU0FDSixLQUFLLElBQUksRUFBRSxJQUFJLE1BQ1YsTUFBTSxJQUFJLElBQUksS0FBSyxNQUFNLGFBQzFCLE1BQU0sS0FBSyxNQUFNLElBQUksS0FBSyxPQUFPO0FBQ3ZDLFlBQU0sS0FBSyxNQUFNLElBQUk7QUFDckIsWUFBTSxLQUFLLElBQUksSUFBSTtBQUNuQixhQUFPO0FBQUEsUUFDTDtBQUFBLFFBQ0EsRUFBRSxHQUFHLElBQUksR0FBRyxNQUFNLEVBQUU7QUFBQSxRQUNwQixFQUFFLEdBQUcsSUFBSSxHQUFHLE9BQU87QUFBQSxRQUNuQixFQUFFLEdBQUcsSUFBSSxHQUFHLE9BQU87QUFBQSxRQUNuQixFQUFFLEdBQUcsSUFBSSxHQUFHLElBQUksRUFBRTtBQUFBLFFBQ2xCO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBRU8sV0FBUyxpQkFBaUIsS0FBd0I7QUFDdkQsUUFBSSxNQUFNO0FBQ1YsYUFBUyxJQUFJLEdBQUcsSUFBSSxJQUFJLFFBQVEsS0FBSztBQUNuQyxhQUFPLEtBQUssTUFBTSxJQUFJLENBQUMsRUFBRSxJQUFJLElBQUksSUFBSSxDQUFDLEVBQUUsR0FBRyxJQUFJLENBQUMsRUFBRSxJQUFJLElBQUksSUFBSSxDQUFDLEVBQUUsQ0FBQztBQUFBLElBQ3BFO0FBQ0EsV0FBTztBQUFBLEVBQ1Q7QUFFTyxXQUFTLG1CQUFtQixHQUFZLEtBQXdCO0FBQ3JFLFFBQUksT0FBTztBQUNYLGFBQVMsSUFBSSxHQUFHLElBQUksSUFBSSxRQUFRLEtBQUs7QUFDbkMsWUFBTSxJQUFJLElBQUksSUFBSSxDQUFDO0FBQ25CLFlBQU0sSUFBSSxJQUFJLENBQUM7QUFDZixZQUFNLEtBQUssRUFBRSxJQUFJLEVBQUU7QUFDbkIsWUFBTSxLQUFLLEVBQUUsSUFBSSxFQUFFO0FBQ25CLFlBQU0sS0FBSyxLQUFLLEtBQUssS0FBSztBQUMxQixVQUFJLElBQUk7QUFDUixVQUFJLEtBQUssR0FBRztBQUNWLFlBQUksS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJLEtBQUssRUFBRSxJQUFJLEVBQUUsS0FBSyxNQUFNLEVBQUUsSUFBSSxFQUFFLEtBQUssTUFBTSxFQUFFLENBQUM7QUFBQSxNQUN6RTtBQUNBLFlBQU0sS0FBSyxFQUFFLElBQUksSUFBSTtBQUNyQixZQUFNLEtBQUssRUFBRSxJQUFJLElBQUk7QUFDckIsWUFBTSxJQUFJLEtBQUssTUFBTSxFQUFFLElBQUksSUFBSSxFQUFFLElBQUksRUFBRTtBQUN2QyxVQUFJLElBQUksS0FBTSxRQUFPO0FBQUEsSUFDdkI7QUFDQSxXQUFPO0FBQUEsRUFDVDs7O0FDelNPLE1BQU0sZ0JBQU4sTUFBb0I7QUFBQSxJQUNqQjtBQUFBLElBQ0E7QUFBQSxJQUNBLGFBQW1DO0FBQUEsSUFDbkMsV0FBb0M7QUFBQSxJQUNwQztBQUFBLElBQ0EsTUFBTTtBQUFBLElBRWQsWUFBWSxRQUEyQjtBQUNyQyxXQUFLLFNBQVM7QUFDZCxZQUFNLE1BQU0sT0FBTyxXQUFXLElBQUk7QUFDbEMsVUFBSSxDQUFDLElBQUssT0FBTSxJQUFJLE1BQU0sd0JBQXdCO0FBQ2xELFdBQUssTUFBTTtBQUNYLFdBQUssU0FBUyxLQUFLLGNBQWMsS0FBSyxLQUFLLEdBQUcsQ0FBQztBQUMvQyxXQUFLLGVBQWU7QUFBQSxJQUN0QjtBQUFBLElBRVEsaUJBQXVCO0FBQzdCLFlBQU0sTUFBTSxJQUFJLE1BQU07QUFDdEIsVUFBSSxNQUFNO0FBQ1YsVUFBSSxTQUFTLE1BQU07QUFDakIsYUFBSyxXQUFXO0FBRWhCLGNBQU0sT0FBTyxTQUFTLGNBQWMsUUFBUTtBQUM1QyxhQUFLLFFBQVE7QUFDYixhQUFLLFNBQVM7QUFDZCxjQUFNLE9BQU8sS0FBSyxXQUFXLElBQUk7QUFDakMsWUFBSSxNQUFNO0FBQ1IsZUFBSyxVQUFVLEtBQUssR0FBRyxHQUFHLEtBQUssR0FBRztBQUNsQyxlQUFLLGFBQWEsS0FBSyxJQUFJLGNBQWMsTUFBTSxRQUFRO0FBQUEsUUFDekQ7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLElBRUEsT0FBTyxVQUFrQixXQUFtQixPQUE4QjtBQUN4RSxZQUFNLElBQUksS0FBSyxJQUFJLEtBQUssS0FBSyxNQUFNLFFBQVEsQ0FBQztBQUM1QyxZQUFNLElBQUksS0FBSyxJQUFJLEtBQUssS0FBSyxNQUFNLFNBQVMsQ0FBQztBQUM3QyxXQUFLLE1BQU0sS0FBSyxJQUFJLE9BQU8sb0JBQW9CLEdBQUcsQ0FBQztBQUNuRCxXQUFLLE9BQU8sUUFBUSxLQUFLLE1BQU0sSUFBSSxLQUFLLEdBQUc7QUFDM0MsV0FBSyxPQUFPLFNBQVMsS0FBSyxNQUFNLElBQUksS0FBSyxHQUFHO0FBQzVDLFdBQUssU0FBUyxLQUFLLGNBQWMsR0FBRyxHQUFHLE1BQU0sVUFBVSxNQUFNLFFBQVE7QUFDckUsYUFBTyxLQUFLO0FBQUEsSUFDZDtBQUFBLElBRUEsWUFBeUI7QUFDdkIsYUFBTyxLQUFLO0FBQUEsSUFDZDtBQUFBLElBRVEsY0FDTixPQUNBLFFBQ0EsTUFDQSxNQUNhO0FBQ2IsWUFBTSxVQUFVLFFBQVEsT0FBTyxTQUFTO0FBQ3hDLFlBQU0sT0FBTyxVQUFVLEtBQUs7QUFDNUIsWUFBTSxPQUFPLFVBQVUsS0FBSztBQUM1QixZQUFNLFFBQVEsVUFBVSxLQUFLLElBQUksSUFBSSxLQUFLLElBQUksSUFBSSxRQUFRLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxLQUFLLEtBQUssSUFBSSxLQUFLLFFBQVEsSUFBSSxDQUFDO0FBQzVHLFlBQU0sVUFBVSxVQUFVLEtBQUs7QUFFL0IsWUFBTSxTQUFTLEtBQUssSUFBSSxLQUFLLFFBQVEsT0FBTyxJQUFJLFFBQVEsSUFBSSxVQUFVLENBQUM7QUFDdkUsWUFBTSxTQUFTLEtBQUssSUFBSSxLQUFLLFNBQVMsT0FBTyxDQUFDO0FBRTlDLFlBQU0sUUFBUSxTQUFTO0FBQ3ZCLFlBQU0sUUFBUSxTQUFTO0FBRXZCLFlBQU0sUUFBUSxRQUFRO0FBQ3RCLFlBQU0sUUFBUSxRQUFRO0FBQ3RCLFlBQU0sUUFBUSxPQUFPLFFBQVE7QUFDN0IsWUFBTSxTQUFTLFNBQVMsU0FBUztBQUVqQyxZQUFNLFFBQVEsS0FBSyxJQUFJLElBQUksS0FBSyxJQUFJLFFBQVEsTUFBTSxFQUFFLENBQUM7QUFDckQsWUFBTSxRQUFRLEtBQUssSUFBSSxJQUFJLEtBQUssSUFBSSxRQUFRLE1BQU0sRUFBRSxDQUFDO0FBRXJELGFBQU87QUFBQSxRQUNMO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQSxXQUFXO0FBQUEsUUFDWCxZQUFZLFFBQVEsUUFBUTtBQUFBLFFBQzVCO0FBQUEsUUFDQSxXQUFXLFVBQVUsTUFBTTtBQUFBLFFBQzNCLGNBQWMsVUFBVSxLQUFLO0FBQUEsTUFDL0I7QUFBQSxJQUNGO0FBQUEsSUFFQSxjQUFjLEtBQWEsS0FBc0I7QUFDL0MsWUFBTSxJQUFJLEtBQUs7QUFDZixhQUFPO0FBQUEsUUFDTCxHQUFHLEVBQUUsU0FBUyxNQUFNLE9BQU8sRUFBRTtBQUFBLFFBQzdCLEdBQUcsRUFBRSxTQUFTLE1BQU0sT0FBTyxFQUFFO0FBQUEsTUFDL0I7QUFBQSxJQUNGO0FBQUEsSUFFQSxZQUFZLEdBQVksT0FBc0Q7QUFDNUUsWUFBTSxJQUFJLEtBQUs7QUFDZixZQUFNLE1BQU0sS0FBSyxPQUFPLEVBQUUsSUFBSSxFQUFFLFNBQVMsRUFBRSxLQUFLO0FBQ2hELFlBQU0sTUFBTSxLQUFLLE9BQU8sRUFBRSxJQUFJLEVBQUUsU0FBUyxFQUFFLEtBQUs7QUFDaEQsVUFBSSxNQUFNLEtBQUssT0FBTyxNQUFNLFlBQVksTUFBTSxLQUFLLE9BQU8sTUFBTSxVQUFVO0FBQ3hFLGVBQU87QUFBQSxNQUNUO0FBQ0EsYUFBTyxFQUFFLEtBQUssSUFBSTtBQUFBLElBQ3BCO0FBQUEsSUFFQSxrQkFBa0IsT0FBZSxPQUErRDtBQUM5RixZQUFNLElBQUksS0FBSztBQUNmLFlBQU0sSUFBSSxLQUFLLElBQUksSUFBSSxLQUFLLElBQUksSUFBSyxFQUFFLFFBQVEsS0FBSyxJQUFJLE9BQU8sQ0FBQyxJQUFLLElBQUksQ0FBQztBQUMxRSxZQUFNLFVBQVUsRUFBRSxTQUFTLFFBQVE7QUFDbkMsWUFBTSxLQUFLLEVBQUUsUUFBUSxXQUFXLFFBQVE7QUFDeEMsYUFBTztBQUFBLFFBQ0wsR0FBRyxFQUFFO0FBQUEsUUFDTCxHQUFHLEtBQUssSUFBSTtBQUFBLFFBQ1osR0FBRyxFQUFFLFFBQVE7QUFBQSxRQUNiO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFBQSxJQUVBLG1CQUFtQixPQUFlLE9BQStEO0FBQy9GLFlBQU0sSUFBSSxLQUFLO0FBQ2YsWUFBTSxJQUFJLEtBQUssSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFLLEVBQUUsUUFBUSxLQUFLLElBQUksT0FBTyxDQUFDLElBQUssSUFBSSxDQUFDO0FBQzFFLFlBQU0sVUFBVSxFQUFFLFNBQVMsUUFBUTtBQUNuQyxZQUFNLEtBQUssRUFBRSxRQUFRLFdBQVcsUUFBUTtBQUN4QyxhQUFPO0FBQUEsUUFDTCxHQUFHLEVBQUUsYUFBYTtBQUFBLFFBQ2xCLEdBQUcsS0FBSyxJQUFJO0FBQUEsUUFDWixHQUFHLEVBQUUsUUFBUTtBQUFBLFFBQ2I7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLElBRUEsZUFBZSxLQUFhLE9BQWlCLE9BQXFDO0FBQ2hGLFlBQU0sSUFBSSxLQUFLO0FBQ2YsVUFBSSxJQUFJLFNBQVMsWUFBWTtBQUMzQixjQUFNLE1BQU0sT0FBTyxJQUFJLE1BQU07QUFDN0IsWUFBSSxNQUFNLEtBQUssT0FBTyxNQUFNLE9BQU8sT0FBUSxRQUFPO0FBQ2xELGNBQU0sSUFBSSxLQUFLLGtCQUFrQixLQUFLLE1BQU0sT0FBTyxNQUFNO0FBQ3pELGVBQU8sRUFBRSxHQUFHLEVBQUUsSUFBSSxFQUFFLElBQUksR0FBRyxHQUFHLEVBQUUsSUFBSSxFQUFFLElBQUksSUFBSTtBQUFBLE1BQ2hEO0FBQ0EsVUFBSSxJQUFJLFNBQVMsYUFBYTtBQUM1QixjQUFNLE1BQU0sT0FBTyxJQUFJLE1BQU07QUFDN0IsWUFBSSxNQUFNLEtBQUssT0FBTyxNQUFNLFFBQVEsT0FBUSxRQUFPO0FBQ25ELGNBQU0sSUFBSSxLQUFLLG1CQUFtQixLQUFLLE1BQU0sUUFBUSxNQUFNO0FBQzNELGVBQU8sRUFBRSxHQUFHLEVBQUUsSUFBSSxHQUFHLEdBQUcsRUFBRSxJQUFJLEVBQUUsSUFBSSxJQUFJO0FBQUEsTUFDMUM7QUFDQSxZQUFNLE9BQU8sTUFBTSxLQUFLLENBQUMsTUFBTSxFQUFFLE9BQU8sSUFBSSxNQUFNO0FBQ2xELFVBQUksQ0FBQyxLQUFNLFFBQU87QUFDbEIsWUFBTSxJQUFJLEtBQUssY0FBYyxLQUFLLEtBQUssS0FBSyxHQUFHO0FBQy9DLFlBQU0sUUFBUSxFQUFFLFFBQVE7QUFDeEIsWUFBTSxRQUFRLEVBQUUsUUFBUTtBQUN4QixVQUFJLElBQUksU0FBUyxZQUFZO0FBQzNCLGVBQU8sRUFBRSxHQUFHLEVBQUUsSUFBSSxRQUFRLEdBQUcsR0FBRyxFQUFFLEVBQUU7QUFBQSxNQUN0QztBQUNBLFlBQU0sUUFBUSxlQUFlLEtBQUssSUFBSTtBQUN0QyxVQUFJLFVBQVUsR0FBRztBQUNmLGVBQU8sRUFBRSxHQUFHLEVBQUUsSUFBSSxRQUFRLEdBQUcsR0FBRyxFQUFFLEVBQUU7QUFBQSxNQUN0QztBQUNBLFlBQU0sU0FBUyxJQUFJLGFBQWEsSUFBSSxDQUFDLFFBQVEsT0FBTyxRQUFRO0FBQzVELGFBQU8sRUFBRSxHQUFHLEVBQUUsSUFBSSxRQUFRLEdBQUcsR0FBRyxFQUFFLElBQUksT0FBTztBQUFBLElBQy9DO0FBQUEsSUFFQSxXQUFXLE9BQWlCLE9BQTJEO0FBQ3JGLFlBQU0sT0FBNkMsQ0FBQztBQUNwRCxlQUFTLElBQUksR0FBRyxJQUFJLE1BQU0sT0FBTyxRQUFRLEtBQUs7QUFDNUMsY0FBTSxNQUFjLEVBQUUsTUFBTSxZQUFZLFFBQVEsT0FBTyxDQUFDLEdBQUcsVUFBVSxFQUFFO0FBQ3ZFLGNBQU0sTUFBTSxLQUFLLGVBQWUsS0FBSyxPQUFPLEtBQUs7QUFDakQsWUFBSSxJQUFLLE1BQUssS0FBSyxFQUFFLEtBQUssSUFBSSxDQUFDO0FBQUEsTUFDakM7QUFDQSxlQUFTLElBQUksR0FBRyxJQUFJLE1BQU0sUUFBUSxRQUFRLEtBQUs7QUFDN0MsY0FBTSxNQUFjLEVBQUUsTUFBTSxhQUFhLFFBQVEsT0FBTyxDQUFDLEdBQUcsVUFBVSxFQUFFO0FBQ3hFLGNBQU0sTUFBTSxLQUFLLGVBQWUsS0FBSyxPQUFPLEtBQUs7QUFDakQsWUFBSSxJQUFLLE1BQUssS0FBSyxFQUFFLEtBQUssSUFBSSxDQUFDO0FBQUEsTUFDakM7QUFDQSxpQkFBVyxLQUFLLE9BQU87QUFDckIsY0FBTSxTQUFpQixFQUFFLE1BQU0sWUFBWSxRQUFRLEVBQUUsSUFBSSxVQUFVLEVBQUU7QUFDckUsY0FBTSxTQUFTLEtBQUssZUFBZSxRQUFRLE9BQU8sS0FBSztBQUN2RCxZQUFJLE9BQVEsTUFBSyxLQUFLLEVBQUUsS0FBSyxRQUFRLEtBQUssT0FBTyxDQUFDO0FBQ2xELGNBQU0sUUFBUSxlQUFlLEVBQUUsSUFBSTtBQUNuQyxpQkFBUyxNQUFNLEdBQUcsTUFBTSxPQUFPLE9BQU87QUFDcEMsZ0JBQU0sUUFBZ0IsRUFBRSxNQUFNLFdBQVcsUUFBUSxFQUFFLElBQUksVUFBVSxJQUFJO0FBQ3JFLGdCQUFNLFFBQVEsS0FBSyxlQUFlLE9BQU8sT0FBTyxLQUFLO0FBQ3JELGNBQUksTUFBTyxNQUFLLEtBQUssRUFBRSxLQUFLLE9BQU8sS0FBSyxNQUFNLENBQUM7QUFBQSxRQUNqRDtBQUFBLE1BQ0Y7QUFDQSxhQUFPO0FBQUEsSUFDVDtBQUFBLElBRUEsV0FBVyxHQUFZLE9BQWlCLE9BQW9DO0FBQzFFLFlBQU0sTUFBTSxLQUFLLFdBQVcsT0FBTyxLQUFLO0FBQ3hDLFVBQUksVUFBeUI7QUFDN0IsVUFBSSxXQUFXLEtBQUssT0FBTztBQUMzQixpQkFBVyxRQUFRLEtBQUs7QUFDdEIsY0FBTSxJQUFJLEtBQUssTUFBTSxFQUFFLElBQUksS0FBSyxJQUFJLEdBQUcsRUFBRSxJQUFJLEtBQUssSUFBSSxDQUFDO0FBQ3ZELFlBQUksS0FBSyxVQUFVO0FBQ2pCLHFCQUFXO0FBQ1gsb0JBQVUsS0FBSztBQUFBLFFBQ2pCO0FBQUEsTUFDRjtBQUNBLGFBQU87QUFBQSxJQUNUO0FBQUEsSUFFQSxtQkFBbUIsR0FBWSxPQUF5QjtBQUN0RCxlQUFTLElBQUksR0FBRyxJQUFJLE1BQU0sT0FBTyxRQUFRLEtBQUs7QUFDNUMsY0FBTSxJQUFJLEtBQUssa0JBQWtCLEdBQUcsTUFBTSxPQUFPLE1BQU07QUFDdkQsWUFBSSxFQUFFLEtBQUssRUFBRSxLQUFLLEVBQUUsS0FBSyxFQUFFLElBQUksRUFBRSxLQUFLLEVBQUUsS0FBSyxFQUFFLEtBQUssRUFBRSxLQUFLLEVBQUUsSUFBSSxFQUFFLEdBQUc7QUFDcEUsaUJBQU87QUFBQSxRQUNUO0FBQUEsTUFDRjtBQUNBLGFBQU87QUFBQSxJQUNUO0FBQUEsSUFFQSxZQUFZLEdBQVksT0FBd0M7QUFDOUQsWUFBTSxJQUFJLEtBQUs7QUFDZixlQUFTLElBQUksTUFBTSxTQUFTLEdBQUcsS0FBSyxHQUFHLEtBQUs7QUFDMUMsY0FBTSxJQUFJLE1BQU0sQ0FBQztBQUNqQixjQUFNLElBQUksS0FBSyxjQUFjLEVBQUUsS0FBSyxFQUFFLEdBQUc7QUFDekMsWUFDRSxLQUFLLElBQUksRUFBRSxJQUFJLEVBQUUsQ0FBQyxLQUFLLEVBQUUsUUFBUSxNQUFNLEtBQ3ZDLEtBQUssSUFBSSxFQUFFLElBQUksRUFBRSxDQUFDLEtBQUssRUFBRSxRQUFRLE1BQU0sR0FDdkM7QUFDQSxpQkFBTztBQUFBLFFBQ1Q7QUFBQSxNQUNGO0FBQ0EsYUFBTztBQUFBLElBQ1Q7QUFBQSxJQUVBLGFBQWEsTUFBWSxTQUFpQixPQUFpQixPQUFnQztBQUN6RixZQUFNLFFBQVEsS0FBSyxlQUFlLEtBQUssTUFBTSxPQUFPLEtBQUs7QUFDekQsWUFBTSxNQUFNLEtBQUssZUFBZSxLQUFLLElBQUksT0FBTyxLQUFLO0FBQ3JELFVBQUksQ0FBQyxTQUFTLENBQUMsSUFBSyxRQUFPLENBQUM7QUFDNUIsWUFBTSxRQUFTLFVBQVUsSUFBSyxLQUFLO0FBQ25DLGFBQU8sZ0JBQWdCLE9BQU8sS0FBSyxJQUFJO0FBQUEsSUFDekM7QUFBQSxJQUVBLFlBQVksR0FBWSxPQUFpQixPQUFxQixPQUE0QjtBQUN4RixVQUFJLE9BQW9CO0FBQ3hCLFVBQUksV0FBVztBQUNmLGVBQVMsSUFBSSxHQUFHLElBQUksTUFBTSxRQUFRLEtBQUs7QUFDckMsY0FBTSxNQUFNLEtBQUssYUFBYSxNQUFNLENBQUMsR0FBRyxHQUFHLE9BQU8sS0FBSztBQUN2RCxZQUFJLElBQUksU0FBUyxFQUFHO0FBQ3BCLGNBQU0sSUFBSSxtQkFBbUIsR0FBRyxHQUFHO0FBQ25DLFlBQUksSUFBSSxVQUFVO0FBQ2hCLHFCQUFXO0FBQ1gsaUJBQU8sTUFBTSxDQUFDO0FBQUEsUUFDaEI7QUFBQSxNQUNGO0FBQ0EsYUFBTztBQUFBLElBQ1Q7QUFBQSxJQUVBLHNCQUFzQixPQUFpQixPQUFxQixPQUF1QjtBQUNqRixZQUFNLFNBQVMsS0FBSyxJQUFJLEtBQUssS0FBSyxPQUFPLFFBQVEsS0FBSyxPQUFPLFNBQVMsR0FBRztBQUN6RSxVQUFJLFFBQVE7QUFDWixlQUFTLElBQUksR0FBRyxJQUFJLE1BQU0sUUFBUSxLQUFLO0FBQ3JDLGNBQU0sTUFBTSxLQUFLLGFBQWEsTUFBTSxDQUFDLEdBQUcsR0FBRyxPQUFPLEtBQUs7QUFDdkQsaUJBQVMsaUJBQWlCLEdBQUcsSUFBSTtBQUFBLE1BQ25DO0FBQ0EsYUFBTyxLQUFLLE1BQU0sUUFBUSxFQUFFLElBQUk7QUFBQSxJQUNsQztBQUFBLElBRUEsT0FBTyxPQUEwQjtBQUMvQixZQUFNLE1BQU0sS0FBSztBQUNqQixZQUFNLElBQUksS0FBSztBQUNmLFVBQUksS0FBSztBQUNULFVBQUksTUFBTSxLQUFLLEtBQUssS0FBSyxHQUFHO0FBRzVCLFdBQUssZUFBZSxLQUFLLENBQUM7QUFHMUIsV0FBSyxTQUFTLEtBQUssR0FBRyxLQUFLO0FBRzNCLFdBQUssVUFBVSxLQUFLLEtBQUs7QUFHekIsV0FBSyxnQkFBZ0IsS0FBSyxLQUFLO0FBRy9CLFdBQUssa0JBQWtCLEtBQUssS0FBSztBQUNqQyxXQUFLLG9CQUFvQixLQUFLLEtBQUs7QUFHbkMsaUJBQVcsS0FBSyxNQUFNLE9BQU87QUFDM0IsWUFBSSxNQUFNLGdCQUFnQixNQUFNLGFBQWEsV0FBVyxFQUFFLEdBQUk7QUFDOUQsYUFBSyxhQUFhLEtBQUssR0FBRyxLQUFLO0FBQUEsTUFDakM7QUFHQSxVQUFJLE1BQU0sY0FBYztBQUN0QixhQUFLLGlCQUFpQixLQUFLLEtBQUs7QUFBQSxNQUNsQztBQUdBLFdBQUssb0JBQW9CLEtBQUssS0FBSztBQUVuQyxVQUFJLFFBQVE7QUFBQSxJQUNkO0FBQUEsSUFFUSxlQUFlLEtBQStCLEdBQXNCO0FBQzFFLFVBQUksWUFBWTtBQUNoQixVQUFJLFNBQVMsR0FBRyxHQUFHLEVBQUUsT0FBTyxFQUFFLE1BQU07QUFFcEMsVUFBSSxLQUFLLFlBQVk7QUFDbkIsWUFBSSxLQUFLO0FBQ1QsWUFBSSxjQUFjO0FBQ2xCLFlBQUksWUFBWSxLQUFLO0FBQ3JCLFlBQUksU0FBUyxHQUFHLEdBQUcsRUFBRSxPQUFPLEVBQUUsTUFBTTtBQUNwQyxZQUFJLFFBQVE7QUFBQSxNQUNkLFdBQVcsS0FBSyxVQUFVO0FBQ3hCLFlBQUksS0FBSztBQUNULFlBQUksY0FBYztBQUNsQixZQUFJLFVBQVUsS0FBSyxVQUFVLEdBQUcsR0FBRyxFQUFFLE9BQU8sRUFBRSxNQUFNO0FBQ3BELFlBQUksUUFBUTtBQUFBLE1BQ2Q7QUFHQSxZQUFNLE9BQU8sSUFBSTtBQUFBLFFBQ2YsRUFBRSxRQUFRO0FBQUEsUUFDVixFQUFFLFNBQVM7QUFBQSxRQUNYLEtBQUssSUFBSSxFQUFFLE9BQU8sRUFBRSxNQUFNLElBQUk7QUFBQSxRQUM5QixFQUFFLFFBQVE7QUFBQSxRQUNWLEVBQUUsU0FBUztBQUFBLFFBQ1gsS0FBSyxJQUFJLEVBQUUsT0FBTyxFQUFFLE1BQU0sSUFBSTtBQUFBLE1BQ2hDO0FBQ0EsV0FBSyxhQUFhLEdBQUcseUJBQXlCO0FBQzlDLFdBQUssYUFBYSxHQUFHLHNCQUFzQjtBQUMzQyxVQUFJLFlBQVk7QUFDaEIsVUFBSSxTQUFTLEdBQUcsR0FBRyxFQUFFLE9BQU8sRUFBRSxNQUFNO0FBQUEsSUFDdEM7QUFBQSxJQUVRLFNBQVMsS0FBK0IsR0FBZ0IsT0FBMEI7QUFDeEYsWUFBTSxFQUFFLE9BQU8sYUFBYSxVQUFVLGFBQWEsSUFBSTtBQUd2RCxVQUFJLEtBQUs7QUFDVCxVQUFJLFlBQVk7QUFDaEIsVUFBSSxjQUFjO0FBQ2xCLFVBQUksWUFBWTtBQUNoQixXQUFLLFVBQVUsS0FBSyxFQUFFLFFBQVEsR0FBRyxFQUFFLFFBQVEsR0FBRyxFQUFFLFFBQVEsSUFBSSxFQUFFLFFBQVEsSUFBSSxFQUFFO0FBQzVFLFVBQUksS0FBSztBQUNULFVBQUksT0FBTztBQUdYLFVBQUksY0FBYztBQUNsQixVQUFJLFlBQVk7QUFDaEIsZUFBUyxJQUFJLEdBQUcsSUFBSSxNQUFNLFVBQVUsS0FBSztBQUN2QyxjQUFNLElBQUksRUFBRSxRQUFRLElBQUksRUFBRTtBQUMxQixZQUFJLFVBQVU7QUFDZCxZQUFJLE9BQU8sR0FBRyxFQUFFLEtBQUs7QUFDckIsWUFBSSxPQUFPLEdBQUcsRUFBRSxRQUFRLEVBQUUsS0FBSztBQUMvQixZQUFJLE9BQU87QUFBQSxNQUNiO0FBQ0EsZUFBUyxJQUFJLEdBQUcsSUFBSSxNQUFNLFVBQVUsS0FBSztBQUN2QyxjQUFNLElBQUksRUFBRSxRQUFRLElBQUksRUFBRTtBQUMxQixZQUFJLFVBQVU7QUFDZCxZQUFJLE9BQU8sRUFBRSxPQUFPLENBQUM7QUFDckIsWUFBSSxPQUFPLEVBQUUsUUFBUSxFQUFFLE9BQU8sQ0FBQztBQUMvQixZQUFJLE9BQU87QUFBQSxNQUNiO0FBR0EsZUFBUyxJQUFJLEdBQUcsSUFBSSxNQUFNLFVBQVUsS0FBSztBQUN2QyxpQkFBUyxJQUFJLEdBQUcsSUFBSSxNQUFNLFVBQVUsS0FBSztBQUN2QyxnQkFBTSxLQUFLLEtBQUssY0FBYyxHQUFHLENBQUM7QUFDbEMsY0FBSSxZQUFZO0FBQ2hCLGNBQUksVUFBVTtBQUNkLGNBQUksSUFBSSxHQUFHLEdBQUcsR0FBRyxHQUFHLEtBQUssR0FBRyxLQUFLLEtBQUssQ0FBQztBQUN2QyxjQUFJLEtBQUs7QUFBQSxRQUNYO0FBQUEsTUFDRjtBQUdBLFlBQU0sZ0JBQ0osYUFBYSxZQUFZLGFBQWEsV0FBVyxDQUFDLGdCQUFnQjtBQUNwRSxVQUFJLGlCQUFpQixhQUFhO0FBQ2hDLGNBQU0sV0FBVyxNQUFNLE1BQU07QUFBQSxVQUMzQixDQUFDLE1BQU0sRUFBRSxRQUFRLFlBQVksT0FBTyxFQUFFLFFBQVEsWUFBWTtBQUFBLFFBQzVEO0FBQ0EsY0FBTSxLQUFLLEVBQUUsUUFBUSxZQUFZLE1BQU0sRUFBRTtBQUN6QyxjQUFNLEtBQUssRUFBRSxRQUFRLFlBQVksTUFBTSxFQUFFO0FBQ3pDLFlBQUksWUFBWSxXQUFXLDRCQUE0QjtBQUN2RCxZQUFJLGNBQWMsV0FBVywyQkFBMkI7QUFDeEQsWUFBSSxZQUFZO0FBQ2hCLFlBQUksWUFBWSxDQUFDLEdBQUcsQ0FBQyxDQUFDO0FBQ3RCLGFBQUssVUFBVSxLQUFLLEtBQUssR0FBRyxLQUFLLEdBQUcsRUFBRSxRQUFRLEdBQUcsRUFBRSxRQUFRLEdBQUcsQ0FBQztBQUMvRCxZQUFJLEtBQUs7QUFDVCxZQUFJLE9BQU87QUFDWCxZQUFJLFlBQVksQ0FBQyxDQUFDO0FBQUEsTUFDcEI7QUFFQSxVQUFJLFFBQVE7QUFBQSxJQUNkO0FBQUEsSUFFUSxVQUFVLEtBQStCLE9BQTBCO0FBQ3pFLFlBQU0sRUFBRSxPQUFPLE9BQU8sT0FBTyxVQUFVLGVBQWUsVUFBVSxRQUFRLElBQUk7QUFFNUUsZUFBUyxJQUFJLEdBQUcsSUFBSSxNQUFNLFFBQVEsS0FBSztBQUNyQyxjQUFNLE9BQU8sTUFBTSxDQUFDO0FBQ3BCLGNBQU0sTUFBTSxLQUFLLGFBQWEsTUFBTSxHQUFHLE9BQU8sS0FBSztBQUNuRCxZQUFJLElBQUksU0FBUyxFQUFHO0FBRXBCLGNBQU0sTUFBTSxTQUFTLFdBQVcsSUFBSSxLQUFLLEVBQUUsS0FBSztBQUNoRCxjQUFNLFNBQVMsUUFBUTtBQUN2QixjQUFNLFlBQVksa0JBQWtCLEtBQUs7QUFDekMsY0FBTSxhQUFhLGFBQWEsYUFBYTtBQUU3QyxZQUFJLEtBQUs7QUFDVCxZQUFJLFVBQVU7QUFDZCxZQUFJLFdBQVc7QUFHZixZQUFJLFVBQVU7QUFDZCxZQUFJLE9BQU8sSUFBSSxDQUFDLEVBQUUsR0FBRyxJQUFJLENBQUMsRUFBRSxDQUFDO0FBQzdCLGlCQUFTLElBQUksR0FBRyxJQUFJLElBQUksUUFBUSxJQUFLLEtBQUksT0FBTyxJQUFJLENBQUMsRUFBRSxHQUFHLElBQUksQ0FBQyxFQUFFLENBQUM7QUFFbEUsWUFBSSxZQUFZO0FBQ2QsY0FBSSxjQUFjO0FBQ2xCLGNBQUksWUFBWTtBQUNoQixjQUFJLE9BQU87QUFDWCxjQUFJLGNBQWM7QUFDbEIsY0FBSSxZQUFZO0FBQ2hCLGNBQUksT0FBTztBQUFBLFFBQ2IsV0FBVyxRQUFRO0FBQ2pCLGNBQUksY0FBYyxZQUFZLDRCQUE0QjtBQUMxRCxjQUFJLFlBQVksWUFBWSxLQUFLO0FBQ2pDLGNBQUksT0FBTztBQUVYLGNBQUksY0FBYztBQUNsQixjQUFJLFlBQVk7QUFDaEIsY0FBSSxPQUFPO0FBRVgsY0FBSSxjQUFjO0FBQ2xCLGNBQUksWUFBWTtBQUNoQixjQUFJLE9BQU87QUFBQSxRQUNiLE9BQU87QUFDTCxjQUFJLGNBQWMsWUFBWSw2QkFBNkI7QUFDM0QsY0FBSSxZQUFZLFlBQVksSUFBSTtBQUNoQyxjQUFJLE9BQU87QUFFWCxjQUFJLGNBQWMsWUFBWSxZQUFZO0FBQzFDLGNBQUksWUFBWTtBQUNoQixjQUFJLE9BQU87QUFBQSxRQUNiO0FBR0EsY0FBTSxXQUFXLGlCQUFpQixHQUFHO0FBQ3JDLFlBQUksV0FBVyxJQUFJO0FBQ2pCLGdCQUFNLFFBQVEsU0FBUyxLQUFLO0FBQzVCLGdCQUFNLFVBQVUsU0FBUyxLQUFLO0FBQzlCLGdCQUFNLFFBQVEsS0FBSyxJQUFJLEdBQUcsS0FBSyxNQUFNLFdBQVcsT0FBTyxDQUFDO0FBQ3hELGdCQUFNLGFBQWMsVUFBVSxRQUFTO0FBRXZDLG1CQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sS0FBSztBQUM5QixrQkFBTSxPQUFPLGFBQWEsSUFBSTtBQUM5QixnQkFBSSxPQUFPLFNBQVU7QUFDckIsa0JBQU0sTUFBTSxLQUFLLGVBQWUsS0FBSyxJQUFJO0FBQ3pDLGdCQUFJLFVBQVU7QUFDZCxnQkFBSSxRQUFRO0FBQ1Ysa0JBQUksWUFBWTtBQUNoQixrQkFBSSxjQUFjO0FBQ2xCLGtCQUFJLGFBQWE7QUFDakIsa0JBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLEtBQUssR0FBRyxLQUFLLEtBQUssQ0FBQztBQUFBLFlBQzNDLE9BQU87QUFDTCxrQkFBSSxZQUFZO0FBQ2hCLGtCQUFJLGNBQWM7QUFDbEIsa0JBQUksYUFBYTtBQUNqQixrQkFBSSxJQUFJLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSyxHQUFHLEtBQUssS0FBSyxDQUFDO0FBQUEsWUFDM0M7QUFDQSxnQkFBSSxLQUFLO0FBQUEsVUFDWDtBQUFBLFFBQ0Y7QUFFQSxZQUFJLFFBQVE7QUFBQSxNQUNkO0FBQUEsSUFDRjtBQUFBLElBRVEsZ0JBQWdCLEtBQStCLE9BQTBCO0FBQy9FLFlBQU0sRUFBRSxpQkFBaUIsWUFBWSxZQUFZLGtCQUFrQixPQUFPLE1BQU0sSUFBSTtBQUNwRixVQUFJLENBQUMsbUJBQW1CLENBQUMsV0FBWTtBQUVyQyxZQUFNLFFBQVEsS0FBSyxlQUFlLGlCQUFpQixPQUFPLEtBQUs7QUFDL0QsVUFBSSxDQUFDLE1BQU87QUFDWixVQUFJLE1BQU07QUFDVixVQUFJLGNBQWMsQ0FBQyxVQUFVLFlBQVksZUFBZSxHQUFHO0FBQ3pELGNBQU0sVUFBVSxLQUFLLGVBQWUsWUFBWSxPQUFPLEtBQUs7QUFDNUQsWUFBSSxRQUFTLE9BQU07QUFBQSxNQUNyQjtBQUVBLFlBQU0sTUFBTSxnQkFBZ0IsT0FBTyxLQUFLLENBQUM7QUFDekMsVUFBSSxLQUFLO0FBQ1QsVUFBSSxVQUFVO0FBQ2QsVUFBSSxXQUFXO0FBQ2YsVUFBSSxVQUFVO0FBQ2QsVUFBSSxPQUFPLElBQUksQ0FBQyxFQUFFLEdBQUcsSUFBSSxDQUFDLEVBQUUsQ0FBQztBQUM3QixlQUFTLElBQUksR0FBRyxJQUFJLElBQUksUUFBUSxJQUFLLEtBQUksT0FBTyxJQUFJLENBQUMsRUFBRSxHQUFHLElBQUksQ0FBQyxFQUFFLENBQUM7QUFFbEUsVUFBSSxxQkFBcUIsT0FBTztBQUM5QixZQUFJLGNBQWM7QUFDbEIsWUFBSSxZQUFZO0FBQ2hCLFlBQUksWUFBWSxDQUFDLEdBQUcsQ0FBQyxDQUFDO0FBQUEsTUFDeEIsV0FBVyxxQkFBcUIsTUFBTTtBQUNwQyxZQUFJLGNBQWM7QUFDbEIsWUFBSSxZQUFZO0FBQ2hCLFlBQUksWUFBWSxDQUFDLEdBQUcsQ0FBQyxDQUFDO0FBQUEsTUFDeEIsT0FBTztBQUNMLFlBQUksY0FBYztBQUNsQixZQUFJLFlBQVk7QUFDaEIsWUFBSSxZQUFZLENBQUMsR0FBRyxDQUFDLENBQUM7QUFBQSxNQUN4QjtBQUNBLFVBQUksT0FBTztBQUNYLFVBQUksWUFBWSxDQUFDLENBQUM7QUFDbEIsVUFBSSxRQUFRO0FBQUEsSUFDZDtBQUFBLElBRVEsa0JBQWtCLEtBQStCLE9BQTBCO0FBQ2pGLFlBQU0sRUFBRSxPQUFPLFdBQVcsWUFBWSxnQkFBZ0IsSUFBSTtBQUMxRCxZQUFNLFFBQVEsTUFBTSxPQUFPO0FBQzNCLFlBQU0sSUFBSSxLQUFLO0FBRWYsZUFBUyxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUs7QUFDOUIsY0FBTSxPQUFPLE1BQU0sT0FBTyxDQUFDO0FBQzNCLGNBQU0sTUFBTSxVQUFVLENBQUMsSUFBSSxJQUFJO0FBQy9CLGNBQU0sU0FBUyxRQUFRO0FBQ3ZCLGNBQU0sSUFBSSxLQUFLLGtCQUFrQixHQUFHLEtBQUs7QUFFekMsWUFBSSxLQUFLO0FBRVQsY0FBTSxTQUFTLElBQUkscUJBQXFCLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUUsSUFBSSxFQUFFLENBQUM7QUFDaEUsZUFBTyxhQUFhLEdBQUcsU0FBUyxZQUFZLFNBQVM7QUFDckQsZUFBTyxhQUFhLEdBQUcsU0FBUyxZQUFZLFNBQVM7QUFDckQsWUFBSSxZQUFZO0FBQ2hCLFlBQUksY0FBYyxTQUFTLFlBQVk7QUFDdkMsWUFBSSxZQUFZLFNBQVMsSUFBSTtBQUM3QixZQUFJLFFBQVE7QUFDVixjQUFJLGNBQWM7QUFDbEIsY0FBSSxhQUFhO0FBQUEsUUFDbkI7QUFDQSxhQUFLLFVBQVUsS0FBSyxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxFQUFFLEdBQUcsQ0FBQztBQUN6QyxZQUFJLEtBQUs7QUFDVCxZQUFJLE9BQU87QUFDWCxZQUFJLGFBQWE7QUFHakIsWUFBSSxZQUFZLFNBQVMsWUFBWTtBQUNyQyxZQUFJLE9BQU8sT0FBTyxFQUFFLElBQUksS0FBSyxLQUFLLEVBQUU7QUFDcEMsWUFBSSxZQUFZO0FBQ2hCLFlBQUksZUFBZTtBQUNuQixZQUFJLFNBQVMsS0FBSyxZQUFZLEVBQUUsSUFBSSxHQUFHLEVBQUUsSUFBSSxDQUFDO0FBRzlDLGNBQU0sUUFBUSxLQUFLLElBQUksSUFBSSxFQUFFLElBQUksSUFBSTtBQUNyQyxjQUFNLFFBQVE7QUFDZCxjQUFNLFFBQVEsRUFBRSxJQUFJO0FBQ3BCLGNBQU0sUUFBUSxFQUFFLElBQUksRUFBRSxJQUFJLFFBQVE7QUFFbEMsWUFBSSxZQUFZLFNBQVMsNEJBQTRCO0FBQ3JELFlBQUksY0FBYyxTQUFTLFlBQVk7QUFDdkMsWUFBSSxZQUFZO0FBQ2hCLGFBQUssVUFBVSxLQUFLLE9BQU8sT0FBTyxPQUFPLE9BQU8sRUFBRTtBQUNsRCxZQUFJLEtBQUs7QUFDVCxZQUFJLE9BQU87QUFHWCxjQUFNLFFBQVE7QUFDZCxjQUFNLFFBQVEsU0FBUyxRQUFRLFFBQVEsUUFBUSxJQUFJLFFBQVEsUUFBUTtBQUNuRSxZQUFJLFlBQVksU0FBUyxZQUFZO0FBQ3JDLFlBQUksVUFBVTtBQUNkLFlBQUksSUFBSSxPQUFPLFFBQVEsUUFBUSxLQUFLLE9BQU8sR0FBRyxLQUFLLEtBQUssQ0FBQztBQUN6RCxZQUFJLEtBQUs7QUFHVCxZQUFJLFlBQVksU0FBUyxZQUFZO0FBQ3JDLFlBQUksT0FBTyxPQUFPLEVBQUUsSUFBSSxLQUFLLEtBQUssRUFBRTtBQUNwQyxZQUFJLFlBQVk7QUFDaEIsWUFBSSxlQUFlO0FBQ25CLFlBQUksU0FBUyxPQUFPLEdBQUcsR0FBRyxFQUFFLElBQUksRUFBRSxJQUFJLEdBQUcsRUFBRSxJQUFJLEVBQUUsSUFBSSxJQUFJO0FBR3pELGNBQU0sTUFBYyxFQUFFLE1BQU0sWUFBWSxRQUFRLE9BQU8sQ0FBQyxHQUFHLFVBQVUsRUFBRTtBQUN2RSxjQUFNLFNBQVMsS0FBSyxlQUFlLEtBQUssT0FBTyxNQUFNLEtBQUs7QUFDMUQsWUFBSSxjQUFjLFNBQVMsWUFBWTtBQUN2QyxZQUFJLFlBQVk7QUFDaEIsWUFBSSxVQUFVO0FBQ2QsWUFBSSxPQUFPLEVBQUUsSUFBSSxFQUFFLEdBQUcsT0FBTyxDQUFDO0FBQzlCLFlBQUksT0FBTyxPQUFPLEdBQUcsT0FBTyxDQUFDO0FBQzdCLFlBQUksT0FBTztBQUVYLGFBQUs7QUFBQSxVQUNIO0FBQUEsVUFDQTtBQUFBLFVBQ0EsRUFBRTtBQUFBLFVBQ0Y7QUFBQSxVQUNBO0FBQUEsVUFDQSxlQUFlLFFBQVEsVUFBVSxZQUFZLEdBQUc7QUFBQSxVQUNoRCxvQkFBb0IsUUFBUSxVQUFVLGlCQUFpQixHQUFHO0FBQUEsUUFDNUQ7QUFDQSxZQUFJLFFBQVE7QUFBQSxNQUNkO0FBQUEsSUFDRjtBQUFBLElBRVEsb0JBQW9CLEtBQStCLE9BQTBCO0FBQ25GLFlBQU0sRUFBRSxPQUFPLFVBQVUsWUFBWSxnQkFBZ0IsSUFBSTtBQUN6RCxZQUFNLFFBQVEsTUFBTSxRQUFRO0FBQzVCLFlBQU0sSUFBSSxLQUFLO0FBRWYsZUFBUyxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUs7QUFDOUIsY0FBTSxPQUFPLE1BQU0sUUFBUSxDQUFDO0FBQzVCLGNBQU0sU0FBUyxTQUFTLGFBQWEsQ0FBQyxLQUFLO0FBQzNDLGNBQU0sTUFBTSxTQUFTLGFBQWEsQ0FBQyxLQUFLO0FBQ3hDLGNBQU0sU0FBUyxVQUFVLFFBQVE7QUFDakMsY0FBTSxJQUFJLEtBQUssbUJBQW1CLEdBQUcsS0FBSztBQUUxQyxZQUFJLEtBQUs7QUFDVCxjQUFNLFNBQVMsSUFBSSxxQkFBcUIsRUFBRSxHQUFHLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRSxJQUFJLEVBQUUsQ0FBQztBQUNoRSxlQUFPLGFBQWEsR0FBRyxTQUFTLFlBQVksU0FBUztBQUNyRCxlQUFPLGFBQWEsR0FBRyxTQUFTLFlBQVksU0FBUztBQUNyRCxZQUFJLFlBQVk7QUFDaEIsWUFBSSxjQUFjLFNBQVMsWUFBWSxTQUFTLFlBQVk7QUFDNUQsWUFBSSxZQUFZLFNBQVMsTUFBTTtBQUMvQixZQUFJLFFBQVE7QUFDVixjQUFJLGNBQWM7QUFDbEIsY0FBSSxhQUFhO0FBQUEsUUFDbkI7QUFDQSxhQUFLLFVBQVUsS0FBSyxFQUFFLEdBQUcsRUFBRSxHQUFHLEVBQUUsR0FBRyxFQUFFLEdBQUcsQ0FBQztBQUN6QyxZQUFJLEtBQUs7QUFDVCxZQUFJLE9BQU87QUFDWCxZQUFJLGFBQWE7QUFHakIsWUFBSSxZQUFZLFNBQVMsWUFBWTtBQUNyQyxZQUFJLE9BQU8sT0FBTyxFQUFFLElBQUksS0FBSyxLQUFLLEVBQUU7QUFDcEMsWUFBSSxZQUFZO0FBQ2hCLFlBQUksZUFBZTtBQUNuQixZQUFJLFNBQVMsS0FBSyxZQUFZLEVBQUUsSUFBSSxFQUFFLElBQUksS0FBSyxFQUFFLElBQUksQ0FBQztBQUd0RCxjQUFNLEtBQUssRUFBRSxJQUFJLEVBQUUsSUFBSTtBQUN2QixjQUFNLEtBQUssRUFBRSxJQUFJLEVBQUUsSUFBSTtBQUN2QixjQUFNLFVBQVUsS0FBSyxJQUFJLElBQUksRUFBRSxJQUFJLElBQUk7QUFFdkMsWUFBSSxZQUFZLFNBQ1osNEJBQ0EsU0FDRSw2QkFDQTtBQUNOLFlBQUksY0FBYyxTQUFTLFlBQVksU0FBUyxZQUFZO0FBQzVELFlBQUksWUFBWTtBQUNoQixZQUFJLFVBQVU7QUFDZCxZQUFJLElBQUksSUFBSSxJQUFJLFNBQVMsR0FBRyxLQUFLLEtBQUssQ0FBQztBQUN2QyxZQUFJLEtBQUs7QUFDVCxZQUFJLE9BQU87QUFFWCxZQUFJLFlBQVksU0FBUyxZQUFZLFNBQVMsWUFBWTtBQUMxRCxZQUFJLE9BQU8sT0FBTyxFQUFFLElBQUksS0FBSyxLQUFLLEVBQUU7QUFDcEMsWUFBSSxZQUFZO0FBQ2hCLFlBQUksZUFBZTtBQUNuQixZQUFJLFNBQVMsU0FBUyxPQUFPLEdBQUcsSUFBSSxNQUFNLElBQUksS0FBSyxDQUFDO0FBR3BELGNBQU0sTUFBYyxFQUFFLE1BQU0sYUFBYSxRQUFRLE9BQU8sQ0FBQyxHQUFHLFVBQVUsRUFBRTtBQUN4RSxjQUFNLFNBQVMsS0FBSyxlQUFlLEtBQUssT0FBTyxNQUFNLEtBQUs7QUFDMUQsWUFBSSxjQUFjLFNBQVMsWUFBWSxTQUFTLFlBQVk7QUFDNUQsWUFBSSxZQUFZO0FBQ2hCLFlBQUksVUFBVTtBQUNkLFlBQUksT0FBTyxFQUFFLEdBQUcsT0FBTyxDQUFDO0FBQ3hCLFlBQUksT0FBTyxPQUFPLEdBQUcsT0FBTyxDQUFDO0FBQzdCLFlBQUksT0FBTztBQUVYLGFBQUs7QUFBQSxVQUNIO0FBQUEsVUFDQTtBQUFBLFVBQ0EsRUFBRTtBQUFBLFVBQ0Y7QUFBQSxVQUNBO0FBQUEsVUFDQSxlQUFlLFFBQVEsVUFBVSxZQUFZLEdBQUc7QUFBQSxVQUNoRCxvQkFBb0IsUUFBUSxVQUFVLGlCQUFpQixHQUFHO0FBQUEsUUFDNUQ7QUFDQSxZQUFJLFFBQVE7QUFBQSxNQUNkO0FBQUEsSUFDRjtBQUFBLElBRVEsYUFBYSxLQUErQixNQUFrQixPQUEwQjtBQUM5RixZQUFNLElBQUksS0FBSztBQUNmLFlBQU0sSUFBSSxLQUFLLGNBQWMsS0FBSyxLQUFLLEtBQUssR0FBRztBQUMvQyxZQUFNLFNBQVMsT0FBTyxFQUFFLE1BQU0sWUFBWSxRQUFRLEtBQUssSUFBSSxVQUFVLEVBQUUsQ0FBQztBQUN4RSxZQUFNLFNBQVMsTUFBTSxTQUFTLFVBQVUsSUFBSSxNQUFNLEtBQUs7QUFDdkQsWUFBTSxTQUFTLFdBQVc7QUFDMUIsWUFBTSxhQUFhLE1BQU0sbUJBQW1CLEtBQUs7QUFDakQsWUFBTSxZQUFZLE1BQU0sa0JBQWtCLEtBQUs7QUFDL0MsWUFBTSxhQUFhLGFBQWEsTUFBTSxhQUFhO0FBRW5ELFdBQUssYUFBYSxLQUFLLEVBQUUsR0FBRyxFQUFFLEdBQUcsRUFBRSxPQUFPLEVBQUUsT0FBTyxLQUFLLE1BQU0sUUFBUSxZQUFZLFdBQVcsWUFBWSxDQUFDO0FBRzFHLFlBQU0sUUFBUSxlQUFlLEtBQUssSUFBSTtBQUN0QyxZQUFNLFFBQVEsRUFBRSxJQUFJLEVBQUUsUUFBUTtBQUM5QixZQUFNLFNBQVMsRUFBRSxJQUFJLEVBQUUsUUFBUTtBQUUvQixlQUFTLE1BQU0sR0FBRyxNQUFNLE9BQU8sT0FBTztBQUNwQyxjQUFNLE1BQWMsRUFBRSxNQUFNLFdBQVcsUUFBUSxLQUFLLElBQUksVUFBVSxJQUFJO0FBQ3RFLGNBQU0sTUFBTSxLQUFLLGVBQWUsS0FBSyxNQUFNLE9BQU8sTUFBTSxLQUFLO0FBQzdELGNBQU0sSUFBSSxPQUFPLEdBQUc7QUFDcEIsY0FBTSxTQUFTLE1BQU0sU0FBUyxXQUFXLElBQUksQ0FBQztBQUM5QyxjQUFNLE1BQU0sTUFBTSxTQUFTLFVBQVUsSUFBSSxDQUFDLEtBQUs7QUFFL0MsWUFBSSxjQUFjLFNBQVUsTUFBTSxZQUFZLFlBQWE7QUFDM0QsWUFBSSxZQUFZO0FBQ2hCLFlBQUksVUFBVTtBQUNkLFlBQUksT0FBTyxPQUFPLElBQUksQ0FBQztBQUN2QixZQUFJLE9BQU8sSUFBSSxHQUFHLElBQUksQ0FBQztBQUN2QixZQUFJLE9BQU87QUFFWCxhQUFLO0FBQUEsVUFDSDtBQUFBLFVBQ0E7QUFBQSxVQUNBLEVBQUU7QUFBQSxVQUNGO0FBQUEsVUFDQTtBQUFBLFVBQ0EsTUFBTSxlQUFlLFFBQVEsVUFBVSxNQUFNLFlBQVksR0FBRztBQUFBLFVBQzVELE1BQU0sb0JBQW9CLFFBQVEsVUFBVSxNQUFNLGlCQUFpQixHQUFHO0FBQUEsUUFDeEU7QUFBQSxNQUNGO0FBRUEsWUFBTSxTQUFpQixFQUFFLE1BQU0sWUFBWSxRQUFRLEtBQUssSUFBSSxVQUFVLEVBQUU7QUFDeEUsWUFBTSxTQUFTLEtBQUssZUFBZSxRQUFRLE1BQU0sT0FBTyxNQUFNLEtBQUs7QUFDbkUsVUFBSSxjQUFjLFNBQVMsWUFBWTtBQUN2QyxVQUFJLFlBQVk7QUFDaEIsVUFBSSxVQUFVO0FBQ2QsVUFBSSxPQUFPLFFBQVEsT0FBTyxDQUFDO0FBQzNCLFVBQUksT0FBTyxPQUFPLEdBQUcsT0FBTyxDQUFDO0FBQzdCLFVBQUksT0FBTztBQUVYLFdBQUs7QUFBQSxRQUNIO0FBQUEsUUFDQTtBQUFBLFFBQ0EsRUFBRTtBQUFBLFFBQ0Y7QUFBQSxRQUNBO0FBQUEsUUFDQSxNQUFNLGVBQWUsUUFBUSxVQUFVLE1BQU0sWUFBWSxNQUFNO0FBQUEsUUFDL0QsTUFBTSxvQkFBb0IsUUFBUSxVQUFVLE1BQU0saUJBQWlCLE1BQU07QUFBQSxNQUMzRTtBQUFBLElBQ0Y7QUFBQSxJQUVRLGFBQ04sS0FDQSxJQUNBLElBQ0EsR0FDQSxHQUNBLE1BQ0EsUUFDQSxZQUNBLFdBQ0EsWUFDQSxPQUNNO0FBQ04sVUFBSSxLQUFLO0FBQ1QsVUFBSSxjQUFjO0FBQ2xCLFlBQU0sSUFBSSxLQUFLLElBQUk7QUFDbkIsWUFBTSxJQUFJLEtBQUssSUFBSTtBQUduQixZQUFNLE9BQU8sSUFBSSxxQkFBcUIsR0FBRyxHQUFHLEdBQUcsSUFBSSxDQUFDO0FBQ3BELFdBQUssYUFBYSxHQUFHLFNBQVM7QUFDOUIsV0FBSyxhQUFhLEdBQUcsU0FBUztBQUM5QixVQUFJLFlBQVk7QUFFaEIsVUFBSSxZQUFZO0FBQ2QsWUFBSSxjQUFjO0FBQ2xCLFlBQUksWUFBWTtBQUNoQixZQUFJLGNBQWM7QUFDbEIsWUFBSSxhQUFhO0FBQUEsTUFDbkIsV0FBVyxZQUFZO0FBQ3JCLFlBQUksY0FBYztBQUNsQixZQUFJLFlBQVk7QUFDaEIsWUFBSSxjQUFjO0FBQ2xCLFlBQUksYUFBYTtBQUFBLE1BQ25CLFdBQVcsV0FBVztBQUNwQixZQUFJLGNBQWM7QUFDbEIsWUFBSSxZQUFZO0FBQUEsTUFDbEIsT0FBTztBQUNMLFlBQUksY0FBYyxTQUFTLDRCQUE0QjtBQUN2RCxZQUFJLFlBQVk7QUFBQSxNQUNsQjtBQUVBLFdBQUssWUFBWSxLQUFLLEdBQUcsR0FBRyxHQUFHLEdBQUcsQ0FBQztBQUNuQyxVQUFJLEtBQUs7QUFDVCxVQUFJLE9BQU87QUFDWCxVQUFJLGFBQWE7QUFHakIsVUFBSSxZQUFZLFNBQVMsWUFBWTtBQUNyQyxVQUFJLFVBQVU7QUFDZCxVQUFJLElBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLEdBQUcsR0FBRyxLQUFLLEtBQUssQ0FBQztBQUMzQyxVQUFJLEtBQUs7QUFHVCxZQUFNLE9BQU8sS0FBSyxJQUFJLElBQUksSUFBSSxJQUFJO0FBQ2xDLFlBQU0sT0FBTyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUk7QUFDbEMsV0FBSyxlQUFlLEtBQUssS0FBSyxHQUFHLEtBQUssR0FBRyxNQUFNLE1BQU0sTUFBTSxTQUFTLFlBQVksU0FBUztBQUd6RixVQUFJLFlBQVksU0FBUyxZQUFZO0FBQ3JDLFVBQUksT0FBTyxPQUFPLElBQUksS0FBSyxLQUFLLEVBQUU7QUFDbEMsVUFBSSxZQUFZO0FBQ2hCLFVBQUksZUFBZTtBQUNuQixVQUFJLFNBQVMsTUFBTSxJQUFJLElBQUksSUFBSSxDQUFDO0FBRWhDLFVBQUksUUFBUTtBQUFBLElBQ2Q7QUFBQSxJQUVRLGVBQ04sS0FDQSxJQUNBLElBQ0EsR0FDQSxHQUNBLE1BQ0EsYUFDTTtBQUNOLFlBQU0sS0FBSyxJQUFJO0FBQ2YsWUFBTSxLQUFLLElBQUk7QUFDZixVQUFJLEtBQUs7QUFDVCxVQUFJLGNBQWM7QUFDbEIsVUFBSSxZQUFZO0FBQ2hCLFVBQUksVUFBVTtBQUNkLFVBQUksV0FBVztBQUVmLFVBQUksU0FBUyxTQUFTLFNBQVMsUUFBUTtBQUNyQyxjQUFNLFFBQVEsU0FBUyxTQUFTLElBQUksSUFBSTtBQUN4QyxjQUFNLEtBQUssS0FBSztBQUNoQixjQUFNLE9BQU8sS0FBSyxRQUFRO0FBQzFCLFlBQUksVUFBVTtBQUNkLFlBQUksT0FBTyxJQUFJLEtBQUssRUFBRTtBQUN0QixZQUFJLE9BQU8sTUFBTSxLQUFLLEVBQUU7QUFDeEIsWUFBSSxJQUFJLE1BQU0sSUFBSSxJQUFJLENBQUMsS0FBSyxLQUFLLEtBQUssS0FBSyxLQUFLLEdBQUc7QUFDbkQsWUFBSSxPQUFPLElBQUksS0FBSyxFQUFFO0FBQ3RCLFlBQUksVUFBVTtBQUNkLFlBQUksT0FBTztBQUNYLFlBQUksU0FBUyxRQUFRO0FBQ25CLGNBQUksVUFBVTtBQUNkLGNBQUksSUFBSSxLQUFLLFFBQVEsS0FBSyxJQUFJLEtBQUssR0FBRyxLQUFLLEtBQUssQ0FBQztBQUNqRCxjQUFJLE9BQU87QUFBQSxRQUNiO0FBQUEsTUFDRixXQUFXLFNBQVMsUUFBUSxTQUFTLE9BQU87QUFDMUMsY0FBTSxRQUFRLFNBQVMsUUFBUSxJQUFJO0FBQ25DLGNBQU0sS0FBSyxLQUFLLEtBQUs7QUFDckIsY0FBTSxLQUFLLEtBQUs7QUFDaEIsWUFBSSxVQUFVO0FBQ2QsWUFBSSxPQUFPLElBQUksS0FBSyxFQUFFO0FBQ3RCLFlBQUksaUJBQWlCLEtBQUssSUFBSSxNQUFNLEtBQUssSUFBSSxJQUFJLEVBQUU7QUFDbkQsWUFBSSxpQkFBaUIsS0FBSyxJQUFJLE1BQU0sS0FBSyxJQUFJLElBQUksS0FBSyxFQUFFO0FBQ3hELFlBQUksaUJBQWlCLEtBQUssSUFBSSxNQUFNLElBQUksSUFBSSxLQUFLLEVBQUU7QUFDbkQsWUFBSSxVQUFVO0FBQ2QsWUFBSSxPQUFPO0FBQ1gsWUFBSSxTQUFTLE9BQU87QUFDbEIsY0FBSSxVQUFVO0FBQ2QsY0FBSSxPQUFPLEtBQUssS0FBSyxLQUFLLEVBQUU7QUFDNUIsY0FBSSxpQkFBaUIsS0FBSyxNQUFNLElBQUksTUFBTSxJQUFJLEtBQUssS0FBSyxLQUFLLEVBQUU7QUFDL0QsY0FBSSxPQUFPO0FBQUEsUUFDYjtBQUFBLE1BQ0YsV0FBVyxTQUFTLE9BQU87QUFDekIsY0FBTSxLQUFLLEtBQUssS0FBSztBQUNyQixjQUFNLE9BQU8sS0FBSyxLQUFLO0FBQ3ZCLFlBQUksVUFBVTtBQUNkLFlBQUksT0FBTyxJQUFJLEtBQUssRUFBRTtBQUN0QixZQUFJLE9BQU8sTUFBTSxFQUFFO0FBQ25CLFlBQUksT0FBTyxJQUFJLEtBQUssRUFBRTtBQUN0QixZQUFJLFVBQVU7QUFDZCxZQUFJLE9BQU87QUFDWCxZQUFJLFVBQVU7QUFDZCxZQUFJLElBQUksT0FBTyxLQUFLLElBQUksS0FBSyxHQUFHLEtBQUssS0FBSyxDQUFDO0FBQzNDLFlBQUksT0FBTztBQUFBLE1BQ2I7QUFFQSxVQUFJLFFBQVE7QUFBQSxJQUNkO0FBQUEsSUFFUSxpQkFBaUIsS0FBK0IsT0FBMEI7QUFDaEYsWUFBTSxPQUFPLE1BQU07QUFDbkIsVUFBSSxDQUFDLEtBQU07QUFDWCxZQUFNLElBQUksS0FBSztBQUdmLFVBQUksS0FBSyxVQUFVO0FBQ2pCLGNBQU0sS0FBSyxFQUFFLFFBQVEsS0FBSyxTQUFTLE1BQU0sRUFBRTtBQUMzQyxjQUFNLEtBQUssRUFBRSxRQUFRLEtBQUssU0FBUyxNQUFNLEVBQUU7QUFDM0MsWUFBSSxLQUFLO0FBQ1QsWUFBSSxZQUFZLEtBQUssVUFBVSw0QkFBNEI7QUFDM0QsWUFBSSxjQUFjLEtBQUssVUFBVSxZQUFZO0FBQzdDLFlBQUksWUFBWTtBQUNoQixZQUFJLFlBQVksQ0FBQyxHQUFHLENBQUMsQ0FBQztBQUN0QixhQUFLLFVBQVUsS0FBSyxLQUFLLEdBQUcsS0FBSyxHQUFHLEVBQUUsUUFBUSxHQUFHLEVBQUUsUUFBUSxHQUFHLENBQUM7QUFDL0QsWUFBSSxLQUFLO0FBQ1QsWUFBSSxPQUFPO0FBQ1gsWUFBSSxZQUFZLENBQUMsQ0FBQztBQUNsQixZQUFJLFFBQVE7QUFBQSxNQUNkO0FBRUEsV0FBSztBQUFBLFFBQ0g7QUFBQSxRQUNBLEtBQUs7QUFBQSxRQUNMLEtBQUs7QUFBQSxRQUNMLEVBQUU7QUFBQSxRQUNGLEVBQUU7QUFBQSxRQUNGLEtBQUs7QUFBQSxRQUNMO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBLENBQUMsS0FBSyxXQUFXLEtBQUssYUFBYTtBQUFBLFFBQ25DO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFBQSxJQUVRLFdBQ04sS0FDQSxLQUNBLFFBQ0EsS0FDQSxRQUNBLFNBQ0EsYUFDTTtBQUNOLFVBQUksS0FBSztBQUNULFVBQUksV0FBVyxhQUFhO0FBQzFCLFlBQUksY0FBYyxjQUFjLFlBQVk7QUFDNUMsWUFBSSxZQUFZO0FBQ2hCLFlBQUksVUFBVTtBQUNkLFlBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLFNBQVMsS0FBSyxHQUFHLEtBQUssS0FBSyxDQUFDO0FBQ2xELFlBQUksT0FBTztBQUFBLE1BQ2I7QUFFQSxVQUFJLFlBQVk7QUFDaEIsVUFBSSxjQUFjLFNBQVUsTUFBTSxZQUFZLFlBQWE7QUFDM0QsVUFBSSxZQUFZO0FBQ2hCLFVBQUksVUFBVTtBQUNkLFVBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLFFBQVEsR0FBRyxLQUFLLEtBQUssQ0FBQztBQUM1QyxVQUFJLEtBQUs7QUFDVCxVQUFJLE9BQU87QUFFWCxVQUFJLFFBQVE7QUFDVixZQUFJLFlBQVksTUFBTSxZQUFZO0FBQ2xDLFlBQUksVUFBVTtBQUNkLFlBQUksSUFBSSxJQUFJLEdBQUcsSUFBSSxHQUFHLFNBQVMsTUFBTSxHQUFHLEtBQUssS0FBSyxDQUFDO0FBQ25ELFlBQUksS0FBSztBQUFBLE1BQ1g7QUFDQSxVQUFJLFFBQVE7QUFBQSxJQUNkO0FBQUEsSUFFUSxvQkFBb0IsS0FBK0IsT0FBMEI7QUFFbkYsaUJBQVcsS0FBSyxNQUFNLFFBQVE7QUFDNUIsY0FBTSxJQUFJLEtBQUssSUFBSSxHQUFHLEVBQUUsT0FBTyxFQUFFLE9BQU87QUFDeEMsWUFBSSxLQUFLO0FBQ1QsWUFBSSxjQUFjO0FBQ2xCLFlBQUksWUFBWSxFQUFFO0FBQ2xCLFlBQUksY0FBYyxFQUFFO0FBQ3BCLFlBQUksYUFBYTtBQUNqQixZQUFJLFVBQVU7QUFDZCxZQUFJLElBQUksRUFBRSxHQUFHLEVBQUUsR0FBRyxFQUFFLFFBQVEsTUFBTSxNQUFNLElBQUksR0FBRyxLQUFLLEtBQUssQ0FBQztBQUMxRCxZQUFJLEtBQUs7QUFDVCxZQUFJLFFBQVE7QUFBQSxNQUNkO0FBR0EsaUJBQVcsU0FBUyxNQUFNLFFBQVE7QUFDaEMsY0FBTSxJQUFJLEtBQUssSUFBSSxHQUFHLE1BQU0sT0FBTyxNQUFNLE9BQU87QUFDaEQsY0FBTSxRQUFRLEtBQUssSUFBSSxHQUFHLElBQUksR0FBRztBQUNqQyxjQUFNLElBQUksTUFBTSxLQUFLLElBQUksS0FBSztBQUM5QixZQUFJLEtBQUs7QUFDVCxZQUFJLGNBQWM7QUFDbEIsWUFBSSxPQUFPO0FBQ1gsY0FBTSxJQUFJLElBQUksWUFBWSxNQUFNLElBQUksRUFBRSxRQUFRO0FBQzlDLGNBQU0sSUFBSSxLQUFLLElBQUksSUFBSSxNQUFNLEdBQUcsS0FBSyxJQUFJLEtBQUssT0FBTyxRQUFRLElBQUksTUFBTSxHQUFHLE1BQU0sQ0FBQyxDQUFDO0FBQ2xGLFlBQUksWUFBWTtBQUNoQixZQUFJLGNBQWMsTUFBTTtBQUN4QixZQUFJLFlBQVk7QUFDaEIsYUFBSyxVQUFVLEtBQUssSUFBSSxJQUFJLEtBQUssSUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDO0FBQ2pELFlBQUksS0FBSztBQUNULFlBQUksT0FBTztBQUVYLFlBQUksWUFBWSxNQUFNO0FBQ3RCLFlBQUksWUFBWTtBQUNoQixZQUFJLGVBQWU7QUFDbkIsWUFBSSxTQUFTLE1BQU0sTUFBTSxHQUFHLElBQUksR0FBRztBQUNuQyxZQUFJLFFBQVE7QUFBQSxNQUNkO0FBQUEsSUFDRjtBQUFBLElBRVEsZUFBZSxLQUFnQixNQUF1QjtBQUM1RCxVQUFJLE1BQU07QUFDVixlQUFTLElBQUksR0FBRyxJQUFJLElBQUksUUFBUSxLQUFLO0FBQ25DLGNBQU0sTUFBTSxLQUFLLE1BQU0sSUFBSSxDQUFDLEVBQUUsSUFBSSxJQUFJLElBQUksQ0FBQyxFQUFFLEdBQUcsSUFBSSxDQUFDLEVBQUUsSUFBSSxJQUFJLElBQUksQ0FBQyxFQUFFLENBQUM7QUFDdkUsWUFBSSxNQUFNLE9BQU8sUUFBUSxNQUFNLEdBQUc7QUFDaEMsZ0JBQU0sS0FBSyxPQUFPLE9BQU87QUFDekIsaUJBQU87QUFBQSxZQUNMLEdBQUcsSUFBSSxJQUFJLENBQUMsRUFBRSxLQUFLLElBQUksQ0FBQyxFQUFFLElBQUksSUFBSSxJQUFJLENBQUMsRUFBRSxLQUFLO0FBQUEsWUFDOUMsR0FBRyxJQUFJLElBQUksQ0FBQyxFQUFFLEtBQUssSUFBSSxDQUFDLEVBQUUsSUFBSSxJQUFJLElBQUksQ0FBQyxFQUFFLEtBQUs7QUFBQSxVQUNoRDtBQUFBLFFBQ0Y7QUFDQSxlQUFPO0FBQUEsTUFDVDtBQUNBLGFBQU8sSUFBSSxJQUFJLFNBQVMsQ0FBQztBQUFBLElBQzNCO0FBQUEsSUFFUSxVQUNOLEtBQ0EsR0FDQSxHQUNBLEdBQ0EsR0FDQSxHQUNNO0FBQ04sWUFBTSxNQUFNLEtBQUssSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLEdBQUc7QUFDeEMsVUFBSSxVQUFVO0FBQ2QsVUFBSSxPQUFPLElBQUksS0FBSyxDQUFDO0FBQ3JCLFVBQUksT0FBTyxJQUFJLElBQUksS0FBSyxDQUFDO0FBQ3pCLFVBQUksaUJBQWlCLElBQUksR0FBRyxHQUFHLElBQUksR0FBRyxJQUFJLEdBQUc7QUFDN0MsVUFBSSxPQUFPLElBQUksR0FBRyxJQUFJLElBQUksR0FBRztBQUM3QixVQUFJLGlCQUFpQixJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLLElBQUksQ0FBQztBQUNyRCxVQUFJLE9BQU8sSUFBSSxLQUFLLElBQUksQ0FBQztBQUN6QixVQUFJLGlCQUFpQixHQUFHLElBQUksR0FBRyxHQUFHLElBQUksSUFBSSxHQUFHO0FBQzdDLFVBQUksT0FBTyxHQUFHLElBQUksR0FBRztBQUNyQixVQUFJLGlCQUFpQixHQUFHLEdBQUcsSUFBSSxLQUFLLENBQUM7QUFDckMsVUFBSSxVQUFVO0FBQUEsSUFDaEI7QUFBQSxJQUVRLFlBQ04sS0FDQSxHQUNBLEdBQ0EsR0FDQSxHQUNBLEdBQ007QUFDTixVQUFJLFVBQVU7QUFDZCxVQUFJLE9BQU8sSUFBSSxHQUFHLENBQUM7QUFDbkIsVUFBSSxPQUFPLElBQUksSUFBSSxHQUFHLENBQUM7QUFDdkIsVUFBSSxPQUFPLElBQUksR0FBRyxJQUFJLENBQUM7QUFDdkIsVUFBSSxPQUFPLElBQUksR0FBRyxJQUFJLElBQUksQ0FBQztBQUMzQixVQUFJLE9BQU8sSUFBSSxJQUFJLEdBQUcsSUFBSSxDQUFDO0FBQzNCLFVBQUksT0FBTyxJQUFJLEdBQUcsSUFBSSxDQUFDO0FBQ3ZCLFVBQUksT0FBTyxHQUFHLElBQUksSUFBSSxDQUFDO0FBQ3ZCLFVBQUksT0FBTyxHQUFHLElBQUksQ0FBQztBQUNuQixVQUFJLFVBQVU7QUFBQSxJQUNoQjtBQUFBLEVBQ0Y7OztBQ2htQ08sTUFBTSxTQUFxQjtBQUFBLElBQ2hDO0FBQUEsTUFDRSxJQUFJO0FBQUEsTUFDSixPQUFPO0FBQUEsTUFDUCxVQUFVO0FBQUEsTUFDVixhQUFhO0FBQUEsTUFDYixNQUFNO0FBQUEsTUFDTixRQUFRO0FBQUEsUUFDTixFQUFFLElBQUksUUFBUSxZQUFZLE9BQU8sTUFBTSxZQUFZLE1BQU0sVUFBVTtBQUFBLFFBQ25FLEVBQUUsSUFBSSxRQUFRLFlBQVksUUFBUSxNQUFNLFdBQVcsTUFBTSxPQUFPO0FBQUEsTUFDbEU7QUFBQSxNQUNBLFNBQVM7QUFBQSxRQUNQLEVBQUUsSUFBSSxTQUFTLFlBQVksYUFBYSxNQUFNLG1CQUFtQixNQUFNLFlBQVk7QUFBQSxNQUNyRjtBQUFBLE1BQ0EsY0FBYyxDQUFDLE9BQU8sS0FBSztBQUFBLE1BQzNCLGtCQUFrQixDQUFDLENBQUMsS0FBSyxJQUFJLE1BQU0sQ0FBQyxRQUFRLEtBQUssU0FBUyxJQUFJLElBQUksQ0FBQztBQUFBLE1BQ25FLFlBQVk7QUFBQSxNQUNaLGNBQWM7QUFBQSxNQUNkLFVBQVU7QUFBQSxNQUNWLFVBQVU7QUFBQSxJQUNaO0FBQUEsSUFDQTtBQUFBLE1BQ0UsSUFBSTtBQUFBLE1BQ0osT0FBTztBQUFBLE1BQ1AsVUFBVTtBQUFBLE1BQ1YsYUFBYTtBQUFBLE1BQ2IsTUFBTTtBQUFBLE1BQ04sUUFBUTtBQUFBLFFBQ04sRUFBRSxJQUFJLFFBQVEsWUFBWSxRQUFRLE1BQU0sYUFBYSxNQUFNLE9BQU87QUFBQSxRQUNsRSxFQUFFLElBQUksUUFBUSxZQUFZLFNBQVMsTUFBTSxpQkFBaUIsTUFBTSxRQUFRO0FBQUEsTUFDMUU7QUFBQSxNQUNBLFNBQVM7QUFBQSxRQUNQLEVBQUUsSUFBSSxTQUFTLFlBQVksUUFBUSxNQUFNLGFBQWEsTUFBTSxPQUFPO0FBQUEsTUFDckU7QUFBQSxNQUNBLGNBQWMsQ0FBQyxNQUFNLE9BQU8sS0FBSztBQUFBLE1BQ2pDLGtCQUFrQixDQUFDLENBQUMsTUFBTSxLQUFLLE1BQU0sQ0FBQyxTQUFTLEtBQUssVUFBVSxJQUFJLElBQUksQ0FBQztBQUFBLE1BQ3ZFLFlBQVk7QUFBQSxNQUNaLGNBQWM7QUFBQSxNQUNkLFVBQVU7QUFBQSxNQUNWLFVBQVU7QUFBQSxJQUNaO0FBQUEsSUFDQTtBQUFBLE1BQ0UsSUFBSTtBQUFBLE1BQ0osT0FBTztBQUFBLE1BQ1AsVUFBVTtBQUFBLE1BQ1YsYUFBYTtBQUFBLE1BQ2IsTUFBTTtBQUFBLE1BQ04sUUFBUTtBQUFBLFFBQ04sRUFBRSxJQUFJLFFBQVEsWUFBWSxVQUFVLE1BQU0sWUFBWSxNQUFNLFNBQVM7QUFBQSxRQUNyRSxFQUFFLElBQUksUUFBUSxZQUFZLFVBQVUsTUFBTSxZQUFZLE1BQU0sU0FBUztBQUFBLE1BQ3ZFO0FBQUEsTUFDQSxTQUFTO0FBQUEsUUFDUCxFQUFFLElBQUksU0FBUyxZQUFZLFNBQVMsTUFBTSxlQUFlLE1BQU0sUUFBUTtBQUFBLE1BQ3pFO0FBQUEsTUFDQSxjQUFjLENBQUMsT0FBTyxPQUFPLE1BQU0sS0FBSztBQUFBLE1BQ3hDLGtCQUFrQixDQUFDLENBQUMsR0FBRyxDQUFDLE1BQU0sQ0FBQyxNQUFNLElBQUksSUFBSSxDQUFDO0FBQUEsTUFDOUMsWUFBWTtBQUFBLE1BQ1osY0FBYztBQUFBLE1BQ2QsVUFBVTtBQUFBLE1BQ1YsVUFBVTtBQUFBLElBQ1o7QUFBQSxJQUNBO0FBQUEsTUFDRSxJQUFJO0FBQUEsTUFDSixPQUFPO0FBQUEsTUFDUCxVQUFVO0FBQUEsTUFDVixhQUFhO0FBQUEsTUFDYixNQUFNO0FBQUEsTUFDTixRQUFRO0FBQUEsUUFDTixFQUFFLElBQUksUUFBUSxZQUFZLFFBQVEsTUFBTSxlQUFlLE1BQU0sUUFBUTtBQUFBLFFBQ3JFLEVBQUUsSUFBSSxRQUFRLFlBQVksT0FBTyxNQUFNLFlBQVksTUFBTSxNQUFNO0FBQUEsTUFDakU7QUFBQSxNQUNBLFNBQVM7QUFBQSxRQUNQLEVBQUUsSUFBSSxTQUFTLFlBQVksVUFBVSxNQUFNLGFBQWEsTUFBTSxTQUFTO0FBQUEsTUFDekU7QUFBQSxNQUNBLGNBQWMsQ0FBQyxPQUFPLE9BQU8sTUFBTSxLQUFLO0FBQUEsTUFDeEMsa0JBQWtCLENBQUMsQ0FBQyxNQUFNLEdBQUcsTUFBTSxDQUFDLFNBQVMsS0FBSyxRQUFRLElBQUksSUFBSSxDQUFDO0FBQUEsTUFDbkUsWUFBWTtBQUFBLE1BQ1osY0FBYztBQUFBLE1BQ2QsVUFBVTtBQUFBLE1BQ1YsVUFBVTtBQUFBLElBQ1o7QUFBQSxJQUNBO0FBQUEsTUFDRSxJQUFJO0FBQUEsTUFDSixPQUFPO0FBQUEsTUFDUCxVQUFVO0FBQUEsTUFDVixhQUFhO0FBQUEsTUFDYixNQUFNO0FBQUEsTUFDTixRQUFRO0FBQUEsUUFDTixFQUFFLElBQUksUUFBUSxZQUFZLE9BQU8sTUFBTSxZQUFZLE1BQU0sVUFBVTtBQUFBLFFBQ25FLEVBQUUsSUFBSSxRQUFRLFlBQVksUUFBUSxNQUFNLFdBQVcsTUFBTSxPQUFPO0FBQUEsUUFDaEUsRUFBRSxJQUFJLFFBQVEsWUFBWSxRQUFRLE1BQU0sbUJBQW1CLE1BQU0sV0FBVztBQUFBLE1BQzlFO0FBQUEsTUFDQSxTQUFTO0FBQUEsUUFDUCxFQUFFLElBQUksU0FBUyxZQUFZLGFBQWEsTUFBTSxtQkFBbUIsTUFBTSxZQUFZO0FBQUEsTUFDckY7QUFBQSxNQUNBLGNBQWMsQ0FBQyxPQUFPLE1BQU0sT0FBTyxLQUFLO0FBQUEsTUFDeEMsa0JBQWtCLENBQUMsQ0FBQyxLQUFLLE1BQU0sSUFBSSxNQUFNLENBQUUsUUFBUSxLQUFLLFNBQVMsS0FBTSxTQUFTLElBQUksSUFBSSxDQUFDO0FBQUEsTUFDekYsWUFBWTtBQUFBLE1BQ1osY0FBYztBQUFBLE1BQ2QsVUFBVTtBQUFBLE1BQ1YsVUFBVTtBQUFBLElBQ1o7QUFBQSxJQUNBO0FBQUEsTUFDRSxJQUFJO0FBQUEsTUFDSixPQUFPO0FBQUEsTUFDUCxVQUFVO0FBQUEsTUFDVixhQUFhO0FBQUEsTUFDYixNQUFNO0FBQUEsTUFDTixRQUFRO0FBQUEsUUFDTixFQUFFLElBQUksUUFBUSxZQUFZLFNBQVMsTUFBTSxnQkFBZ0IsTUFBTSxXQUFXO0FBQUEsUUFDMUUsRUFBRSxJQUFJLFFBQVEsWUFBWSxRQUFRLE1BQU0sWUFBWSxNQUFNLE9BQU87QUFBQSxRQUNqRSxFQUFFLElBQUksUUFBUSxZQUFZLE9BQU8sTUFBTSxpQkFBaUIsTUFBTSxPQUFPO0FBQUEsTUFDdkU7QUFBQSxNQUNBLFNBQVM7QUFBQSxRQUNQLEVBQUUsSUFBSSxTQUFTLFlBQVksU0FBUyxNQUFNLGdCQUFnQixNQUFNLFFBQVE7QUFBQSxNQUMxRTtBQUFBLE1BQ0EsY0FBYyxDQUFDLFFBQVEsT0FBTyxNQUFNLE9BQU8sS0FBSztBQUFBLE1BQ2hELGtCQUFrQixDQUFDLENBQUMsT0FBTyxNQUFNLEdBQUcsTUFBTTtBQUN4QyxjQUFNLE9BQU8sRUFBRSxVQUFVLEtBQUssU0FBUyxLQUFLLElBQUk7QUFDaEQsZUFBTyxDQUFDLFFBQVEsS0FBSyxTQUFTLElBQUksSUFBSSxDQUFDO0FBQUEsTUFDekM7QUFBQSxNQUNBLFlBQVk7QUFBQSxNQUNaLGNBQWM7QUFBQSxNQUNkLFVBQVU7QUFBQSxNQUNWLFVBQVU7QUFBQSxJQUNaO0FBQUEsRUFDRjs7O0FDdkdBLE1BQU0sZUFBeUI7QUFBQSxJQUM3QixlQUFlO0FBQUEsSUFDZixlQUFlO0FBQUEsSUFDZixZQUFZO0FBQUEsSUFDWixRQUFRLENBQUM7QUFBQSxFQUNYO0FBT08sTUFBTSx1QkFBTixNQUEyQjtBQUFBLElBQ3hCO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUVBLFNBQTJDO0FBQUEsSUFDM0MsU0FBUztBQUFBLElBQ1QsV0FBVztBQUFBLElBQ1gsUUFBc0IsQ0FBQztBQUFBLElBQ3ZCLFFBQWdCLENBQUM7QUFBQSxJQUNqQixZQUE0QixDQUFDO0FBQUEsSUFDN0IsWUFBc0IsQ0FBQztBQUFBLElBQ3ZCLFdBQXFCO0FBQUEsSUFDckIsYUFBYTtBQUFBLElBQ2IsYUFBYTtBQUFBLElBRWIsaUJBQWdDO0FBQUEsSUFDaEMsZ0JBQStCO0FBQUEsSUFDL0IsZ0JBQStCO0FBQUEsSUFDL0IsYUFBNEI7QUFBQSxJQUM1QixjQUFtRDtBQUFBLElBQ25ELGtCQUFpQztBQUFBLElBQ2pDLGFBQTZCO0FBQUEsSUFDN0IsaUJBQWlDO0FBQUEsSUFDakMsaUJBQWdDO0FBQUEsSUFDaEMsZUFPRztBQUFBLElBRUgsU0FBMEIsQ0FBQztBQUFBLElBQzNCLFNBQTBCLENBQUM7QUFBQSxJQUMzQixVQUFVO0FBQUEsSUFDVixrQkFBa0I7QUFBQSxJQUNsQixjQUFjO0FBQUEsSUFDZCxRQUFRO0FBQUE7QUFBQSxJQUdSLFlBQVk7QUFBQSxJQUNaLGlCQUFpQjtBQUFBLElBQ2pCLGNBQWM7QUFBQSxJQUNkLGdCQUFrQyxDQUFDO0FBQUEsSUFDbkMsdUJBQXVCO0FBQUEsSUFDdkIsa0JBQXNELENBQUM7QUFBQSxJQUV2RCxXQUFxQixnQkFBZ0IsWUFBWTtBQUFBLElBQ2pELHNCQUEyQztBQUFBO0FBQUEsSUFHM0M7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUVSLFlBQVksUUFBMkI7QUFDckMsV0FBSyxTQUFTO0FBQ2QsV0FBSyxXQUFXLElBQUksY0FBYyxNQUFNO0FBQ3hDLFdBQUssUUFBUSxJQUFJLGdCQUFnQjtBQUNqQyxXQUFLLFFBQVE7QUFDYixXQUFLLGVBQWU7QUFDcEIsV0FBSyxXQUFXO0FBQ2hCLFdBQUsscUJBQXFCO0FBQUEsSUFDNUI7QUFBQSxJQUVBLElBQVksZUFBeUI7QUFDbkMsYUFBTyxPQUFPLEtBQUssUUFBUTtBQUFBLElBQzdCO0FBQUEsSUFFUSxVQUFnQjtBQUN0QixZQUFNLElBQUksQ0FBd0IsT0FBa0I7QUFDbEQsY0FBTSxLQUFLLFNBQVMsZUFBZSxFQUFFO0FBQ3JDLFlBQUksQ0FBQyxHQUFJLE9BQU0sSUFBSSxNQUFNLHdCQUF3QixFQUFFLEVBQUU7QUFDckQsZUFBTztBQUFBLE1BQ1Q7QUFDQSxXQUFLLGlCQUFpQixFQUFFLGVBQWU7QUFDdkMsV0FBSyxlQUFlLEVBQUUsaUJBQWlCO0FBQ3ZDLFdBQUssZUFBZSxFQUFFLGlCQUFpQjtBQUN2QyxXQUFLLGdCQUFnQixFQUFFLGtCQUFrQjtBQUN6QyxXQUFLLFVBQVUsRUFBRSxXQUFXO0FBQzVCLFdBQUssWUFBWSxFQUFFLGNBQWM7QUFDakMsV0FBSyxVQUFVLEVBQUUsV0FBVztBQUM1QixXQUFLLGNBQWMsRUFBRSxhQUFhO0FBQ2xDLFdBQUssY0FBYyxFQUFFLGFBQWE7QUFDbEMsV0FBSyxpQkFBaUIsRUFBRSxlQUFlO0FBQ3ZDLFdBQUssY0FBYyxFQUFxQixZQUFZO0FBQ3BELFdBQUssYUFBYSxFQUFFLFdBQVc7QUFDL0IsV0FBSyxZQUFZLEVBQXFCLFVBQVU7QUFDaEQsV0FBSyxZQUFZLEVBQUUsYUFBYTtBQUNoQyxXQUFLLGlCQUFpQixFQUFFLGVBQWU7QUFDdkMsV0FBSyxnQkFBZ0IsRUFBRSxjQUFjO0FBQ3JDLFdBQUssZUFBZSxFQUFFLGFBQWE7QUFDbkMsV0FBSyxlQUFlLEVBQUUsYUFBYTtBQUNuQyxXQUFLLG1CQUFtQixFQUFxQixrQkFBa0I7QUFBQSxJQUNqRTtBQUFBLElBRUEsTUFBTSxPQUFzQjtBQUMxQixZQUFNLEtBQUssTUFBTSxLQUFLO0FBQ3RCLFlBQU0sS0FBSyxZQUFZO0FBQ3ZCLFdBQUssYUFBYTtBQUVsQixXQUFLLHNCQUFzQixpQkFBaUIsT0FBTztBQUFBLFFBQ2pELHdCQUF3QixLQUFLO0FBQUEsTUFDL0IsSUFBSSxFQUFFLFlBQVksSUFBTSxDQUFDO0FBRXpCLFlBQU0sUUFBUSxLQUFLLE9BQU87QUFDMUIsVUFBSSxTQUFTLE9BQU8sbUJBQW1CLGFBQWE7QUFDbEQsY0FBTSxLQUFLLElBQUksZUFBZSxNQUFNLEtBQUssYUFBYSxDQUFDO0FBQ3ZELFdBQUcsUUFBUSxLQUFLO0FBQUEsTUFDbEI7QUFFQSxXQUFLLGFBQWE7QUFDbEIsV0FBSyxjQUFjLFlBQVksSUFBSTtBQUNuQyxXQUFLLEtBQUssS0FBSyxXQUFXO0FBQUEsSUFDNUI7QUFBQSxJQUVBLE1BQWMsY0FBNkI7QUFDekMsVUFBSTtBQUNGLGNBQU0sTUFBTSxNQUFNLFVBQTZCLDBCQUEwQixZQUFZO0FBQ3JGLFlBQUksT0FBTyxPQUFPLFFBQVEsVUFBVTtBQUNsQyxlQUFLLFdBQVc7QUFBQSxZQUNkLGVBQWU7QUFBQSxZQUNmLGVBQWUsT0FBTyxTQUFTLElBQUksYUFBYSxJQUM1QyxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksT0FBTyxRQUFRLE9BQU8sSUFBSSxhQUFhLENBQUMsQ0FBQyxJQUM5RDtBQUFBLFlBQ0osWUFBWSxPQUFPLFNBQVMsSUFBSSxVQUFVLElBQUksT0FBTyxJQUFJLFVBQVUsSUFBSTtBQUFBLFlBQ3ZFLFFBQVEsSUFBSSxVQUFVLE9BQU8sSUFBSSxXQUFXLFdBQVcsRUFBRSxHQUFHLElBQUksT0FBTyxJQUFJLENBQUM7QUFBQSxVQUM5RTtBQUFBLFFBQ0Y7QUFBQSxNQUNGLFFBQVE7QUFDTixhQUFLLFdBQVcsZ0JBQWdCLFlBQVk7QUFBQSxNQUM5QztBQUNBLFdBQUssUUFBUSxjQUFjLE9BQU8sS0FBSyxTQUFTLFVBQVU7QUFBQSxJQUM1RDtBQUFBLElBRVEsY0FBb0I7QUFDMUIsZ0JBQVUsMEJBQTBCLEtBQUssUUFBUSxFQUFFLE1BQU0sTUFBTTtBQUFBLE1BQUMsQ0FBQztBQUFBLElBQ25FO0FBQUE7QUFBQSxJQUdRLGlCQUF1QjtBQUM3QixlQUFTLEtBQUssVUFBVSxJQUFJLFVBQVU7QUFDdEMsV0FBSyxXQUFXO0FBQ2hCLFdBQUssWUFBWSxDQUFDLEdBQUcsQ0FBQztBQUN0QixXQUFLLFFBQVE7QUFBQSxRQUNYLEVBQUUsSUFBSSxZQUFZLE1BQU0sT0FBTyxLQUFLLEdBQUcsS0FBSyxFQUFFO0FBQUEsUUFDOUMsRUFBRSxJQUFJLFlBQVksTUFBTSxPQUFPLEtBQUssR0FBRyxLQUFLLEVBQUU7QUFBQSxNQUNoRDtBQUNBLFdBQUssUUFBUTtBQUFBLFFBQ1g7QUFBQSxVQUNFLElBQUk7QUFBQSxVQUNKLE1BQU0sRUFBRSxNQUFNLFlBQVksUUFBUSxLQUFLLFVBQVUsRUFBRTtBQUFBLFVBQ25ELElBQUksRUFBRSxNQUFNLFdBQVcsUUFBUSxZQUFZLFVBQVUsRUFBRTtBQUFBLFFBQ3pEO0FBQUEsUUFDQTtBQUFBLFVBQ0UsSUFBSTtBQUFBLFVBQ0osTUFBTSxFQUFFLE1BQU0sWUFBWSxRQUFRLEtBQUssVUFBVSxFQUFFO0FBQUEsVUFDbkQsSUFBSSxFQUFFLE1BQU0sV0FBVyxRQUFRLFlBQVksVUFBVSxFQUFFO0FBQUEsUUFDekQ7QUFBQSxRQUNBO0FBQUEsVUFDRSxJQUFJO0FBQUEsVUFDSixNQUFNLEVBQUUsTUFBTSxZQUFZLFFBQVEsWUFBWSxVQUFVLEVBQUU7QUFBQSxVQUMxRCxJQUFJLEVBQUUsTUFBTSxXQUFXLFFBQVEsWUFBWSxVQUFVLEVBQUU7QUFBQSxRQUN6RDtBQUFBLFFBQ0E7QUFBQSxVQUNFLElBQUk7QUFBQSxVQUNKLE1BQU0sRUFBRSxNQUFNLFlBQVksUUFBUSxZQUFZLFVBQVUsRUFBRTtBQUFBLFVBQzFELElBQUksRUFBRSxNQUFNLGFBQWEsUUFBUSxLQUFLLFVBQVUsRUFBRTtBQUFBLFFBQ3BEO0FBQUEsTUFDRjtBQUNBLFdBQUssd0JBQXdCO0FBQUEsSUFDL0I7QUFBQSxJQUVBLFVBQVUsWUFBMkI7QUFDbkMsV0FBSyxNQUFNLGtCQUFrQjtBQUM3QixXQUFLLE1BQU0sT0FBTztBQUNsQixXQUFLLFNBQVM7QUFDZCxlQUFTLEtBQUssVUFBVSxPQUFPLFVBQVU7QUFDekMsV0FBSyxlQUFlLFVBQVUsSUFBSSxRQUFRO0FBQzFDLFdBQUssZUFBZSxVQUFVLElBQUksUUFBUTtBQUMxQyxXQUFLLGNBQWMsVUFBVSxJQUFJLFFBQVE7QUFDekMsWUFBTSxNQUFNLGNBQWMsS0FBSyxJQUFJLEtBQUssU0FBUyxnQkFBZ0IsR0FBRyxPQUFPLFNBQVMsQ0FBQztBQUNyRixXQUFLLFVBQVUsS0FBSyxJQUFJLEdBQUcsS0FBSyxJQUFJLE9BQU8sU0FBUyxHQUFHLEdBQUcsQ0FBQyxDQUFDO0FBQUEsSUFDOUQ7QUFBQSxJQUVBLFVBQVUsT0FBcUI7QUFDN0IsV0FBSyxXQUFXLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxPQUFPLFNBQVMsR0FBRyxLQUFLLENBQUM7QUFDOUQsWUFBTSxNQUFNLEtBQUs7QUFDakIsV0FBSyxRQUFRLENBQUM7QUFDZCxXQUFLLFFBQVEsQ0FBQztBQUNkLFdBQUssWUFBWSxDQUFDO0FBQ2xCLFdBQUssWUFBWSxJQUFJLE9BQU8sSUFBSSxNQUFNLENBQUM7QUFFdkMsVUFBSSxJQUFJLE9BQU8sS0FBSyxLQUFLLFVBQVUsVUFBVSxHQUFHO0FBQzlDLGFBQUssVUFBVSxDQUFDLElBQUk7QUFDcEIsYUFBSyxVQUFVLENBQUMsSUFBSTtBQUFBLE1BQ3RCO0FBQ0EsV0FBSyxpQkFBaUI7QUFDdEIsV0FBSyxrQkFBa0I7QUFDdkIsV0FBSyxlQUFlO0FBQ3BCLFdBQUssV0FBVztBQUNoQixXQUFLLGtCQUFrQjtBQUN2QixXQUFLLFlBQVk7QUFDakIsV0FBSyx1QkFBdUI7QUFDNUIsV0FBSyxrQkFBa0IsQ0FBQztBQUN4QixXQUFLLFNBQVMsQ0FBQztBQUNmLFdBQUssU0FBUyxDQUFDO0FBQ2YsV0FBSyxVQUFVLFVBQVUsSUFBSSxRQUFRO0FBQ3JDLFdBQUssZUFBZSxVQUFVLElBQUksUUFBUTtBQUMxQyxXQUFLLGNBQWMsVUFBVSxJQUFJLFFBQVE7QUFDekMsV0FBSyxTQUFTO0FBRWQsV0FBSyxhQUFhO0FBQ2xCLFdBQUssZUFBZTtBQUNwQixXQUFLLHdCQUF3QjtBQUFBLElBQy9CO0FBQUEsSUFFUSxXQUFpQjtBQUN2QixXQUFLLFVBQVUsS0FBSztBQUFBLFFBQ2xCLE9BQU8sS0FBSyxNQUFNLElBQUksQ0FBQyxPQUFPLEVBQUUsR0FBRyxFQUFFLEVBQUU7QUFBQSxRQUN2QyxPQUFPLEtBQUssTUFBTSxJQUFJLENBQUMsT0FBTztBQUFBLFVBQzVCLElBQUksRUFBRTtBQUFBLFVBQ04sTUFBTSxFQUFFLEdBQUcsRUFBRSxLQUFLO0FBQUEsVUFDbEIsSUFBSSxFQUFFLEdBQUcsRUFBRSxHQUFHO0FBQUEsUUFDaEIsRUFBRTtBQUFBLE1BQ0osQ0FBQztBQUNELFVBQUksS0FBSyxVQUFVLFNBQVMsR0FBSSxNQUFLLFVBQVUsTUFBTTtBQUFBLElBQ3ZEO0FBQUEsSUFFUSxPQUFhO0FBQ25CLFVBQUksS0FBSyxhQUFhLEtBQUssVUFBVSxXQUFXLEVBQUc7QUFDbkQsWUFBTSxPQUFPLEtBQUssVUFBVSxJQUFJO0FBQ2hDLFdBQUssUUFBUSxLQUFLO0FBQ2xCLFdBQUssUUFBUSxLQUFLO0FBQ2xCLFdBQUssaUJBQWlCO0FBQ3RCLFdBQUssa0JBQWtCO0FBQ3ZCLFdBQUssbUJBQW1CO0FBQ3hCLFdBQUssTUFBTSxlQUFlO0FBQzFCLFdBQUssd0JBQXdCO0FBQUEsSUFDL0I7QUFBQSxJQUVRLGFBQW1CO0FBQ3pCLFVBQUksS0FBSyxVQUFXO0FBQ3BCLFVBQUksS0FBSyxNQUFNLFdBQVcsS0FBSyxLQUFLLE1BQU0sV0FBVyxFQUFHO0FBQ3hELFdBQUssU0FBUztBQUNkLFdBQUssUUFBUSxDQUFDO0FBQ2QsV0FBSyxRQUFRLENBQUM7QUFDZCxXQUFLLGlCQUFpQjtBQUN0QixXQUFLLGtCQUFrQjtBQUN2QixXQUFLLG1CQUFtQjtBQUN4QixXQUFLLE1BQU0sZUFBZTtBQUMxQixXQUFLLHdCQUF3QjtBQUFBLElBQy9CO0FBQUEsSUFFUSxxQkFBMkI7QUFDakMsV0FBSyxZQUFZO0FBQ2pCLFdBQUssdUJBQXVCO0FBQzVCLFdBQUssa0JBQWtCLENBQUM7QUFDeEIsV0FBSyxZQUFZLFdBQVc7QUFDNUIsV0FBSyxZQUFZLGNBQWM7QUFBQSxJQUNqQztBQUFBLElBRVEsaUJBQXVCO0FBQzdCLFlBQU0sTUFBTSxLQUFLO0FBQ2pCLFdBQUssV0FBVyxZQUFZO0FBRzVCLFlBQU0sWUFBWSxLQUFLLGVBQWUsVUFBVSxRQUFRLDJCQUEyQjtBQUNuRixXQUFLLFdBQVcsWUFBWSxTQUFTO0FBR3JDLGlCQUFXLE1BQU0sSUFBSSxjQUFjO0FBQ2pDLGNBQU0sTUFBTSxLQUFLLGVBQWUsRUFBRTtBQUNsQyxhQUFLLFdBQVcsWUFBWSxHQUFHO0FBQUEsTUFDakM7QUFHQSxZQUFNLE1BQU0sU0FBUyxjQUFjLEtBQUs7QUFDeEMsVUFBSSxZQUFZO0FBQ2hCLFdBQUssV0FBVyxZQUFZLEdBQUc7QUFHL0IsWUFBTSxXQUFXLEtBQUssZUFBZSxTQUFTLFNBQVMsOEJBQThCO0FBQ3JGLFdBQUssV0FBVyxZQUFZLFFBQVE7QUFHcEMsWUFBTSxVQUFVLFNBQVMsY0FBYyxRQUFRO0FBQy9DLGNBQVEsWUFBWTtBQUNwQixjQUFRLGNBQWM7QUFDdEIsY0FBUSxRQUFRO0FBQ2hCLGNBQVEsaUJBQWlCLFNBQVMsTUFBTSxLQUFLLEtBQUssQ0FBQztBQUNuRCxXQUFLLFdBQVcsWUFBWSxPQUFPO0FBRW5DLFlBQU0sV0FBVyxTQUFTLGNBQWMsUUFBUTtBQUNoRCxlQUFTLFlBQVk7QUFDckIsZUFBUyxjQUFjO0FBQ3ZCLGVBQVMsUUFBUTtBQUNqQixlQUFTLGlCQUFpQixTQUFTLE1BQU0sS0FBSyxXQUFXLENBQUM7QUFDMUQsV0FBSyxXQUFXLFlBQVksUUFBUTtBQUVwQyxXQUFLLHVCQUF1QjtBQUFBLElBQzlCO0FBQUEsSUFFUSxlQUFlLE1BQWdCLE9BQWUsT0FBa0M7QUFDdEYsWUFBTSxNQUFNLFNBQVMsY0FBYyxRQUFRO0FBQzNDLFVBQUksWUFBWTtBQUNoQixVQUFJLFFBQVEsT0FBTztBQUNuQixVQUFJLFFBQVE7QUFDWixVQUFJLFlBQVksNEJBQTRCLEtBQUs7QUFDakQsVUFBSSxpQkFBaUIsU0FBUyxNQUFNO0FBQ2xDLGFBQUssTUFBTSxrQkFBa0I7QUFDN0IsYUFBSyxNQUFNLE9BQU87QUFDbEIsYUFBSyxXQUFXO0FBQ2hCLGFBQUssa0JBQWtCO0FBQ3ZCLGFBQUssdUJBQXVCO0FBQUEsTUFDOUIsQ0FBQztBQUNELGFBQU87QUFBQSxJQUNUO0FBQUEsSUFFUSxlQUFlLE1BQW1DO0FBQ3hELFlBQU0sTUFBTSxTQUFTLGNBQWMsUUFBUTtBQUMzQyxVQUFJLFlBQVk7QUFDaEIsVUFBSSxRQUFRLE9BQU87QUFDbkIsVUFBSSxRQUFRLFNBQVMsSUFBSTtBQUN6QixVQUFJLFlBQVksZ0NBQWdDLEtBQUssWUFBWSxJQUFJLENBQUMsbUNBQW1DLElBQUk7QUFHN0csVUFBSSxpQkFBaUIsZUFBZSxDQUFDLE1BQU07QUFDekMsWUFBSSxLQUFLLFdBQVcsYUFBYSxLQUFLLFVBQVc7QUFDakQsYUFBSyxNQUFNLGtCQUFrQjtBQUM3QixhQUFLLFdBQVc7QUFDaEIsYUFBSyxrQkFBa0I7QUFDdkIsYUFBSyx1QkFBdUI7QUFDNUIsY0FBTSxLQUFLLEtBQUssZUFBZSxFQUFFLFNBQVMsRUFBRSxPQUFPO0FBQ25ELGFBQUssZUFBZTtBQUFBLFVBQ2xCLFFBQVE7QUFBQSxVQUNSO0FBQUEsVUFDQSxHQUFHLEdBQUc7QUFBQSxVQUNOLEdBQUcsR0FBRztBQUFBLFVBQ04sVUFBVSxLQUFLLFNBQVMsWUFBWSxJQUFJLEtBQUssWUFBWTtBQUFBLFVBQ3pELFNBQVM7QUFBQSxRQUNYO0FBQ0EsYUFBSyxlQUFlLEVBQUU7QUFBQSxNQUN4QixDQUFDO0FBRUQsYUFBTztBQUFBLElBQ1Q7QUFBQSxJQUVRLFlBQVksTUFBd0I7QUFDMUMsY0FBUSxNQUFNO0FBQUEsUUFDWixLQUFLO0FBQ0gsaUJBQU87QUFBQSxRQUNULEtBQUs7QUFDSCxpQkFBTztBQUFBLFFBQ1QsS0FBSztBQUNILGlCQUFPO0FBQUEsUUFDVCxLQUFLO0FBQ0gsaUJBQU87QUFBQSxRQUNULEtBQUs7QUFDSCxpQkFBTztBQUFBLE1BQ1g7QUFBQSxJQUNGO0FBQUEsSUFFUSx5QkFBK0I7QUFDckMsWUFBTSxPQUFPLEtBQUssV0FBVyxpQkFBb0Msc0JBQXNCO0FBQ3ZGLFdBQUssUUFBUSxDQUFDLE1BQU07QUFDbEIsVUFBRSxVQUFVLE9BQU8sVUFBVSxFQUFFLFFBQVEsU0FBUyxLQUFLLFFBQVE7QUFBQSxNQUMvRCxDQUFDO0FBQUEsSUFDSDtBQUFBLElBRVEsYUFBbUI7QUFFekIsWUFBTSxXQUFXLFNBQVMsZUFBZSxXQUFXO0FBQ3BELGdCQUFVLGlCQUFpQixTQUFTLE1BQU0sS0FBSyxVQUFVLENBQUM7QUFDMUQsV0FBSyxlQUFlLGlCQUFpQixTQUFTLENBQUMsTUFBTTtBQUNuRCxZQUFJLEVBQUUsV0FBVyxLQUFLLGVBQWdCLE1BQUssVUFBVTtBQUFBLE1BQ3ZELENBQUM7QUFHRCxXQUFLLFVBQVUsaUJBQWlCLFNBQVMsTUFBTTtBQUM3QyxhQUFLLE1BQU0sV0FBVztBQUN0QixhQUFLLGFBQWE7QUFBQSxNQUNwQixDQUFDO0FBRUQsZUFBUyxlQUFlLFlBQVksR0FBRyxpQkFBaUIsU0FBUyxNQUFNO0FBQ3JFLGFBQUssTUFBTSxrQkFBa0I7QUFDN0IsYUFBSyxNQUFNLE9BQU87QUFDbEIsYUFBSyxnQkFBZ0I7QUFBQSxNQUN2QixDQUFDO0FBRUQsZUFBUyxlQUFlLFVBQVUsR0FBRyxpQkFBaUIsU0FBUyxNQUFNO0FBQ25FLGFBQUssTUFBTSxrQkFBa0I7QUFDN0IsYUFBSyxNQUFNLE9BQU87QUFDbEIsYUFBSyxVQUFVLGNBQWMsU0FBUyxLQUFLLGFBQWEsSUFBSTtBQUM1RCxhQUFLLFVBQVUsVUFBVSxPQUFPLFFBQVE7QUFBQSxNQUMxQyxDQUFDO0FBRUQsV0FBSyxZQUFZLGlCQUFpQixTQUFTLE1BQU07QUFDL0MsYUFBSyxNQUFNLGtCQUFrQjtBQUM3QixhQUFLLGtCQUFrQjtBQUFBLE1BQ3pCLENBQUM7QUFFRCxXQUFLLGlCQUFpQixpQkFBaUIsU0FBUyxNQUFNO0FBQ3BELGFBQUssTUFBTSxPQUFPO0FBQ2xCLGFBQUssYUFBYSxVQUFVLE9BQU8sYUFBYTtBQUFBLE1BQ2xELENBQUM7QUFHRCxlQUFTLGVBQWUsZ0JBQWdCLEdBQUcsaUJBQWlCLFNBQVMsTUFBTTtBQUN6RSxhQUFLLE1BQU0sT0FBTztBQUNsQixZQUFJLEtBQUssV0FBVyxJQUFJLE9BQU8sUUFBUTtBQUNyQyxlQUFLLFVBQVUsS0FBSyxXQUFXLENBQUM7QUFBQSxRQUNsQyxPQUFPO0FBQ0wsZUFBSyxnQkFBZ0I7QUFBQSxRQUN2QjtBQUFBLE1BQ0YsQ0FBQztBQUNELGVBQVMsZUFBZSxrQkFBa0IsR0FBRyxpQkFBaUIsU0FBUyxNQUFNO0FBQzNFLGFBQUssTUFBTSxPQUFPO0FBQ2xCLGFBQUssVUFBVSxLQUFLLFFBQVE7QUFBQSxNQUM5QixDQUFDO0FBR0QsZUFBUyxlQUFlLGtCQUFrQixHQUFHLGlCQUFpQixTQUFTLE1BQU07QUFDM0UsYUFBSyxNQUFNLE9BQU87QUFDbEIsYUFBSyxjQUFjLFVBQVUsSUFBSSxRQUFRO0FBQUEsTUFDM0MsQ0FBQztBQUdELFdBQUssT0FBTyxpQkFBaUIsZUFBZSxDQUFDLE1BQU0sS0FBSyxvQkFBb0IsQ0FBQyxDQUFDO0FBQzlFLGFBQU8saUJBQWlCLGVBQWUsQ0FBQyxNQUFNLEtBQUssb0JBQW9CLENBQUMsQ0FBQztBQUN6RSxhQUFPLGlCQUFpQixhQUFhLENBQUMsTUFBTSxLQUFLLGtCQUFrQixDQUFDLENBQUM7QUFDckUsV0FBSyxPQUFPLGlCQUFpQixlQUFlLENBQUMsTUFBTTtBQUNqRCxVQUFFLGVBQWU7QUFDakIsYUFBSyxtQkFBbUIsQ0FBQztBQUFBLE1BQzNCLENBQUM7QUFHRCxhQUFPLGlCQUFpQixXQUFXLENBQUMsTUFBTTtBQUN4QyxZQUFJLEtBQUssV0FBVyxZQUFZLEVBQUUsUUFBUSxXQUFXLEVBQUUsUUFBUSxNQUFNO0FBQ25FLFlBQUUsZUFBZTtBQUNqQixlQUFLLFVBQVU7QUFDZjtBQUFBLFFBQ0Y7QUFDQSxZQUFJLEtBQUssV0FBVyxVQUFXO0FBQy9CLGFBQUssRUFBRSxXQUFXLEVBQUUsWUFBWSxFQUFFLElBQUksWUFBWSxNQUFNLEtBQUs7QUFDM0QsWUFBRSxlQUFlO0FBQ2pCLGVBQUssS0FBSztBQUFBLFFBQ1osV0FBVyxFQUFFLFFBQVEsVUFBVTtBQUM3QixlQUFLLGtCQUFrQjtBQUN2QixlQUFLLGVBQWU7QUFDcEIsZUFBSyxXQUFXO0FBQ2hCLGVBQUssdUJBQXVCO0FBQUEsUUFDOUIsWUFBWSxFQUFFLFFBQVEsWUFBWSxFQUFFLFFBQVEsZ0JBQWdCLEtBQUssZ0JBQWdCO0FBQy9FLGVBQUssV0FBVyxLQUFLLGNBQWM7QUFBQSxRQUNyQyxXQUFXLEVBQUUsUUFBUSxXQUFXLENBQUMsS0FBSyxXQUFXO0FBQy9DLGVBQUssa0JBQWtCO0FBQUEsUUFDekI7QUFBQSxNQUNGLENBQUM7QUFFRCxhQUFPLGlCQUFpQixVQUFVLE1BQU0sS0FBSyxhQUFhLENBQUM7QUFBQSxJQUM3RDtBQUFBLElBRVEsZUFBcUI7QUFDM0IsWUFBTSxRQUFRLEtBQUssT0FBTztBQUMxQixVQUFJLENBQUMsTUFBTztBQUNaLFlBQU0sT0FBTyxNQUFNLHNCQUFzQjtBQUN6QyxXQUFLLFNBQVMsT0FBTyxLQUFLLE9BQU8sS0FBSyxRQUFRLEtBQUssWUFBWTtBQUMvRCxXQUFLLHdCQUF3QjtBQUFBLElBQy9CO0FBQUEsSUFFUSxlQUFlLFNBQWlCLFNBQTBCO0FBQ2hFLFlBQU0sT0FBTyxLQUFLLE9BQU8sc0JBQXNCO0FBQy9DLGFBQU87QUFBQSxRQUNMLEdBQUcsVUFBVSxLQUFLO0FBQUEsUUFDbEIsR0FBRyxVQUFVLEtBQUs7QUFBQSxNQUNwQjtBQUFBLElBQ0Y7QUFBQSxJQUVRLGVBQWUsS0FBYSxLQUFhLGVBQThCLE1BQWU7QUFDNUYsYUFBTyxLQUFLLE1BQU07QUFBQSxRQUNoQixDQUFDLE1BQU0sRUFBRSxRQUFRLE9BQU8sRUFBRSxRQUFRLE9BQU8sRUFBRSxPQUFPO0FBQUEsTUFDcEQ7QUFBQSxJQUNGO0FBQUEsSUFFUSxlQUFlLElBQW1CO0FBQ3hDLFVBQUksQ0FBQyxLQUFLLGFBQWM7QUFDeEIsV0FBSyxhQUFhLElBQUksR0FBRztBQUN6QixXQUFLLGFBQWEsSUFBSSxHQUFHO0FBQ3pCLFlBQU0sT0FBTyxLQUFLLFNBQVMsWUFBWSxJQUFJLEtBQUssWUFBWTtBQUM1RCxXQUFLLGFBQWEsV0FBVztBQUM3QixXQUFLLGFBQWEsVUFDaEIsU0FBUyxRQUFRLENBQUMsS0FBSyxlQUFlLEtBQUssS0FBSyxLQUFLLEtBQUssS0FBSyxhQUFhLE1BQU07QUFBQSxJQUN0RjtBQUFBLElBRVEsb0JBQW9CLEdBQXVCO0FBQ2pELFVBQUksRUFBRSxXQUFXLEVBQUc7QUFDcEIsVUFBSSxLQUFLLFdBQVcsYUFBYSxLQUFLLFVBQVc7QUFDakQsV0FBSyxNQUFNLGtCQUFrQjtBQUU3QixZQUFNLEtBQUssS0FBSyxlQUFlLEVBQUUsU0FBUyxFQUFFLE9BQU87QUFDbkQsV0FBSyxhQUFhO0FBQ2xCLFdBQUssaUJBQWlCO0FBR3RCLFlBQU0sTUFBTSxLQUFLLFNBQVMsV0FBVyxJQUFJLEtBQUssY0FBYyxLQUFLLEtBQUs7QUFDdEUsVUFBSSxPQUFPLEtBQUssYUFBYSxTQUFTO0FBQ3BDLFlBQUksS0FBSyxpQkFBaUI7QUFDeEIsZUFBSyxtQkFBbUIsS0FBSyxpQkFBaUIsS0FBSyxFQUFFO0FBQ3JELGVBQUssa0JBQWtCO0FBQ3ZCLGVBQUssaUJBQWlCO0FBQUEsUUFDeEIsT0FBTztBQUNMLGVBQUssa0JBQWtCO0FBQ3ZCLGVBQUssaUJBQWlCO0FBQ3RCLGVBQUssTUFBTSxjQUFjO0FBQUEsUUFDM0I7QUFDQTtBQUFBLE1BQ0Y7QUFHQSxZQUFNLFlBQVksS0FBSyxTQUFTLG1CQUFtQixJQUFJLEtBQUssWUFBWTtBQUN4RSxVQUFJLGFBQWEsR0FBRztBQUNsQixhQUFLLGtCQUFrQjtBQUN2QixhQUFLLFVBQVUsU0FBUyxJQUFJLEtBQUssVUFBVSxTQUFTLElBQUksSUFBSTtBQUM1RCxhQUFLLE1BQU0sV0FBVyxLQUFLLFVBQVUsU0FBUyxNQUFNLENBQUM7QUFDckQsYUFBSyx3QkFBd0I7QUFDN0I7QUFBQSxNQUNGO0FBR0EsVUFBSSxLQUFLLGFBQWEsU0FBUztBQUM3QixjQUFNQSxXQUFVLEtBQUssU0FBUyxZQUFZLElBQUksS0FBSyxLQUFLO0FBQ3hELFlBQUlBLFVBQVM7QUFDWCxlQUFLLFdBQVdBLFNBQVEsRUFBRTtBQUMxQjtBQUFBLFFBQ0Y7QUFDQSxjQUFNLFVBQVUsS0FBSyxTQUFTLFlBQVksSUFBSSxLQUFLLGNBQWMsS0FBSyxPQUFPLEtBQUssS0FBSztBQUN2RixZQUFJLFNBQVM7QUFDWCxlQUFLLFdBQVcsUUFBUSxFQUFFO0FBQzFCO0FBQUEsUUFDRjtBQUNBO0FBQUEsTUFDRjtBQUdBLFlBQU0sVUFBVSxLQUFLLFNBQVMsWUFBWSxJQUFJLEtBQUssS0FBSztBQUN4RCxVQUFJLFNBQVM7QUFDWCxhQUFLLGtCQUFrQjtBQUN2QixhQUFLLGlCQUFpQixRQUFRO0FBQzlCLGFBQUssZUFBZTtBQUFBLFVBQ2xCLFFBQVEsUUFBUTtBQUFBLFVBQ2hCLE1BQU0sUUFBUTtBQUFBLFVBQ2QsR0FBRyxHQUFHO0FBQUEsVUFDTixHQUFHLEdBQUc7QUFBQSxVQUNOLFVBQVUsRUFBRSxLQUFLLFFBQVEsS0FBSyxLQUFLLFFBQVEsSUFBSTtBQUFBLFVBQy9DLFNBQVM7QUFBQSxRQUNYO0FBQ0E7QUFBQSxNQUNGO0FBR0EsVUFBSSxLQUFLLGlCQUFpQjtBQUN4QixhQUFLLGtCQUFrQjtBQUN2QjtBQUFBLE1BQ0Y7QUFFQSxVQUFJLEtBQUssYUFBYSxVQUFVO0FBQzlCLGNBQU0sT0FBTyxLQUFLLFNBQVMsWUFBWSxJQUFJLEtBQUssWUFBWTtBQUM1RCxZQUFJLFFBQVEsQ0FBQyxLQUFLLGVBQWUsS0FBSyxLQUFLLEtBQUssR0FBRyxHQUFHO0FBQ3BELGVBQUssYUFBYSxLQUFLLFVBQVUsS0FBSyxLQUFLLEtBQUssR0FBRztBQUFBLFFBQ3JELFdBQVcsTUFBTTtBQUNmLGVBQUssWUFBWSxHQUFHLEdBQUcsR0FBRyxHQUFHLGlCQUFpQixTQUFTO0FBQ3ZELGVBQUssTUFBTSxVQUFVO0FBQUEsUUFDdkI7QUFDQTtBQUFBLE1BQ0Y7QUFFQSxXQUFLLGlCQUFpQjtBQUFBLElBQ3hCO0FBQUEsSUFFUSxvQkFBb0IsR0FBdUI7QUFDakQsVUFBSSxLQUFLLFdBQVcsVUFBVztBQUMvQixZQUFNLEtBQUssS0FBSyxlQUFlLEVBQUUsU0FBUyxFQUFFLE9BQU87QUFDbkQsV0FBSyxhQUFhO0FBRWxCLFVBQUksS0FBSyxjQUFjO0FBQ3JCLGFBQUssZUFBZSxFQUFFO0FBQ3RCO0FBQUEsTUFDRjtBQUVBLFdBQUssYUFBYSxLQUFLLFNBQVMsV0FBVyxJQUFJLEtBQUssY0FBYyxLQUFLLEtBQUs7QUFDNUUsV0FBSyxnQkFBZ0IsS0FBSyxhQUN0QixPQUNDLEtBQUssU0FBUyxZQUFZLElBQUksS0FBSyxLQUFLLEdBQUcsTUFBTTtBQUN0RCxXQUFLLGdCQUNILEtBQUssY0FBYyxLQUFLLGdCQUNwQixPQUNDLEtBQUssU0FBUyxZQUFZLElBQUksS0FBSyxjQUFjLEtBQUssT0FBTyxLQUFLLEtBQUssR0FBRyxNQUFNO0FBQ3ZGLFdBQUssY0FBYyxLQUFLLFNBQVMsWUFBWSxJQUFJLEtBQUssWUFBWTtBQUFBLElBQ3BFO0FBQUEsSUFFUSxrQkFBa0IsR0FBdUI7QUFDL0MsVUFBSSxLQUFLLFdBQVcsVUFBVztBQUMvQixZQUFNLEtBQUssS0FBSyxlQUFlLEVBQUUsU0FBUyxFQUFFLE9BQU87QUFHbkQsVUFBSSxLQUFLLGNBQWM7QUFDckIsYUFBSyxlQUFlLEVBQUU7QUFDdEIsY0FBTSxPQUFPLEtBQUs7QUFDbEIsYUFBSyxlQUFlO0FBRXBCLFlBQUksS0FBSyxZQUFZLEtBQUssU0FBUztBQUNqQyxjQUFJLEtBQUssUUFBUTtBQUNmLGtCQUFNLFdBQVcsS0FBSyxNQUFNLEtBQUssQ0FBQyxNQUFNLEVBQUUsT0FBTyxLQUFLLE1BQU07QUFDNUQsZ0JBQUksYUFBYSxTQUFTLFFBQVEsS0FBSyxTQUFTLE9BQU8sU0FBUyxRQUFRLEtBQUssU0FBUyxNQUFNO0FBQzFGLG1CQUFLLFNBQVM7QUFDZCx1QkFBUyxNQUFNLEtBQUssU0FBUztBQUM3Qix1QkFBUyxNQUFNLEtBQUssU0FBUztBQUM3QixtQkFBSyxNQUFNLFNBQVM7QUFDcEIsbUJBQUssd0JBQXdCO0FBQUEsWUFDL0I7QUFBQSxVQUNGLE9BQU87QUFDTCxpQkFBSyxhQUFhLEtBQUssTUFBTSxLQUFLLFNBQVMsS0FBSyxLQUFLLFNBQVMsR0FBRztBQUFBLFVBQ25FO0FBQUEsUUFDRjtBQUNBO0FBQUEsTUFDRjtBQUdBLFVBQUksS0FBSyxtQkFBbUIsS0FBSyxnQkFBZ0I7QUFDL0MsY0FBTSxZQUFZLEtBQUssU0FBUyxXQUFXLElBQUksS0FBSyxjQUFjLEtBQUssS0FBSztBQUM1RSxjQUFNLFlBQVksS0FBSyxpQkFDbkIsS0FBSyxNQUFNLEdBQUcsSUFBSSxLQUFLLGVBQWUsR0FBRyxHQUFHLElBQUksS0FBSyxlQUFlLENBQUMsSUFDckU7QUFDSixZQUFJLGFBQWEsQ0FBQyxVQUFVLFdBQVcsS0FBSyxlQUFlLEdBQUc7QUFDNUQsZUFBSyxtQkFBbUIsS0FBSyxpQkFBaUIsV0FBVyxFQUFFO0FBQzNELGVBQUssa0JBQWtCO0FBQUEsUUFDekIsV0FBVyxZQUFZLE1BQU0sQ0FBQyxXQUFXO0FBRXZDLGVBQUssa0JBQWtCO0FBQUEsUUFDekI7QUFDQSxhQUFLLGlCQUFpQjtBQUFBLE1BQ3hCO0FBQUEsSUFDRjtBQUFBLElBRVEsbUJBQW1CLEdBQXFCO0FBQzlDLFVBQUksS0FBSyxXQUFXLGFBQWEsS0FBSyxVQUFXO0FBQ2pELFlBQU0sS0FBSyxLQUFLLGVBQWUsRUFBRSxTQUFTLEVBQUUsT0FBTztBQUNuRCxVQUFJLEtBQUssaUJBQWlCO0FBQ3hCLGFBQUssa0JBQWtCO0FBQ3ZCO0FBQUEsTUFDRjtBQUNBLFlBQU0sVUFBVSxLQUFLLFNBQVMsWUFBWSxJQUFJLEtBQUssS0FBSztBQUN4RCxVQUFJLFNBQVM7QUFDWCxhQUFLLFdBQVcsUUFBUSxFQUFFO0FBQzFCO0FBQUEsTUFDRjtBQUNBLFlBQU0sVUFBVSxLQUFLLFNBQVMsWUFBWSxJQUFJLEtBQUssY0FBYyxLQUFLLE9BQU8sS0FBSyxLQUFLO0FBQ3ZGLFVBQUksU0FBUztBQUNYLGFBQUssV0FBVyxRQUFRLEVBQUU7QUFBQSxNQUM1QjtBQUFBLElBQ0Y7QUFBQSxJQUVRLGFBQWEsTUFBZ0IsS0FBYSxLQUFtQjtBQUNuRSxXQUFLLFNBQVM7QUFDZCxZQUFNLEtBQUssS0FBSyxLQUFLLFlBQVk7QUFDakMsV0FBSyxNQUFNLEtBQUssRUFBRSxJQUFJLE1BQU0sS0FBSyxJQUFJLENBQUM7QUFDdEMsV0FBSyxpQkFBaUI7QUFDdEIsV0FBSyxtQkFBbUI7QUFDeEIsV0FBSyxNQUFNLFNBQVM7QUFDcEIsV0FBSyx3QkFBd0I7QUFBQSxJQUMvQjtBQUFBLElBRVEsV0FBVyxRQUFzQjtBQUN2QyxXQUFLLFNBQVM7QUFDZCxXQUFLLFFBQVEsS0FBSyxNQUFNLE9BQU8sQ0FBQyxNQUFNLEVBQUUsT0FBTyxNQUFNO0FBQ3JELFdBQUssUUFBUSxLQUFLLE1BQU07QUFBQSxRQUN0QixDQUFDLE1BQU0sRUFBRSxLQUFLLFdBQVcsVUFBVSxFQUFFLEdBQUcsV0FBVztBQUFBLE1BQ3JEO0FBQ0EsVUFBSSxLQUFLLG1CQUFtQixPQUFRLE1BQUssaUJBQWlCO0FBQzFELFdBQUssbUJBQW1CO0FBQ3hCLFdBQUssTUFBTSxlQUFlO0FBQzFCLFdBQUssd0JBQXdCO0FBQUEsSUFDL0I7QUFBQSxJQUVRLFdBQVcsUUFBc0I7QUFDdkMsV0FBSyxTQUFTO0FBQ2QsV0FBSyxRQUFRLEtBQUssTUFBTSxPQUFPLENBQUMsTUFBTSxFQUFFLE9BQU8sTUFBTTtBQUNyRCxXQUFLLG1CQUFtQjtBQUN4QixXQUFLLE1BQU0sZUFBZTtBQUMxQixXQUFLLHdCQUF3QjtBQUFBLElBQy9CO0FBQUEsSUFFUSxtQkFBbUIsR0FBVyxHQUFXLFlBQTJCO0FBQzFFLFlBQU0sTUFBTSx1QkFBdUIsR0FBRyxHQUFHLEtBQUssS0FBSztBQUNuRCxVQUFJLENBQUMsSUFBSSxNQUFNLENBQUMsSUFBSSxrQkFBa0IsQ0FBQyxJQUFJLGNBQWM7QUFDdkQsY0FBTSxNQUFNLEtBQUssU0FBUyxlQUFlLEdBQUcsS0FBSyxjQUFjLEtBQUssS0FBSyxLQUFLO0FBQzlFLGFBQUssWUFBWSxJQUFJLEdBQUcsSUFBSSxHQUFHLElBQUksV0FBVyxpQkFBaUIsU0FBUztBQUN4RSxhQUFLLE1BQU0sVUFBVTtBQUNyQixrQkFBVSxVQUFVLEVBQUU7QUFDdEI7QUFBQSxNQUNGO0FBRUEsV0FBSyxTQUFTO0FBRWQsV0FBSyxRQUFRLEtBQUssTUFBTSxPQUFPLENBQUMsTUFBTSxDQUFDLFVBQVUsRUFBRSxJQUFJLElBQUksWUFBYSxDQUFDO0FBQ3pFLFdBQUssTUFBTSxLQUFLO0FBQUEsUUFDZCxJQUFJLEtBQUssS0FBSyxZQUFZO0FBQUEsUUFDMUIsTUFBTSxJQUFJO0FBQUEsUUFDVixJQUFJLElBQUk7QUFBQSxNQUNWLENBQUM7QUFDRCxXQUFLLG1CQUFtQjtBQUN4QixXQUFLLE1BQU0sZ0JBQWdCO0FBQzNCLFdBQUssd0JBQXdCO0FBQUEsSUFDL0I7QUFBQSxJQUVRLFlBQVksR0FBVyxHQUFXLFNBQWlCLE9BQXFCO0FBQzlFLGVBQVMsSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLO0FBQzNCLGNBQU0sUUFBUyxLQUFLLEtBQUssSUFBSSxJQUFLLE1BQU0sS0FBSyxPQUFPLElBQUksT0FBTztBQUMvRCxjQUFNLFFBQVEsS0FBSyxLQUFLLE9BQU8sSUFBSTtBQUNuQyxhQUFLLE9BQU8sS0FBSztBQUFBLFVBQ2Y7QUFBQSxVQUNBO0FBQUEsVUFDQSxJQUFJLEtBQUssSUFBSSxLQUFLLElBQUk7QUFBQSxVQUN0QixJQUFJLEtBQUssSUFBSSxLQUFLLElBQUk7QUFBQSxVQUN0QixNQUFNLE9BQU8sS0FBSyxPQUFPLElBQUk7QUFBQSxVQUM3QixTQUFTO0FBQUEsVUFDVCxNQUFNLE1BQU0sS0FBSyxPQUFPLElBQUk7QUFBQSxVQUM1QixPQUFPLElBQUksTUFBTSxJQUFJLFlBQVk7QUFBQSxRQUNuQyxDQUFDO0FBQUEsTUFDSDtBQUNBLFdBQUssT0FBTyxLQUFLO0FBQUEsUUFDZjtBQUFBLFFBQ0EsR0FBRyxJQUFJO0FBQUEsUUFDUCxNQUFNO0FBQUEsUUFDTjtBQUFBLFFBQ0EsTUFBTTtBQUFBLFFBQ04sU0FBUztBQUFBLE1BQ1gsQ0FBQztBQUFBLElBQ0g7QUFBQSxJQUVBLG9CQUEwQjtBQUN4QixVQUFJLEtBQUssV0FBVyxhQUFhLEtBQUssVUFBVztBQUNqRCxXQUFLLGtCQUFrQjtBQUN2QixXQUFLLGVBQWU7QUFDcEIsV0FBSyxnQkFBZ0IsbUJBQW1CLEtBQUssY0FBYyxLQUFLLE9BQU8sS0FBSyxLQUFLO0FBQ2pGLFdBQUssWUFBWTtBQUNqQixXQUFLLGlCQUFpQjtBQUN0QixXQUFLLGNBQWM7QUFDbkIsV0FBSyx1QkFBdUI7QUFDNUIsV0FBSyxrQkFBa0IsS0FBSyxjQUFjLElBQUksTUFBTSxTQUFTO0FBQzdELFdBQUssWUFBWSxXQUFXO0FBQzVCLFdBQUssWUFBWSxjQUFjO0FBQy9CLFdBQUssb0JBQW9CO0FBQUEsSUFDM0I7QUFBQSxJQUVRLHNCQUE0QjtBQUNsQyxVQUFJLEtBQUssa0JBQWtCLEtBQUssY0FBYyxRQUFRO0FBRXBELGNBQU0sWUFBWSxLQUFLLGNBQWMsTUFBTSxDQUFDLE1BQU0sRUFBRSxNQUFNO0FBQzFELGFBQUssWUFBWTtBQUNqQixhQUFLLHVCQUF1QjtBQUM1QixhQUFLLFlBQVksV0FBVztBQUM1QixhQUFLLFlBQVksY0FBYztBQUMvQixZQUFJLFdBQVc7QUFDYixlQUFLLGdCQUFnQjtBQUFBLFFBQ3ZCLE9BQU87QUFDTCxlQUFLLE1BQU0sZUFBZTtBQUMxQixnQkFBTSxTQUFTLEtBQUssU0FBUyxVQUFVO0FBQ3ZDLGVBQUssT0FBTyxLQUFLO0FBQUEsWUFDZixHQUFHLE9BQU8sUUFBUTtBQUFBLFlBQ2xCLEdBQUcsT0FBTyxRQUFRO0FBQUEsWUFDbEIsTUFBTTtBQUFBLFlBQ04sT0FBTztBQUFBLFlBQ1AsTUFBTTtBQUFBLFlBQ04sU0FBUztBQUFBLFVBQ1gsQ0FBQztBQUFBLFFBQ0g7QUFDQSxhQUFLLHdCQUF3QjtBQUM3QjtBQUFBLE1BQ0Y7QUFFQSxZQUFNLE1BQU0sS0FBSyxjQUFjLEtBQUssY0FBYztBQUNsRCxXQUFLLFlBQVksQ0FBQyxHQUFHLElBQUksTUFBTTtBQUMvQixXQUFLLHVCQUF1QixLQUFLO0FBQ2pDLFdBQUssZ0JBQWdCLEtBQUssY0FBYyxJQUFJLElBQUksU0FBUyxTQUFTO0FBQ2xFLFVBQUksSUFBSSxRQUFRO0FBQ2QsYUFBSyxNQUFNLGVBQWUsS0FBSyxjQUFjO0FBQUEsTUFDL0MsT0FBTztBQUNMLGFBQUssTUFBTSxlQUFlO0FBQUEsTUFDNUI7QUFDQSxXQUFLLHdCQUF3QjtBQUM3QixXQUFLO0FBQ0wsV0FBSyxjQUFjO0FBQUEsSUFDckI7QUFBQSxJQUVRLGtCQUF3QjtBQUM5QixXQUFLLE1BQU0sUUFBUTtBQUNuQixZQUFNLE1BQU0sS0FBSztBQUNqQixZQUFNLFlBQVksS0FBSyxTQUFTLHNCQUFzQixLQUFLLEtBQUssT0FBTyxLQUFLLEtBQUs7QUFDakYsWUFBTSxVQUFVLEtBQUssTUFBTSxLQUFLLGtCQUFrQixFQUFFLElBQUk7QUFHeEQsVUFBSSxRQUFRO0FBQ1osVUFBSSxXQUFXLElBQUksV0FBWTtBQUMvQixVQUFJLGFBQWEsSUFBSSxhQUFjO0FBRW5DLFlBQU0sWUFBWSxLQUFLLElBQUksR0FBRyxLQUFLLE9BQU8sSUFBSSxhQUFhLFdBQVcsRUFBRSxDQUFDO0FBQ3pFLFlBQU0sWUFBWSxLQUFLLElBQUksR0FBRyxLQUFLLE9BQU8sSUFBSSxlQUFlLGFBQWEsRUFBRSxDQUFDO0FBQzdFLFlBQU0sY0FBYyxNQUFNLFlBQVksWUFBWSxRQUFRO0FBRTFELFlBQU0sT0FBTyxLQUFLLFNBQVMsT0FBTyxJQUFJLEVBQUU7QUFDeEMsWUFBTSxZQUFZLE1BQU0sYUFBYTtBQUNyQyxVQUFJLENBQUMsTUFBTSxXQUFXO0FBQ3BCLGFBQUssU0FBUyxjQUFjO0FBQUEsTUFDOUIsV0FBVyxRQUFRLFdBQVc7QUFDNUIsYUFBSyxTQUFTLGVBQWUsUUFBUSxhQUFhO0FBQUEsTUFDcEQ7QUFDQSxXQUFLLFNBQVMsZ0JBQWdCLEtBQUs7QUFBQSxRQUNqQyxLQUFLLFNBQVM7QUFBQSxRQUNkLEtBQUssSUFBSSxPQUFPLFFBQVEsSUFBSSxLQUFLLENBQUM7QUFBQSxNQUNwQztBQUNBLFdBQUssU0FBUyxPQUFPLElBQUksRUFBRSxJQUFJO0FBQUEsUUFDN0IsV0FBVztBQUFBLFFBQ1gsV0FBVyxLQUFLLElBQUksV0FBVyxLQUFLO0FBQUEsUUFDcEMsYUFBYSxNQUFNLGVBQWUsT0FBTyxLQUFLLElBQUksS0FBSyxhQUFhLE9BQU8sSUFBSTtBQUFBLFFBQy9FLGVBQ0UsTUFBTSxpQkFBaUIsT0FBTyxLQUFLLElBQUksS0FBSyxlQUFlLFNBQVMsSUFBSTtBQUFBLE1BQzVFO0FBQ0EsV0FBSyxZQUFZO0FBQ2pCLFdBQUssUUFBUSxjQUFjLE9BQU8sS0FBSyxTQUFTLFVBQVU7QUFHMUQsWUFBTSxVQUFVLFNBQVMsZUFBZSxXQUFXO0FBQ25ELFlBQU0sVUFBVSxTQUFTLGVBQWUsV0FBVztBQUNuRCxZQUFNLFNBQVMsU0FBUyxlQUFlLFVBQVU7QUFDakQsWUFBTSxTQUFTLFNBQVMsZUFBZSxVQUFVO0FBQ2pELFlBQU0sVUFBVSxTQUFTLGVBQWUsV0FBVztBQUNuRCxZQUFNLFNBQVMsU0FBUyxlQUFlLGdCQUFnQjtBQUV2RCxVQUFJLFFBQVMsU0FBUSxjQUFjLHFCQUFxQixJQUFJLE1BQU0sWUFBWSxDQUFDO0FBQy9FLFVBQUksUUFBUyxTQUFRLGNBQWMsU0FBSSxPQUFPLEtBQUssSUFBSSxTQUFJLE9BQU8sSUFBSSxLQUFLO0FBQzNFLFVBQUksUUFBUTtBQUNWLGVBQU8sY0FBYyxHQUFHLFFBQVEsUUFBUSxDQUFDLENBQUMsVUFBVSxJQUFJLFVBQVU7QUFBQSxNQUNwRTtBQUNBLFVBQUksUUFBUTtBQUNWLGVBQU8sY0FBYyxHQUFHLFVBQVUsUUFBUSxDQUFDLENBQUMsVUFBVSxJQUFJLFlBQVk7QUFBQSxNQUN4RTtBQUNBLFVBQUksUUFBUyxTQUFRLGNBQWMsSUFBSSxXQUFXO0FBQ2xELFVBQUksUUFBUTtBQUNWLGVBQU8sY0FDTCxLQUFLLFdBQVcsSUFBSSxPQUFPLFNBQVMsd0JBQW1CO0FBQUEsTUFDM0Q7QUFFQSxXQUFLLGVBQWUsVUFBVSxPQUFPLFFBQVE7QUFBQSxJQUMvQztBQUFBLElBRVEsa0JBQXdCO0FBQzlCLFdBQUssYUFBYSxZQUFZO0FBQzlCLGFBQU8sUUFBUSxDQUFDLEtBQUssUUFBUTtBQUMzQixjQUFNLE9BQU8sS0FBSyxTQUFTLE9BQU8sSUFBSSxFQUFFO0FBQ3hDLGNBQU0sV0FBVyxJQUFJLE1BQU0sS0FBSyxTQUFTLGlCQUFpQixRQUFRLE1BQU0sU0FBUztBQUNqRixjQUFNLE9BQU8sU0FBUyxjQUFjLFFBQVE7QUFDNUMsYUFBSyxZQUFZLGFBQWEsUUFBUSxLQUFLLFdBQVcsYUFBYSxFQUFFLEdBQUcsTUFBTSxZQUFZLFVBQVUsRUFBRTtBQUN0RyxhQUFLLFdBQVcsQ0FBQztBQUNqQixjQUFNLFFBQVEsTUFBTSxhQUFhO0FBQ2pDLGFBQUssWUFBWTtBQUFBO0FBQUEsa0NBRVcsSUFBSSxFQUFFO0FBQUEsbUNBQ0wsU0FBSSxPQUFPLEtBQUssQ0FBQyxHQUFHLFNBQUksT0FBTyxJQUFJLEtBQUssQ0FBQztBQUFBO0FBQUEsZ0NBRTVDLElBQUksS0FBSztBQUFBLGtDQUNQLElBQUksV0FBVztBQUFBO0FBRTNDLGFBQUssaUJBQWlCLFNBQVMsTUFBTTtBQUNuQyxlQUFLLE1BQU0sT0FBTztBQUNsQixlQUFLLFVBQVUsR0FBRztBQUFBLFFBQ3BCLENBQUM7QUFDRCxhQUFLLGFBQWEsWUFBWSxJQUFJO0FBQUEsTUFDcEMsQ0FBQztBQUNELFdBQUssY0FBYyxVQUFVLE9BQU8sUUFBUTtBQUFBLElBQzlDO0FBQUEsSUFFUSwwQkFBZ0M7QUFDdEMsWUFBTSxNQUFNLEtBQUs7QUFDakIsV0FBSyxhQUFhLGNBQWMsT0FBTyxJQUFJLEVBQUUsSUFBSSxPQUFPLE1BQU07QUFDOUQsV0FBSyxhQUFhLGNBQWMsSUFBSTtBQUNwQyxXQUFLLGNBQWMsY0FBYyxJQUFJO0FBQ3JDLFdBQUssUUFBUSxjQUFjLE9BQU8sS0FBSyxTQUFTLFVBQVU7QUFDMUQsV0FBSyx3QkFBd0I7QUFHN0IsWUFBTSxZQUFZLElBQUksT0FBTyxJQUFJLENBQUMsUUFBUSxPQUFPLElBQUksVUFBVSxPQUFPLEVBQUUsS0FBSyxFQUFFO0FBQy9FLFdBQUssWUFBWSxZQUFZLE9BQU8sU0FBUztBQUc3QyxZQUFNLE9BQU8sbUJBQW1CLEtBQUssS0FBSyxPQUFPLEtBQUssS0FBSztBQUMzRCxZQUFNLFlBQVksS0FBSyxPQUFPLENBQUMsTUFBTSxFQUFFLE1BQU0sRUFBRTtBQUMvQyxXQUFLLGVBQWUsY0FBYyxHQUFHLFNBQVMsSUFBSSxLQUFLLE1BQU07QUFDN0QsV0FBSyxlQUFlLFlBQVksZUFBZSxjQUFjLEtBQUssU0FBUyxhQUFhLEVBQUU7QUFDMUYsV0FBSyxpQkFBaUIsY0FBYyxTQUFTLFNBQVMsSUFBSSxLQUFLLE1BQU07QUFFckUsWUFBTSxnQkFBZ0IsS0FBSyxVQUFVLEtBQUssR0FBRztBQUM3QyxXQUFLLFlBQVksWUFBWSxLQUMxQixJQUFJLENBQUMsS0FBSyxRQUFRO0FBQ2pCLGNBQU0sWUFBWSxJQUFJLE9BQU8sS0FBSyxHQUFHLE1BQU07QUFDM0MsY0FBTSxjQUFjLEtBQUssZ0JBQWdCLEdBQUc7QUFDNUMsWUFBSSxXQUFXLFlBQVksZ0JBQWdCO0FBQzNDLFlBQUksS0FBSyx5QkFBeUIsSUFBSyxhQUFZO0FBQ25ELFlBQUksZ0JBQWdCLE9BQVEsYUFBWTtBQUFBLGlCQUMvQixnQkFBZ0IsT0FBUSxhQUFZO0FBRTdDLGNBQU0sVUFBVSxJQUFJLE9BQ2pCLElBQUksQ0FBQyxNQUFNLGNBQWMsSUFBSSxXQUFXLFFBQVEsS0FBSyxDQUFDLE9BQU8sRUFDN0QsS0FBSyxFQUFFO0FBQ1YsY0FBTSxTQUFTLElBQUksU0FBUyxDQUFDO0FBQzdCLGNBQU0sU0FBUyxJQUFJLE9BQU8sQ0FBQztBQUMzQixjQUFNLFNBQVMsSUFBSSxTQUFTLFdBQU07QUFDbEMsZUFBTyxjQUFjLFFBQVEsbUJBQW1CLEdBQUc7QUFBQSxZQUMvQyxPQUFPO0FBQUEsdUJBQ0ksU0FBUyxXQUFXLFFBQVEsS0FBSyxNQUFNO0FBQUEsdUJBQ3ZDLFNBQVMsV0FBVyxRQUFRLEtBQUssTUFBTTtBQUFBLHVCQUN2QyxJQUFJLFNBQVMsWUFBWSxTQUFTLEtBQUssTUFBTTtBQUFBO0FBQUEsTUFFOUQsQ0FBQyxFQUNBLEtBQUssRUFBRTtBQUdWLFdBQUssWUFBWSxpQkFBc0MsSUFBSSxFQUFFLFFBQVEsQ0FBQyxPQUFPO0FBQzNFLFdBQUcsaUJBQWlCLFNBQVMsTUFBTTtBQUNqQyxjQUFJLEtBQUssYUFBYSxLQUFLLFdBQVcsVUFBVztBQUNqRCxnQkFBTSxPQUFPLE9BQU8sR0FBRyxRQUFRLE1BQU07QUFDckMsY0FBSSxLQUFLLElBQUksR0FBRztBQUNkLGlCQUFLLE1BQU0sa0JBQWtCO0FBQzdCLGlCQUFLLFlBQVksQ0FBQyxHQUFHLEtBQUssSUFBSSxFQUFFLE1BQU07QUFDdEMsaUJBQUssTUFBTSxXQUFXLElBQUk7QUFDMUIsaUJBQUssd0JBQXdCO0FBQUEsVUFDL0I7QUFBQSxRQUNGLENBQUM7QUFBQSxNQUNILENBQUM7QUFBQSxJQUNIO0FBQUEsSUFFUSwwQkFBZ0M7QUFDdEMsWUFBTSxRQUFRLEtBQUssU0FBUztBQUFBLFFBQzFCLEtBQUs7QUFBQSxRQUNMLEtBQUs7QUFBQSxRQUNMLEtBQUs7QUFBQSxNQUNQO0FBQ0EsV0FBSyxVQUFVLGNBQWMsR0FBRyxNQUFNLFFBQVEsQ0FBQyxDQUFDO0FBQUEsSUFDbEQ7QUFBQSxJQUVRLGVBQXFCO0FBQzNCLFlBQU0sUUFBUSxLQUFLLE1BQU0sUUFBUTtBQUNqQyxXQUFLLFVBQVUsY0FBYyxRQUFRLGVBQWU7QUFDcEQsV0FBSyxVQUFVLFVBQVUsT0FBTyxTQUFTLEtBQUs7QUFBQSxJQUNoRDtBQUFBLElBRVEsS0FBSyxJQUFrQjtBQUM3QixVQUFJLEtBQUssT0FBUTtBQUNqQixXQUFLLFdBQVc7QUFFaEIsVUFBSSxLQUFLLFdBQVcsYUFBYSxDQUFDLEtBQUssYUFBYSxLQUFLLGVBQWUsVUFBVSxTQUFTLFFBQVEsR0FBRztBQUNwRyxhQUFLLG1CQUFtQjtBQUN4QixhQUFLLFFBQVEsY0FBYyxHQUFHLEtBQUssZ0JBQWdCLFFBQVEsQ0FBQyxDQUFDO0FBQUEsTUFDL0Q7QUFHQSxVQUFJLEtBQUssV0FBVyxTQUFTO0FBQzNCLGNBQU0sUUFBUSxLQUFLLE1BQU0sS0FBSyxVQUFVLEdBQUcsSUFBSTtBQUMvQyxhQUFLLFlBQVksQ0FBRSxTQUFTLElBQUssR0FBRyxRQUFRLENBQUM7QUFBQSxNQUMvQztBQUdBLFVBQUksS0FBSyxXQUFXO0FBQ2xCLGFBQUssZUFBZTtBQUNwQixZQUFJLEtBQUssZUFBZSxHQUFHO0FBQ3pCLGVBQUssb0JBQW9CO0FBQUEsUUFDM0I7QUFBQSxNQUNGO0FBR0EsZUFBUyxJQUFJLEtBQUssT0FBTyxTQUFTLEdBQUcsS0FBSyxHQUFHLEtBQUs7QUFDaEQsY0FBTSxJQUFJLEtBQUssT0FBTyxDQUFDO0FBQ3ZCLFVBQUUsUUFBUTtBQUNWLFlBQUksRUFBRSxRQUFRLEdBQUc7QUFDZixlQUFLLE9BQU8sT0FBTyxHQUFHLENBQUM7QUFDdkI7QUFBQSxRQUNGO0FBQ0EsVUFBRSxLQUFLLEVBQUUsS0FBSztBQUNkLFVBQUUsS0FBSyxFQUFFLEtBQUs7QUFDZCxVQUFFLE1BQU0sS0FBSyxJQUFJLE1BQU0sRUFBRTtBQUN6QixVQUFFLE1BQU0sS0FBSyxJQUFJLE1BQU0sRUFBRTtBQUFBLE1BQzNCO0FBR0EsZUFBUyxJQUFJLEtBQUssT0FBTyxTQUFTLEdBQUcsS0FBSyxHQUFHLEtBQUs7QUFDaEQsYUFBSyxPQUFPLENBQUMsRUFBRSxRQUFRO0FBQ3ZCLFlBQUksS0FBSyxPQUFPLENBQUMsRUFBRSxRQUFRLEdBQUc7QUFDNUIsZUFBSyxPQUFPLE9BQU8sR0FBRyxDQUFDO0FBQUEsUUFDekI7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLElBRVEsY0FBb0I7QUFDMUIsWUFBTSxXQUFXO0FBQUEsUUFDZixLQUFLO0FBQUEsUUFDTCxLQUFLO0FBQUEsUUFDTCxLQUFLO0FBQUEsUUFDTCxLQUFLO0FBQUEsTUFDUDtBQUVBLFVBQUksbUJBQW1DO0FBQ3ZDLFVBQ0UsS0FBSyxtQkFDTCxLQUFLLGNBQ0wsQ0FBQyxVQUFVLEtBQUssWUFBWSxLQUFLLGVBQWUsR0FDaEQ7QUFDQSwyQkFBbUI7QUFBQSxVQUNqQixLQUFLO0FBQUEsVUFDTCxLQUFLO0FBQUEsVUFDTCxLQUFLO0FBQUEsUUFDUCxFQUFFO0FBQUEsTUFDSjtBQUVBLFdBQUssU0FBUyxPQUFPO0FBQUEsUUFDbkIsT0FBTyxLQUFLO0FBQUEsUUFDWixPQUFPLEtBQUs7QUFBQSxRQUNaLE9BQU8sS0FBSztBQUFBLFFBQ1osV0FBVyxLQUFLO0FBQUEsUUFDaEI7QUFBQSxRQUNBLFNBQVMsS0FBSztBQUFBLFFBQ2QsVUFBVSxLQUFLO0FBQUEsUUFDZixnQkFBZ0IsS0FBSztBQUFBLFFBQ3JCLGVBQWUsS0FBSztBQUFBLFFBQ3BCLGVBQWUsS0FBSztBQUFBLFFBQ3BCLFlBQVksS0FBSztBQUFBLFFBQ2pCLGFBQWEsS0FBSztBQUFBLFFBQ2xCLGlCQUFpQixLQUFLO0FBQUEsUUFDdEIsWUFBWSxLQUFLO0FBQUEsUUFDakI7QUFBQSxRQUNBLGNBQWMsS0FBSztBQUFBLFFBQ25CLFFBQVEsS0FBSztBQUFBLFFBQ2IsUUFBUSxLQUFLO0FBQUEsUUFDYixxQkFBcUIsS0FBSyxZQUFZLElBQUk7QUFBQSxRQUMxQyxXQUFXLEtBQUs7QUFBQSxRQUNoQixlQUFlLEtBQUssV0FBVztBQUFBLE1BQ2pDLENBQUM7QUFBQSxJQUNIO0FBQUEsSUFFUSxPQUFPLENBQUMsVUFBd0I7QUFDdEMsWUFBTSxLQUFLLEtBQUssSUFBSSxNQUFNLEtBQUssSUFBSSxJQUFJLFFBQVEsS0FBSyxlQUFlLEdBQUksQ0FBQztBQUN4RSxXQUFLLGNBQWM7QUFDbkIsV0FBSyxLQUFLLEVBQUU7QUFDWixXQUFLLFlBQVk7QUFDakIsV0FBSyxRQUFRLHNCQUFzQixLQUFLLElBQUk7QUFBQSxJQUM5QztBQUFBLElBRVEsdUJBQTZCO0FBQ25DLFlBQU0sT0FBTztBQUNiLFlBQU0sU0FBcUI7QUFBQSxRQUN6QixJQUFJLFFBQVE7QUFDVixnQkFBTSxPQUFPLG1CQUFtQixLQUFLLGNBQWMsS0FBSyxPQUFPLEtBQUssS0FBSztBQUN6RSxpQkFBTztBQUFBLFlBQ0wsUUFBUSxLQUFLO0FBQUEsWUFDYixPQUFPLEtBQUssU0FBUztBQUFBLFlBQ3JCLE9BQU87QUFBQSxZQUNQLE9BQU8sS0FBSyxhQUFhO0FBQUEsWUFDekIsWUFBWSxLQUFLLGFBQWE7QUFBQSxZQUM5QixXQUFXLEtBQUssTUFBTTtBQUFBLFlBQ3RCLFdBQVcsS0FBSyxNQUFNO0FBQUEsWUFDdEIsWUFBWSxLQUFLLFNBQVM7QUFBQSxjQUN4QixLQUFLO0FBQUEsY0FDTCxLQUFLO0FBQUEsY0FDTCxLQUFLO0FBQUEsWUFDUDtBQUFBLFlBQ0EsWUFBWSxLQUFLLE1BQU0sS0FBSyxrQkFBa0IsRUFBRSxJQUFJO0FBQUEsWUFDcEQsV0FBVyxLQUFLO0FBQUEsWUFDaEIsYUFBYSxLQUFLLE9BQU8sQ0FBQyxNQUFNLEVBQUUsTUFBTSxFQUFFO0FBQUEsWUFDMUMsV0FBVyxLQUFLO0FBQUEsWUFDaEIsT0FBTyxLQUFLLE1BQU0sUUFBUTtBQUFBLFlBQzFCLFFBQVEsRUFBRSxHQUFHLEdBQUcsR0FBRyxFQUFFO0FBQUEsVUFDdkI7QUFBQSxRQUNGO0FBQUEsUUFDQSxJQUFJLFNBQWlCO0FBQ25CLGdCQUFNLFFBQVEsS0FBSyxJQUFJLEdBQUcsS0FBSyxLQUFLLFdBQVcsSUFBSSxHQUFHLENBQUM7QUFDdkQsZ0JBQU0sS0FBSyxVQUFVO0FBQ3JCLG1CQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sS0FBSztBQUM5QixpQkFBSyxLQUFLLEVBQUU7QUFBQSxVQUNkO0FBQ0EsZUFBSyxZQUFZO0FBQUEsUUFDbkI7QUFBQSxRQUNBLFFBQVE7QUFDTixlQUFLLFNBQVM7QUFBQSxRQUNoQjtBQUFBLFFBQ0EsU0FBUztBQUNQLGVBQUssU0FBUztBQUFBLFFBQ2hCO0FBQUEsUUFDQSxVQUFVLEtBQWE7QUFDckIsZUFBSyxVQUFVLEdBQUc7QUFBQSxRQUNwQjtBQUFBLFFBQ0EsU0FBUztBQUNQLGVBQUssa0JBQWtCO0FBQUEsUUFDekI7QUFBQSxRQUNBLFlBQVk7QUFDVixlQUFLLFVBQVU7QUFBQSxRQUNqQjtBQUFBLE1BQ0Y7QUFDQSxhQUFPLE9BQU87QUFBQSxJQUNoQjtBQUFBLElBRUEsVUFBZ0I7QUFDZCwyQkFBcUIsS0FBSyxLQUFLO0FBQy9CLFdBQUssc0JBQXNCO0FBQzNCLFdBQUssTUFBTSxRQUFRO0FBQUEsSUFDckI7QUFBQSxFQUNGOzs7QUMvb0NBLGlCQUFlLFlBQTJCO0FBQ3hDLFFBQUksU0FBUyxTQUFTLFNBQVMsTUFBTSxPQUFPO0FBQzFDLFVBQUk7QUFDRixjQUFNLFNBQVMsTUFBTTtBQUFBLE1BQ3ZCLFFBQVE7QUFBQSxNQUVSO0FBQUEsSUFDRjtBQUVBLFVBQU0sU0FBUyxTQUFTLGVBQWUsY0FBYztBQUNyRCxRQUFJLENBQUMsUUFBUTtBQUNYLFlBQU0sSUFBSSxNQUFNLCtCQUErQjtBQUFBLElBQ2pEO0FBRUEsVUFBTSxPQUFPLElBQUkscUJBQXFCLE1BQU07QUFDNUMsVUFBTSxLQUFLLEtBQUs7QUFBQSxFQUNsQjtBQUVBLE1BQUksU0FBUyxlQUFlLFdBQVc7QUFDckMsYUFBUyxpQkFBaUIsb0JBQW9CLE1BQU07QUFDbEQsV0FBSyxVQUFVO0FBQUEsSUFDakIsQ0FBQztBQUFBLEVBQ0gsT0FBTztBQUNMLFNBQUssVUFBVTtBQUFBLEVBQ2pCOyIsCiAgIm5hbWVzIjogWyJoaXRHYXRlIl0KfQo=
