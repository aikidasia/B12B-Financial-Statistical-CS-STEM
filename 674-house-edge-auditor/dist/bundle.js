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
  var MELODY_NOTES = [
    72,
    76,
    79,
    84,
    81,
    79,
    76,
    74,
    72,
    74,
    76,
    79,
    76,
    0,
    79,
    0,
    77,
    81,
    84,
    81,
    79,
    76,
    72,
    76,
    74,
    79,
    77,
    74,
    72,
    0,
    67,
    0,
    76,
    79,
    84,
    83,
    81,
    79,
    76,
    72,
    74,
    77,
    81,
    79,
    77,
    74,
    71,
    0,
    72,
    76,
    79,
    84,
    86,
    84,
    79,
    76,
    74,
    79,
    83,
    84,
    84,
    0,
    0,
    0
  ];
  var BASS_NOTES = [
    48,
    60,
    55,
    60,
    48,
    60,
    55,
    60,
    48,
    60,
    55,
    60,
    52,
    60,
    55,
    60,
    53,
    65,
    57,
    65,
    48,
    60,
    55,
    60,
    55,
    67,
    59,
    67,
    48,
    60,
    55,
    60,
    48,
    60,
    52,
    60,
    53,
    65,
    57,
    65,
    50,
    62,
    53,
    65,
    55,
    67,
    59,
    67,
    48,
    60,
    52,
    60,
    53,
    65,
    55,
    67,
    55,
    67,
    59,
    67,
    48,
    60,
    48,
    0
  ];
  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  var CarnivalAudio = class {
    manager;
    calliopeTimer = null;
    stepIndex = 0;
    tempoMultiplier = 1;
    bgmPlaying = false;
    lastTickAt = 0;
    constructor() {
      this.manager = createAudio({
        bgmVolume: 0.26,
        sfxVolume: 0.55,
        muteStorageKey: "house-edge-auditor-muted",
        defaultSfxMinGapMs: 35
      });
    }
    unlock() {
      this.manager.unlock();
      if (!this.bgmPlaying) {
        this.startCalliope();
      }
    }
    isMuted() {
      return this.manager.isMuted();
    }
    toggleMute() {
      this.manager.unlock();
      const muted = this.manager.toggleMute();
      if (!muted && !this.bgmPlaying) {
        this.startCalliope();
      }
      return muted;
    }
    setTempoMultiplier(mult) {
      this.tempoMultiplier = Math.max(0.85, Math.min(2.1, mult));
    }
    startCalliope() {
      if (this.bgmPlaying) return;
      this.bgmPlaying = true;
      this.scheduleNextStep();
    }
    stopCalliope() {
      this.bgmPlaying = false;
      if (this.calliopeTimer !== null) {
        window.clearTimeout(this.calliopeTimer);
        this.calliopeTimer = null;
      }
    }
    scheduleNextStep() {
      if (!this.bgmPlaying) return;
      const baseStepMs = 215;
      const stepMs = Math.max(92, Math.round(baseStepMs / this.tempoMultiplier));
      this.playCalliopeStep(this.stepIndex, stepMs / 1e3);
      this.stepIndex = (this.stepIndex + 1) % MELODY_NOTES.length;
      this.calliopeTimer = window.setTimeout(() => {
        this.scheduleNextStep();
      }, stepMs);
    }
    playCalliopeStep(idx, stepSec) {
      const ctx = this.manager.context;
      const bgmGain = this.manager.bgmGain;
      if (!ctx || !bgmGain || ctx.state !== "running" || this.manager.isMuted()) {
        return;
      }
      const now = ctx.currentTime;
      const melody = MELODY_NOTES[idx];
      const bass = BASS_NOTES[idx];
      if (melody > 0) {
        this.playPipeNote(ctx, bgmGain, midiToFreq(melody), now, stepSec * 0.88, 0.16, true);
      }
      if (bass > 0) {
        const isOom = idx % 2 === 0;
        this.playPipeNote(
          ctx,
          bgmGain,
          midiToFreq(bass),
          now,
          stepSec * (isOom ? 0.72 : 0.45),
          isOom ? 0.14 : 0.08,
          false
        );
      }
    }
    playPipeNote(ctx, dest, freq, startTime, dur, peakGain, isLead) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc1.type = isLead ? "triangle" : "sawtooth";
      osc2.type = isLead ? "sine" : "triangle";
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(isLead ? freq * 2.003 : freq * 1.004, startTime);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(isLead ? 2600 : 850, startTime);
      filter.Q.setValueAtTime(1.2, startTime);
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.setValueAtTime(isLead ? 0.28 : 0.35, startTime);
      env.gain.setValueAtTime(1e-4, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + 0.014);
      env.gain.exponentialRampToValueAtTime(peakGain * 0.65, startTime + dur * 0.65);
      env.gain.exponentialRampToValueAtTime(1e-4, startTime + dur);
      osc1.connect(filter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      filter.connect(env);
      env.connect(dest);
      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + dur + 0.02);
      osc2.stop(startTime + dur + 0.02);
    }
    playClick() {
      const ctx = this.manager.context;
      const sfxGain = this.manager.sfxGain;
      if (!ctx || !sfxGain || this.manager.isMuted()) return;
      if (ctx.state === "suspended") void ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.05);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now);
      osc.stop(now + 0.055);
    }
    playTick(pitchFactor = 1) {
      const perfNow = performance.now();
      if (perfNow - this.lastTickAt < 42) return;
      this.lastTickAt = perfNow;
      const ctx = this.manager.context;
      const sfxGain = this.manager.sfxGain;
      if (!ctx || !sfxGain || this.manager.isMuted()) return;
      if (ctx.state === "suspended") void ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(780 * pitchFactor, now);
      osc.frequency.exponentialRampToValueAtTime(340 * pitchFactor, now + 0.022);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.025);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now);
      osc.stop(now + 0.03);
    }
    playRowExact() {
      const ctx = this.manager.context;
      const sfxGain = this.manager.sfxGain;
      if (!ctx || !sfxGain || this.manager.isMuted()) return;
      if (ctx.state === "suspended") void ctx.resume();
      const now = ctx.currentTime;
      const notes = [880, 1174.66];
      notes.forEach((f, i) => {
        const t = now + i * 0.055;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.18);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    }
    playError() {
      const ctx = this.manager.context;
      const sfxGain = this.manager.sfxGain;
      if (!ctx || !sfxGain || this.manager.isMuted()) return;
      if (ctx.state === "suspended") void ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.linearRampToValueAtTime(145, now + 0.16);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
      osc.connect(gain);
      gain.connect(sfxGain);
      osc.start(now);
      osc.stop(now + 0.2);
    }
    playCelebrate() {
      const ctx = this.manager.context;
      const sfxGain = this.manager.sfxGain;
      if (!ctx || !sfxGain || this.manager.isMuted()) return;
      if (ctx.state === "suspended") void ctx.resume();
      const now = ctx.currentTime;
      const freqs = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      freqs.forEach((f, i) => {
        const t = now + i * 0.075;
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc2.type = "sine";
        osc.frequency.setValueAtTime(f, t);
        osc2.frequency.setValueAtTime(f * 2, t);
        const dur = i === freqs.length - 1 ? 0.55 : 0.22;
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.22, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + dur);
        osc.connect(gain);
        osc2.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc2.start(t);
        osc.stop(t + dur + 0.03);
        osc2.stop(t + dur + 0.03);
      });
    }
    playAlarm() {
      const ctx = this.manager.context;
      const sfxGain = this.manager.sfxGain;
      if (!ctx || !sfxGain || this.manager.isMuted()) return;
      if (ctx.state === "suspended") void ctx.resume();
      const now = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const t = now + i * 0.17;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(i % 2 === 0 ? 587.33 : 440, t);
        osc.frequency.linearRampToValueAtTime(i % 2 === 0 ? 520 : 390, t + 0.13);
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(1100, t);
        filter.Q.setValueAtTime(2.5, t);
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.32, t + 0.015);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.14);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.16);
      }
    }
    playAuditComplete() {
      const ctx = this.manager.context;
      const sfxGain = this.manager.sfxGain;
      if (!ctx || !sfxGain || this.manager.isMuted()) return;
      if (ctx.state === "suspended") void ctx.resume();
      const now = ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((f, idx) => {
        const t = now + idx * 0.04;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, t);
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.75);
        osc.connect(gain);
        gain.connect(sfxGain);
        osc.start(t);
        osc.stop(t + 0.78);
      });
    }
    dispose() {
      this.stopCalliope();
      this.manager.dispose();
    }
  };

  // src/cases.ts
  var AUDIT_CASES = [
    {
      id: "spinner",
      title: "Rigged Prize Spinner",
      subtitle: "Carnival Wheel \u2022 $5.00 / Spin",
      badgeText: "CASE #01",
      iconPath: "assets/sprites/icon_spinner.png",
      costLabel: "Ticket Cost: $5.00",
      ticketCost: 5,
      description: "Barker claims this 4-sector wheel beats the house. Audit its advertised odds\u2014and watch closely through 1,000 spins for mechanical tampering!",
      outcomes: [
        {
          id: "jackpot",
          label: "Jackpot ($20 Prize)",
          shortLabel: "JACKPOT",
          grossPayout: 20,
          netPayoff: 15,
          probability: 0.1,
          color: "#ffb703"
        },
        {
          id: "small",
          label: "Small Prize ($8 Prize)",
          shortLabel: "SMALL",
          grossPayout: 8,
          netPayoff: 3,
          probability: 0.3,
          color: "#06d6a0"
        },
        {
          id: "even",
          label: "Break-Even ($5 Back)",
          shortLabel: "EVEN",
          grossPayout: 5,
          netPayoff: 0,
          probability: 0.2,
          color: "#4cc9f0"
        },
        {
          id: "bust",
          label: "Bust ($0 Prize)",
          shortLabel: "BUST",
          grossPayout: 0,
          netPayoff: -5,
          probability: 0.4,
          color: "#e63946"
        }
      ],
      shiftAtTrial: 500,
      shiftedOutcomes: [
        {
          id: "jackpot",
          label: "Jackpot ($20 Prize)",
          shortLabel: "JACKPOT",
          grossPayout: 20,
          netPayoff: 15,
          probability: 0.04,
          color: "#ffb703"
        },
        {
          id: "small",
          label: "Small Prize ($8 Prize)",
          shortLabel: "SMALL",
          grossPayout: 8,
          netPayoff: 3,
          probability: 0.2,
          color: "#06d6a0"
        },
        {
          id: "even",
          label: "Break-Even ($5 Back)",
          shortLabel: "EVEN",
          grossPayout: 5,
          netPayoff: 0,
          probability: 0.16,
          color: "#4cc9f0"
        },
        {
          id: "bust",
          label: "Bust ($0 Prize)",
          shortLabel: "BUST",
          grossPayout: 0,
          netPayoff: -5,
          probability: 0.6,
          color: "#e63946"
        }
      ],
      shiftAlertTitle: "HIDDEN WEIGHT DETECTED!",
      shiftAlertDetail: "At Trial 500, a magnetic lead weight clamped onto the BUST sector! Probabilities shifted\u2014recalculate the new Expected Value and Verdict to continue."
    },
    {
      id: "raffle",
      title: "Golden Raffle Ticket",
      subtitle: "Midway Drawing \u2022 $10.00 / Ticket",
      badgeText: "CASE #02",
      iconPath: "assets/sprites/icon_raffle.png",
      costLabel: "Ticket Cost: $10.00",
      ticketCost: 10,
      description: "A gleaming $500 Grand Prize draws crowds to the raffle drum. Multiply each net payout by its exact ticket probability to uncover the true house edge.",
      outcomes: [
        {
          id: "grand",
          label: "Grand Prize ($500)",
          shortLabel: "GRAND",
          grossPayout: 500,
          netPayoff: 490,
          probability: 5e-3,
          color: "#ffb703"
        },
        {
          id: "runner",
          label: "Runner-Up ($100)",
          shortLabel: "RUNNER",
          grossPayout: 100,
          netPayoff: 90,
          probability: 0.025,
          color: "#06d6a0"
        },
        {
          id: "consolation",
          label: "Consolation ($20)",
          shortLabel: "CONSOL",
          grossPayout: 20,
          netPayoff: 10,
          probability: 0.17,
          color: "#4cc9f0"
        },
        {
          id: "none",
          label: "No Prize ($0)",
          shortLabel: "NO PRIZE",
          grossPayout: 0,
          netPayoff: -10,
          probability: 0.8,
          color: "#e63946"
        }
      ]
    },
    {
      id: "warranty",
      title: "Extended Warranty Offer",
      subtitle: "Gadget Shield \u2022 $60.00 Premium",
      badgeText: "CASE #03",
      iconPath: "assets/sprites/icon_warranty.png",
      costLabel: "Upfront Premium: $60.00",
      ticketCost: 60,
      description: "Checkout offers a 2-year Extended Warranty for $60 on a $400 gadget. Compute the buyer\u2019s exact long-run Expected Net Value over 1,000 policies.",
      outcomes: [
        {
          id: "major",
          label: "Major Replacement ($400)",
          shortLabel: "MAJOR +$340",
          grossPayout: 400,
          netPayoff: 340,
          probability: 0.05,
          color: "#ffb703"
        },
        {
          id: "minor",
          label: "Minor Repair ($120)",
          shortLabel: "MINOR +$60",
          grossPayout: 120,
          netPayoff: 60,
          probability: 0.15,
          color: "#06d6a0"
        },
        {
          id: "noclaim",
          label: "No Claim ($0 Covered)",
          shortLabel: "NO CLAIM -$60",
          grossPayout: 0,
          netPayoff: -60,
          probability: 0.8,
          color: "#e63946"
        }
      ]
    }
  ];
  function getCaseById(id) {
    return AUDIT_CASES.find((c) => c.id === id) ?? AUDIT_CASES[0];
  }
  function getActiveOutcomes(def, phase) {
    if (phase === 2 && def.shiftedOutcomes) {
      return def.shiftedOutcomes;
    }
    return def.outcomes;
  }
  function computeTrueEv(outcomes) {
    const sum = outcomes.reduce((acc, o) => acc + o.netPayoff * o.probability, 0);
    return Math.round(sum * 1e3) / 1e3;
  }
  function getExpectedVerdict(ev) {
    if (Math.abs(ev) < 5e-3) return "fair";
    return ev > 0 ? "player" : "house";
  }
  function formatMoney(val, showPlus = true) {
    const abs = Math.abs(val).toFixed(2);
    if (Math.abs(val) < 5e-3) return "$0.00";
    if (val < 0) return `-$${abs}`;
    return showPlus ? `+$${abs}` : `$${abs}`;
  }
  function parseNumericInput(raw) {
    const cleaned = raw.trim().replace(/[$,\s]/g, "");
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  function verdictLabel(v) {
    switch (v) {
      case "fair":
        return "Fair Game (EV = 0)";
      case "player":
        return "Player-Favorable (EV > 0)";
      case "house":
        return "House Edge (EV < 0)";
    }
  }

  // src/chart.ts
  var ConvergenceChartRenderer = class {
    canvas;
    ctx;
    width = 460;
    height = 220;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not acquire 2D context for convergence chart");
      this.ctx = ctx;
      this.resize();
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width || 460));
      const h = Math.max(170, Math.floor(rect.height || 220));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = w;
      this.height = h;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    render(def, audit) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const padLeft = 56;
      const padRight = 16;
      const padTop = 26;
      const padBottom = 28;
      const plotW = Math.max(40, w - padLeft - padRight);
      const plotH = Math.max(40, h - padTop - padBottom);
      ctx.fillStyle = "#12182d";
      ctx.fillRect(0, 0, w, h);
      const trueEv1 = computeTrueEv(getActiveOutcomes(def, 1));
      const trueEv2 = def.shiftedOutcomes ? computeTrueEv(def.shiftedOutcomes) : trueEv1;
      let minY = Math.min(0, trueEv1, trueEv2);
      let maxY = Math.max(0, trueEv1, trueEv2);
      const baseSpan = Math.max(2.5, Math.abs(trueEv1) * 1.4, Math.abs(trueEv2) * 1.4);
      minY -= baseSpan * 0.65;
      maxY += baseSpan * 0.65;
      const clampBound = Math.max(baseSpan * 3.5, Math.abs(trueEv1) * 4 + 8);
      for (let i = 0; i < audit.avgHistory.length; i++) {
        const v = Math.max(-clampBound, Math.min(clampBound, audit.avgHistory[i]));
        if (v < minY) minY = v;
        if (v > maxY) maxY = v;
      }
      for (let i = 0; i < audit.phase2AvgHistory.length; i++) {
        const v = Math.max(-clampBound, Math.min(clampBound, audit.phase2AvgHistory[i]));
        if (v < minY) minY = v;
        if (v > maxY) maxY = v;
      }
      const span = Math.max(1, maxY - minY);
      minY -= span * 0.08;
      maxY += span * 0.08;
      const xForTrial = (trial) => padLeft + Math.min(audit.maxTrials, Math.max(0, trial)) / audit.maxTrials * plotW;
      const yForVal = (val) => {
        const clamped = Math.max(minY, Math.min(maxY, val));
        const norm = (clamped - minY) / (maxY - minY);
        return padTop + (1 - norm) * plotH;
      };
      const yTicks = 4;
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let i = 0; i <= yTicks; i++) {
        const t = i / yTicks;
        const val = minY + (1 - t) * (maxY - minY);
        const y = padTop + t * plotH;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();
        ctx.fillStyle = "rgba(253, 247, 234, 0.72)";
        ctx.fillText(formatMoney(val, false), padLeft - 6, y);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let tr = 0; tr <= audit.maxTrials; tr += 250) {
        const x = xForTrial(tr);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + plotH);
        ctx.stroke();
        ctx.fillStyle = "rgba(253, 247, 234, 0.68)";
        ctx.fillText(`${tr}`, x, padTop + plotH + 6);
      }
      const zeroY = yForVal(0);
      ctx.save();
      ctx.strokeStyle = "rgba(253, 247, 234, 0.28)";
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padLeft, zeroY);
      ctx.lineTo(padLeft + plotW, zeroY);
      ctx.stroke();
      ctx.restore();
      const shiftTrial = def.shiftAtTrial;
      if (shiftTrial && audit.weightShifted) {
        const sx = xForTrial(shiftTrial);
        ctx.save();
        ctx.strokeStyle = "#e63946";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, padTop);
        ctx.lineTo(sx, padTop + plotH);
        ctx.stroke();
        ctx.restore();
        const tag = "WEIGHT SHIFT (T500)";
        ctx.font = '700 9px "SpaceMono", monospace';
        const tw = ctx.measureText(tag).width + 10;
        const bx = Math.min(padLeft + plotW - tw - 4, sx + 5);
        const by = padTop + 5;
        ctx.fillStyle = "rgba(230, 57, 70, 0.92)";
        ctx.beginPath();
        ctx.roundRect(bx, by, tw, 16, 4);
        ctx.fill();
        ctx.fillStyle = "#fdf7ea";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(tag, bx + 5, by + 8.5);
      }
      const pred1 = audit.predictedEvPhase1;
      if (pred1 !== null) {
        const y1 = yForVal(pred1);
        const endX = shiftTrial && audit.weightShifted ? xForTrial(shiftTrial) : padLeft + plotW;
        ctx.save();
        ctx.strokeStyle = "#ffb703";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(padLeft, y1);
        ctx.lineTo(endX, y1);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#ffb703";
        ctx.font = '700 10px "SpaceMono", monospace';
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        ctx.fillText(`PRED EV: ${formatMoney(pred1)}`, padLeft + 6, Math.max(padTop + 12, y1 - 4));
      }
      const pred2 = audit.predictedEvPhase2;
      if (shiftTrial && audit.weightShifted && pred2 !== null) {
        const y2 = yForVal(pred2);
        const startX = xForTrial(shiftTrial);
        ctx.save();
        ctx.strokeStyle = "#ff6b6b";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(startX, y2);
        ctx.lineTo(padLeft + plotW, y2);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = "#ff6b6b";
        ctx.font = '700 10px "SpaceMono", monospace';
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        ctx.fillText(`NEW EV: ${formatMoney(pred2)}`, padLeft + plotW - 6, Math.max(padTop + 12, y2 - 4));
      }
      if (audit.avgHistory.length > 0) {
        ctx.save();
        ctx.strokeStyle = "#4cc9f0";
        ctx.lineWidth = 2.4;
        ctx.lineJoin = "round";
        ctx.beginPath();
        const totalPts = audit.avgHistory.length;
        const stride = Math.max(1, Math.floor(totalPts / 300));
        for (let i = 0; i < totalPts; i += stride) {
          const x = xForTrial(i + 1);
          const y = yForVal(audit.avgHistory[i]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const lastX = xForTrial(totalPts);
        const lastY = yForVal(audit.avgHistory[totalPts - 1]);
        ctx.lineTo(lastX, lastY);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lastX, lastY, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = "#fdf7ea";
        ctx.strokeStyle = "#4cc9f0";
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (shiftTrial && audit.phase2AvgHistory.length > 0) {
        ctx.save();
        ctx.strokeStyle = "#ff6b6b";
        ctx.lineWidth = 2.4;
        ctx.lineJoin = "round";
        ctx.beginPath();
        const pts = audit.phase2AvgHistory;
        const stride = Math.max(1, Math.floor(pts.length / 200));
        for (let i = 0; i < pts.length; i += stride) {
          const x = xForTrial(shiftTrial + i + 1);
          const y = yForVal(pts[i]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const lx = xForTrial(shiftTrial + pts.length);
        const ly = yForVal(pts[pts.length - 1]);
        ctx.lineTo(lx, ly);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lx, ly, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = "#fdf7ea";
        ctx.strokeStyle = "#ff6b6b";
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.strokeStyle = "rgba(253, 247, 234, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(padLeft, padTop, plotW, plotH);
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#fdf7ea";
      ctx.fillText("LIVE CONVERGENCE CURVE (AVG PROFIT / TRIAL)", padLeft, 7);
      if (audit.avgHistory.length === 0) {
        ctx.fillStyle = "rgba(253, 247, 234, 0.55)";
        ctx.font = '700 11px "SpaceMono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("PRESS PLAY TO RUN 1,000-TRIAL MONTE CARLO SIM", padLeft + plotW / 2, padTop + plotH / 2);
      }
    }
  };

  // src/fx.ts
  var CONFETTI_COLORS = ["#ffb703", "#e63946", "#06d6a0", "#4cc9f0", "#fdf7ea"];
  var ActuarialFxOverlay = class {
    canvas;
    ctx;
    particles = [];
    width = 1280;
    height = 720;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not acquire 2D context for FX canvas");
      this.ctx = ctx;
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
    triggerExactEvShower(trendDown = true) {
      const countGraphs = 24;
      const countConfetti = 44;
      for (let i = 0; i < countGraphs; i++) {
        const fromTop = i < 14;
        const x = fromTop ? Math.random() * this.width : this.width * (0.2 + Math.random() * 0.6);
        const y = fromTop ? -30 - Math.random() * 140 : this.height * 0.48;
        this.particles.push({
          kind: "graph",
          x,
          y,
          vx: (Math.random() - 0.5) * (fromTop ? 120 : 420),
          vy: fromTop ? 80 + Math.random() * 150 : -240 - Math.random() * 280,
          rot: (Math.random() - 0.5) * 0.9,
          vrot: (Math.random() - 0.5) * 2.8,
          scale: 0.62 + Math.random() * 0.36,
          life: 0,
          maxLife: 2.3 + Math.random() * 1.1,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          curveSeed: Math.random() * 10,
          trendDown: i % 3 === 0 ? !trendDown : trendDown
        });
      }
      for (let i = 0; i < countConfetti; i++) {
        this.particles.push({
          kind: "confetti",
          x: Math.random() * this.width,
          y: -20 - Math.random() * 180,
          vx: (Math.random() - 0.5) * 160,
          vy: 110 + Math.random() * 210,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 7,
          scale: 0.8 + Math.random() * 0.7,
          life: 0,
          maxLife: 2.2 + Math.random() * 1.2,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          curveSeed: 0,
          trendDown: false
        });
      }
    }
    triggerMiniSpark(xRatio = 0.5, yRatio = 0.5, accent = "#06d6a0") {
      const cx = this.width * xRatio;
      const cy = this.height * yRatio;
      for (let i = 0; i < 8; i++) {
        const ang = Math.PI * 2 * i / 8 + Math.random() * 0.4;
        const spd = 110 + Math.random() * 140;
        this.particles.push({
          kind: i % 2 === 0 ? "graph" : "confetti",
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 90,
          rot: (Math.random() - 0.5) * 0.6,
          vrot: (Math.random() - 0.5) * 3.5,
          scale: 0.65 + Math.random() * 0.3,
          life: 0,
          maxLife: 1.25 + Math.random() * 0.45,
          color: accent,
          curveSeed: Math.random() * 10,
          trendDown: accent === "#e63946"
        });
      }
    }
    update(dt) {
      if (this.particles.length === 0) return;
      const gravity = 380;
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife || p.y > this.height + 90) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += gravity * dt;
        p.vx *= Math.pow(0.96, dt * 60);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
      }
    }
    render() {
      this.ctx.clearRect(0, 0, this.width, this.height);
      if (this.particles.length === 0) return;
      for (const p of this.particles) {
        const fade = Math.max(0, 1 - Math.max(0, (p.life - p.maxLife * 0.65) / (p.maxLife * 0.35)));
        this.ctx.save();
        this.ctx.globalAlpha = fade;
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate(p.rot);
        this.ctx.scale(p.scale, p.scale);
        if (p.kind === "graph") {
          this.drawTinyActuarialGraph(p);
        } else {
          this.ctx.fillStyle = p.color;
          this.ctx.fillRect(-5, -3, 10, 6);
        }
        this.ctx.restore();
      }
    }
    drawTinyActuarialGraph(p) {
      const w = 44;
      const h = 32;
      const x0 = -w / 2;
      const y0 = -h / 2;
      this.ctx.fillStyle = "#fdf7ea";
      this.ctx.strokeStyle = "#14192b";
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.roundRect(x0, y0, w, h, 4);
      this.ctx.fill();
      this.ctx.stroke();
      this.ctx.strokeStyle = "rgba(20, 25, 43, 0.14)";
      this.ctx.lineWidth = 1;
      this.ctx.beginPath();
      for (let gx = x0 + 10; gx < x0 + w; gx += 10) {
        this.ctx.moveTo(gx, y0 + 4);
        this.ctx.lineTo(gx, y0 + h - 4);
      }
      for (let gy = y0 + 9; gy < y0 + h; gy += 9) {
        this.ctx.moveTo(x0 + 4, gy);
        this.ctx.lineTo(x0 + w - 4, gy);
      }
      this.ctx.stroke();
      const targetY = p.trendDown ? y0 + h - 9 : y0 + 10;
      this.ctx.save();
      this.ctx.strokeStyle = "#ffb703";
      this.ctx.setLineDash([3, 2]);
      this.ctx.lineWidth = 1.4;
      this.ctx.beginPath();
      this.ctx.moveTo(x0 + 5, targetY);
      this.ctx.lineTo(x0 + w - 5, targetY);
      this.ctx.stroke();
      this.ctx.restore();
      this.ctx.strokeStyle = p.trendDown ? "#e63946" : "#06d6a0";
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      for (let step = 0; step <= 6; step++) {
        const t = step / 6;
        const px = x0 + 5 + t * (w - 10);
        const damp = Math.exp(-t * 2.6);
        const wave = Math.sin(t * 9 + p.curveSeed) * 8 * damp;
        const py = targetY + wave;
        if (step === 0) this.ctx.moveTo(px, py);
        else this.ctx.lineTo(px, py);
      }
      this.ctx.stroke();
    }
  };

  // src/simVisual.ts
  var SimVisualRenderer = class {
    canvas;
    ctx;
    width = 300;
    height = 220;
    wheelAngle = 0;
    wheelVel = 0;
    flapperKick = 0;
    drumAngle = 0;
    scanPhase = 0;
    weightPulse = 0;
    recentTickets = [];
    lastTrialsSeen = -1;
    lastCaseId = "";
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not acquire 2D context for sim visual");
      this.ctx = ctx;
      this.resize();
    }
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const w = Math.max(200, Math.floor(rect.width || 300));
      const h = Math.max(160, Math.floor(rect.height || 220));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = w;
      this.height = h;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    onTrialDrawn(def, audit, simSpeed) {
      const outcomes = getActiveOutcomes(def, audit.phase);
      const out = outcomes.find((o) => o.id === audit.lastOutcomeId) ?? outcomes[0];
      if (def.id === "spinner") {
        if (simSpeed <= 1) {
          let cum = 0;
          let targetMid = 0;
          for (const o of outcomes) {
            if (o.id === out.id) {
              targetMid = cum + o.probability * 0.5;
              break;
            }
            cum += o.probability;
          }
          const targetAngle = -Math.PI / 2 - targetMid * Math.PI * 2;
          this.wheelAngle = targetAngle + (Math.random() - 0.5) * 0.08;
          this.wheelVel = 6.5;
        } else {
          this.wheelVel = Math.min(28, 10 + Math.log10(simSpeed) * 9);
        }
        this.flapperKick = 1;
      } else {
        this.recentTickets.unshift({
          label: out.shortLabel,
          delta: out.netPayoff,
          color: out.color,
          age: 0
        });
        if (this.recentTickets.length > 4) {
          this.recentTickets.pop();
        }
      }
    }
    update(dt, simRunning, simSpeed, audit) {
      if (this.lastCaseId !== audit.caseId || audit.trialsRun < this.lastTrialsSeen) {
        this.recentTickets = [];
        this.wheelVel = 0;
        this.lastCaseId = audit.caseId;
      }
      this.lastTrialsSeen = audit.trialsRun;
      if (simRunning) {
        const speedBoost = 1 + Math.log10(Math.max(1, simSpeed)) * 1.4;
        this.wheelAngle += (this.wheelVel > 1 ? this.wheelVel : 5.5 * speedBoost) * dt;
        this.drumAngle += 3.8 * speedBoost * dt;
        this.scanPhase += 2.6 * speedBoost * dt;
      } else {
        this.wheelVel *= Math.pow(0.85, dt * 60);
        this.wheelAngle += (0.18 + this.wheelVel) * dt;
        this.drumAngle += 0.35 * dt;
        this.scanPhase += 0.45 * dt;
      }
      this.flapperKick = Math.max(0, this.flapperKick - dt * 6.5);
      this.weightPulse += dt * 4.5;
      for (let i = this.recentTickets.length - 1; i >= 0; i--) {
        this.recentTickets[i].age += dt;
        if (this.recentTickets[i].age > 2.2 && this.recentTickets.length > 1) {
          this.recentTickets.splice(i, 1);
        }
      }
    }
    render(def, audit) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
      grad.addColorStop(0, "#222c4f");
      grad.addColorStop(1, "#12182d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 20; x < w; x += 24) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = 20; y < h; y += 24) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      if (def.id === "spinner") {
        this.renderSpinnerWheel(def, audit);
      } else if (def.id === "raffle") {
        this.renderRaffleDrum(def, audit);
      } else {
        this.renderWarrantyScanner(def, audit);
      }
      if (audit.lastOutcomeId) {
        const outcomes = getActiveOutcomes(def, audit.phase);
        const last = outcomes.find((o) => o.id === audit.lastOutcomeId);
        if (last) {
          const pillText = `LAST: ${last.shortLabel} (${formatMoney(last.netPayoff)})`;
          ctx.font = '700 11px "SpaceMono", monospace';
          const tw = ctx.measureText(pillText).width + 20;
          const px = (w - tw) / 2;
          const py = h - 26;
          ctx.fillStyle = "rgba(14, 19, 36, 0.9)";
          ctx.strokeStyle = last.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(px, py, tw, 20, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#fdf7ea";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(pillText, w / 2, py + 10.5);
        }
      }
    }
    renderSpinnerWheel(def, audit) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const cx = w * 0.5;
      const cy = h * 0.48;
      const radius = Math.min(w * 0.36, h * 0.39, 86);
      const outcomes = getActiveOutcomes(def, audit.phase);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 9, 0, Math.PI * 2);
      ctx.fillStyle = "#1b223d";
      ctx.strokeStyle = audit.weightShifted ? "#e63946" : "#ffb703";
      ctx.lineWidth = 4;
      ctx.fill();
      ctx.stroke();
      let startAngle = this.wheelAngle;
      let bustMidAngle = 0;
      for (const o of outcomes) {
        const sweep = o.probability * Math.PI * 2;
        const endAngle = startAngle + sweep;
        const mid = startAngle + sweep / 2;
        if (o.id === "bust") bustMidAngle = mid;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = o.color;
        ctx.fill();
        ctx.strokeStyle = "#14192b";
        ctx.lineWidth = 2;
        ctx.stroke();
        if (sweep > 0.22) {
          const lx = cx + Math.cos(mid) * (radius * 0.62);
          const ly = cy + Math.sin(mid) * (radius * 0.62);
          ctx.fillStyle = "#14192b";
          ctx.font = '700 10px "SpaceMono", monospace';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`${Math.round(o.probability * 100)}%`, lx, ly);
        }
        startAngle = endAngle;
      }
      const pegs = 12;
      for (let i = 0; i < pegs; i++) {
        const a = this.wheelAngle + i / pegs * Math.PI * 2;
        const px = cx + Math.cos(a) * (radius + 1);
        const py = cy + Math.sin(a) * (radius + 1);
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fillStyle = "#fdf7ea";
        ctx.strokeStyle = "#14192b";
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      }
      if (audit.weightShifted) {
        const wx = cx + Math.cos(bustMidAngle) * (radius * 0.78);
        const wy = cy + Math.sin(bustMidAngle) * (radius * 0.78);
        const pulse = 1 + Math.sin(this.weightPulse) * 0.14;
        ctx.save();
        ctx.translate(wx, wy);
        ctx.scale(pulse, pulse);
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(230, 57, 70, 0.35)";
        ctx.fill();
        ctx.fillStyle = "#14192b";
        ctx.strokeStyle = "#ffb703";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-14, -10, 28, 20, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#ffb703";
        ctx.font = '700 8px "SpaceMono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("LEAD", 0, 0.5);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fillStyle = "#ffb703";
      ctx.strokeStyle = "#14192b";
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#fdf7ea";
      ctx.fill();
      ctx.save();
      ctx.translate(cx, cy - radius - 11);
      ctx.rotate(-this.flapperKick * 0.35);
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.lineTo(9, -6);
      ctx.lineTo(0, 15);
      ctx.closePath();
      ctx.fillStyle = "#e63946";
      ctx.strokeStyle = "#fdf7ea";
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = audit.weightShifted ? "#e63946" : "#06d6a0";
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(audit.weightShifted ? "RIGGED PHASE 2" : "ADVERTISED PHASE 1", 10, 8);
      ctx.restore();
    }
    renderRaffleDrum(def, _audit) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const cx = w * 0.36;
      const cy = h * 0.46;
      const r = Math.min(w * 0.24, h * 0.34, 62);
      ctx.save();
      ctx.strokeStyle = "#ffb703";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.8, cy + r + 14);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + r * 0.8, cy + r + 14);
      ctx.stroke();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.drumAngle);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(255, 183, 3, 0.16)";
      ctx.strokeStyle = "#ffb703";
      ctx.lineWidth = 3;
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const a = i * 1.1 + this.drumAngle * 0.7;
        const dist = r * (0.28 + i % 3 * 0.18);
        ctx.save();
        ctx.translate(Math.cos(a) * dist, Math.sin(a) * dist);
        ctx.rotate(a * 1.4);
        ctx.fillStyle = i % 3 === 0 ? "#ffb703" : i % 3 === 1 ? "#fdf7ea" : "#e63946";
        ctx.fillRect(-10, -5, 20, 10);
        ctx.strokeStyle = "#14192b";
        ctx.lineWidth = 1;
        ctx.strokeRect(-10, -5, 20, 10);
        ctx.restore();
      }
      ctx.restore();
      const feedX = w * 0.62;
      ctx.fillStyle = "#ffb703";
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("DRAWN TICKETS", feedX, 14);
      const items = this.recentTickets.length > 0 ? this.recentTickets : [{ label: "READY TO DRAW", delta: 0, color: "#4cc9f0", age: 0 }];
      items.slice(0, 3).forEach((t, idx) => {
        const y = 34 + idx * 42;
        const alpha = Math.max(0.35, 1 - idx * 0.25);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#fdf7ea";
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(feedX, y, Math.max(96, w - feedX - 12), 34, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#14192b";
        ctx.font = '700 10px "SpaceMono", monospace';
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(t.label, feedX + 8, y + 12);
        ctx.fillStyle = t.delta >= 0 ? "#059669" : "#e63946";
        ctx.fillText(
          t.label === "READY TO DRAW" ? `$${def.ticketCost} TICKET` : formatMoney(t.delta),
          feedX + 8,
          y + 24
        );
        ctx.restore();
      });
      ctx.restore();
    }
    renderWarrantyScanner(_def, audit) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      ctx.save();
      ctx.fillStyle = "#4cc9f0";
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("ACTUARIAL CLAIM SCANNER", 12, 10);
      const cardW = Math.min(220, w - 36);
      const cardH = 96;
      const cx = (w - cardW) / 2;
      const cy = (h - cardH) / 2 - 4;
      ctx.fillStyle = "#fdf7ea";
      ctx.strokeStyle = "#ffb703";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cardW, cardH, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#14192b";
      ctx.beginPath();
      ctx.roundRect(cx + 3, cy + 3, cardW - 6, 22, [7, 7, 0, 0]);
      ctx.fill();
      ctx.fillStyle = "#ffb703";
      ctx.font = '700 10px "SpaceMono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`POLICY #${String(audit.trialsRun).padStart(4, "0")}`, w / 2, cy + 14);
      const latest = this.recentTickets[0];
      if (latest) {
        ctx.fillStyle = latest.color;
        ctx.font = '700 14px "SpaceMono", monospace';
        ctx.fillText(latest.label, w / 2, cy + 52);
        ctx.fillStyle = "#14192b";
        ctx.font = '700 11px "SpaceMono", monospace';
        ctx.fillText(`Buyer Net: ${formatMoney(latest.delta)}`, w / 2, cy + 75);
      } else {
        ctx.fillStyle = "#14192b";
        ctx.font = '700 12px "SpaceMono", monospace';
        ctx.fillText("PREMIUM: $60.00", w / 2, cy + 52);
        ctx.fillStyle = "#475569";
        ctx.font = '700 10px "SpaceMono", monospace';
        ctx.fillText("AWAITING 1,000 POLICIES", w / 2, cy + 74);
      }
      const scanY = cy + 26 + (Math.sin(this.scanPhase) + 1) * 0.5 * (cardH - 32);
      ctx.strokeStyle = "rgba(6, 214, 160, 0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + 8, scanY);
      ctx.lineTo(cx + cardW - 8, scanY);
      ctx.stroke();
      ctx.restore();
    }
  };

  // src/main.ts
  function createInitialAuditState(def) {
    const rowInputs = {};
    const outcomeCounts = {};
    for (const o of def.outcomes) {
      rowInputs[o.id] = "";
      outcomeCounts[o.id] = 0;
    }
    return {
      caseId: def.id,
      phase: 1,
      rowInputs,
      evInput: "",
      selectedVerdict: null,
      phase1Verified: false,
      phase2Verified: false,
      predictedEvPhase1: null,
      predictedEvPhase2: null,
      trialsRun: 0,
      maxTrials: 1e3,
      totalNetProfit: 0,
      phase2TrialsRun: 0,
      phase2NetProfit: 0,
      avgHistory: [],
      phase2AvgHistory: [],
      outcomeCounts,
      lastOutcomeId: null,
      lastNetDelta: 0,
      weightShifted: false,
      awaitingRecalc: false,
      auditPassed: false,
      showHint: false
    };
  }
  var HouseEdgeAuditorApp = class {
    screen = "title";
    activeCaseId = "spinner";
    audits;
    score = 0;
    exactCalculations = 0;
    simRunning = false;
    simSpeed = 10;
    simAccumulator = 0;
    paused = false;
    rafId = null;
    lastFrameTime = 0;
    gameoverDismissed = false;
    audio;
    fx;
    simVisual;
    chart;
    // DOM elements
    titleOverlay;
    dashboard;
    gameoverOverlay;
    alertBanner;
    alertTitle;
    alertDetail;
    caseBadge;
    caseTitle;
    caseCost;
    caseDesc;
    evTableBody;
    totalEvInput;
    evCheckMark;
    calcFeedback;
    hintBox;
    btnPlaySim;
    btnSubmitEv;
    btnMute;
    muteIcon;
    hudScore;
    hudProgress;
    hudRank;
    teleTrials;
    teleAvg;
    telePred;
    teleTotal;
    freqStrip;
    constructor() {
      this.audits = {
        spinner: createInitialAuditState(getCaseById("spinner")),
        raffle: createInitialAuditState(getCaseById("raffle")),
        warranty: createInitialAuditState(getCaseById("warranty"))
      };
      this.audio = new CarnivalAudio();
      this.fx = new ActuarialFxOverlay(document.getElementById("fx-canvas"));
      this.simVisual = new SimVisualRenderer(
        document.getElementById("sim-visual-canvas")
      );
      this.chart = new ConvergenceChartRenderer(
        document.getElementById("chart-canvas")
      );
      this.titleOverlay = document.getElementById("title-overlay");
      this.dashboard = document.getElementById("dashboard");
      this.gameoverOverlay = document.getElementById("gameover-overlay");
      this.alertBanner = document.getElementById("alert-banner");
      this.alertTitle = document.getElementById("alert-title");
      this.alertDetail = document.getElementById("alert-detail");
      this.caseBadge = document.getElementById("case-badge");
      this.caseTitle = document.getElementById("case-title");
      this.caseCost = document.getElementById("case-cost");
      this.caseDesc = document.getElementById("case-desc");
      this.evTableBody = document.getElementById("ev-table-body");
      this.totalEvInput = document.getElementById("input-total-ev");
      this.evCheckMark = document.getElementById("ev-check-mark");
      this.calcFeedback = document.getElementById("calc-feedback");
      this.hintBox = document.getElementById("hint-box");
      this.btnPlaySim = document.getElementById("btn-play-sim");
      this.btnSubmitEv = document.getElementById("btn-submit-ev");
      this.btnMute = document.getElementById("btn-mute");
      this.muteIcon = document.getElementById("mute-icon");
      this.hudScore = document.getElementById("hud-score");
      this.hudProgress = document.getElementById("hud-progress");
      this.hudRank = document.getElementById("hud-rank");
      this.teleTrials = document.getElementById("tele-trials");
      this.teleAvg = document.getElementById("tele-avg");
      this.telePred = document.getElementById("tele-pred");
      this.teleTotal = document.getElementById("tele-total");
      this.freqStrip = document.getElementById("freq-strip");
      this.bindEvents();
      this.syncSpeedButtons();
      this.syncMuteButton();
      this.renderActiveCaseUI();
      this.registerWindowHandle();
      this.startLoop();
    }
    get activeDef() {
      return getCaseById(this.activeCaseId);
    }
    get activeAudit() {
      return this.audits[this.activeCaseId];
    }
    bindEvents() {
      const startBtn = document.getElementById("btn-start");
      startBtn.addEventListener("click", () => {
        this.audio.unlock();
        this.audio.playClick();
        this.startAudit();
      });
      document.querySelectorAll(".case-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
          this.audio.unlock();
          this.audio.playClick();
          const id = tab.dataset.case;
          this.selectCase(id);
        });
      });
      this.btnMute.addEventListener("click", () => {
        this.audio.toggleMute();
        this.syncMuteButton();
      });
      this.totalEvInput.addEventListener("input", () => {
        const audit = this.activeAudit;
        audit.evInput = this.totalEvInput.value;
        this.validateTotalEvInline();
      });
      this.totalEvInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          this.submitPrediction();
        }
      });
      document.querySelectorAll(".verdict-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.audio.unlock();
          this.audio.playClick();
          this.activeAudit.selectedVerdict = btn.dataset.verdict;
          this.syncVerdictButtons();
        });
      });
      this.btnSubmitEv.addEventListener("click", () => {
        this.audio.unlock();
        this.submitPrediction();
      });
      document.getElementById("btn-hint").addEventListener("click", () => {
        this.audio.unlock();
        this.audio.playClick();
        this.activeAudit.showHint = !this.activeAudit.showHint;
        this.renderHintBox();
      });
      this.btnPlaySim.addEventListener("click", () => {
        this.audio.unlock();
        this.audio.playClick();
        this.toggleSim();
      });
      document.querySelectorAll(".speed-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.audio.unlock();
          this.audio.playClick();
          const spd = Number(btn.dataset.speed);
          this.setSpeed(spd);
        });
      });
      document.getElementById("btn-reset-sim").addEventListener("click", () => {
        this.audio.unlock();
        this.audio.playClick();
        this.resetActiveSimulation();
      });
      document.getElementById("btn-replay").addEventListener("click", () => {
        this.audio.unlock();
        this.audio.playClick();
        this.resetAllAudits();
      });
      document.getElementById("btn-keep-exploring").addEventListener("click", () => {
        this.audio.unlock();
        this.audio.playClick();
        this.gameoverDismissed = true;
        this.screen = "playing";
        this.gameoverOverlay.classList.add("hidden");
        this.updateHandleState();
      });
      window.addEventListener("keydown", (e) => {
        const target = e.target;
        if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
          return;
        }
        if (this.screen === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.audio.unlock();
          this.startAudit();
          return;
        }
        if (this.screen !== "playing") return;
        if (e.key === " ") {
          e.preventDefault();
          this.toggleSim();
        } else if (e.key === "1") {
          this.selectCase("spinner");
        } else if (e.key === "2") {
          this.selectCase("raffle");
        } else if (e.key === "3") {
          this.selectCase("warranty");
        } else if (e.key.toLowerCase() === "m") {
          this.audio.toggleMute();
          this.syncMuteButton();
        }
      });
      window.addEventListener("resize", () => {
        this.fx.resize();
        this.simVisual.resize();
        this.chart.resize();
      });
    }
    startAudit() {
      this.screen = "playing";
      this.titleOverlay.classList.add("hidden");
      this.dashboard.classList.remove("hidden");
      requestAnimationFrame(() => {
        this.fx.resize();
        this.simVisual.resize();
        this.chart.resize();
        this.simVisual.render(this.activeDef, this.activeAudit);
        this.chart.render(this.activeDef, this.activeAudit);
      });
      this.updateHandleState();
    }
    selectCase(id) {
      if (!this.audits[id]) return;
      this.simRunning = false;
      this.updateCalliopeTempo();
      this.activeCaseId = id;
      this.renderActiveCaseUI();
      this.updateHandleState();
    }
    setSpeed(speed) {
      this.simSpeed = speed;
      this.syncSpeedButtons();
      this.updateCalliopeTempo();
      this.updateHandleState();
    }
    toggleSim() {
      const audit = this.activeAudit;
      if (audit.awaitingRecalc) {
        this.audio.playError();
        this.setFeedback(
          "Recalculate the new Phase 2 Expected Value & Verdict before resuming!",
          false
        );
        return;
      }
      if (audit.trialsRun >= audit.maxTrials) {
        this.resetActiveSimulation();
      }
      this.simRunning = !this.simRunning;
      this.syncPlayButton();
      this.updateCalliopeTempo();
      this.updateHandleState();
    }
    resetActiveSimulation() {
      const def = this.activeDef;
      const audit = this.activeAudit;
      this.simRunning = false;
      this.simAccumulator = 0;
      audit.trialsRun = 0;
      audit.totalNetProfit = 0;
      audit.phase2TrialsRun = 0;
      audit.phase2NetProfit = 0;
      audit.avgHistory = [];
      audit.phase2AvgHistory = [];
      audit.lastOutcomeId = null;
      audit.lastNetDelta = 0;
      for (const o of def.outcomes) {
        audit.outcomeCounts[o.id] = 0;
      }
      if (def.shiftAtTrial && audit.weightShifted) {
        audit.weightShifted = false;
        audit.awaitingRecalc = false;
        audit.phase = 1;
        if (audit.phase1Verified && audit.predictedEvPhase1 !== null) {
          for (const o of def.outcomes) {
            audit.rowInputs[o.id] = (o.netPayoff * o.probability).toFixed(2);
          }
          audit.evInput = audit.predictedEvPhase1.toFixed(2);
          audit.selectedVerdict = getExpectedVerdict(audit.predictedEvPhase1);
        }
        this.renderActiveCaseUI();
      } else {
        this.syncPlayButton();
        this.renderTelemetry();
        this.renderFreqStrip();
      }
      this.updateCalliopeTempo();
      this.updateHandleState();
    }
    resetAllAudits() {
      this.audits = {
        spinner: createInitialAuditState(getCaseById("spinner")),
        raffle: createInitialAuditState(getCaseById("raffle")),
        warranty: createInitialAuditState(getCaseById("warranty"))
      };
      this.score = 0;
      this.exactCalculations = 0;
      this.simRunning = false;
      this.gameoverDismissed = false;
      this.activeCaseId = "spinner";
      this.screen = "playing";
      this.gameoverOverlay.classList.add("hidden");
      this.renderActiveCaseUI();
      this.updateHud();
      this.updateCalliopeTempo();
      this.updateHandleState();
    }
    renderActiveCaseUI() {
      const def = this.activeDef;
      const audit = this.activeAudit;
      const outcomes = getActiveOutcomes(def, audit.phase);
      document.querySelectorAll(".case-tab").forEach((tab) => {
        const id = tab.dataset.case;
        tab.classList.toggle("active", id === this.activeCaseId);
        const st = document.getElementById(`status-${id}`);
        if (st) {
          const a = this.audits[id];
          st.classList.remove("passed", "alert");
          if (a.auditPassed) {
            st.textContent = "PASS";
            st.classList.add("passed");
          } else if (a.awaitingRecalc) {
            st.textContent = "RIGGED!";
            st.classList.add("alert");
          } else {
            st.textContent = "AUDIT";
          }
        }
      });
      if (audit.awaitingRecalc && def.shiftAlertTitle) {
        this.alertBanner.classList.remove("hidden");
        this.alertTitle.textContent = def.shiftAlertTitle;
        this.alertDetail.textContent = def.shiftAlertDetail ?? "";
      } else {
        this.alertBanner.classList.add("hidden");
      }
      this.caseBadge.textContent = audit.phase === 2 ? `${def.badgeText} \u2022 PHASE 2` : def.badgeText;
      this.caseTitle.textContent = def.title;
      this.caseCost.textContent = def.costLabel;
      this.caseDesc.textContent = def.description;
      this.evTableBody.innerHTML = "";
      outcomes.forEach((o) => {
        const tr = document.createElement("tr");
        const netClass = o.netPayoff > 0 ? "pos-val" : o.netPayoff < 0 ? "neg-val" : "";
        const probChanged = audit.phase === 2 && def.outcomes.find((orig) => orig.id === o.id)?.probability !== o.probability;
        tr.innerHTML = `
        <td>
          <div class="outcome-cell">
            <span class="color-dot" style="background:${o.color}"></span>
            <span>${o.label}</span>
          </div>
        </td>
        <td class="num-col mono-val ${netClass}">${formatMoney(o.netPayoff)}</td>
        <td class="num-col mono-val">
          <span class="${probChanged ? "shifted-prob" : ""}">${Math.round(o.probability * 1e3) % 10 !== 0 ? o.probability.toFixed(3) : o.probability.toFixed(2)}</span>
        </td>
        <td class="num-col">
          <div class="row-input-wrap">
            <input
              type="text"
              inputmode="decimal"
              class="row-input"
              data-outcome="${o.id}"
              placeholder="0.00"
              autocomplete="off"
              value="${audit.rowInputs[o.id] ?? ""}"
            />
            <span class="row-check" id="check-${o.id}"></span>
          </div>
        </td>
      `;
        this.evTableBody.appendChild(tr);
        const inp = tr.querySelector(".row-input");
        inp.addEventListener("input", () => {
          audit.rowInputs[o.id] = inp.value;
          this.validateRowInline(o, inp, true);
        });
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            this.submitPrediction();
          }
        });
        this.validateRowInline(o, inp, false);
      });
      this.totalEvInput.value = audit.evInput;
      this.validateTotalEvInline();
      this.syncVerdictButtons();
      this.renderHintBox();
      this.syncPlayButton();
      this.renderTelemetry();
      this.renderFreqStrip();
      this.updateHud();
      const isVerified = audit.phase === 1 ? audit.phase1Verified : audit.phase2Verified;
      if (audit.auditPassed) {
        this.setFeedback("Audit Certified! 1,000 trials converged right onto your EV prediction.", true);
      } else if (audit.awaitingRecalc) {
        this.setFeedback(
          "Hidden Weight shifted the wheel! Recalculate x\xB7P(x), Total EV, and Verdict for Phase 2.",
          false
        );
      } else if (isVerified) {
        this.setFeedback("Exact EV verified! Press PLAY to watch 1,000 trials converge.", true);
      } else {
        this.setFeedback("", true);
      }
    }
    validateRowInline(o, inp, playChime) {
      const checkEl = document.getElementById(`check-${o.id}`);
      const parsed = parseNumericInput(inp.value);
      const expected = Math.round(o.netPayoff * o.probability * 1e3) / 1e3;
      if (parsed === null) {
        inp.classList.remove("exact", "wrong");
        if (checkEl) {
          checkEl.textContent = "";
          checkEl.className = "row-check";
        }
        return false;
      }
      const ok = Math.abs(parsed - expected) < 6e-3;
      const wasExact = inp.classList.contains("exact");
      inp.classList.toggle("exact", ok);
      inp.classList.toggle("wrong", !ok);
      if (checkEl) {
        checkEl.textContent = ok ? "\u2713" : "\u2717";
        checkEl.className = ok ? "row-check ok" : "row-check bad";
      }
      if (ok && !wasExact && playChime) {
        this.audio.playRowExact();
        this.fx.triggerMiniSpark(0.32, 0.45, "#06d6a0");
      }
      return ok;
    }
    validateTotalEvInline() {
      const audit = this.activeAudit;
      const outcomes = getActiveOutcomes(this.activeDef, audit.phase);
      const trueEv = computeTrueEv(outcomes);
      const parsed = parseNumericInput(this.totalEvInput.value);
      if (parsed === null) {
        this.totalEvInput.classList.remove("exact", "wrong");
        this.evCheckMark.textContent = "";
        this.evCheckMark.className = "row-check";
        return false;
      }
      const ok = Math.abs(parsed - trueEv) < 6e-3;
      this.totalEvInput.classList.toggle("exact", ok);
      this.totalEvInput.classList.toggle("wrong", !ok);
      this.evCheckMark.textContent = ok ? "\u2713" : "\u2717";
      this.evCheckMark.className = ok ? "row-check ok" : "row-check bad";
      return ok;
    }
    syncVerdictButtons() {
      const selected = this.activeAudit.selectedVerdict;
      document.querySelectorAll(".verdict-btn").forEach((btn) => {
        btn.classList.toggle("selected", btn.dataset.verdict === selected);
      });
    }
    renderHintBox() {
      const audit = this.activeAudit;
      if (!audit.showHint) {
        this.hintBox.classList.add("hidden");
        return;
      }
      const outcomes = getActiveOutcomes(this.activeDef, audit.phase);
      const parts = outcomes.map(
        (o) => `(${formatMoney(o.netPayoff)} \xD7 ${o.probability}) = ${formatMoney(o.netPayoff * o.probability)}`
      );
      const trueEv = computeTrueEv(outcomes);
      this.hintBox.innerHTML = `Formula: EV = &Sigma; (Net Payoff &times; Probability)<br/>${parts.join(" + ")}<br/><strong>Exact EV = ${formatMoney(trueEv)} &rarr; ${verdictLabel(getExpectedVerdict(trueEv))}</strong>`;
      this.hintBox.classList.remove("hidden");
    }
    autoFillCurrent() {
      const audit = this.activeAudit;
      const outcomes = getActiveOutcomes(this.activeDef, audit.phase);
      const trueEv = computeTrueEv(outcomes);
      for (const o of outcomes) {
        audit.rowInputs[o.id] = (o.netPayoff * o.probability).toFixed(2);
      }
      audit.evInput = trueEv.toFixed(2);
      audit.selectedVerdict = getExpectedVerdict(trueEv);
      this.renderActiveCaseUI();
    }
    submitPrediction() {
      const def = this.activeDef;
      const audit = this.activeAudit;
      const outcomes = getActiveOutcomes(def, audit.phase);
      const trueEv = computeTrueEv(outcomes);
      const expectedVerdict = getExpectedVerdict(trueEv);
      let allRowsOk = true;
      for (const o of outcomes) {
        const val = parseNumericInput(audit.rowInputs[o.id] ?? "");
        const expected = Math.round(o.netPayoff * o.probability * 1e3) / 1e3;
        const inp = this.evTableBody.querySelector(`input[data-outcome="${o.id}"]`);
        if (val === null || Math.abs(val - expected) >= 6e-3) {
          allRowsOk = false;
          if (inp) {
            inp.classList.add("wrong");
            inp.classList.remove("exact");
          }
        }
      }
      if (!allRowsOk) {
        this.audio.playError();
        this.setFeedback("Check each outcome row: multiply Net Payoff (x) by Probability P(x).", false);
        return false;
      }
      const totalVal = parseNumericInput(audit.evInput);
      if (totalVal === null || Math.abs(totalVal - trueEv) >= 6e-3) {
        this.audio.playError();
        this.totalEvInput.classList.add("wrong");
        this.setFeedback("Sum all x\xB7P(x) contributions carefully (watch negative signs!).", false);
        return false;
      }
      if (audit.selectedVerdict !== expectedVerdict) {
        this.audio.playError();
        this.setFeedback(
          `EV is ${formatMoney(trueEv)}\u2014select the matching Audit Verdict button!`,
          false
        );
        return false;
      }
      const alreadyVerified = audit.phase === 1 ? audit.phase1Verified : audit.phase2Verified;
      if (audit.phase === 1) {
        audit.phase1Verified = true;
        audit.predictedEvPhase1 = trueEv;
      } else {
        audit.phase2Verified = true;
        audit.predictedEvPhase2 = trueEv;
        audit.awaitingRecalc = false;
      }
      if (!alreadyVerified) {
        this.exactCalculations += 1;
        this.score += audit.showHint ? 150 : 250;
      }
      this.audio.playCelebrate();
      this.fx.triggerExactEvShower(trueEv < 0);
      this.setFeedback(
        audit.phase === 2 ? `Exact Phase 2 EV (${formatMoney(trueEv)}) locked in! Resume simulation to Trial 1,000!` : `Exact EV (${formatMoney(trueEv)}) verified! Press PLAY to run 1,000 Monte Carlo trials!`,
        true
      );
      this.checkCaseCompletion(audit);
      this.renderActiveCaseUI();
      this.updateHandleState();
      return true;
    }
    setFeedback(msg, isOk) {
      this.calcFeedback.textContent = msg;
      this.calcFeedback.className = msg ? isOk ? "calc-feedback ok" : "calc-feedback err" : "calc-feedback";
    }
    syncSpeedButtons() {
      document.querySelectorAll(".speed-btn").forEach((btn) => {
        btn.classList.toggle("active", Number(btn.dataset.speed) === this.simSpeed);
      });
    }
    syncPlayButton() {
      const audit = this.activeAudit;
      this.btnPlaySim.disabled = audit.awaitingRecalc;
      this.btnPlaySim.classList.toggle("running", this.simRunning);
      if (audit.awaitingRecalc) {
        this.btnPlaySim.textContent = "LOCKED";
      } else if (this.simRunning) {
        this.btnPlaySim.textContent = "PAUSE";
      } else if (audit.trialsRun >= audit.maxTrials) {
        this.btnPlaySim.textContent = "RE-RUN";
      } else if (audit.trialsRun > 0) {
        this.btnPlaySim.textContent = "RESUME";
      } else {
        this.btnPlaySim.textContent = "PLAY";
      }
    }
    syncMuteButton() {
      const muted = this.audio.isMuted();
      this.btnMute.classList.toggle("muted", muted);
      this.muteIcon.textContent = muted ? "MUTED" : "SFX ON";
    }
    updateCalliopeTempo() {
      if (!this.simRunning) {
        this.audio.setTempoMultiplier(1);
        return;
      }
      const mult = this.simSpeed === 1 ? 1.05 : this.simSpeed === 10 ? 1.28 : this.simSpeed === 100 ? 1.56 : 1.88;
      this.audio.setTempoMultiplier(mult);
    }
    sampleOutcome(outcomes) {
      const r = Math.random();
      let acc = 0;
      for (const o of outcomes) {
        acc += o.probability;
        if (r <= acc) return o;
      }
      return outcomes[outcomes.length - 1];
    }
    stepSimulation(dt) {
      if (!this.simRunning) return;
      const def = this.activeDef;
      const audit = this.activeAudit;
      if (audit.awaitingRecalc) {
        this.simRunning = false;
        this.syncPlayButton();
        return;
      }
      const trialsPerSec = this.simSpeed === 1 ? 4 : this.simSpeed === 10 ? 36 : this.simSpeed === 100 ? 240 : 1200;
      this.simAccumulator += dt * trialsPerSec;
      const toRun = Math.floor(this.simAccumulator);
      if (toRun <= 0) return;
      this.simAccumulator -= toRun;
      const outcomes = getActiveOutcomes(def, audit.phase);
      let ranAny = false;
      for (let i = 0; i < toRun; i++) {
        if (audit.trialsRun >= audit.maxTrials) {
          this.simRunning = false;
          break;
        }
        if (def.shiftAtTrial && !audit.weightShifted && audit.trialsRun >= def.shiftAtTrial) {
          this.triggerHiddenWeightShift(def, audit);
          break;
        }
        const out = this.sampleOutcome(outcomes);
        audit.trialsRun += 1;
        audit.totalNetProfit += out.netPayoff;
        audit.outcomeCounts[out.id] = (audit.outcomeCounts[out.id] ?? 0) + 1;
        audit.lastOutcomeId = out.id;
        audit.lastNetDelta = out.netPayoff;
        audit.avgHistory.push(audit.totalNetProfit / audit.trialsRun);
        if (audit.weightShifted) {
          audit.phase2TrialsRun += 1;
          audit.phase2NetProfit += out.netPayoff;
          audit.phase2AvgHistory.push(audit.phase2NetProfit / audit.phase2TrialsRun);
        }
        ranAny = true;
        if (def.shiftAtTrial && !audit.weightShifted && audit.trialsRun === def.shiftAtTrial) {
          this.triggerHiddenWeightShift(def, audit);
          break;
        }
      }
      if (ranAny) {
        this.simVisual.onTrialDrawn(def, audit, this.simSpeed);
        this.audio.playTick(1 + Math.min(0.45, Math.log10(this.simSpeed) * 0.14));
        this.renderTelemetry();
        this.renderFreqStrip();
      }
      if (audit.trialsRun >= audit.maxTrials) {
        this.simRunning = false;
        this.syncPlayButton();
        this.updateCalliopeTempo();
        this.checkCaseCompletion(audit);
        this.updateHandleState();
      }
    }
    triggerHiddenWeightShift(def, audit) {
      this.simRunning = false;
      audit.weightShifted = true;
      audit.awaitingRecalc = true;
      audit.phase = 2;
      audit.phase2Verified = false;
      audit.predictedEvPhase2 = null;
      audit.evInput = "";
      audit.selectedVerdict = null;
      audit.showHint = false;
      for (const o of def.outcomes) {
        audit.rowInputs[o.id] = "";
      }
      this.audio.playAlarm();
      this.fx.triggerMiniSpark(0.62, 0.48, "#e63946");
      this.updateCalliopeTempo();
      this.renderActiveCaseUI();
      this.updateHandleState();
    }
    checkCaseCompletion(audit) {
      const def = getCaseById(audit.caseId);
      const evDone = def.shiftAtTrial ? audit.phase1Verified && audit.phase2Verified : audit.phase1Verified;
      const simDone = audit.trialsRun >= audit.maxTrials;
      if (evDone && simDone && !audit.auditPassed) {
        audit.auditPassed = true;
        this.score += 300;
        this.audio.playAuditComplete();
        this.fx.triggerExactEvShower(false);
        this.renderActiveCaseUI();
        this.updateHud();
        const allPassed = AUDIT_CASES.every((c) => this.audits[c.id].auditPassed);
        if (allPassed && !this.gameoverDismissed) {
          this.showGameOver();
        }
      }
    }
    showGameOver() {
      this.screen = "gameover";
      this.simRunning = false;
      this.updateCalliopeTempo();
      document.getElementById("final-score").textContent = String(this.score);
      document.getElementById("final-hits").textContent = `${this.exactCalculations} / 4`;
      document.getElementById("final-rank").textContent = this.computeRank();
      this.gameoverOverlay.classList.remove("hidden");
      this.updateHandleState();
    }
    computeRank() {
      const completed = AUDIT_CASES.filter((c) => this.audits[c.id].auditPassed).length;
      if (completed >= 3) return "Chief Carnival Actuary";
      if (completed === 2) return "Senior Risk Inspector";
      if (completed === 1) return "Certified Auditor";
      return "Junior Actuary";
    }
    updateHud() {
      const completed = AUDIT_CASES.filter((c) => this.audits[c.id].auditPassed).length;
      this.hudScore.textContent = String(this.score);
      this.hudProgress.textContent = `${completed}/${AUDIT_CASES.length}`;
      this.hudRank.textContent = this.computeRank();
    }
    renderTelemetry() {
      const audit = this.activeAudit;
      this.teleTrials.textContent = `${audit.trialsRun.toLocaleString()} / ${audit.maxTrials.toLocaleString()}`;
      const avg = audit.weightShifted && audit.phase2TrialsRun > 0 ? audit.phase2NetProfit / audit.phase2TrialsRun : audit.trialsRun > 0 ? audit.totalNetProfit / audit.trialsRun : 0;
      this.teleAvg.textContent = audit.trialsRun > 0 ? formatMoney(avg) : "$0.00";
      this.teleAvg.className = audit.trialsRun === 0 ? "tele-val" : avg >= 0 ? "tele-val pos" : "tele-val neg";
      const pred = audit.phase === 2 ? audit.predictedEvPhase2 : audit.predictedEvPhase1;
      this.telePred.textContent = pred !== null ? formatMoney(pred) : "--";
      this.teleTotal.textContent = formatMoney(audit.totalNetProfit);
      this.teleTotal.className = audit.trialsRun === 0 ? "tele-val" : audit.totalNetProfit >= 0 ? "tele-val pos" : "tele-val neg";
    }
    renderFreqStrip() {
      const def = this.activeDef;
      const audit = this.activeAudit;
      const outcomes = getActiveOutcomes(def, audit.phase);
      const total = Math.max(1, audit.trialsRun);
      this.freqStrip.innerHTML = "";
      for (const o of outcomes) {
        const count = audit.outcomeCounts[o.id] ?? 0;
        const pct = audit.trialsRun > 0 ? count / total * 100 : 0;
        const item = document.createElement("div");
        item.className = "freq-item";
        item.innerHTML = `
        <div class="freq-top">
          <span style="color:${o.color}">${o.shortLabel}</span>
          <span>${count} (${pct.toFixed(1)}%)</span>
        </div>
        <div class="freq-bar-bg">
          <div class="freq-bar-fill" style="width:${Math.min(100, pct)}%; background:${o.color}"></div>
        </div>
      `;
        this.freqStrip.appendChild(item);
      }
    }
    startLoop() {
      this.lastFrameTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(1e-3, (now - this.lastFrameTime) / 1e3));
        this.lastFrameTime = now;
        if (!this.paused) {
          this.stepFrame(dt);
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
    stepFrame(dt) {
      this.stepSimulation(dt);
      this.simVisual.update(dt, this.simRunning, this.simSpeed, this.activeAudit);
      this.fx.update(dt);
      if (this.screen !== "title") {
        this.simVisual.render(this.activeDef, this.activeAudit);
        this.chart.render(this.activeDef, this.activeAudit);
      }
      this.fx.render();
    }
    buildStateSnapshot() {
      const audit = this.activeAudit;
      const completedCases = AUDIT_CASES.filter((c) => this.audits[c.id].auditPassed).map(
        (c) => c.id
      );
      return {
        screen: this.screen,
        score: this.score,
        lives: 3,
        activeCaseId: this.activeCaseId,
        completedCases,
        simRunning: this.simRunning,
        simSpeed: this.simSpeed,
        trialsRun: audit.trialsRun,
        weightShifted: audit.weightShifted,
        awaitingRecalc: audit.awaitingRecalc,
        phase1Verified: audit.phase1Verified,
        phase2Verified: audit.phase2Verified,
        muted: this.audio.isMuted(),
        player: {
          rank: this.computeRank(),
          exactCalculations: this.exactCalculations,
          auditsCertified: completedCases.length
        }
      };
    }
    updateHandleState() {
      if (window.game) {
        window.game.state = this.buildStateSnapshot();
      }
    }
    registerWindowHandle() {
      const handle = {
        state: this.buildStateSnapshot(),
        sim: (seconds) => {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            this.stepFrame(dt);
          }
          this.updateHandleState();
        },
        pause: () => {
          this.paused = true;
        },
        resume: () => {
          this.paused = false;
        },
        selectCase: (id) => this.selectCase(id),
        startAudit: () => this.startAudit(),
        autoFillCurrent: () => this.autoFillCurrent(),
        submitPrediction: () => this.submitPrediction(),
        setSpeed: (speed) => this.setSpeed(speed),
        toggleSim: () => this.toggleSim()
      };
      window.game = handle;
    }
    dispose() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
      }
      this.audio.dispose();
    }
  };
  document.addEventListener("DOMContentLoaded", () => {
    void document.fonts.ready.then(() => {
      new HouseEdgeAuditorApp();
    });
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvY2FzZXMudHMiLCAiLi4vc3JjL2NoYXJ0LnRzIiwgIi4uL3NyYy9meC50cyIsICIuLi9zcmMvc2ltVmlzdWFsLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbi8vIE9yaWdpbmFsIHVwYmVhdCBjYXJuaXZhbCBvcmdhbiBjYWxsaW9wZSBtZWxvZHkgKE1JREkgbm90ZSBudW1iZXJzLCAwID0gcmVzdClcbmNvbnN0IE1FTE9EWV9OT1RFUzogbnVtYmVyW10gPSBbXG4gIDcyLCA3NiwgNzksIDg0LCA4MSwgNzksIDc2LCA3NCxcbiAgNzIsIDc0LCA3NiwgNzksIDc2LCAwLCAgNzksIDAsXG4gIDc3LCA4MSwgODQsIDgxLCA3OSwgNzYsIDcyLCA3NixcbiAgNzQsIDc5LCA3NywgNzQsIDcyLCAwLCAgNjcsIDAsXG4gIDc2LCA3OSwgODQsIDgzLCA4MSwgNzksIDc2LCA3MixcbiAgNzQsIDc3LCA4MSwgNzksIDc3LCA3NCwgNzEsIDAsXG4gIDcyLCA3NiwgNzksIDg0LCA4NiwgODQsIDc5LCA3NixcbiAgNzQsIDc5LCA4MywgODQsIDg0LCAwLCAgMCwgIDAsXG5dO1xuXG4vLyBPb20tcGFoIGJhc3MgJiBjaG9yZCByb290IGFjY29tcGFuaW1lbnQgKE1JREkgbm90ZSBudW1iZXJzKVxuY29uc3QgQkFTU19OT1RFUzogbnVtYmVyW10gPSBbXG4gIDQ4LCA2MCwgNTUsIDYwLCA0OCwgNjAsIDU1LCA2MCxcbiAgNDgsIDYwLCA1NSwgNjAsIDUyLCA2MCwgNTUsIDYwLFxuICA1MywgNjUsIDU3LCA2NSwgNDgsIDYwLCA1NSwgNjAsXG4gIDU1LCA2NywgNTksIDY3LCA0OCwgNjAsIDU1LCA2MCxcbiAgNDgsIDYwLCA1MiwgNjAsIDUzLCA2NSwgNTcsIDY1LFxuICA1MCwgNjIsIDUzLCA2NSwgNTUsIDY3LCA1OSwgNjcsXG4gIDQ4LCA2MCwgNTIsIDYwLCA1MywgNjUsIDU1LCA2NyxcbiAgNTUsIDY3LCA1OSwgNjcsIDQ4LCA2MCwgNDgsIDAsXG5dO1xuXG5mdW5jdGlvbiBtaWRpVG9GcmVxKG1pZGk6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiA0NDAgKiBNYXRoLnBvdygyLCAobWlkaSAtIDY5KSAvIDEyKTtcbn1cblxuZXhwb3J0IGNsYXNzIENhcm5pdmFsQXVkaW8ge1xuICBwcml2YXRlIG1hbmFnZXI6IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBjYWxsaW9wZVRpbWVyOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzdGVwSW5kZXggPSAwO1xuICBwcml2YXRlIHRlbXBvTXVsdGlwbGllciA9IDEuMDtcbiAgcHJpdmF0ZSBiZ21QbGF5aW5nID0gZmFsc2U7XG4gIHByaXZhdGUgbGFzdFRpY2tBdCA9IDA7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5tYW5hZ2VyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjI2LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjU1LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdob3VzZS1lZGdlLWF1ZGl0b3ItbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiAzNSxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyB1bmxvY2soKTogdm9pZCB7XG4gICAgdGhpcy5tYW5hZ2VyLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5iZ21QbGF5aW5nKSB7XG4gICAgICB0aGlzLnN0YXJ0Q2FsbGlvcGUoKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHB1YmxpYyB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHRoaXMubWFuYWdlci51bmxvY2soKTtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMubWFuYWdlci50b2dnbGVNdXRlKCk7XG4gICAgaWYgKCFtdXRlZCAmJiAhdGhpcy5iZ21QbGF5aW5nKSB7XG4gICAgICB0aGlzLnN0YXJ0Q2FsbGlvcGUoKTtcbiAgICB9XG4gICAgcmV0dXJuIG11dGVkO1xuICB9XG5cbiAgcHVibGljIHNldFRlbXBvTXVsdGlwbGllcihtdWx0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnRlbXBvTXVsdGlwbGllciA9IE1hdGgubWF4KDAuODUsIE1hdGgubWluKDIuMSwgbXVsdCkpO1xuICB9XG5cbiAgcHVibGljIHN0YXJ0Q2FsbGlvcGUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuYmdtUGxheWluZykgcmV0dXJuO1xuICAgIHRoaXMuYmdtUGxheWluZyA9IHRydWU7XG4gICAgdGhpcy5zY2hlZHVsZU5leHRTdGVwKCk7XG4gIH1cblxuICBwdWJsaWMgc3RvcENhbGxpb3BlKCk6IHZvaWQge1xuICAgIHRoaXMuYmdtUGxheWluZyA9IGZhbHNlO1xuICAgIGlmICh0aGlzLmNhbGxpb3BlVGltZXIgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5jYWxsaW9wZVRpbWVyKTtcbiAgICAgIHRoaXMuY2FsbGlvcGVUaW1lciA9IG51bGw7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzY2hlZHVsZU5leHRTdGVwKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5iZ21QbGF5aW5nKSByZXR1cm47XG4gICAgY29uc3QgYmFzZVN0ZXBNcyA9IDIxNTsgLy8gfjE0MCBCUE0gZWlnaHRoLW5vdGUgYm91bmN5IGNhcm5pdmFsIG1hcmNoXG4gICAgY29uc3Qgc3RlcE1zID0gTWF0aC5tYXgoOTIsIE1hdGgucm91bmQoYmFzZVN0ZXBNcyAvIHRoaXMudGVtcG9NdWx0aXBsaWVyKSk7XG5cbiAgICB0aGlzLnBsYXlDYWxsaW9wZVN0ZXAodGhpcy5zdGVwSW5kZXgsIHN0ZXBNcyAvIDEwMDApO1xuICAgIHRoaXMuc3RlcEluZGV4ID0gKHRoaXMuc3RlcEluZGV4ICsgMSkgJSBNRUxPRFlfTk9URVMubGVuZ3RoO1xuXG4gICAgdGhpcy5jYWxsaW9wZVRpbWVyID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5zY2hlZHVsZU5leHRTdGVwKCk7XG4gICAgfSwgc3RlcE1zKTtcbiAgfVxuXG4gIHByaXZhdGUgcGxheUNhbGxpb3BlU3RlcChpZHg6IG51bWJlciwgc3RlcFNlYzogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3QgYmdtR2FpbiA9IHRoaXMubWFuYWdlci5iZ21HYWluO1xuICAgIGlmICghY3R4IHx8ICFiZ21HYWluIHx8IGN0eC5zdGF0ZSAhPT0gJ3J1bm5pbmcnIHx8IHRoaXMubWFuYWdlci5pc011dGVkKCkpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3QgbWVsb2R5ID0gTUVMT0RZX05PVEVTW2lkeF07XG4gICAgY29uc3QgYmFzcyA9IEJBU1NfTk9URVNbaWR4XTtcblxuICAgIGlmIChtZWxvZHkgPiAwKSB7XG4gICAgICB0aGlzLnBsYXlQaXBlTm90ZShjdHgsIGJnbUdhaW4sIG1pZGlUb0ZyZXEobWVsb2R5KSwgbm93LCBzdGVwU2VjICogMC44OCwgMC4xNiwgdHJ1ZSk7XG4gICAgfVxuICAgIGlmIChiYXNzID4gMCkge1xuICAgICAgY29uc3QgaXNPb20gPSBpZHggJSAyID09PSAwO1xuICAgICAgdGhpcy5wbGF5UGlwZU5vdGUoXG4gICAgICAgIGN0eCxcbiAgICAgICAgYmdtR2FpbixcbiAgICAgICAgbWlkaVRvRnJlcShiYXNzKSxcbiAgICAgICAgbm93LFxuICAgICAgICBzdGVwU2VjICogKGlzT29tID8gMC43MiA6IDAuNDUpLFxuICAgICAgICBpc09vbSA/IDAuMTQgOiAwLjA4LFxuICAgICAgICBmYWxzZVxuICAgICAgKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHBsYXlQaXBlTm90ZShcbiAgICBjdHg6IEF1ZGlvQ29udGV4dCxcbiAgICBkZXN0OiBBdWRpb05vZGUsXG4gICAgZnJlcTogbnVtYmVyLFxuICAgIHN0YXJ0VGltZTogbnVtYmVyLFxuICAgIGR1cjogbnVtYmVyLFxuICAgIHBlYWtHYWluOiBudW1iZXIsXG4gICAgaXNMZWFkOiBib29sZWFuXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IG9zYzEgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IG9zYzIgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGZpbHRlciA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICBjb25zdCBlbnYgPSBjdHguY3JlYXRlR2FpbigpO1xuXG4gICAgb3NjMS50eXBlID0gaXNMZWFkID8gJ3RyaWFuZ2xlJyA6ICdzYXd0b290aCc7XG4gICAgb3NjMi50eXBlID0gaXNMZWFkID8gJ3NpbmUnIDogJ3RyaWFuZ2xlJztcblxuICAgIG9zYzEuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGZyZXEsIHN0YXJ0VGltZSk7XG4gICAgLy8gU2xpZ2h0IHN0ZWFtLXBpcGUgZGV0dW5lICYgb2N0YXZlIHNoaW1tZXIgZm9yIGF1dGhlbnRpYyBjYWxsaW9wZSBjaGFyYWN0ZXJcbiAgICBvc2MyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShpc0xlYWQgPyBmcmVxICogMi4wMDMgOiBmcmVxICogMS4wMDQsIHN0YXJ0VGltZSk7XG5cbiAgICBmaWx0ZXIudHlwZSA9ICdsb3dwYXNzJztcbiAgICBmaWx0ZXIuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGlzTGVhZCA/IDI2MDAgOiA4NTAsIHN0YXJ0VGltZSk7XG4gICAgZmlsdGVyLlEuc2V0VmFsdWVBdFRpbWUoMS4yLCBzdGFydFRpbWUpO1xuXG4gICAgY29uc3Qgb3NjMkdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYzJHYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoaXNMZWFkID8gMC4yOCA6IDAuMzUsIHN0YXJ0VGltZSk7XG5cbiAgICBlbnYuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMDEsIHN0YXJ0VGltZSk7XG4gICAgZW52LmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUocGVha0dhaW4sIHN0YXJ0VGltZSArIDAuMDE0KTtcbiAgICBlbnYuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKHBlYWtHYWluICogMC42NSwgc3RhcnRUaW1lICsgZHVyICogMC42NSk7XG4gICAgZW52LmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHN0YXJ0VGltZSArIGR1cik7XG5cbiAgICBvc2MxLmNvbm5lY3QoZmlsdGVyKTtcbiAgICBvc2MyLmNvbm5lY3Qob3NjMkdhaW4pO1xuICAgIG9zYzJHYWluLmNvbm5lY3QoZmlsdGVyKTtcbiAgICBmaWx0ZXIuY29ubmVjdChlbnYpO1xuICAgIGVudi5jb25uZWN0KGRlc3QpO1xuXG4gICAgb3NjMS5zdGFydChzdGFydFRpbWUpO1xuICAgIG9zYzIuc3RhcnQoc3RhcnRUaW1lKTtcbiAgICBvc2MxLnN0b3Aoc3RhcnRUaW1lICsgZHVyICsgMC4wMik7XG4gICAgb3NjMi5zdG9wKHN0YXJ0VGltZSArIGR1ciArIDAuMDIpO1xuICB9XG5cbiAgcHVibGljIHBsYXlDbGljaygpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1hbmFnZXIuY29udGV4dDtcbiAgICBjb25zdCBzZnhHYWluID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIXNmeEdhaW4gfHwgdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB2b2lkIGN0eC5yZXN1bWUoKTtcblxuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDUyMCwgbm93KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMjQwLCBub3cgKyAwLjA0NSk7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4xOCwgbm93KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4wNSk7XG5cbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC4wNTUpO1xuICB9XG5cbiAgcHVibGljIHBsYXlUaWNrKHBpdGNoRmFjdG9yID0gMS4wKTogdm9pZCB7XG4gICAgY29uc3QgcGVyZk5vdyA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgIGlmIChwZXJmTm93IC0gdGhpcy5sYXN0VGlja0F0IDwgNDIpIHJldHVybjtcbiAgICB0aGlzLmxhc3RUaWNrQXQgPSBwZXJmTm93O1xuXG4gICAgY29uc3QgY3R4ID0gdGhpcy5tYW5hZ2VyLmNvbnRleHQ7XG4gICAgY29uc3Qgc2Z4R2FpbiA9IHRoaXMubWFuYWdlci5zZnhHYWluO1xuICAgIGlmICghY3R4IHx8ICFzZnhHYWluIHx8IHRoaXMubWFuYWdlci5pc011dGVkKCkpIHJldHVybjtcbiAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykgdm9pZCBjdHgucmVzdW1lKCk7XG5cbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzcXVhcmUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoNzgwICogcGl0Y2hGYWN0b3IsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDM0MCAqIHBpdGNoRmFjdG9yLCBub3cgKyAwLjAyMik7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wOSwgbm93KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4wMjUpO1xuXG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuMDMpO1xuICB9XG5cbiAgcHVibGljIHBsYXlSb3dFeGFjdCgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1hbmFnZXIuY29udGV4dDtcbiAgICBjb25zdCBzZnhHYWluID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIXNmeEdhaW4gfHwgdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB2b2lkIGN0eC5yZXN1bWUoKTtcblxuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBub3RlcyA9IFs4ODAsIDExNzQuNjZdO1xuICAgIG5vdGVzLmZvckVhY2goKGYsIGkpID0+IHtcbiAgICAgIGNvbnN0IHQgPSBub3cgKyBpICogMC4wNTU7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZiwgdCk7XG4gICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIHQpO1xuICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMTYsIHQgKyAwLjAxKTtcbiAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4xOCk7XG4gICAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgIG9zYy5zdGFydCh0KTtcbiAgICAgIG9zYy5zdG9wKHQgKyAwLjIpO1xuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlFcnJvcigpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1hbmFnZXIuY29udGV4dDtcbiAgICBjb25zdCBzZnhHYWluID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIXNmeEdhaW4gfHwgdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB2b2lkIGN0eC5yZXN1bWUoKTtcblxuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3Nhd3Rvb3RoJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDE5NSwgbm93KTtcbiAgICBvc2MuZnJlcXVlbmN5LmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDE0NSwgbm93ICsgMC4xNik7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4xNiwgbm93KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4xOCk7XG5cbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC4yKTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Q2VsZWJyYXRlKCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMubWFuYWdlci5jb250ZXh0O1xuICAgIGNvbnN0IHNmeEdhaW4gPSB0aGlzLm1hbmFnZXIuc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhc2Z4R2FpbiB8fCB0aGlzLm1hbmFnZXIuaXNNdXRlZCgpKSByZXR1cm47XG4gICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHZvaWQgY3R4LnJlc3VtZSgpO1xuXG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIC8vIFNwYXJrbGluZyBjYWxsaW9wZSBjZWxlYnJhdGlvbiBmYW5mYXJlIChDNSAtIEU1IC0gRzUgLSBDNiAtIEU2KVxuICAgIGNvbnN0IGZyZXFzID0gWzUyMy4yNSwgNjU5LjI1LCA3ODMuOTksIDEwNDYuNSwgMTMxOC41MV07XG4gICAgZnJlcXMuZm9yRWFjaCgoZiwgaSkgPT4ge1xuICAgICAgY29uc3QgdCA9IG5vdyArIGkgKiAwLjA3NTtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBvc2MyID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgb3NjMi50eXBlID0gJ3NpbmUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmLCB0KTtcbiAgICAgIG9zYzIuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGYgKiAyLCB0KTtcblxuICAgICAgY29uc3QgZHVyID0gaSA9PT0gZnJlcXMubGVuZ3RoIC0gMSA/IDAuNTUgOiAwLjIyO1xuICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCB0KTtcbiAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjIyLCB0ICsgMC4wMTUpO1xuICAgICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIHQgKyBkdXIpO1xuXG4gICAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICAgIG9zYzIuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgIG9zYy5zdGFydCh0KTtcbiAgICAgIG9zYzIuc3RhcnQodCk7XG4gICAgICBvc2Muc3RvcCh0ICsgZHVyICsgMC4wMyk7XG4gICAgICBvc2MyLnN0b3AodCArIGR1ciArIDAuMDMpO1xuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlBbGFybSgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1hbmFnZXIuY29udGV4dDtcbiAgICBjb25zdCBzZnhHYWluID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIXNmeEdhaW4gfHwgdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB2b2lkIGN0eC5yZXN1bWUoKTtcblxuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAvLyBEcmFtYXRpYyBjYXJuaXZhbCBicmFzcyBrbGF4b24gZG91YmxlLWJsYXN0IGZvciBIaWRkZW4gV2VpZ2h0IFNoaWZ0IVxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7XG4gICAgICBjb25zdCB0ID0gbm93ICsgaSAqIDAuMTc7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgY29uc3QgZmlsdGVyID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG5cbiAgICAgIG9zYy50eXBlID0gJ3Nhd3Rvb3RoJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoaSAlIDIgPT09IDAgPyA1ODcuMzMgOiA0NDAsIHQpO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZShpICUgMiA9PT0gMCA/IDUyMCA6IDM5MCwgdCArIDAuMTMpO1xuXG4gICAgICBmaWx0ZXIudHlwZSA9ICdiYW5kcGFzcyc7XG4gICAgICBmaWx0ZXIuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDExMDAsIHQpO1xuICAgICAgZmlsdGVyLlEuc2V0VmFsdWVBdFRpbWUoMi41LCB0KTtcblxuICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCB0KTtcbiAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjMyLCB0ICsgMC4wMTUpO1xuICAgICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIHQgKyAwLjE0KTtcblxuICAgICAgb3NjLmNvbm5lY3QoZmlsdGVyKTtcbiAgICAgIGZpbHRlci5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgb3NjLnN0YXJ0KHQpO1xuICAgICAgb3NjLnN0b3AodCArIDAuMTYpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBwbGF5QXVkaXRDb21wbGV0ZSgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1hbmFnZXIuY29udGV4dDtcbiAgICBjb25zdCBzZnhHYWluID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIXNmeEdhaW4gfHwgdGhpcy5tYW5hZ2VyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB2b2lkIGN0eC5yZXN1bWUoKTtcblxuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBjaG9yZCA9IFs1MjMuMjUsIDY1OS4yNSwgNzgzLjk5LCAxMDQ2LjVdO1xuICAgIGNob3JkLmZvckVhY2goKGYsIGlkeCkgPT4ge1xuICAgICAgY29uc3QgdCA9IG5vdyArIGlkeCAqIDAuMDQ7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBvc2MudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGYsIHQpO1xuICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCB0KTtcbiAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjE4LCB0ICsgMC4wMik7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuNzUpO1xuICAgICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICBvc2Muc3RhcnQodCk7XG4gICAgICBvc2Muc3RvcCh0ICsgMC43OCk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICB0aGlzLnN0b3BDYWxsaW9wZSgpO1xuICAgIHRoaXMubWFuYWdlci5kaXNwb3NlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IEF1ZGl0Q2FzZURlZiwgT3V0Y29tZURlZiwgVmVyZGljdCB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgQVVESVRfQ0FTRVM6IEF1ZGl0Q2FzZURlZltdID0gW1xuICB7XG4gICAgaWQ6ICdzcGlubmVyJyxcbiAgICB0aXRsZTogJ1JpZ2dlZCBQcml6ZSBTcGlubmVyJyxcbiAgICBzdWJ0aXRsZTogJ0Nhcm5pdmFsIFdoZWVsIFx1MjAyMiAkNS4wMCAvIFNwaW4nLFxuICAgIGJhZGdlVGV4dDogJ0NBU0UgIzAxJyxcbiAgICBpY29uUGF0aDogJ2Fzc2V0cy9zcHJpdGVzL2ljb25fc3Bpbm5lci5wbmcnLFxuICAgIGNvc3RMYWJlbDogJ1RpY2tldCBDb3N0OiAkNS4wMCcsXG4gICAgdGlja2V0Q29zdDogNSxcbiAgICBkZXNjcmlwdGlvbjpcbiAgICAgICdCYXJrZXIgY2xhaW1zIHRoaXMgNC1zZWN0b3Igd2hlZWwgYmVhdHMgdGhlIGhvdXNlLiBBdWRpdCBpdHMgYWR2ZXJ0aXNlZCBvZGRzXHUyMDE0YW5kIHdhdGNoIGNsb3NlbHkgdGhyb3VnaCAxLDAwMCBzcGlucyBmb3IgbWVjaGFuaWNhbCB0YW1wZXJpbmchJyxcbiAgICBvdXRjb21lczogW1xuICAgICAge1xuICAgICAgICBpZDogJ2phY2twb3QnLFxuICAgICAgICBsYWJlbDogJ0phY2twb3QgKCQyMCBQcml6ZSknLFxuICAgICAgICBzaG9ydExhYmVsOiAnSkFDS1BPVCcsXG4gICAgICAgIGdyb3NzUGF5b3V0OiAyMCxcbiAgICAgICAgbmV0UGF5b2ZmOiAxNSxcbiAgICAgICAgcHJvYmFiaWxpdHk6IDAuMSxcbiAgICAgICAgY29sb3I6ICcjZmZiNzAzJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnc21hbGwnLFxuICAgICAgICBsYWJlbDogJ1NtYWxsIFByaXplICgkOCBQcml6ZSknLFxuICAgICAgICBzaG9ydExhYmVsOiAnU01BTEwnLFxuICAgICAgICBncm9zc1BheW91dDogOCxcbiAgICAgICAgbmV0UGF5b2ZmOiAzLFxuICAgICAgICBwcm9iYWJpbGl0eTogMC4zLFxuICAgICAgICBjb2xvcjogJyMwNmQ2YTAnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdldmVuJyxcbiAgICAgICAgbGFiZWw6ICdCcmVhay1FdmVuICgkNSBCYWNrKScsXG4gICAgICAgIHNob3J0TGFiZWw6ICdFVkVOJyxcbiAgICAgICAgZ3Jvc3NQYXlvdXQ6IDUsXG4gICAgICAgIG5ldFBheW9mZjogMCxcbiAgICAgICAgcHJvYmFiaWxpdHk6IDAuMixcbiAgICAgICAgY29sb3I6ICcjNGNjOWYwJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYnVzdCcsXG4gICAgICAgIGxhYmVsOiAnQnVzdCAoJDAgUHJpemUpJyxcbiAgICAgICAgc2hvcnRMYWJlbDogJ0JVU1QnLFxuICAgICAgICBncm9zc1BheW91dDogMCxcbiAgICAgICAgbmV0UGF5b2ZmOiAtNSxcbiAgICAgICAgcHJvYmFiaWxpdHk6IDAuNCxcbiAgICAgICAgY29sb3I6ICcjZTYzOTQ2JyxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBzaGlmdEF0VHJpYWw6IDUwMCxcbiAgICBzaGlmdGVkT3V0Y29tZXM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdqYWNrcG90JyxcbiAgICAgICAgbGFiZWw6ICdKYWNrcG90ICgkMjAgUHJpemUpJyxcbiAgICAgICAgc2hvcnRMYWJlbDogJ0pBQ0tQT1QnLFxuICAgICAgICBncm9zc1BheW91dDogMjAsXG4gICAgICAgIG5ldFBheW9mZjogMTUsXG4gICAgICAgIHByb2JhYmlsaXR5OiAwLjA0LFxuICAgICAgICBjb2xvcjogJyNmZmI3MDMnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdzbWFsbCcsXG4gICAgICAgIGxhYmVsOiAnU21hbGwgUHJpemUgKCQ4IFByaXplKScsXG4gICAgICAgIHNob3J0TGFiZWw6ICdTTUFMTCcsXG4gICAgICAgIGdyb3NzUGF5b3V0OiA4LFxuICAgICAgICBuZXRQYXlvZmY6IDMsXG4gICAgICAgIHByb2JhYmlsaXR5OiAwLjIsXG4gICAgICAgIGNvbG9yOiAnIzA2ZDZhMCcsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2V2ZW4nLFxuICAgICAgICBsYWJlbDogJ0JyZWFrLUV2ZW4gKCQ1IEJhY2spJyxcbiAgICAgICAgc2hvcnRMYWJlbDogJ0VWRU4nLFxuICAgICAgICBncm9zc1BheW91dDogNSxcbiAgICAgICAgbmV0UGF5b2ZmOiAwLFxuICAgICAgICBwcm9iYWJpbGl0eTogMC4xNixcbiAgICAgICAgY29sb3I6ICcjNGNjOWYwJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYnVzdCcsXG4gICAgICAgIGxhYmVsOiAnQnVzdCAoJDAgUHJpemUpJyxcbiAgICAgICAgc2hvcnRMYWJlbDogJ0JVU1QnLFxuICAgICAgICBncm9zc1BheW91dDogMCxcbiAgICAgICAgbmV0UGF5b2ZmOiAtNSxcbiAgICAgICAgcHJvYmFiaWxpdHk6IDAuNixcbiAgICAgICAgY29sb3I6ICcjZTYzOTQ2JyxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBzaGlmdEFsZXJ0VGl0bGU6ICdISURERU4gV0VJR0hUIERFVEVDVEVEIScsXG4gICAgc2hpZnRBbGVydERldGFpbDpcbiAgICAgICdBdCBUcmlhbCA1MDAsIGEgbWFnbmV0aWMgbGVhZCB3ZWlnaHQgY2xhbXBlZCBvbnRvIHRoZSBCVVNUIHNlY3RvciEgUHJvYmFiaWxpdGllcyBzaGlmdGVkXHUyMDE0cmVjYWxjdWxhdGUgdGhlIG5ldyBFeHBlY3RlZCBWYWx1ZSBhbmQgVmVyZGljdCB0byBjb250aW51ZS4nLFxuICB9LFxuICB7XG4gICAgaWQ6ICdyYWZmbGUnLFxuICAgIHRpdGxlOiAnR29sZGVuIFJhZmZsZSBUaWNrZXQnLFxuICAgIHN1YnRpdGxlOiAnTWlkd2F5IERyYXdpbmcgXHUyMDIyICQxMC4wMCAvIFRpY2tldCcsXG4gICAgYmFkZ2VUZXh0OiAnQ0FTRSAjMDInLFxuICAgIGljb25QYXRoOiAnYXNzZXRzL3Nwcml0ZXMvaWNvbl9yYWZmbGUucG5nJyxcbiAgICBjb3N0TGFiZWw6ICdUaWNrZXQgQ29zdDogJDEwLjAwJyxcbiAgICB0aWNrZXRDb3N0OiAxMCxcbiAgICBkZXNjcmlwdGlvbjpcbiAgICAgICdBIGdsZWFtaW5nICQ1MDAgR3JhbmQgUHJpemUgZHJhd3MgY3Jvd2RzIHRvIHRoZSByYWZmbGUgZHJ1bS4gTXVsdGlwbHkgZWFjaCBuZXQgcGF5b3V0IGJ5IGl0cyBleGFjdCB0aWNrZXQgcHJvYmFiaWxpdHkgdG8gdW5jb3ZlciB0aGUgdHJ1ZSBob3VzZSBlZGdlLicsXG4gICAgb3V0Y29tZXM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdncmFuZCcsXG4gICAgICAgIGxhYmVsOiAnR3JhbmQgUHJpemUgKCQ1MDApJyxcbiAgICAgICAgc2hvcnRMYWJlbDogJ0dSQU5EJyxcbiAgICAgICAgZ3Jvc3NQYXlvdXQ6IDUwMCxcbiAgICAgICAgbmV0UGF5b2ZmOiA0OTAsXG4gICAgICAgIHByb2JhYmlsaXR5OiAwLjAwNSxcbiAgICAgICAgY29sb3I6ICcjZmZiNzAzJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAncnVubmVyJyxcbiAgICAgICAgbGFiZWw6ICdSdW5uZXItVXAgKCQxMDApJyxcbiAgICAgICAgc2hvcnRMYWJlbDogJ1JVTk5FUicsXG4gICAgICAgIGdyb3NzUGF5b3V0OiAxMDAsXG4gICAgICAgIG5ldFBheW9mZjogOTAsXG4gICAgICAgIHByb2JhYmlsaXR5OiAwLjAyNSxcbiAgICAgICAgY29sb3I6ICcjMDZkNmEwJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnY29uc29sYXRpb24nLFxuICAgICAgICBsYWJlbDogJ0NvbnNvbGF0aW9uICgkMjApJyxcbiAgICAgICAgc2hvcnRMYWJlbDogJ0NPTlNPTCcsXG4gICAgICAgIGdyb3NzUGF5b3V0OiAyMCxcbiAgICAgICAgbmV0UGF5b2ZmOiAxMCxcbiAgICAgICAgcHJvYmFiaWxpdHk6IDAuMTcsXG4gICAgICAgIGNvbG9yOiAnIzRjYzlmMCcsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ25vbmUnLFxuICAgICAgICBsYWJlbDogJ05vIFByaXplICgkMCknLFxuICAgICAgICBzaG9ydExhYmVsOiAnTk8gUFJJWkUnLFxuICAgICAgICBncm9zc1BheW91dDogMCxcbiAgICAgICAgbmV0UGF5b2ZmOiAtMTAsXG4gICAgICAgIHByb2JhYmlsaXR5OiAwLjgsXG4gICAgICAgIGNvbG9yOiAnI2U2Mzk0NicsXG4gICAgICB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ3dhcnJhbnR5JyxcbiAgICB0aXRsZTogJ0V4dGVuZGVkIFdhcnJhbnR5IE9mZmVyJyxcbiAgICBzdWJ0aXRsZTogJ0dhZGdldCBTaGllbGQgXHUyMDIyICQ2MC4wMCBQcmVtaXVtJyxcbiAgICBiYWRnZVRleHQ6ICdDQVNFICMwMycsXG4gICAgaWNvblBhdGg6ICdhc3NldHMvc3ByaXRlcy9pY29uX3dhcnJhbnR5LnBuZycsXG4gICAgY29zdExhYmVsOiAnVXBmcm9udCBQcmVtaXVtOiAkNjAuMDAnLFxuICAgIHRpY2tldENvc3Q6IDYwLFxuICAgIGRlc2NyaXB0aW9uOlxuICAgICAgJ0NoZWNrb3V0IG9mZmVycyBhIDIteWVhciBFeHRlbmRlZCBXYXJyYW50eSBmb3IgJDYwIG9uIGEgJDQwMCBnYWRnZXQuIENvbXB1dGUgdGhlIGJ1eWVyXHUyMDE5cyBleGFjdCBsb25nLXJ1biBFeHBlY3RlZCBOZXQgVmFsdWUgb3ZlciAxLDAwMCBwb2xpY2llcy4nLFxuICAgIG91dGNvbWVzOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnbWFqb3InLFxuICAgICAgICBsYWJlbDogJ01ham9yIFJlcGxhY2VtZW50ICgkNDAwKScsXG4gICAgICAgIHNob3J0TGFiZWw6ICdNQUpPUiArJDM0MCcsXG4gICAgICAgIGdyb3NzUGF5b3V0OiA0MDAsXG4gICAgICAgIG5ldFBheW9mZjogMzQwLFxuICAgICAgICBwcm9iYWJpbGl0eTogMC4wNSxcbiAgICAgICAgY29sb3I6ICcjZmZiNzAzJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnbWlub3InLFxuICAgICAgICBsYWJlbDogJ01pbm9yIFJlcGFpciAoJDEyMCknLFxuICAgICAgICBzaG9ydExhYmVsOiAnTUlOT1IgKyQ2MCcsXG4gICAgICAgIGdyb3NzUGF5b3V0OiAxMjAsXG4gICAgICAgIG5ldFBheW9mZjogNjAsXG4gICAgICAgIHByb2JhYmlsaXR5OiAwLjE1LFxuICAgICAgICBjb2xvcjogJyMwNmQ2YTAnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdub2NsYWltJyxcbiAgICAgICAgbGFiZWw6ICdObyBDbGFpbSAoJDAgQ292ZXJlZCknLFxuICAgICAgICBzaG9ydExhYmVsOiAnTk8gQ0xBSU0gLSQ2MCcsXG4gICAgICAgIGdyb3NzUGF5b3V0OiAwLFxuICAgICAgICBuZXRQYXlvZmY6IC02MCxcbiAgICAgICAgcHJvYmFiaWxpdHk6IDAuOCxcbiAgICAgICAgY29sb3I6ICcjZTYzOTQ2JyxcbiAgICAgIH0sXG4gICAgXSxcbiAgfSxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRDYXNlQnlJZChpZDogc3RyaW5nKTogQXVkaXRDYXNlRGVmIHtcbiAgcmV0dXJuIEFVRElUX0NBU0VTLmZpbmQoKGMpID0+IGMuaWQgPT09IGlkKSA/PyBBVURJVF9DQVNFU1swXTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldEFjdGl2ZU91dGNvbWVzKGRlZjogQXVkaXRDYXNlRGVmLCBwaGFzZTogMSB8IDIpOiBPdXRjb21lRGVmW10ge1xuICBpZiAocGhhc2UgPT09IDIgJiYgZGVmLnNoaWZ0ZWRPdXRjb21lcykge1xuICAgIHJldHVybiBkZWYuc2hpZnRlZE91dGNvbWVzO1xuICB9XG4gIHJldHVybiBkZWYub3V0Y29tZXM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlVHJ1ZUV2KG91dGNvbWVzOiBPdXRjb21lRGVmW10pOiBudW1iZXIge1xuICBjb25zdCBzdW0gPSBvdXRjb21lcy5yZWR1Y2UoKGFjYywgbykgPT4gYWNjICsgby5uZXRQYXlvZmYgKiBvLnByb2JhYmlsaXR5LCAwKTtcbiAgcmV0dXJuIE1hdGgucm91bmQoc3VtICogMTAwMCkgLyAxMDAwO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0RXhwZWN0ZWRWZXJkaWN0KGV2OiBudW1iZXIpOiBWZXJkaWN0IHtcbiAgaWYgKE1hdGguYWJzKGV2KSA8IDAuMDA1KSByZXR1cm4gJ2ZhaXInO1xuICByZXR1cm4gZXYgPiAwID8gJ3BsYXllcicgOiAnaG91c2UnO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0TW9uZXkodmFsOiBudW1iZXIsIHNob3dQbHVzID0gdHJ1ZSk6IHN0cmluZyB7XG4gIGNvbnN0IGFicyA9IE1hdGguYWJzKHZhbCkudG9GaXhlZCgyKTtcbiAgaWYgKE1hdGguYWJzKHZhbCkgPCAwLjAwNSkgcmV0dXJuICckMC4wMCc7XG4gIGlmICh2YWwgPCAwKSByZXR1cm4gYC0kJHthYnN9YDtcbiAgcmV0dXJuIHNob3dQbHVzID8gYCskJHthYnN9YCA6IGAkJHthYnN9YDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBhcnNlTnVtZXJpY0lucHV0KHJhdzogc3RyaW5nKTogbnVtYmVyIHwgbnVsbCB7XG4gIGNvbnN0IGNsZWFuZWQgPSByYXcudHJpbSgpLnJlcGxhY2UoL1skLFxcc10vZywgJycpO1xuICBpZiAoIWNsZWFuZWQpIHJldHVybiBudWxsO1xuICBjb25zdCBuID0gTnVtYmVyKGNsZWFuZWQpO1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKG4pID8gbiA6IG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiB2ZXJkaWN0TGFiZWwodjogVmVyZGljdCk6IHN0cmluZyB7XG4gIHN3aXRjaCAodikge1xuICAgIGNhc2UgJ2ZhaXInOlxuICAgICAgcmV0dXJuICdGYWlyIEdhbWUgKEVWID0gMCknO1xuICAgIGNhc2UgJ3BsYXllcic6XG4gICAgICByZXR1cm4gJ1BsYXllci1GYXZvcmFibGUgKEVWID4gMCknO1xuICAgIGNhc2UgJ2hvdXNlJzpcbiAgICAgIHJldHVybiAnSG91c2UgRWRnZSAoRVYgPCAwKSc7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBjb21wdXRlVHJ1ZUV2LCBmb3JtYXRNb25leSwgZ2V0QWN0aXZlT3V0Y29tZXMgfSBmcm9tICcuL2Nhc2VzJztcbmltcG9ydCB0eXBlIHsgQXVkaXRDYXNlRGVmLCBDYXNlQXVkaXRTdGF0ZSB9IGZyb20gJy4vdHlwZXMnO1xuXG4vKipcbiAqIFJlbmRlcnMgdGhlIGxpdmUgMSwwMDAtVHJpYWwgTW9udGUgQ2FybG8gQ29udmVyZ2VuY2UgQ3VydmUuXG4gKiBQbG90cyBydW5uaW5nIGF2ZXJhZ2UgcHJvZml0IHBlciB0cmlhbCBhZ2FpbnN0IHRoZSBwbGF5ZXIncyBwcmVkaWN0ZWQgRVZcbiAqIGRhc2hlZCBob3Jpem9udGFsIGxpbmUgKGFuZCBmb3IgdGhlIFJpZ2dlZCBTcGlubmVyLCBzaG93cyB0aGUgVHJpYWwgNTAwXG4gKiBIaWRkZW4gV2VpZ2h0IFNoaWZ0IGRpdmlkZXIgKyBQaGFzZSAyIHBvc3Qtc2hpZnQgY29udmVyZ2VuY2UgY3VydmUpLlxuICovXG5leHBvcnQgY2xhc3MgQ29udmVyZ2VuY2VDaGFydFJlbmRlcmVyIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIHdpZHRoID0gNDYwO1xuICBwcml2YXRlIGhlaWdodCA9IDIyMDtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjdHgpIHRocm93IG5ldyBFcnJvcignQ291bGQgbm90IGFjcXVpcmUgMkQgY29udGV4dCBmb3IgY29udmVyZ2VuY2UgY2hhcnQnKTtcbiAgICB0aGlzLmN0eCA9IGN0eDtcbiAgICB0aGlzLnJlc2l6ZSgpO1xuICB9XG5cbiAgcHVibGljIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgdyA9IE1hdGgubWF4KDI0MCwgTWF0aC5mbG9vcihyZWN0LndpZHRoIHx8IDQ2MCkpO1xuICAgIGNvbnN0IGggPSBNYXRoLm1heCgxNzAsIE1hdGguZmxvb3IocmVjdC5oZWlnaHQgfHwgMjIwKSk7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgdGhpcy53aWR0aCA9IHc7XG4gICAgdGhpcy5oZWlnaHQgPSBoO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5mbG9vcih3ICogZHByKTtcbiAgICB0aGlzLmNhbnZhcy5oZWlnaHQgPSBNYXRoLmZsb29yKGggKiBkcHIpO1xuICAgIHRoaXMuY3R4LnNldFRyYW5zZm9ybShkcHIsIDAsIDAsIGRwciwgMCwgMCk7XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKGRlZjogQXVkaXRDYXNlRGVmLCBhdWRpdDogQ2FzZUF1ZGl0U3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCB3ID0gdGhpcy53aWR0aDtcbiAgICBjb25zdCBoID0gdGhpcy5oZWlnaHQ7XG5cbiAgICBjb25zdCBwYWRMZWZ0ID0gNTY7XG4gICAgY29uc3QgcGFkUmlnaHQgPSAxNjtcbiAgICBjb25zdCBwYWRUb3AgPSAyNjtcbiAgICBjb25zdCBwYWRCb3R0b20gPSAyODtcbiAgICBjb25zdCBwbG90VyA9IE1hdGgubWF4KDQwLCB3IC0gcGFkTGVmdCAtIHBhZFJpZ2h0KTtcbiAgICBjb25zdCBwbG90SCA9IE1hdGgubWF4KDQwLCBoIC0gcGFkVG9wIC0gcGFkQm90dG9tKTtcblxuICAgIC8vIERhcmsgbmF2eSBhY3R1YXJpYWwgYmx1ZXByaW50IHN1cmZhY2VcbiAgICBjdHguZmlsbFN0eWxlID0gJyMxMjE4MmQnO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIC8vIERldGVybWluZSBzZW5zaWJsZSBZIGJvdW5kc1xuICAgIGNvbnN0IHRydWVFdjEgPSBjb21wdXRlVHJ1ZUV2KGdldEFjdGl2ZU91dGNvbWVzKGRlZiwgMSkpO1xuICAgIGNvbnN0IHRydWVFdjIgPSBkZWYuc2hpZnRlZE91dGNvbWVzID8gY29tcHV0ZVRydWVFdihkZWYuc2hpZnRlZE91dGNvbWVzKSA6IHRydWVFdjE7XG5cbiAgICBsZXQgbWluWSA9IE1hdGgubWluKDAsIHRydWVFdjEsIHRydWVFdjIpO1xuICAgIGxldCBtYXhZID0gTWF0aC5tYXgoMCwgdHJ1ZUV2MSwgdHJ1ZUV2Mik7XG5cbiAgICAvLyBJbmNsdWRlIGRlZmF1bHQgYnJlYXRoaW5nIHJvb20gcGVyIGNhc2Ugc2NhbGVcbiAgICBjb25zdCBiYXNlU3BhbiA9IE1hdGgubWF4KDIuNSwgTWF0aC5hYnModHJ1ZUV2MSkgKiAxLjQsIE1hdGguYWJzKHRydWVFdjIpICogMS40KTtcbiAgICBtaW5ZIC09IGJhc2VTcGFuICogMC42NTtcbiAgICBtYXhZICs9IGJhc2VTcGFuICogMC42NTtcblxuICAgIC8vIEV4cGFuZCBnZW50bHkgZm9yIG9ic2VydmVkIGN1cnZlIHBvaW50cyAoY2xhbXBlZCBzbyBlYXJseSBodWdlIGphY2twb3Qgc3Bpa2VzIGRvbid0IGNydXNoIHRoZSBFViBsaW5lcylcbiAgICBjb25zdCBjbGFtcEJvdW5kID0gTWF0aC5tYXgoYmFzZVNwYW4gKiAzLjUsIE1hdGguYWJzKHRydWVFdjEpICogNCArIDgpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYXVkaXQuYXZnSGlzdG9yeS5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgdiA9IE1hdGgubWF4KC1jbGFtcEJvdW5kLCBNYXRoLm1pbihjbGFtcEJvdW5kLCBhdWRpdC5hdmdIaXN0b3J5W2ldKSk7XG4gICAgICBpZiAodiA8IG1pblkpIG1pblkgPSB2O1xuICAgICAgaWYgKHYgPiBtYXhZKSBtYXhZID0gdjtcbiAgICB9XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBhdWRpdC5waGFzZTJBdmdIaXN0b3J5Lmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCB2ID0gTWF0aC5tYXgoLWNsYW1wQm91bmQsIE1hdGgubWluKGNsYW1wQm91bmQsIGF1ZGl0LnBoYXNlMkF2Z0hpc3RvcnlbaV0pKTtcbiAgICAgIGlmICh2IDwgbWluWSkgbWluWSA9IHY7XG4gICAgICBpZiAodiA+IG1heFkpIG1heFkgPSB2O1xuICAgIH1cblxuICAgIGNvbnN0IHNwYW4gPSBNYXRoLm1heCgxLCBtYXhZIC0gbWluWSk7XG4gICAgbWluWSAtPSBzcGFuICogMC4wODtcbiAgICBtYXhZICs9IHNwYW4gKiAwLjA4O1xuXG4gICAgY29uc3QgeEZvclRyaWFsID0gKHRyaWFsOiBudW1iZXIpOiBudW1iZXIgPT5cbiAgICAgIHBhZExlZnQgKyAoTWF0aC5taW4oYXVkaXQubWF4VHJpYWxzLCBNYXRoLm1heCgwLCB0cmlhbCkpIC8gYXVkaXQubWF4VHJpYWxzKSAqIHBsb3RXO1xuXG4gICAgY29uc3QgeUZvclZhbCA9ICh2YWw6IG51bWJlcik6IG51bWJlciA9PiB7XG4gICAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5tYXgobWluWSwgTWF0aC5taW4obWF4WSwgdmFsKSk7XG4gICAgICBjb25zdCBub3JtID0gKGNsYW1wZWQgLSBtaW5ZKSAvIChtYXhZIC0gbWluWSk7XG4gICAgICByZXR1cm4gcGFkVG9wICsgKDEgLSBub3JtKSAqIHBsb3RIO1xuICAgIH07XG5cbiAgICAvLyBHcmlkIGxpbmVzIChob3Jpem9udGFsKVxuICAgIGNvbnN0IHlUaWNrcyA9IDQ7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICBjdHgudGV4dEFsaWduID0gJ3JpZ2h0JztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPD0geVRpY2tzOyBpKyspIHtcbiAgICAgIGNvbnN0IHQgPSBpIC8geVRpY2tzO1xuICAgICAgY29uc3QgdmFsID0gbWluWSArICgxIC0gdCkgKiAobWF4WSAtIG1pblkpO1xuICAgICAgY29uc3QgeSA9IHBhZFRvcCArIHQgKiBwbG90SDtcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC4wOCknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHBhZExlZnQsIHkpO1xuICAgICAgY3R4LmxpbmVUbyhwYWRMZWZ0ICsgcGxvdFcsIHkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjUzLCAyNDcsIDIzNCwgMC43MiknO1xuICAgICAgY3R4LmZpbGxUZXh0KGZvcm1hdE1vbmV5KHZhbCwgZmFsc2UpLCBwYWRMZWZ0IC0gNiwgeSk7XG4gICAgfVxuXG4gICAgLy8gR3JpZCBsaW5lcyAodmVydGljYWw6IDAsIDI1MCwgNTAwLCA3NTAsIDEwMDApXG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBmb3IgKGxldCB0ciA9IDA7IHRyIDw9IGF1ZGl0Lm1heFRyaWFsczsgdHIgKz0gMjUwKSB7XG4gICAgICBjb25zdCB4ID0geEZvclRyaWFsKHRyKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1NSwgMjU1LCAyNTUsIDAuMDcpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh4LCBwYWRUb3ApO1xuICAgICAgY3R4LmxpbmVUbyh4LCBwYWRUb3AgKyBwbG90SCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTMsIDI0NywgMjM0LCAwLjY4KSc7XG4gICAgICBjdHguZmlsbFRleHQoYCR7dHJ9YCwgeCwgcGFkVG9wICsgcGxvdEggKyA2KTtcbiAgICB9XG5cbiAgICAvLyAkMC4wMCBicmVhay1ldmVuIHJlZmVyZW5jZSBsaW5lXG4gICAgY29uc3QgemVyb1kgPSB5Rm9yVmFsKDApO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjUzLCAyNDcsIDIzNCwgMC4yOCknO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbNCwgNF0pO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjI7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8ocGFkTGVmdCwgemVyb1kpO1xuICAgIGN0eC5saW5lVG8ocGFkTGVmdCArIHBsb3RXLCB6ZXJvWSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBUcmlhbCA1MDAgdmVydGljYWwgbWFya2VyIGZvciBSaWdnZWQgU3Bpbm5lclxuICAgIGNvbnN0IHNoaWZ0VHJpYWwgPSBkZWYuc2hpZnRBdFRyaWFsO1xuICAgIGlmIChzaGlmdFRyaWFsICYmIGF1ZGl0LndlaWdodFNoaWZ0ZWQpIHtcbiAgICAgIGNvbnN0IHN4ID0geEZvclRyaWFsKHNoaWZ0VHJpYWwpO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZTYzOTQ2JztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgY3R4LnNldExpbmVEYXNoKFs1LCAzXSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHN4LCBwYWRUb3ApO1xuICAgICAgY3R4LmxpbmVUbyhzeCwgcGFkVG9wICsgcGxvdEgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcblxuICAgICAgY29uc3QgdGFnID0gJ1dFSUdIVCBTSElGVCAoVDUwMCknO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDlweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgY29uc3QgdHcgPSBjdHgubWVhc3VyZVRleHQodGFnKS53aWR0aCArIDEwO1xuICAgICAgY29uc3QgYnggPSBNYXRoLm1pbihwYWRMZWZ0ICsgcGxvdFcgLSB0dyAtIDQsIHN4ICsgNSk7XG4gICAgICBjb25zdCBieSA9IHBhZFRvcCArIDU7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjMwLCA1NywgNzAsIDAuOTIpJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5yb3VuZFJlY3QoYngsIGJ5LCB0dywgMTYsIDQpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZkZjdlYSc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KHRhZywgYnggKyA1LCBieSArIDguNSk7XG4gICAgfVxuXG4gICAgLy8gUHJlZGljdGVkIEVWIGRhc2hlZCBsaW5lKHMpXG4gICAgY29uc3QgcHJlZDEgPSBhdWRpdC5wcmVkaWN0ZWRFdlBoYXNlMTtcbiAgICBpZiAocHJlZDEgIT09IG51bGwpIHtcbiAgICAgIGNvbnN0IHkxID0geUZvclZhbChwcmVkMSk7XG4gICAgICBjb25zdCBlbmRYID0gc2hpZnRUcmlhbCAmJiBhdWRpdC53ZWlnaHRTaGlmdGVkID8geEZvclRyaWFsKHNoaWZ0VHJpYWwpIDogcGFkTGVmdCArIHBsb3RXO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmZiNzAzJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyLjI7XG4gICAgICBjdHguc2V0TGluZURhc2goWzcsIDVdKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocGFkTGVmdCwgeTEpO1xuICAgICAgY3R4LmxpbmVUbyhlbmRYLCB5MSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgICAvLyBMYWJlbFxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZiNzAzJztcbiAgICAgIGN0eC5mb250ID0gJzcwMCAxMHB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdib3R0b20nO1xuICAgICAgY3R4LmZpbGxUZXh0KGBQUkVEIEVWOiAke2Zvcm1hdE1vbmV5KHByZWQxKX1gLCBwYWRMZWZ0ICsgNiwgTWF0aC5tYXgocGFkVG9wICsgMTIsIHkxIC0gNCkpO1xuICAgIH1cblxuICAgIGNvbnN0IHByZWQyID0gYXVkaXQucHJlZGljdGVkRXZQaGFzZTI7XG4gICAgaWYgKHNoaWZ0VHJpYWwgJiYgYXVkaXQud2VpZ2h0U2hpZnRlZCAmJiBwcmVkMiAhPT0gbnVsbCkge1xuICAgICAgY29uc3QgeTIgPSB5Rm9yVmFsKHByZWQyKTtcbiAgICAgIGNvbnN0IHN0YXJ0WCA9IHhGb3JUcmlhbChzaGlmdFRyaWFsKTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2ZmNmI2Yic7XG4gICAgICBjdHgubGluZVdpZHRoID0gMi4yO1xuICAgICAgY3R4LnNldExpbmVEYXNoKFs3LCA1XSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHN0YXJ0WCwgeTIpO1xuICAgICAgY3R4LmxpbmVUbyhwYWRMZWZ0ICsgcGxvdFcsIHkyKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmNmI2Yic7XG4gICAgICBjdHguZm9udCA9ICc3MDAgMTBweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ2JvdHRvbSc7XG4gICAgICBjdHguZmlsbFRleHQoYE5FVyBFVjogJHtmb3JtYXRNb25leShwcmVkMil9YCwgcGFkTGVmdCArIHBsb3RXIC0gNiwgTWF0aC5tYXgocGFkVG9wICsgMTIsIHkyIC0gNCkpO1xuICAgIH1cblxuICAgIC8vIFBsb3QgY3VtdWxhdGl2ZSBydW5uaW5nIGF2ZXJhZ2UgY3VydmVcbiAgICBpZiAoYXVkaXQuYXZnSGlzdG9yeS5sZW5ndGggPiAwKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyM0Y2M5ZjAnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNDtcbiAgICAgIGN0eC5saW5lSm9pbiA9ICdyb3VuZCc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjb25zdCB0b3RhbFB0cyA9IGF1ZGl0LmF2Z0hpc3RvcnkubGVuZ3RoO1xuICAgICAgY29uc3Qgc3RyaWRlID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcih0b3RhbFB0cyAvIDMwMCkpO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0b3RhbFB0czsgaSArPSBzdHJpZGUpIHtcbiAgICAgICAgY29uc3QgeCA9IHhGb3JUcmlhbChpICsgMSk7XG4gICAgICAgIGNvbnN0IHkgPSB5Rm9yVmFsKGF1ZGl0LmF2Z0hpc3RvcnlbaV0pO1xuICAgICAgICBpZiAoaSA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgICAgZWxzZSBjdHgubGluZVRvKHgsIHkpO1xuICAgICAgfVxuICAgICAgLy8gQWx3YXlzIGluY2x1ZGUgbGFzdCBwb2ludFxuICAgICAgY29uc3QgbGFzdFggPSB4Rm9yVHJpYWwodG90YWxQdHMpO1xuICAgICAgY29uc3QgbGFzdFkgPSB5Rm9yVmFsKGF1ZGl0LmF2Z0hpc3RvcnlbdG90YWxQdHMgLSAxXSk7XG4gICAgICBjdHgubGluZVRvKGxhc3RYLCBsYXN0WSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIEdsb3dpbmcgaGVhZCBkb3RcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMobGFzdFgsIGxhc3RZLCA0LjIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZkZjdlYSc7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzRjYzlmMCc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIFBsb3QgUGhhc2UgMiBwb3N0LXNoaWZ0IHJ1bm5pbmcgYXZlcmFnZSBjdXJ2ZSAoZm9yIFJpZ2dlZCBTcGlubmVyIGFmdGVyIHRyaWFsIDUwMClcbiAgICBpZiAoc2hpZnRUcmlhbCAmJiBhdWRpdC5waGFzZTJBdmdIaXN0b3J5Lmxlbmd0aCA+IDApIHtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2ZmNmI2Yic7XG4gICAgICBjdHgubGluZVdpZHRoID0gMi40O1xuICAgICAgY3R4LmxpbmVKb2luID0gJ3JvdW5kJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGNvbnN0IHB0cyA9IGF1ZGl0LnBoYXNlMkF2Z0hpc3Rvcnk7XG4gICAgICBjb25zdCBzdHJpZGUgPSBNYXRoLm1heCgxLCBNYXRoLmZsb29yKHB0cy5sZW5ndGggLyAyMDApKTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgcHRzLmxlbmd0aDsgaSArPSBzdHJpZGUpIHtcbiAgICAgICAgY29uc3QgeCA9IHhGb3JUcmlhbChzaGlmdFRyaWFsICsgaSArIDEpO1xuICAgICAgICBjb25zdCB5ID0geUZvclZhbChwdHNbaV0pO1xuICAgICAgICBpZiAoaSA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgICAgZWxzZSBjdHgubGluZVRvKHgsIHkpO1xuICAgICAgfVxuICAgICAgY29uc3QgbHggPSB4Rm9yVHJpYWwoc2hpZnRUcmlhbCArIHB0cy5sZW5ndGgpO1xuICAgICAgY29uc3QgbHkgPSB5Rm9yVmFsKHB0c1twdHMubGVuZ3RoIC0gMV0pO1xuICAgICAgY3R4LmxpbmVUbyhseCwgbHkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGx4LCBseSwgNC4yLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNmZGY3ZWEnO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmZjZiNmInO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyBQbG90IGJvcmRlclxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1MywgMjQ3LCAyMzQsIDAuMjIpJztcbiAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgIGN0eC5zdHJva2VSZWN0KHBhZExlZnQsIHBhZFRvcCwgcGxvdFcsIHBsb3RIKTtcblxuICAgIC8vIFRvcC1sZWZ0IGNoYXJ0IHRpdGxlICYgbGVnZW5kXG4gICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBjdHguZmlsbFN0eWxlID0gJyNmZGY3ZWEnO1xuICAgIGN0eC5maWxsVGV4dCgnTElWRSBDT05WRVJHRU5DRSBDVVJWRSAoQVZHIFBST0ZJVCAvIFRSSUFMKScsIHBhZExlZnQsIDcpO1xuXG4gICAgLy8gRW1wdHkgc3RhdGUgcHJvbXB0XG4gICAgaWYgKGF1ZGl0LmF2Z0hpc3RvcnkubGVuZ3RoID09PSAwKSB7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjUzLCAyNDcsIDIzNCwgMC41NSknO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDExcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgIGN0eC5maWxsVGV4dCgnUFJFU1MgUExBWSBUTyBSVU4gMSwwMDAtVFJJQUwgTU9OVEUgQ0FSTE8gU0lNJywgcGFkTGVmdCArIHBsb3RXIC8gMiwgcGFkVG9wICsgcGxvdEggLyAyKTtcbiAgICB9XG4gIH1cbn1cbiIsICJpbnRlcmZhY2UgR3JhcGhQYXJ0aWNsZSB7XG4gIGtpbmQ6ICdncmFwaCcgfCAnY29uZmV0dGknO1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgcm90OiBudW1iZXI7XG4gIHZyb3Q6IG51bWJlcjtcbiAgc2NhbGU6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG4gIGNvbG9yOiBzdHJpbmc7XG4gIGN1cnZlU2VlZDogbnVtYmVyO1xuICB0cmVuZERvd246IGJvb2xlYW47XG59XG5cbmNvbnN0IENPTkZFVFRJX0NPTE9SUyA9IFsnI2ZmYjcwMycsICcjZTYzOTQ2JywgJyMwNmQ2YTAnLCAnIzRjYzlmMCcsICcjZmRmN2VhJ107XG5cbi8qKlxuICogRnVsbC12aWV3cG9ydCB0cmFuc3BhcmVudCBGWCBvdmVybGF5IHRoYXQgc2hvd2VycyB0aW55IGFuaW1hdGVkIGFjdHVhcmlhbFxuICogZ3JhcGhzIGFuZCBjYXJuaXZhbCBjb25mZXR0aSB3aGVuZXZlciB0aGUgcGxheWVyIG5haWxzIGFuIGV4YWN0IEVWIGNhbGN1bGF0aW9uLlxuICovXG5leHBvcnQgY2xhc3MgQWN0dWFyaWFsRnhPdmVybGF5IHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIHBhcnRpY2xlczogR3JhcGhQYXJ0aWNsZVtdID0gW107XG4gIHByaXZhdGUgd2lkdGggPSAxMjgwO1xuICBwcml2YXRlIGhlaWdodCA9IDcyMDtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjdHgpIHRocm93IG5ldyBFcnJvcignQ291bGQgbm90IGFjcXVpcmUgMkQgY29udGV4dCBmb3IgRlggY2FudmFzJyk7XG4gICAgdGhpcy5jdHggPSBjdHg7XG4gICAgdGhpcy5yZXNpemUoKTtcbiAgfVxuXG4gIHB1YmxpYyByZXNpemUoKTogdm9pZCB7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgdGhpcy53aWR0aCA9IHdpbmRvdy5pbm5lcldpZHRoO1xuICAgIHRoaXMuaGVpZ2h0ID0gd2luZG93LmlubmVySGVpZ2h0O1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcih0aGlzLndpZHRoICogZHByKSk7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcih0aGlzLmhlaWdodCAqIGRwcikpO1xuICAgIHRoaXMuY3R4LnNldFRyYW5zZm9ybShkcHIsIDAsIDAsIGRwciwgMCwgMCk7XG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlckV4YWN0RXZTaG93ZXIodHJlbmREb3duID0gdHJ1ZSk6IHZvaWQge1xuICAgIGNvbnN0IGNvdW50R3JhcGhzID0gMjQ7XG4gICAgY29uc3QgY291bnRDb25mZXR0aSA9IDQ0O1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudEdyYXBoczsgaSsrKSB7XG4gICAgICBjb25zdCBmcm9tVG9wID0gaSA8IDE0O1xuICAgICAgY29uc3QgeCA9IGZyb21Ub3BcbiAgICAgICAgPyBNYXRoLnJhbmRvbSgpICogdGhpcy53aWR0aFxuICAgICAgICA6IHRoaXMud2lkdGggKiAoMC4yICsgTWF0aC5yYW5kb20oKSAqIDAuNik7XG4gICAgICBjb25zdCB5ID0gZnJvbVRvcCA/IC0zMCAtIE1hdGgucmFuZG9tKCkgKiAxNDAgOiB0aGlzLmhlaWdodCAqIDAuNDg7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAga2luZDogJ2dyYXBoJyxcbiAgICAgICAgeCxcbiAgICAgICAgeSxcbiAgICAgICAgdng6IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIChmcm9tVG9wID8gMTIwIDogNDIwKSxcbiAgICAgICAgdnk6IGZyb21Ub3AgPyA4MCArIE1hdGgucmFuZG9tKCkgKiAxNTAgOiAtMjQwIC0gTWF0aC5yYW5kb20oKSAqIDI4MCxcbiAgICAgICAgcm90OiAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjksXG4gICAgICAgIHZyb3Q6IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDIuOCxcbiAgICAgICAgc2NhbGU6IDAuNjIgKyBNYXRoLnJhbmRvbSgpICogMC4zNixcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMi4zICsgTWF0aC5yYW5kb20oKSAqIDEuMSxcbiAgICAgICAgY29sb3I6IENPTkZFVFRJX0NPTE9SU1tpICUgQ09ORkVUVElfQ09MT1JTLmxlbmd0aF0sXG4gICAgICAgIGN1cnZlU2VlZDogTWF0aC5yYW5kb20oKSAqIDEwLFxuICAgICAgICB0cmVuZERvd246IGkgJSAzID09PSAwID8gIXRyZW5kRG93biA6IHRyZW5kRG93bixcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnRDb25mZXR0aTsgaSsrKSB7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAga2luZDogJ2NvbmZldHRpJyxcbiAgICAgICAgeDogTWF0aC5yYW5kb20oKSAqIHRoaXMud2lkdGgsXG4gICAgICAgIHk6IC0yMCAtIE1hdGgucmFuZG9tKCkgKiAxODAsXG4gICAgICAgIHZ4OiAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAxNjAsXG4gICAgICAgIHZ5OiAxMTAgKyBNYXRoLnJhbmRvbSgpICogMjEwLFxuICAgICAgICByb3Q6IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMixcbiAgICAgICAgdnJvdDogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogNyxcbiAgICAgICAgc2NhbGU6IDAuOCArIE1hdGgucmFuZG9tKCkgKiAwLjcsXG4gICAgICAgIGxpZmU6IDAsXG4gICAgICAgIG1heExpZmU6IDIuMiArIE1hdGgucmFuZG9tKCkgKiAxLjIsXG4gICAgICAgIGNvbG9yOiBDT05GRVRUSV9DT0xPUlNbaSAlIENPTkZFVFRJX0NPTE9SUy5sZW5ndGhdLFxuICAgICAgICBjdXJ2ZVNlZWQ6IDAsXG4gICAgICAgIHRyZW5kRG93bjogZmFsc2UsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlck1pbmlTcGFyayh4UmF0aW8gPSAwLjUsIHlSYXRpbyA9IDAuNSwgYWNjZW50ID0gJyMwNmQ2YTAnKTogdm9pZCB7XG4gICAgY29uc3QgY3ggPSB0aGlzLndpZHRoICogeFJhdGlvO1xuICAgIGNvbnN0IGN5ID0gdGhpcy5oZWlnaHQgKiB5UmF0aW87XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA4OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IChNYXRoLlBJICogMiAqIGkpIC8gOCArIE1hdGgucmFuZG9tKCkgKiAwLjQ7XG4gICAgICBjb25zdCBzcGQgPSAxMTAgKyBNYXRoLnJhbmRvbSgpICogMTQwO1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIGtpbmQ6IGkgJSAyID09PSAwID8gJ2dyYXBoJyA6ICdjb25mZXR0aScsXG4gICAgICAgIHg6IGN4LFxuICAgICAgICB5OiBjeSxcbiAgICAgICAgdng6IE1hdGguY29zKGFuZykgKiBzcGQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhbmcpICogc3BkIC0gOTAsXG4gICAgICAgIHJvdDogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMC42LFxuICAgICAgICB2cm90OiAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAzLjUsXG4gICAgICAgIHNjYWxlOiAwLjY1ICsgTWF0aC5yYW5kb20oKSAqIDAuMyxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMS4yNSArIE1hdGgucmFuZG9tKCkgKiAwLjQ1LFxuICAgICAgICBjb2xvcjogYWNjZW50LFxuICAgICAgICBjdXJ2ZVNlZWQ6IE1hdGgucmFuZG9tKCkgKiAxMCxcbiAgICAgICAgdHJlbmREb3duOiBhY2NlbnQgPT09ICcjZTYzOTQ2JyxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBhcnRpY2xlcy5sZW5ndGggPT09IDApIHJldHVybjtcblxuICAgIGNvbnN0IGdyYXZpdHkgPSAzODA7XG4gICAgZm9yIChsZXQgaSA9IHRoaXMucGFydGljbGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5wYXJ0aWNsZXNbaV07XG4gICAgICBwLmxpZmUgKz0gZHQ7XG4gICAgICBpZiAocC5saWZlID49IHAubWF4TGlmZSB8fCBwLnkgPiB0aGlzLmhlaWdodCArIDkwKSB7XG4gICAgICAgIHRoaXMucGFydGljbGVzLnNwbGljZShpLCAxKTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBwLnZ5ICs9IGdyYXZpdHkgKiBkdDtcbiAgICAgIHAudnggKj0gTWF0aC5wb3coMC45NiwgZHQgKiA2MCk7XG4gICAgICBwLnggKz0gcC52eCAqIGR0O1xuICAgICAgcC55ICs9IHAudnkgKiBkdDtcbiAgICAgIHAucm90ICs9IHAudnJvdCAqIGR0O1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyByZW5kZXIoKTogdm9pZCB7XG4gICAgdGhpcy5jdHguY2xlYXJSZWN0KDAsIDAsIHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KTtcbiAgICBpZiAodGhpcy5wYXJ0aWNsZXMubGVuZ3RoID09PSAwKSByZXR1cm47XG5cbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5wYXJ0aWNsZXMpIHtcbiAgICAgIGNvbnN0IGZhZGUgPSBNYXRoLm1heCgwLCAxIC0gTWF0aC5tYXgoMCwgKHAubGlmZSAtIHAubWF4TGlmZSAqIDAuNjUpIC8gKHAubWF4TGlmZSAqIDAuMzUpKSk7XG4gICAgICB0aGlzLmN0eC5zYXZlKCk7XG4gICAgICB0aGlzLmN0eC5nbG9iYWxBbHBoYSA9IGZhZGU7XG4gICAgICB0aGlzLmN0eC50cmFuc2xhdGUocC54LCBwLnkpO1xuICAgICAgdGhpcy5jdHgucm90YXRlKHAucm90KTtcbiAgICAgIHRoaXMuY3R4LnNjYWxlKHAuc2NhbGUsIHAuc2NhbGUpO1xuXG4gICAgICBpZiAocC5raW5kID09PSAnZ3JhcGgnKSB7XG4gICAgICAgIHRoaXMuZHJhd1RpbnlBY3R1YXJpYWxHcmFwaChwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuY3R4LmZpbGxTdHlsZSA9IHAuY29sb3I7XG4gICAgICAgIHRoaXMuY3R4LmZpbGxSZWN0KC01LCAtMywgMTAsIDYpO1xuICAgICAgfVxuICAgICAgdGhpcy5jdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RpbnlBY3R1YXJpYWxHcmFwaChwOiBHcmFwaFBhcnRpY2xlKTogdm9pZCB7XG4gICAgY29uc3QgdyA9IDQ0O1xuICAgIGNvbnN0IGggPSAzMjtcbiAgICBjb25zdCB4MCA9IC13IC8gMjtcbiAgICBjb25zdCB5MCA9IC1oIC8gMjtcblxuICAgIC8vIENyZWFtIGFjdHVhcmlhbCBjYXJkIGJhY2tpbmdcbiAgICB0aGlzLmN0eC5maWxsU3R5bGUgPSAnI2ZkZjdlYSc7XG4gICAgdGhpcy5jdHguc3Ryb2tlU3R5bGUgPSAnIzE0MTkyYic7XG4gICAgdGhpcy5jdHgubGluZVdpZHRoID0gMjtcbiAgICB0aGlzLmN0eC5iZWdpblBhdGgoKTtcbiAgICB0aGlzLmN0eC5yb3VuZFJlY3QoeDAsIHkwLCB3LCBoLCA0KTtcbiAgICB0aGlzLmN0eC5maWxsKCk7XG4gICAgdGhpcy5jdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBTdWJ0bGUgZ3JhcGggcGFwZXIgZ3JpZFxuICAgIHRoaXMuY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjAsIDI1LCA0MywgMC4xNCknO1xuICAgIHRoaXMuY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgdGhpcy5jdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgZ3ggPSB4MCArIDEwOyBneCA8IHgwICsgdzsgZ3ggKz0gMTApIHtcbiAgICAgIHRoaXMuY3R4Lm1vdmVUbyhneCwgeTAgKyA0KTtcbiAgICAgIHRoaXMuY3R4LmxpbmVUbyhneCwgeTAgKyBoIC0gNCk7XG4gICAgfVxuICAgIGZvciAobGV0IGd5ID0geTAgKyA5OyBneSA8IHkwICsgaDsgZ3kgKz0gOSkge1xuICAgICAgdGhpcy5jdHgubW92ZVRvKHgwICsgNCwgZ3kpO1xuICAgICAgdGhpcy5jdHgubGluZVRvKHgwICsgdyAtIDQsIGd5KTtcbiAgICB9XG4gICAgdGhpcy5jdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBEYXNoZWQgRVYgbGluZVxuICAgIGNvbnN0IHRhcmdldFkgPSBwLnRyZW5kRG93biA/IHkwICsgaCAtIDkgOiB5MCArIDEwO1xuICAgIHRoaXMuY3R4LnNhdmUoKTtcbiAgICB0aGlzLmN0eC5zdHJva2VTdHlsZSA9ICcjZmZiNzAzJztcbiAgICB0aGlzLmN0eC5zZXRMaW5lRGFzaChbMywgMl0pO1xuICAgIHRoaXMuY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgICB0aGlzLmN0eC5iZWdpblBhdGgoKTtcbiAgICB0aGlzLmN0eC5tb3ZlVG8oeDAgKyA1LCB0YXJnZXRZKTtcbiAgICB0aGlzLmN0eC5saW5lVG8oeDAgKyB3IC0gNSwgdGFyZ2V0WSk7XG4gICAgdGhpcy5jdHguc3Ryb2tlKCk7XG4gICAgdGhpcy5jdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gQ29udmVyZ2VuY2UgY3VydmVcbiAgICB0aGlzLmN0eC5zdHJva2VTdHlsZSA9IHAudHJlbmREb3duID8gJyNlNjM5NDYnIDogJyMwNmQ2YTAnO1xuICAgIHRoaXMuY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgdGhpcy5jdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgc3RlcCA9IDA7IHN0ZXAgPD0gNjsgc3RlcCsrKSB7XG4gICAgICBjb25zdCB0ID0gc3RlcCAvIDY7XG4gICAgICBjb25zdCBweCA9IHgwICsgNSArIHQgKiAodyAtIDEwKTtcbiAgICAgIGNvbnN0IGRhbXAgPSBNYXRoLmV4cCgtdCAqIDIuNik7XG4gICAgICBjb25zdCB3YXZlID0gTWF0aC5zaW4odCAqIDkgKyBwLmN1cnZlU2VlZCkgKiA4ICogZGFtcDtcbiAgICAgIGNvbnN0IHB5ID0gdGFyZ2V0WSArIHdhdmU7XG4gICAgICBpZiAoc3RlcCA9PT0gMCkgdGhpcy5jdHgubW92ZVRvKHB4LCBweSk7XG4gICAgICBlbHNlIHRoaXMuY3R4LmxpbmVUbyhweCwgcHkpO1xuICAgIH1cbiAgICB0aGlzLmN0eC5zdHJva2UoKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IGZvcm1hdE1vbmV5LCBnZXRBY3RpdmVPdXRjb21lcyB9IGZyb20gJy4vY2FzZXMnO1xuaW1wb3J0IHR5cGUgeyBBdWRpdENhc2VEZWYsIENhc2VBdWRpdFN0YXRlIH0gZnJvbSAnLi90eXBlcyc7XG5cbmludGVyZmFjZSBGbG9hdGluZ1RpY2tldCB7XG4gIGxhYmVsOiBzdHJpbmc7XG4gIGRlbHRhOiBudW1iZXI7XG4gIGNvbG9yOiBzdHJpbmc7XG4gIGFnZTogbnVtYmVyO1xufVxuXG4vKipcbiAqIFJlbmRlcnMgdGhlIHRvcC1kb3duIGFuaW1hdGVkIGNhcm5pdmFsIGNvbnRyYXB0aW9uIGZvciBlYWNoIGF1ZGl0IGNhc2U6XG4gKiAtIENhc2UgMTogUmlnZ2VkIFByaXplIFNwaW5uZXIgd2hlZWwgd2l0aCBwcm9iYWJpbGl0eS1zY2FsZWQgc2VjdG9ycyAmIFRyaWFsLTUwMCBoaWRkZW4gd2VpZ2h0XG4gKiAtIENhc2UgMjogR29sZGVuIFJhZmZsZSBUaWNrZXQgc3Bpbm5pbmcgYnJhc3MgZHJ1bSAmIGRyYXduIHRpY2tldCBwb3B1cFxuICogLSBDYXNlIDM6IEV4dGVuZGVkIFdhcnJhbnR5IHBvbGljeSBzY2FubmVyICYgYWN0dWFyaWFsIGNsYWltIHN0YW1wIGZlZWRcbiAqL1xuZXhwb3J0IGNsYXNzIFNpbVZpc3VhbFJlbmRlcmVyIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIHdpZHRoID0gMzAwO1xuICBwcml2YXRlIGhlaWdodCA9IDIyMDtcblxuICBwcml2YXRlIHdoZWVsQW5nbGUgPSAwO1xuICBwcml2YXRlIHdoZWVsVmVsID0gMDtcbiAgcHJpdmF0ZSBmbGFwcGVyS2ljayA9IDA7XG4gIHByaXZhdGUgZHJ1bUFuZ2xlID0gMDtcbiAgcHJpdmF0ZSBzY2FuUGhhc2UgPSAwO1xuICBwcml2YXRlIHdlaWdodFB1bHNlID0gMDtcbiAgcHJpdmF0ZSByZWNlbnRUaWNrZXRzOiBGbG9hdGluZ1RpY2tldFtdID0gW107XG4gIHByaXZhdGUgbGFzdFRyaWFsc1NlZW4gPSAtMTtcbiAgcHJpdmF0ZSBsYXN0Q2FzZUlkID0gJyc7XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0NvdWxkIG5vdCBhY3F1aXJlIDJEIGNvbnRleHQgZm9yIHNpbSB2aXN1YWwnKTtcbiAgICB0aGlzLmN0eCA9IGN0eDtcbiAgICB0aGlzLnJlc2l6ZSgpO1xuICB9XG5cbiAgcHVibGljIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgdyA9IE1hdGgubWF4KDIwMCwgTWF0aC5mbG9vcihyZWN0LndpZHRoIHx8IDMwMCkpO1xuICAgIGNvbnN0IGggPSBNYXRoLm1heCgxNjAsIE1hdGguZmxvb3IocmVjdC5oZWlnaHQgfHwgMjIwKSk7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgdGhpcy53aWR0aCA9IHc7XG4gICAgdGhpcy5oZWlnaHQgPSBoO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5mbG9vcih3ICogZHByKTtcbiAgICB0aGlzLmNhbnZhcy5oZWlnaHQgPSBNYXRoLmZsb29yKGggKiBkcHIpO1xuICAgIHRoaXMuY3R4LnNldFRyYW5zZm9ybShkcHIsIDAsIDAsIGRwciwgMCwgMCk7XG4gIH1cblxuICBwdWJsaWMgb25UcmlhbERyYXduKFxuICAgIGRlZjogQXVkaXRDYXNlRGVmLFxuICAgIGF1ZGl0OiBDYXNlQXVkaXRTdGF0ZSxcbiAgICBzaW1TcGVlZDogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IG91dGNvbWVzID0gZ2V0QWN0aXZlT3V0Y29tZXMoZGVmLCBhdWRpdC5waGFzZSk7XG4gICAgY29uc3Qgb3V0ID0gb3V0Y29tZXMuZmluZCgobykgPT4gby5pZCA9PT0gYXVkaXQubGFzdE91dGNvbWVJZCkgPz8gb3V0Y29tZXNbMF07XG5cbiAgICBpZiAoZGVmLmlkID09PSAnc3Bpbm5lcicpIHtcbiAgICAgIC8vIFBvaW50IHdoZWVsIHJvdWdobHkgdG93YXJkIHRoZSBkcmF3biBzZWN0b3IgYXQgc2xvdyBzcGVlZCwgb3Igc3BpbiBmYXN0IGF0IGhpZ2ggc3BlZWRcbiAgICAgIGlmIChzaW1TcGVlZCA8PSAxKSB7XG4gICAgICAgIGxldCBjdW0gPSAwO1xuICAgICAgICBsZXQgdGFyZ2V0TWlkID0gMDtcbiAgICAgICAgZm9yIChjb25zdCBvIG9mIG91dGNvbWVzKSB7XG4gICAgICAgICAgaWYgKG8uaWQgPT09IG91dC5pZCkge1xuICAgICAgICAgICAgdGFyZ2V0TWlkID0gY3VtICsgby5wcm9iYWJpbGl0eSAqIDAuNTtcbiAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgIH1cbiAgICAgICAgICBjdW0gKz0gby5wcm9iYWJpbGl0eTtcbiAgICAgICAgfVxuICAgICAgICAvLyBUb3AgcG9pbnRlciBpcyBhdCAtUEkvMiwgc28gYWxpZ24gdGFyZ2V0TWlkIHRvIHRvcFxuICAgICAgICBjb25zdCB0YXJnZXRBbmdsZSA9IC1NYXRoLlBJIC8gMiAtIHRhcmdldE1pZCAqIE1hdGguUEkgKiAyO1xuICAgICAgICB0aGlzLndoZWVsQW5nbGUgPSB0YXJnZXRBbmdsZSArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuMDg7XG4gICAgICAgIHRoaXMud2hlZWxWZWwgPSA2LjU7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLndoZWVsVmVsID0gTWF0aC5taW4oMjgsIDEwICsgTWF0aC5sb2cxMChzaW1TcGVlZCkgKiA5KTtcbiAgICAgIH1cbiAgICAgIHRoaXMuZmxhcHBlcktpY2sgPSAxLjA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMucmVjZW50VGlja2V0cy51bnNoaWZ0KHtcbiAgICAgICAgbGFiZWw6IG91dC5zaG9ydExhYmVsLFxuICAgICAgICBkZWx0YTogb3V0Lm5ldFBheW9mZixcbiAgICAgICAgY29sb3I6IG91dC5jb2xvcixcbiAgICAgICAgYWdlOiAwLFxuICAgICAgfSk7XG4gICAgICBpZiAodGhpcy5yZWNlbnRUaWNrZXRzLmxlbmd0aCA+IDQpIHtcbiAgICAgICAgdGhpcy5yZWNlbnRUaWNrZXRzLnBvcCgpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoZHQ6IG51bWJlciwgc2ltUnVubmluZzogYm9vbGVhbiwgc2ltU3BlZWQ6IG51bWJlciwgYXVkaXQ6IENhc2VBdWRpdFN0YXRlKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubGFzdENhc2VJZCAhPT0gYXVkaXQuY2FzZUlkIHx8IGF1ZGl0LnRyaWFsc1J1biA8IHRoaXMubGFzdFRyaWFsc1NlZW4pIHtcbiAgICAgIHRoaXMucmVjZW50VGlja2V0cyA9IFtdO1xuICAgICAgdGhpcy53aGVlbFZlbCA9IDA7XG4gICAgICB0aGlzLmxhc3RDYXNlSWQgPSBhdWRpdC5jYXNlSWQ7XG4gICAgfVxuICAgIHRoaXMubGFzdFRyaWFsc1NlZW4gPSBhdWRpdC50cmlhbHNSdW47XG5cbiAgICBpZiAoc2ltUnVubmluZykge1xuICAgICAgY29uc3Qgc3BlZWRCb29zdCA9IDEgKyBNYXRoLmxvZzEwKE1hdGgubWF4KDEsIHNpbVNwZWVkKSkgKiAxLjQ7XG4gICAgICB0aGlzLndoZWVsQW5nbGUgKz0gKHRoaXMud2hlZWxWZWwgPiAxID8gdGhpcy53aGVlbFZlbCA6IDUuNSAqIHNwZWVkQm9vc3QpICogZHQ7XG4gICAgICB0aGlzLmRydW1BbmdsZSArPSAzLjggKiBzcGVlZEJvb3N0ICogZHQ7XG4gICAgICB0aGlzLnNjYW5QaGFzZSArPSAyLjYgKiBzcGVlZEJvb3N0ICogZHQ7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIEdlbnRsZSBpZGxlIGRyaWZ0IHNvIHN0YWdlIGZlZWxzIGFsaXZlXG4gICAgICB0aGlzLndoZWVsVmVsICo9IE1hdGgucG93KDAuODUsIGR0ICogNjApO1xuICAgICAgdGhpcy53aGVlbEFuZ2xlICs9ICgwLjE4ICsgdGhpcy53aGVlbFZlbCkgKiBkdDtcbiAgICAgIHRoaXMuZHJ1bUFuZ2xlICs9IDAuMzUgKiBkdDtcbiAgICAgIHRoaXMuc2NhblBoYXNlICs9IDAuNDUgKiBkdDtcbiAgICB9XG5cbiAgICB0aGlzLmZsYXBwZXJLaWNrID0gTWF0aC5tYXgoMCwgdGhpcy5mbGFwcGVyS2ljayAtIGR0ICogNi41KTtcbiAgICB0aGlzLndlaWdodFB1bHNlICs9IGR0ICogNC41O1xuXG4gICAgZm9yIChsZXQgaSA9IHRoaXMucmVjZW50VGlja2V0cy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgdGhpcy5yZWNlbnRUaWNrZXRzW2ldLmFnZSArPSBkdDtcbiAgICAgIGlmICh0aGlzLnJlY2VudFRpY2tldHNbaV0uYWdlID4gMi4yICYmIHRoaXMucmVjZW50VGlja2V0cy5sZW5ndGggPiAxKSB7XG4gICAgICAgIHRoaXMucmVjZW50VGlja2V0cy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlbmRlcihkZWY6IEF1ZGl0Q2FzZURlZiwgYXVkaXQ6IENhc2VBdWRpdFN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuaGVpZ2h0O1xuXG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIC8vIFN1YnRsZSBkYXJrIGNhcm5pdmFsLWJsdWVwcmludCByYWRpYWwgYmFja2Ryb3BcbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KHcgKiAwLjUsIGggKiAwLjUsIDE2LCB3ICogMC41LCBoICogMC41LCBNYXRoLm1heCh3LCBoKSAqIDAuNjUpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMjIyYzRmJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJyMxMjE4MmQnKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdywgaCk7XG5cbiAgICAvLyBTdWJ0bGUgYWN0dWFyaWFsIGdyaWQgbGluZXNcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNTUsIDI1NSwgMjU1LCAwLjA1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IHggPSAyMDsgeCA8IHc7IHggKz0gMjQpIHtcbiAgICAgIGN0eC5tb3ZlVG8oeCwgMCk7XG4gICAgICBjdHgubGluZVRvKHgsIGgpO1xuICAgIH1cbiAgICBmb3IgKGxldCB5ID0gMjA7IHkgPCBoOyB5ICs9IDI0KSB7XG4gICAgICBjdHgubW92ZVRvKDAsIHkpO1xuICAgICAgY3R4LmxpbmVUbyh3LCB5KTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgaWYgKGRlZi5pZCA9PT0gJ3NwaW5uZXInKSB7XG4gICAgICB0aGlzLnJlbmRlclNwaW5uZXJXaGVlbChkZWYsIGF1ZGl0KTtcbiAgICB9IGVsc2UgaWYgKGRlZi5pZCA9PT0gJ3JhZmZsZScpIHtcbiAgICAgIHRoaXMucmVuZGVyUmFmZmxlRHJ1bShkZWYsIGF1ZGl0KTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5yZW5kZXJXYXJyYW50eVNjYW5uZXIoZGVmLCBhdWRpdCk7XG4gICAgfVxuXG4gICAgLy8gTGFzdCBvdXRjb21lIHBpbGwgYXQgYm90dG9tXG4gICAgaWYgKGF1ZGl0Lmxhc3RPdXRjb21lSWQpIHtcbiAgICAgIGNvbnN0IG91dGNvbWVzID0gZ2V0QWN0aXZlT3V0Y29tZXMoZGVmLCBhdWRpdC5waGFzZSk7XG4gICAgICBjb25zdCBsYXN0ID0gb3V0Y29tZXMuZmluZCgobykgPT4gby5pZCA9PT0gYXVkaXQubGFzdE91dGNvbWVJZCk7XG4gICAgICBpZiAobGFzdCkge1xuICAgICAgICBjb25zdCBwaWxsVGV4dCA9IGBMQVNUOiAke2xhc3Quc2hvcnRMYWJlbH0gKCR7Zm9ybWF0TW9uZXkobGFzdC5uZXRQYXlvZmYpfSlgO1xuICAgICAgICBjdHguZm9udCA9ICc3MDAgMTFweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgICBjb25zdCB0dyA9IGN0eC5tZWFzdXJlVGV4dChwaWxsVGV4dCkud2lkdGggKyAyMDtcbiAgICAgICAgY29uc3QgcHggPSAodyAtIHR3KSAvIDI7XG4gICAgICAgIGNvbnN0IHB5ID0gaCAtIDI2O1xuXG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxNCwgMTksIDM2LCAwLjkpJztcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gbGFzdC5jb2xvcjtcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgucm91bmRSZWN0KHB4LCBweSwgdHcsIDIwLCAxMCk7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyNmZGY3ZWEnO1xuICAgICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgICAgY3R4LmZpbGxUZXh0KHBpbGxUZXh0LCB3IC8gMiwgcHkgKyAxMC41KTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclNwaW5uZXJXaGVlbChkZWY6IEF1ZGl0Q2FzZURlZiwgYXVkaXQ6IENhc2VBdWRpdFN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuaGVpZ2h0O1xuICAgIGNvbnN0IGN4ID0gdyAqIDAuNTtcbiAgICBjb25zdCBjeSA9IGggKiAwLjQ4O1xuICAgIGNvbnN0IHJhZGl1cyA9IE1hdGgubWluKHcgKiAwLjM2LCBoICogMC4zOSwgODYpO1xuICAgIGNvbnN0IG91dGNvbWVzID0gZ2V0QWN0aXZlT3V0Y29tZXMoZGVmLCBhdWRpdC5waGFzZSk7XG5cbiAgICAvLyBPdXRlciBtYXJxdWVlIGdsb3cgcmluZ1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoY3gsIGN5LCByYWRpdXMgKyA5LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMWIyMjNkJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBhdWRpdC53ZWlnaHRTaGlmdGVkID8gJyNlNjM5NDYnIDogJyNmZmI3MDMnO1xuICAgIGN0eC5saW5lV2lkdGggPSA0O1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gRHJhdyBwcm9wb3J0aW9uYWwgc2VjdG9yc1xuICAgIGxldCBzdGFydEFuZ2xlID0gdGhpcy53aGVlbEFuZ2xlO1xuICAgIGxldCBidXN0TWlkQW5nbGUgPSAwO1xuICAgIGZvciAoY29uc3QgbyBvZiBvdXRjb21lcykge1xuICAgICAgY29uc3Qgc3dlZXAgPSBvLnByb2JhYmlsaXR5ICogTWF0aC5QSSAqIDI7XG4gICAgICBjb25zdCBlbmRBbmdsZSA9IHN0YXJ0QW5nbGUgKyBzd2VlcDtcbiAgICAgIGNvbnN0IG1pZCA9IHN0YXJ0QW5nbGUgKyBzd2VlcCAvIDI7XG4gICAgICBpZiAoby5pZCA9PT0gJ2J1c3QnKSBidXN0TWlkQW5nbGUgPSBtaWQ7XG5cbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oY3gsIGN5KTtcbiAgICAgIGN0eC5hcmMoY3gsIGN5LCByYWRpdXMsIHN0YXJ0QW5nbGUsIGVuZEFuZ2xlKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBvLmNvbG9yO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMTQxOTJiJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBTZWN0b3IgcHJvYmFiaWxpdHkgbGFiZWxcbiAgICAgIGlmIChzd2VlcCA+IDAuMjIpIHtcbiAgICAgICAgY29uc3QgbHggPSBjeCArIE1hdGguY29zKG1pZCkgKiAocmFkaXVzICogMC42Mik7XG4gICAgICAgIGNvbnN0IGx5ID0gY3kgKyBNYXRoLnNpbihtaWQpICogKHJhZGl1cyAqIDAuNjIpO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyMxNDE5MmInO1xuICAgICAgICBjdHguZm9udCA9ICc3MDAgMTBweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgICAgY3R4LmZpbGxUZXh0KGAke01hdGgucm91bmQoby5wcm9iYWJpbGl0eSAqIDEwMCl9JWAsIGx4LCBseSk7XG4gICAgICB9XG5cbiAgICAgIHN0YXJ0QW5nbGUgPSBlbmRBbmdsZTtcbiAgICB9XG5cbiAgICAvLyBCcmFzcyByaW0gcGVnc1xuICAgIGNvbnN0IHBlZ3MgPSAxMjtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHBlZ3M7IGkrKykge1xuICAgICAgY29uc3QgYSA9IHRoaXMud2hlZWxBbmdsZSArIChpIC8gcGVncykgKiBNYXRoLlBJICogMjtcbiAgICAgIGNvbnN0IHB4ID0gY3ggKyBNYXRoLmNvcyhhKSAqIChyYWRpdXMgKyAxKTtcbiAgICAgIGNvbnN0IHB5ID0gY3kgKyBNYXRoLnNpbihhKSAqIChyYWRpdXMgKyAxKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocHgsIHB5LCAzLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNmZGY3ZWEnO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMxNDE5MmInO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIEhpZGRlbiB3ZWlnaHQgY2xhbXBlZCBvbnRvIEJVU1Qgc2VjdG9yIHdoZW4gc2hpZnRlZCFcbiAgICBpZiAoYXVkaXQud2VpZ2h0U2hpZnRlZCkge1xuICAgICAgY29uc3Qgd3ggPSBjeCArIE1hdGguY29zKGJ1c3RNaWRBbmdsZSkgKiAocmFkaXVzICogMC43OCk7XG4gICAgICBjb25zdCB3eSA9IGN5ICsgTWF0aC5zaW4oYnVzdE1pZEFuZ2xlKSAqIChyYWRpdXMgKiAwLjc4KTtcbiAgICAgIGNvbnN0IHB1bHNlID0gMSArIE1hdGguc2luKHRoaXMud2VpZ2h0UHVsc2UpICogMC4xNDtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC50cmFuc2xhdGUod3gsIHd5KTtcbiAgICAgIGN0eC5zY2FsZShwdWxzZSwgcHVsc2UpO1xuXG4gICAgICAvLyBQdWxzaW5nIHdhcm5pbmcgaGFsb1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYygwLCAwLCAxNywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDIzMCwgNTcsIDcwLCAwLjM1KSc7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICAvLyBJcm9uIHdlaWdodCBibG9ja1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMTQxOTJiJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmZiNzAzJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LnJvdW5kUmVjdCgtMTQsIC0xMCwgMjgsIDIwLCA0KTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmYjcwMyc7XG4gICAgICBjdHguZm9udCA9ICc3MDAgOHB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICBjdHguZmlsbFRleHQoJ0xFQUQnLCAwLCAwLjUpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyBDZW50ZXIgZ29sZCBodWJcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhjeCwgY3ksIDE0LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZiNzAzJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzE0MTkyYic7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDIuNTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKGN4LCBjeSwgNSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZkZjdlYSc7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFRvcCBwb2ludGVyIGZsYXBwZXJcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC50cmFuc2xhdGUoY3gsIGN5IC0gcmFkaXVzIC0gMTEpO1xuICAgIGN0eC5yb3RhdGUoLXRoaXMuZmxhcHBlcktpY2sgKiAwLjM1KTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtOSwgLTYpO1xuICAgIGN0eC5saW5lVG8oOSwgLTYpO1xuICAgIGN0eC5saW5lVG8oMCwgMTUpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyNlNjM5NDYnO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmRmN2VhJztcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gUGhhc2UgdGFnIHRvcC1sZWZ0XG4gICAgY3R4LmZpbGxTdHlsZSA9IGF1ZGl0LndlaWdodFNoaWZ0ZWQgPyAnI2U2Mzk0NicgOiAnIzA2ZDZhMCc7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBjdHguZmlsbFRleHQoYXVkaXQud2VpZ2h0U2hpZnRlZCA/ICdSSUdHRUQgUEhBU0UgMicgOiAnQURWRVJUSVNFRCBQSEFTRSAxJywgMTAsIDgpO1xuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyUmFmZmxlRHJ1bShkZWY6IEF1ZGl0Q2FzZURlZiwgX2F1ZGl0OiBDYXNlQXVkaXRTdGF0ZSk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGNvbnN0IHcgPSB0aGlzLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLmhlaWdodDtcbiAgICBjb25zdCBjeCA9IHcgKiAwLjM2O1xuICAgIGNvbnN0IGN5ID0gaCAqIDAuNDY7XG4gICAgY29uc3QgciA9IE1hdGgubWluKHcgKiAwLjI0LCBoICogMC4zNCwgNjIpO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICAvLyBCcmFzcyBzdGFuZFxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmZiNzAzJztcbiAgICBjdHgubGluZVdpZHRoID0gNDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhjeCAtIHIgKiAwLjgsIGN5ICsgciArIDE0KTtcbiAgICBjdHgubGluZVRvKGN4LCBjeSk7XG4gICAgY3R4LmxpbmVUbyhjeCArIHIgKiAwLjgsIGN5ICsgciArIDE0KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBSb3RhdGluZyBvY3RhZ29uYWwgZHJ1bVxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZShjeCwgY3kpO1xuICAgIGN0eC5yb3RhdGUodGhpcy5kcnVtQW5nbGUpO1xuXG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgODsgaSsrKSB7XG4gICAgICBjb25zdCBhID0gKGkgLyA4KSAqIE1hdGguUEkgKiAyO1xuICAgICAgY29uc3QgcHggPSBNYXRoLmNvcyhhKSAqIHI7XG4gICAgICBjb25zdCBweSA9IE1hdGguc2luKGEpICogcjtcbiAgICAgIGlmIChpID09PSAwKSBjdHgubW92ZVRvKHB4LCBweSk7XG4gICAgICBlbHNlIGN0eC5saW5lVG8ocHgsIHB5KTtcbiAgICB9XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTUsIDE4MywgMywgMC4xNiknO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmZiNzAzJztcbiAgICBjdHgubGluZVdpZHRoID0gMztcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFR1bWJsaW5nIGdvbGRlbiB0aWNrZXRzIGluc2lkZVxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNzsgaSsrKSB7XG4gICAgICBjb25zdCBhID0gaSAqIDEuMSArIHRoaXMuZHJ1bUFuZ2xlICogMC43O1xuICAgICAgY29uc3QgZGlzdCA9IHIgKiAoMC4yOCArIChpICUgMykgKiAwLjE4KTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHgudHJhbnNsYXRlKE1hdGguY29zKGEpICogZGlzdCwgTWF0aC5zaW4oYSkgKiBkaXN0KTtcbiAgICAgIGN0eC5yb3RhdGUoYSAqIDEuNCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gaSAlIDMgPT09IDAgPyAnI2ZmYjcwMycgOiBpICUgMyA9PT0gMSA/ICcjZmRmN2VhJyA6ICcjZTYzOTQ2JztcbiAgICAgIGN0eC5maWxsUmVjdCgtMTAsIC01LCAyMCwgMTApO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMxNDE5MmInO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICBjdHguc3Ryb2tlUmVjdCgtMTAsIC01LCAyMCwgMTApO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIERyYXduIHRpY2tldCBmZWVkIG9uIHRoZSByaWdodFxuICAgIGNvbnN0IGZlZWRYID0gdyAqIDAuNjI7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZiNzAzJztcbiAgICBjdHguZm9udCA9ICc3MDAgMTBweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICAgIGN0eC5maWxsVGV4dCgnRFJBV04gVElDS0VUUycsIGZlZWRYLCAxNCk7XG5cbiAgICBjb25zdCBpdGVtcyA9IHRoaXMucmVjZW50VGlja2V0cy5sZW5ndGggPiAwXG4gICAgICA/IHRoaXMucmVjZW50VGlja2V0c1xuICAgICAgOiBbeyBsYWJlbDogJ1JFQURZIFRPIERSQVcnLCBkZWx0YTogMCwgY29sb3I6ICcjNGNjOWYwJywgYWdlOiAwIH1dO1xuXG4gICAgaXRlbXMuc2xpY2UoMCwgMykuZm9yRWFjaCgodCwgaWR4KSA9PiB7XG4gICAgICBjb25zdCB5ID0gMzQgKyBpZHggKiA0MjtcbiAgICAgIGNvbnN0IGFscGhhID0gTWF0aC5tYXgoMC4zNSwgMSAtIGlkeCAqIDAuMjUpO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IGFscGhhO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmRmN2VhJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHQuY29sb3I7XG4gICAgICBjdHgubGluZVdpZHRoID0gMi41O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LnJvdW5kUmVjdChmZWVkWCwgeSwgTWF0aC5tYXgoOTYsIHcgLSBmZWVkWCAtIDEyKSwgMzQsIDYpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMTQxOTJiJztcbiAgICAgIGN0eC5mb250ID0gJzcwMCAxMHB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KHQubGFiZWwsIGZlZWRYICsgOCwgeSArIDEyKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9IHQuZGVsdGEgPj0gMCA/ICcjMDU5NjY5JyA6ICcjZTYzOTQ2JztcbiAgICAgIGN0eC5maWxsVGV4dChcbiAgICAgICAgdC5sYWJlbCA9PT0gJ1JFQURZIFRPIERSQVcnID8gYCQke2RlZi50aWNrZXRDb3N0fSBUSUNLRVRgIDogZm9ybWF0TW9uZXkodC5kZWx0YSksXG4gICAgICAgIGZlZWRYICsgOCxcbiAgICAgICAgeSArIDI0XG4gICAgICApO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9KTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlcldhcnJhbnR5U2Nhbm5lcihfZGVmOiBBdWRpdENhc2VEZWYsIGF1ZGl0OiBDYXNlQXVkaXRTdGF0ZSk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGNvbnN0IHcgPSB0aGlzLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLmhlaWdodDtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjNGNjOWYwJztcbiAgICBjdHguZm9udCA9ICc3MDAgMTBweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnbGVmdCc7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICAgIGN0eC5maWxsVGV4dCgnQUNUVUFSSUFMIENMQUlNIFNDQU5ORVInLCAxMiwgMTApO1xuXG4gICAgLy8gUG9saWN5IGNhcmQgY2VudGVyZWRcbiAgICBjb25zdCBjYXJkVyA9IE1hdGgubWluKDIyMCwgdyAtIDM2KTtcbiAgICBjb25zdCBjYXJkSCA9IDk2O1xuICAgIGNvbnN0IGN4ID0gKHcgLSBjYXJkVykgLyAyO1xuICAgIGNvbnN0IGN5ID0gKGggLSBjYXJkSCkgLyAyIC0gNDtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZkZjdlYSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmZmI3MDMnO1xuICAgIGN0eC5saW5lV2lkdGggPSAzO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KGN4LCBjeSwgY2FyZFcsIGNhcmRILCAxMCk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBIZWFkZXIgc3RyaXBlXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMTQxOTJiJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LnJvdW5kUmVjdChjeCArIDMsIGN5ICsgMywgY2FyZFcgLSA2LCAyMiwgWzcsIDcsIDAsIDBdKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZiNzAzJztcbiAgICBjdHguZm9udCA9ICc3MDAgMTBweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZpbGxUZXh0KGBQT0xJQ1kgIyR7U3RyaW5nKGF1ZGl0LnRyaWFsc1J1bikucGFkU3RhcnQoNCwgJzAnKX1gLCB3IC8gMiwgY3kgKyAxNCk7XG5cbiAgICBjb25zdCBsYXRlc3QgPSB0aGlzLnJlY2VudFRpY2tldHNbMF07XG4gICAgaWYgKGxhdGVzdCkge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGxhdGVzdC5jb2xvcjtcbiAgICAgIGN0eC5mb250ID0gJzcwMCAxNHB4IFwiU3BhY2VNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFRleHQobGF0ZXN0LmxhYmVsLCB3IC8gMiwgY3kgKyA1Mik7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzE0MTkyYic7XG4gICAgICBjdHguZm9udCA9ICc3MDAgMTFweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgY3R4LmZpbGxUZXh0KGBCdXllciBOZXQ6ICR7Zm9ybWF0TW9uZXkobGF0ZXN0LmRlbHRhKX1gLCB3IC8gMiwgY3kgKyA3NSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzE0MTkyYic7XG4gICAgICBjdHguZm9udCA9ICc3MDAgMTJweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgY3R4LmZpbGxUZXh0KCdQUkVNSVVNOiAkNjAuMDAnLCB3IC8gMiwgY3kgKyA1Mik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyM0NzU1NjknO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggXCJTcGFjZU1vbm9cIiwgbW9ub3NwYWNlJztcbiAgICAgIGN0eC5maWxsVGV4dCgnQVdBSVRJTkcgMSwwMDAgUE9MSUNJRVMnLCB3IC8gMiwgY3kgKyA3NCk7XG4gICAgfVxuXG4gICAgLy8gU2Nhbm5pbmcgbGFzZXIgbGluZVxuICAgIGNvbnN0IHNjYW5ZID0gY3kgKyAyNiArICgoTWF0aC5zaW4odGhpcy5zY2FuUGhhc2UpICsgMSkgKiAwLjUpICogKGNhcmRIIC0gMzIpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDYsIDIxNCwgMTYwLCAwLjc1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oY3ggKyA4LCBzY2FuWSk7XG4gICAgY3R4LmxpbmVUbyhjeCArIGNhcmRXIC0gOCwgc2NhblkpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBDYXJuaXZhbEF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQge1xuICBBVURJVF9DQVNFUyxcbiAgY29tcHV0ZVRydWVFdixcbiAgZm9ybWF0TW9uZXksXG4gIGdldEFjdGl2ZU91dGNvbWVzLFxuICBnZXRDYXNlQnlJZCxcbiAgZ2V0RXhwZWN0ZWRWZXJkaWN0LFxuICBwYXJzZU51bWVyaWNJbnB1dCxcbiAgdmVyZGljdExhYmVsLFxufSBmcm9tICcuL2Nhc2VzJztcbmltcG9ydCB7IENvbnZlcmdlbmNlQ2hhcnRSZW5kZXJlciB9IGZyb20gJy4vY2hhcnQnO1xuaW1wb3J0IHsgQWN0dWFyaWFsRnhPdmVybGF5IH0gZnJvbSAnLi9meCc7XG5pbXBvcnQgeyBTaW1WaXN1YWxSZW5kZXJlciB9IGZyb20gJy4vc2ltVmlzdWFsJztcbmltcG9ydCB0eXBlIHtcbiAgQXVkaXRDYXNlRGVmLFxuICBDYXNlQXVkaXRTdGF0ZSxcbiAgQ2FzZUlkLFxuICBHYW1lSGFuZGxlLFxuICBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgT3V0Y29tZURlZixcbiAgU2NyZWVuTW9kZSxcbiAgU2ltU3BlZWQsXG4gIFZlcmRpY3QsXG59IGZyb20gJy4vdHlwZXMnO1xuXG5mdW5jdGlvbiBjcmVhdGVJbml0aWFsQXVkaXRTdGF0ZShkZWY6IEF1ZGl0Q2FzZURlZik6IENhc2VBdWRpdFN0YXRlIHtcbiAgY29uc3Qgcm93SW5wdXRzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge307XG4gIGNvbnN0IG91dGNvbWVDb3VudHM6IFJlY29yZDxzdHJpbmcsIG51bWJlcj4gPSB7fTtcbiAgZm9yIChjb25zdCBvIG9mIGRlZi5vdXRjb21lcykge1xuICAgIHJvd0lucHV0c1tvLmlkXSA9ICcnO1xuICAgIG91dGNvbWVDb3VudHNbby5pZF0gPSAwO1xuICB9XG4gIHJldHVybiB7XG4gICAgY2FzZUlkOiBkZWYuaWQsXG4gICAgcGhhc2U6IDEsXG4gICAgcm93SW5wdXRzLFxuICAgIGV2SW5wdXQ6ICcnLFxuICAgIHNlbGVjdGVkVmVyZGljdDogbnVsbCxcbiAgICBwaGFzZTFWZXJpZmllZDogZmFsc2UsXG4gICAgcGhhc2UyVmVyaWZpZWQ6IGZhbHNlLFxuICAgIHByZWRpY3RlZEV2UGhhc2UxOiBudWxsLFxuICAgIHByZWRpY3RlZEV2UGhhc2UyOiBudWxsLFxuICAgIHRyaWFsc1J1bjogMCxcbiAgICBtYXhUcmlhbHM6IDEwMDAsXG4gICAgdG90YWxOZXRQcm9maXQ6IDAsXG4gICAgcGhhc2UyVHJpYWxzUnVuOiAwLFxuICAgIHBoYXNlMk5ldFByb2ZpdDogMCxcbiAgICBhdmdIaXN0b3J5OiBbXSxcbiAgICBwaGFzZTJBdmdIaXN0b3J5OiBbXSxcbiAgICBvdXRjb21lQ291bnRzLFxuICAgIGxhc3RPdXRjb21lSWQ6IG51bGwsXG4gICAgbGFzdE5ldERlbHRhOiAwLFxuICAgIHdlaWdodFNoaWZ0ZWQ6IGZhbHNlLFxuICAgIGF3YWl0aW5nUmVjYWxjOiBmYWxzZSxcbiAgICBhdWRpdFBhc3NlZDogZmFsc2UsXG4gICAgc2hvd0hpbnQ6IGZhbHNlLFxuICB9O1xufVxuXG5jbGFzcyBIb3VzZUVkZ2VBdWRpdG9yQXBwIHtcbiAgcHJpdmF0ZSBzY3JlZW46IFNjcmVlbk1vZGUgPSAndGl0bGUnO1xuICBwcml2YXRlIGFjdGl2ZUNhc2VJZDogQ2FzZUlkID0gJ3NwaW5uZXInO1xuICBwcml2YXRlIGF1ZGl0czogUmVjb3JkPENhc2VJZCwgQ2FzZUF1ZGl0U3RhdGU+O1xuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSBleGFjdENhbGN1bGF0aW9ucyA9IDA7XG4gIHByaXZhdGUgc2ltUnVubmluZyA9IGZhbHNlO1xuICBwcml2YXRlIHNpbVNwZWVkOiBTaW1TcGVlZCA9IDEwO1xuICBwcml2YXRlIHNpbUFjY3VtdWxhdG9yID0gMDtcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSByYWZJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGFzdEZyYW1lVGltZSA9IDA7XG4gIHByaXZhdGUgZ2FtZW92ZXJEaXNtaXNzZWQgPSBmYWxzZTtcblxuICBwcml2YXRlIGF1ZGlvOiBDYXJuaXZhbEF1ZGlvO1xuICBwcml2YXRlIGZ4OiBBY3R1YXJpYWxGeE92ZXJsYXk7XG4gIHByaXZhdGUgc2ltVmlzdWFsOiBTaW1WaXN1YWxSZW5kZXJlcjtcbiAgcHJpdmF0ZSBjaGFydDogQ29udmVyZ2VuY2VDaGFydFJlbmRlcmVyO1xuXG4gIC8vIERPTSBlbGVtZW50c1xuICBwcml2YXRlIHRpdGxlT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZGFzaGJvYXJkOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBnYW1lb3Zlck92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGFsZXJ0QmFubmVyOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBhbGVydFRpdGxlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBhbGVydERldGFpbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY2FzZUJhZGdlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjYXNlVGl0bGU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGNhc2VDb3N0OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjYXNlRGVzYzogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZXZUYWJsZUJvZHk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHRvdGFsRXZJbnB1dDogSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBldkNoZWNrTWFyazogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY2FsY0ZlZWRiYWNrOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBoaW50Qm94OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5QbGF5U2ltOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5TdWJtaXRFdjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTXV0ZTogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgbXV0ZUljb246IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZFNjb3JlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRQcm9ncmVzczogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkUmFuazogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgdGVsZVRyaWFsczogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgdGVsZUF2ZzogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgdGVsZVByZWQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHRlbGVUb3RhbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZnJlcVN0cmlwOiBIVE1MRWxlbWVudDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLmF1ZGl0cyA9IHtcbiAgICAgIHNwaW5uZXI6IGNyZWF0ZUluaXRpYWxBdWRpdFN0YXRlKGdldENhc2VCeUlkKCdzcGlubmVyJykpLFxuICAgICAgcmFmZmxlOiBjcmVhdGVJbml0aWFsQXVkaXRTdGF0ZShnZXRDYXNlQnlJZCgncmFmZmxlJykpLFxuICAgICAgd2FycmFudHk6IGNyZWF0ZUluaXRpYWxBdWRpdFN0YXRlKGdldENhc2VCeUlkKCd3YXJyYW50eScpKSxcbiAgICB9O1xuXG4gICAgdGhpcy5hdWRpbyA9IG5ldyBDYXJuaXZhbEF1ZGlvKCk7XG4gICAgdGhpcy5meCA9IG5ldyBBY3R1YXJpYWxGeE92ZXJsYXkoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Z4LWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50KTtcbiAgICB0aGlzLnNpbVZpc3VhbCA9IG5ldyBTaW1WaXN1YWxSZW5kZXJlcihcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzaW0tdmlzdWFsLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50XG4gICAgKTtcbiAgICB0aGlzLmNoYXJ0ID0gbmV3IENvbnZlcmdlbmNlQ2hhcnRSZW5kZXJlcihcbiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaGFydC1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudFxuICAgICk7XG5cbiAgICB0aGlzLnRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICAgIHRoaXMuZGFzaGJvYXJkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Rhc2hib2FyZCcpITtcbiAgICB0aGlzLmdhbWVvdmVyT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYW1lb3Zlci1vdmVybGF5JykhO1xuICAgIHRoaXMuYWxlcnRCYW5uZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYWxlcnQtYmFubmVyJykhO1xuICAgIHRoaXMuYWxlcnRUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhbGVydC10aXRsZScpITtcbiAgICB0aGlzLmFsZXJ0RGV0YWlsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2FsZXJ0LWRldGFpbCcpITtcbiAgICB0aGlzLmNhc2VCYWRnZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjYXNlLWJhZGdlJykhO1xuICAgIHRoaXMuY2FzZVRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Nhc2UtdGl0bGUnKSE7XG4gICAgdGhpcy5jYXNlQ29zdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjYXNlLWNvc3QnKSE7XG4gICAgdGhpcy5jYXNlRGVzYyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjYXNlLWRlc2MnKSE7XG4gICAgdGhpcy5ldlRhYmxlQm9keSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdldi10YWJsZS1ib2R5JykhO1xuICAgIHRoaXMudG90YWxFdklucHV0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2lucHV0LXRvdGFsLWV2JykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICB0aGlzLmV2Q2hlY2tNYXJrID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2V2LWNoZWNrLW1hcmsnKSE7XG4gICAgdGhpcy5jYWxjRmVlZGJhY2sgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2FsYy1mZWVkYmFjaycpITtcbiAgICB0aGlzLmhpbnRCb3ggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaGludC1ib3gnKSE7XG4gICAgdGhpcy5idG5QbGF5U2ltID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wbGF5LXNpbScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuYnRuU3VibWl0RXYgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN1Ym1pdC1ldicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMubXV0ZUljb24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbXV0ZS1pY29uJykhO1xuICAgIHRoaXMuaHVkU2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNjb3JlJykhO1xuICAgIHRoaXMuaHVkUHJvZ3Jlc3MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXByb2dyZXNzJykhO1xuICAgIHRoaXMuaHVkUmFuayA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtcmFuaycpITtcbiAgICB0aGlzLnRlbGVUcmlhbHMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGVsZS10cmlhbHMnKSE7XG4gICAgdGhpcy50ZWxlQXZnID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RlbGUtYXZnJykhO1xuICAgIHRoaXMudGVsZVByZWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGVsZS1wcmVkJykhO1xuICAgIHRoaXMudGVsZVRvdGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RlbGUtdG90YWwnKSE7XG4gICAgdGhpcy5mcmVxU3RyaXAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZnJlcS1zdHJpcCcpITtcblxuICAgIHRoaXMuYmluZEV2ZW50cygpO1xuICAgIHRoaXMuc3luY1NwZWVkQnV0dG9ucygpO1xuICAgIHRoaXMuc3luY011dGVCdXR0b24oKTtcbiAgICB0aGlzLnJlbmRlckFjdGl2ZUNhc2VVSSgpO1xuICAgIHRoaXMucmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTtcbiAgICB0aGlzLnN0YXJ0TG9vcCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXQgYWN0aXZlRGVmKCk6IEF1ZGl0Q2FzZURlZiB7XG4gICAgcmV0dXJuIGdldENhc2VCeUlkKHRoaXMuYWN0aXZlQ2FzZUlkKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0IGFjdGl2ZUF1ZGl0KCk6IENhc2VBdWRpdFN0YXRlIHtcbiAgICByZXR1cm4gdGhpcy5hdWRpdHNbdGhpcy5hY3RpdmVDYXNlSWRdO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRXZlbnRzKCk6IHZvaWQge1xuICAgIGNvbnN0IHN0YXJ0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydCcpITtcbiAgICBzdGFydEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5zdGFydEF1ZGl0KCk7XG4gICAgfSk7XG5cbiAgICAvLyBDYXNlIHRhYnNcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLmNhc2UtdGFiJykuZm9yRWFjaCgodGFiKSA9PiB7XG4gICAgICB0YWIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICAgIGNvbnN0IGlkID0gdGFiLmRhdGFzZXQuY2FzZSBhcyBDYXNlSWQ7XG4gICAgICAgIHRoaXMuc2VsZWN0Q2FzZShpZCk7XG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIC8vIE11dGUgYnV0dG9uXG4gICAgdGhpcy5idG5NdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnN5bmNNdXRlQnV0dG9uKCk7XG4gICAgfSk7XG5cbiAgICAvLyBUb3RhbCBFViBpbnB1dFxuICAgIHRoaXMudG90YWxFdklucHV0LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgY29uc3QgYXVkaXQgPSB0aGlzLmFjdGl2ZUF1ZGl0O1xuICAgICAgYXVkaXQuZXZJbnB1dCA9IHRoaXMudG90YWxFdklucHV0LnZhbHVlO1xuICAgICAgdGhpcy52YWxpZGF0ZVRvdGFsRXZJbmxpbmUoKTtcbiAgICB9KTtcblxuICAgIHRoaXMudG90YWxFdklucHV0LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5zdWJtaXRQcmVkaWN0aW9uKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICAvLyBWZXJkaWN0IGJ1dHRvbnNcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLnZlcmRpY3QtYnRuJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMuYWN0aXZlQXVkaXQuc2VsZWN0ZWRWZXJkaWN0ID0gYnRuLmRhdGFzZXQudmVyZGljdCBhcyBWZXJkaWN0O1xuICAgICAgICB0aGlzLnN5bmNWZXJkaWN0QnV0dG9ucygpO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICAvLyBWZXJpZnkgUHJlZGljdGlvblxuICAgIHRoaXMuYnRuU3VibWl0RXYuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgICAgdGhpcy5zdWJtaXRQcmVkaWN0aW9uKCk7XG4gICAgfSk7XG5cbiAgICAvLyBIaW50IGJ1dHRvblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taGludCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5hY3RpdmVBdWRpdC5zaG93SGludCA9ICF0aGlzLmFjdGl2ZUF1ZGl0LnNob3dIaW50O1xuICAgICAgdGhpcy5yZW5kZXJIaW50Qm94KCk7XG4gICAgfSk7XG5cbiAgICAvLyBTaW11bGF0b3IgUGxheS9QYXVzZVxuICAgIHRoaXMuYnRuUGxheVNpbS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy50b2dnbGVTaW0oKTtcbiAgICB9KTtcblxuICAgIC8vIFNwZWVkIGJ1dHRvbnNcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLnNwZWVkLWJ0bicpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgICBjb25zdCBzcGQgPSBOdW1iZXIoYnRuLmRhdGFzZXQuc3BlZWQpIGFzIFNpbVNwZWVkO1xuICAgICAgICB0aGlzLnNldFNwZWVkKHNwZCk7XG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIC8vIFJlc2V0IHNpbXVsYXRvclxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVzZXQtc2ltJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLnJlc2V0QWN0aXZlU2ltdWxhdGlvbigpO1xuICAgIH0pO1xuXG4gICAgLy8gR2FtZSBPdmVyIGFjdGlvbnNcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlcGxheScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5yZXNldEFsbEF1ZGl0cygpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1rZWVwLWV4cGxvcmluZycpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5nYW1lb3ZlckRpc21pc3NlZCA9IHRydWU7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIHRoaXMuZ2FtZW92ZXJPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgdGhpcy51cGRhdGVIYW5kbGVTdGF0ZSgpO1xuICAgIH0pO1xuXG4gICAgLy8gS2V5Ym9hcmQgc2hvcnRjdXRzIChpZ25vcmVkIHdoaWxlIHR5cGluZyBpbiBhbiBpbnB1dClcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBjb25zdCB0YXJnZXQgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgICBpZiAodGFyZ2V0ICYmICh0YXJnZXQudGFnTmFtZSA9PT0gJ0lOUFVUJyB8fCB0YXJnZXQudGFnTmFtZSA9PT0gJ1RFWFRBUkVBJykpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgICAgIHRoaXMuc3RhcnRBdWRpdCgpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuXG4gICAgICBpZiAoZS5rZXkgPT09ICcgJykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMudG9nZ2xlU2ltKCk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnMScpIHtcbiAgICAgICAgdGhpcy5zZWxlY3RDYXNlKCdzcGlubmVyJyk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnMicpIHtcbiAgICAgICAgdGhpcy5zZWxlY3RDYXNlKCdyYWZmbGUnKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICczJykge1xuICAgICAgICB0aGlzLnNlbGVjdENhc2UoJ3dhcnJhbnR5Jyk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5LnRvTG93ZXJDYXNlKCkgPT09ICdtJykge1xuICAgICAgICB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgICAgdGhpcy5zeW5jTXV0ZUJ1dHRvbigpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgLy8gUmVzcG9uc2l2ZSByZXNpemVcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgKCkgPT4ge1xuICAgICAgdGhpcy5meC5yZXNpemUoKTtcbiAgICAgIHRoaXMuc2ltVmlzdWFsLnJlc2l6ZSgpO1xuICAgICAgdGhpcy5jaGFydC5yZXNpemUoKTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydEF1ZGl0KCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZGFzaGJvYXJkLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIC8vIFJlc2l6ZSBjYW52YXNlcyBub3cgdGhhdCBkYXNoYm9hcmQgaXMgdmlzaWJsZVxuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiB7XG4gICAgICB0aGlzLmZ4LnJlc2l6ZSgpO1xuICAgICAgdGhpcy5zaW1WaXN1YWwucmVzaXplKCk7XG4gICAgICB0aGlzLmNoYXJ0LnJlc2l6ZSgpO1xuICAgICAgdGhpcy5zaW1WaXN1YWwucmVuZGVyKHRoaXMuYWN0aXZlRGVmLCB0aGlzLmFjdGl2ZUF1ZGl0KTtcbiAgICAgIHRoaXMuY2hhcnQucmVuZGVyKHRoaXMuYWN0aXZlRGVmLCB0aGlzLmFjdGl2ZUF1ZGl0KTtcbiAgICB9KTtcbiAgICB0aGlzLnVwZGF0ZUhhbmRsZVN0YXRlKCk7XG4gIH1cblxuICBwdWJsaWMgc2VsZWN0Q2FzZShpZDogQ2FzZUlkKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmF1ZGl0c1tpZF0pIHJldHVybjtcbiAgICB0aGlzLnNpbVJ1bm5pbmcgPSBmYWxzZTtcbiAgICB0aGlzLnVwZGF0ZUNhbGxpb3BlVGVtcG8oKTtcbiAgICB0aGlzLmFjdGl2ZUNhc2VJZCA9IGlkO1xuICAgIHRoaXMucmVuZGVyQWN0aXZlQ2FzZVVJKCk7XG4gICAgdGhpcy51cGRhdGVIYW5kbGVTdGF0ZSgpO1xuICB9XG5cbiAgcHVibGljIHNldFNwZWVkKHNwZWVkOiBTaW1TcGVlZCk6IHZvaWQge1xuICAgIHRoaXMuc2ltU3BlZWQgPSBzcGVlZDtcbiAgICB0aGlzLnN5bmNTcGVlZEJ1dHRvbnMoKTtcbiAgICB0aGlzLnVwZGF0ZUNhbGxpb3BlVGVtcG8oKTtcbiAgICB0aGlzLnVwZGF0ZUhhbmRsZVN0YXRlKCk7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlU2ltKCk6IHZvaWQge1xuICAgIGNvbnN0IGF1ZGl0ID0gdGhpcy5hY3RpdmVBdWRpdDtcbiAgICBpZiAoYXVkaXQuYXdhaXRpbmdSZWNhbGMpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUVycm9yKCk7XG4gICAgICB0aGlzLnNldEZlZWRiYWNrKFxuICAgICAgICAnUmVjYWxjdWxhdGUgdGhlIG5ldyBQaGFzZSAyIEV4cGVjdGVkIFZhbHVlICYgVmVyZGljdCBiZWZvcmUgcmVzdW1pbmchJyxcbiAgICAgICAgZmFsc2VcbiAgICAgICk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmIChhdWRpdC50cmlhbHNSdW4gPj0gYXVkaXQubWF4VHJpYWxzKSB7XG4gICAgICB0aGlzLnJlc2V0QWN0aXZlU2ltdWxhdGlvbigpO1xuICAgIH1cbiAgICB0aGlzLnNpbVJ1bm5pbmcgPSAhdGhpcy5zaW1SdW5uaW5nO1xuICAgIHRoaXMuc3luY1BsYXlCdXR0b24oKTtcbiAgICB0aGlzLnVwZGF0ZUNhbGxpb3BlVGVtcG8oKTtcbiAgICB0aGlzLnVwZGF0ZUhhbmRsZVN0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIHJlc2V0QWN0aXZlU2ltdWxhdGlvbigpOiB2b2lkIHtcbiAgICBjb25zdCBkZWYgPSB0aGlzLmFjdGl2ZURlZjtcbiAgICBjb25zdCBhdWRpdCA9IHRoaXMuYWN0aXZlQXVkaXQ7XG4gICAgdGhpcy5zaW1SdW5uaW5nID0gZmFsc2U7XG4gICAgdGhpcy5zaW1BY2N1bXVsYXRvciA9IDA7XG4gICAgYXVkaXQudHJpYWxzUnVuID0gMDtcbiAgICBhdWRpdC50b3RhbE5ldFByb2ZpdCA9IDA7XG4gICAgYXVkaXQucGhhc2UyVHJpYWxzUnVuID0gMDtcbiAgICBhdWRpdC5waGFzZTJOZXRQcm9maXQgPSAwO1xuICAgIGF1ZGl0LmF2Z0hpc3RvcnkgPSBbXTtcbiAgICBhdWRpdC5waGFzZTJBdmdIaXN0b3J5ID0gW107XG4gICAgYXVkaXQubGFzdE91dGNvbWVJZCA9IG51bGw7XG4gICAgYXVkaXQubGFzdE5ldERlbHRhID0gMDtcbiAgICBmb3IgKGNvbnN0IG8gb2YgZGVmLm91dGNvbWVzKSB7XG4gICAgICBhdWRpdC5vdXRjb21lQ291bnRzW28uaWRdID0gMDtcbiAgICB9XG5cbiAgICAvLyBJZiByZXNldHRpbmcgcmlnZ2VkIHNwaW5uZXIsIHJldmVydCB0byBQaGFzZSAxIHNvIHRoZSBwbGF5ZXIgY2FuIGV4cGVyaWVuY2UgdGhlIFRyaWFsLTUwMCB0d2lzdCBhZ2FpblxuICAgIGlmIChkZWYuc2hpZnRBdFRyaWFsICYmIGF1ZGl0LndlaWdodFNoaWZ0ZWQpIHtcbiAgICAgIGF1ZGl0LndlaWdodFNoaWZ0ZWQgPSBmYWxzZTtcbiAgICAgIGF1ZGl0LmF3YWl0aW5nUmVjYWxjID0gZmFsc2U7XG4gICAgICBhdWRpdC5waGFzZSA9IDE7XG4gICAgICAvLyBSZXN0b3JlIHBoYXNlIDEgdmVyaWZpZWQgaW5wdXRzIGlmIGFscmVhZHkgdmVyaWZpZWRcbiAgICAgIGlmIChhdWRpdC5waGFzZTFWZXJpZmllZCAmJiBhdWRpdC5wcmVkaWN0ZWRFdlBoYXNlMSAhPT0gbnVsbCkge1xuICAgICAgICBmb3IgKGNvbnN0IG8gb2YgZGVmLm91dGNvbWVzKSB7XG4gICAgICAgICAgYXVkaXQucm93SW5wdXRzW28uaWRdID0gKG8ubmV0UGF5b2ZmICogby5wcm9iYWJpbGl0eSkudG9GaXhlZCgyKTtcbiAgICAgICAgfVxuICAgICAgICBhdWRpdC5ldklucHV0ID0gYXVkaXQucHJlZGljdGVkRXZQaGFzZTEudG9GaXhlZCgyKTtcbiAgICAgICAgYXVkaXQuc2VsZWN0ZWRWZXJkaWN0ID0gZ2V0RXhwZWN0ZWRWZXJkaWN0KGF1ZGl0LnByZWRpY3RlZEV2UGhhc2UxKTtcbiAgICAgIH1cbiAgICAgIHRoaXMucmVuZGVyQWN0aXZlQ2FzZVVJKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc3luY1BsYXlCdXR0b24oKTtcbiAgICAgIHRoaXMucmVuZGVyVGVsZW1ldHJ5KCk7XG4gICAgICB0aGlzLnJlbmRlckZyZXFTdHJpcCgpO1xuICAgIH1cbiAgICB0aGlzLnVwZGF0ZUNhbGxpb3BlVGVtcG8oKTtcbiAgICB0aGlzLnVwZGF0ZUhhbmRsZVN0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIHJlc2V0QWxsQXVkaXRzKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaXRzID0ge1xuICAgICAgc3Bpbm5lcjogY3JlYXRlSW5pdGlhbEF1ZGl0U3RhdGUoZ2V0Q2FzZUJ5SWQoJ3NwaW5uZXInKSksXG4gICAgICByYWZmbGU6IGNyZWF0ZUluaXRpYWxBdWRpdFN0YXRlKGdldENhc2VCeUlkKCdyYWZmbGUnKSksXG4gICAgICB3YXJyYW50eTogY3JlYXRlSW5pdGlhbEF1ZGl0U3RhdGUoZ2V0Q2FzZUJ5SWQoJ3dhcnJhbnR5JykpLFxuICAgIH07XG4gICAgdGhpcy5zY29yZSA9IDA7XG4gICAgdGhpcy5leGFjdENhbGN1bGF0aW9ucyA9IDA7XG4gICAgdGhpcy5zaW1SdW5uaW5nID0gZmFsc2U7XG4gICAgdGhpcy5nYW1lb3ZlckRpc21pc3NlZCA9IGZhbHNlO1xuICAgIHRoaXMuYWN0aXZlQ2FzZUlkID0gJ3NwaW5uZXInO1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMuZ2FtZW92ZXJPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMucmVuZGVyQWN0aXZlQ2FzZVVJKCk7XG4gICAgdGhpcy51cGRhdGVIdWQoKTtcbiAgICB0aGlzLnVwZGF0ZUNhbGxpb3BlVGVtcG8oKTtcbiAgICB0aGlzLnVwZGF0ZUhhbmRsZVN0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckFjdGl2ZUNhc2VVSSgpOiB2b2lkIHtcbiAgICBjb25zdCBkZWYgPSB0aGlzLmFjdGl2ZURlZjtcbiAgICBjb25zdCBhdWRpdCA9IHRoaXMuYWN0aXZlQXVkaXQ7XG4gICAgY29uc3Qgb3V0Y29tZXMgPSBnZXRBY3RpdmVPdXRjb21lcyhkZWYsIGF1ZGl0LnBoYXNlKTtcblxuICAgIC8vIFRhYnMgYWN0aXZlIHN0YXRlXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy5jYXNlLXRhYicpLmZvckVhY2goKHRhYikgPT4ge1xuICAgICAgY29uc3QgaWQgPSB0YWIuZGF0YXNldC5jYXNlIGFzIENhc2VJZDtcbiAgICAgIHRhYi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBpZCA9PT0gdGhpcy5hY3RpdmVDYXNlSWQpO1xuICAgICAgY29uc3Qgc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChgc3RhdHVzLSR7aWR9YCk7XG4gICAgICBpZiAoc3QpIHtcbiAgICAgICAgY29uc3QgYSA9IHRoaXMuYXVkaXRzW2lkXTtcbiAgICAgICAgc3QuY2xhc3NMaXN0LnJlbW92ZSgncGFzc2VkJywgJ2FsZXJ0Jyk7XG4gICAgICAgIGlmIChhLmF1ZGl0UGFzc2VkKSB7XG4gICAgICAgICAgc3QudGV4dENvbnRlbnQgPSAnUEFTUyc7XG4gICAgICAgICAgc3QuY2xhc3NMaXN0LmFkZCgncGFzc2VkJyk7XG4gICAgICAgIH0gZWxzZSBpZiAoYS5hd2FpdGluZ1JlY2FsYykge1xuICAgICAgICAgIHN0LnRleHRDb250ZW50ID0gJ1JJR0dFRCEnO1xuICAgICAgICAgIHN0LmNsYXNzTGlzdC5hZGQoJ2FsZXJ0Jyk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgc3QudGV4dENvbnRlbnQgPSAnQVVESVQnO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICAvLyBBbGVydCBiYW5uZXJcbiAgICBpZiAoYXVkaXQuYXdhaXRpbmdSZWNhbGMgJiYgZGVmLnNoaWZ0QWxlcnRUaXRsZSkge1xuICAgICAgdGhpcy5hbGVydEJhbm5lci5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuYWxlcnRUaXRsZS50ZXh0Q29udGVudCA9IGRlZi5zaGlmdEFsZXJ0VGl0bGU7XG4gICAgICB0aGlzLmFsZXJ0RGV0YWlsLnRleHRDb250ZW50ID0gZGVmLnNoaWZ0QWxlcnREZXRhaWwgPz8gJyc7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuYWxlcnRCYW5uZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfVxuXG4gICAgLy8gSGVhZGVyIGNvcHlcbiAgICB0aGlzLmNhc2VCYWRnZS50ZXh0Q29udGVudCA9XG4gICAgICBhdWRpdC5waGFzZSA9PT0gMiA/IGAke2RlZi5iYWRnZVRleHR9IFx1MjAyMiBQSEFTRSAyYCA6IGRlZi5iYWRnZVRleHQ7XG4gICAgdGhpcy5jYXNlVGl0bGUudGV4dENvbnRlbnQgPSBkZWYudGl0bGU7XG4gICAgdGhpcy5jYXNlQ29zdC50ZXh0Q29udGVudCA9IGRlZi5jb3N0TGFiZWw7XG4gICAgdGhpcy5jYXNlRGVzYy50ZXh0Q29udGVudCA9IGRlZi5kZXNjcmlwdGlvbjtcblxuICAgIC8vIEJ1aWxkIEVWIHRhYmxlIHJvd3NcbiAgICB0aGlzLmV2VGFibGVCb2R5LmlubmVySFRNTCA9ICcnO1xuICAgIG91dGNvbWVzLmZvckVhY2goKG8pID0+IHtcbiAgICAgIGNvbnN0IHRyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgndHInKTtcbiAgICAgIGNvbnN0IG5ldENsYXNzID0gby5uZXRQYXlvZmYgPiAwID8gJ3Bvcy12YWwnIDogby5uZXRQYXlvZmYgPCAwID8gJ25lZy12YWwnIDogJyc7XG4gICAgICBjb25zdCBwcm9iQ2hhbmdlZCA9XG4gICAgICAgIGF1ZGl0LnBoYXNlID09PSAyICYmXG4gICAgICAgIGRlZi5vdXRjb21lcy5maW5kKChvcmlnKSA9PiBvcmlnLmlkID09PSBvLmlkKT8ucHJvYmFiaWxpdHkgIT09IG8ucHJvYmFiaWxpdHk7XG5cbiAgICAgIHRyLmlubmVySFRNTCA9IGBcbiAgICAgICAgPHRkPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJvdXRjb21lLWNlbGxcIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiY29sb3ItZG90XCIgc3R5bGU9XCJiYWNrZ3JvdW5kOiR7by5jb2xvcn1cIj48L3NwYW4+XG4gICAgICAgICAgICA8c3Bhbj4ke28ubGFiZWx9PC9zcGFuPlxuICAgICAgICAgIDwvZGl2PlxuICAgICAgICA8L3RkPlxuICAgICAgICA8dGQgY2xhc3M9XCJudW0tY29sIG1vbm8tdmFsICR7bmV0Q2xhc3N9XCI+JHtmb3JtYXRNb25leShvLm5ldFBheW9mZil9PC90ZD5cbiAgICAgICAgPHRkIGNsYXNzPVwibnVtLWNvbCBtb25vLXZhbFwiPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiJHtwcm9iQ2hhbmdlZCA/ICdzaGlmdGVkLXByb2InIDogJyd9XCI+JHtNYXRoLnJvdW5kKG8ucHJvYmFiaWxpdHkgKiAxMDAwKSAlIDEwICE9PSAwID8gby5wcm9iYWJpbGl0eS50b0ZpeGVkKDMpIDogby5wcm9iYWJpbGl0eS50b0ZpeGVkKDIpfTwvc3Bhbj5cbiAgICAgICAgPC90ZD5cbiAgICAgICAgPHRkIGNsYXNzPVwibnVtLWNvbFwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJyb3ctaW5wdXQtd3JhcFwiPlxuICAgICAgICAgICAgPGlucHV0XG4gICAgICAgICAgICAgIHR5cGU9XCJ0ZXh0XCJcbiAgICAgICAgICAgICAgaW5wdXRtb2RlPVwiZGVjaW1hbFwiXG4gICAgICAgICAgICAgIGNsYXNzPVwicm93LWlucHV0XCJcbiAgICAgICAgICAgICAgZGF0YS1vdXRjb21lPVwiJHtvLmlkfVwiXG4gICAgICAgICAgICAgIHBsYWNlaG9sZGVyPVwiMC4wMFwiXG4gICAgICAgICAgICAgIGF1dG9jb21wbGV0ZT1cIm9mZlwiXG4gICAgICAgICAgICAgIHZhbHVlPVwiJHthdWRpdC5yb3dJbnB1dHNbby5pZF0gPz8gJyd9XCJcbiAgICAgICAgICAgIC8+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInJvdy1jaGVja1wiIGlkPVwiY2hlY2stJHtvLmlkfVwiPjwvc3Bhbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC90ZD5cbiAgICAgIGA7XG4gICAgICB0aGlzLmV2VGFibGVCb2R5LmFwcGVuZENoaWxkKHRyKTtcblxuICAgICAgY29uc3QgaW5wID0gdHIucXVlcnlTZWxlY3RvcjxIVE1MSW5wdXRFbGVtZW50PignLnJvdy1pbnB1dCcpITtcbiAgICAgIGlucC5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgICAgYXVkaXQucm93SW5wdXRzW28uaWRdID0gaW5wLnZhbHVlO1xuICAgICAgICB0aGlzLnZhbGlkYXRlUm93SW5saW5lKG8sIGlucCwgdHJ1ZSk7XG4gICAgICB9KTtcbiAgICAgIGlucC5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHRoaXMuc3VibWl0UHJlZGljdGlvbigpO1xuICAgICAgICB9XG4gICAgICB9KTtcblxuICAgICAgdGhpcy52YWxpZGF0ZVJvd0lubGluZShvLCBpbnAsIGZhbHNlKTtcbiAgICB9KTtcblxuICAgIC8vIFRvdGFsIEVWICYgdmVyZGljdFxuICAgIHRoaXMudG90YWxFdklucHV0LnZhbHVlID0gYXVkaXQuZXZJbnB1dDtcbiAgICB0aGlzLnZhbGlkYXRlVG90YWxFdklubGluZSgpO1xuICAgIHRoaXMuc3luY1ZlcmRpY3RCdXR0b25zKCk7XG4gICAgdGhpcy5yZW5kZXJIaW50Qm94KCk7XG4gICAgdGhpcy5zeW5jUGxheUJ1dHRvbigpO1xuICAgIHRoaXMucmVuZGVyVGVsZW1ldHJ5KCk7XG4gICAgdGhpcy5yZW5kZXJGcmVxU3RyaXAoKTtcbiAgICB0aGlzLnVwZGF0ZUh1ZCgpO1xuXG4gICAgLy8gRmVlZGJhY2sgdGV4dFxuICAgIGNvbnN0IGlzVmVyaWZpZWQgPSBhdWRpdC5waGFzZSA9PT0gMSA/IGF1ZGl0LnBoYXNlMVZlcmlmaWVkIDogYXVkaXQucGhhc2UyVmVyaWZpZWQ7XG4gICAgaWYgKGF1ZGl0LmF1ZGl0UGFzc2VkKSB7XG4gICAgICB0aGlzLnNldEZlZWRiYWNrKCdBdWRpdCBDZXJ0aWZpZWQhIDEsMDAwIHRyaWFscyBjb252ZXJnZWQgcmlnaHQgb250byB5b3VyIEVWIHByZWRpY3Rpb24uJywgdHJ1ZSk7XG4gICAgfSBlbHNlIGlmIChhdWRpdC5hd2FpdGluZ1JlY2FsYykge1xuICAgICAgdGhpcy5zZXRGZWVkYmFjayhcbiAgICAgICAgJ0hpZGRlbiBXZWlnaHQgc2hpZnRlZCB0aGUgd2hlZWwhIFJlY2FsY3VsYXRlIHhcdTAwQjdQKHgpLCBUb3RhbCBFViwgYW5kIFZlcmRpY3QgZm9yIFBoYXNlIDIuJyxcbiAgICAgICAgZmFsc2VcbiAgICAgICk7XG4gICAgfSBlbHNlIGlmIChpc1ZlcmlmaWVkKSB7XG4gICAgICB0aGlzLnNldEZlZWRiYWNrKCdFeGFjdCBFViB2ZXJpZmllZCEgUHJlc3MgUExBWSB0byB3YXRjaCAxLDAwMCB0cmlhbHMgY29udmVyZ2UuJywgdHJ1ZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2V0RmVlZGJhY2soJycsIHRydWUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdmFsaWRhdGVSb3dJbmxpbmUobzogT3V0Y29tZURlZiwgaW5wOiBIVE1MSW5wdXRFbGVtZW50LCBwbGF5Q2hpbWU6IGJvb2xlYW4pOiBib29sZWFuIHtcbiAgICBjb25zdCBjaGVja0VsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoYGNoZWNrLSR7by5pZH1gKTtcbiAgICBjb25zdCBwYXJzZWQgPSBwYXJzZU51bWVyaWNJbnB1dChpbnAudmFsdWUpO1xuICAgIGNvbnN0IGV4cGVjdGVkID0gTWF0aC5yb3VuZChvLm5ldFBheW9mZiAqIG8ucHJvYmFiaWxpdHkgKiAxMDAwKSAvIDEwMDA7XG5cbiAgICBpZiAocGFyc2VkID09PSBudWxsKSB7XG4gICAgICBpbnAuY2xhc3NMaXN0LnJlbW92ZSgnZXhhY3QnLCAnd3JvbmcnKTtcbiAgICAgIGlmIChjaGVja0VsKSB7XG4gICAgICAgIGNoZWNrRWwudGV4dENvbnRlbnQgPSAnJztcbiAgICAgICAgY2hlY2tFbC5jbGFzc05hbWUgPSAncm93LWNoZWNrJztcbiAgICAgIH1cbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBjb25zdCBvayA9IE1hdGguYWJzKHBhcnNlZCAtIGV4cGVjdGVkKSA8IDAuMDA2O1xuICAgIGNvbnN0IHdhc0V4YWN0ID0gaW5wLmNsYXNzTGlzdC5jb250YWlucygnZXhhY3QnKTtcbiAgICBpbnAuY2xhc3NMaXN0LnRvZ2dsZSgnZXhhY3QnLCBvayk7XG4gICAgaW5wLmNsYXNzTGlzdC50b2dnbGUoJ3dyb25nJywgIW9rKTtcbiAgICBpZiAoY2hlY2tFbCkge1xuICAgICAgY2hlY2tFbC50ZXh0Q29udGVudCA9IG9rID8gJ1x1MjcxMycgOiAnXHUyNzE3JztcbiAgICAgIGNoZWNrRWwuY2xhc3NOYW1lID0gb2sgPyAncm93LWNoZWNrIG9rJyA6ICdyb3ctY2hlY2sgYmFkJztcbiAgICB9XG4gICAgaWYgKG9rICYmICF3YXNFeGFjdCAmJiBwbGF5Q2hpbWUpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVJvd0V4YWN0KCk7XG4gICAgICB0aGlzLmZ4LnRyaWdnZXJNaW5pU3BhcmsoMC4zMiwgMC40NSwgJyMwNmQ2YTAnKTtcbiAgICB9XG4gICAgcmV0dXJuIG9rO1xuICB9XG5cbiAgcHJpdmF0ZSB2YWxpZGF0ZVRvdGFsRXZJbmxpbmUoKTogYm9vbGVhbiB7XG4gICAgY29uc3QgYXVkaXQgPSB0aGlzLmFjdGl2ZUF1ZGl0O1xuICAgIGNvbnN0IG91dGNvbWVzID0gZ2V0QWN0aXZlT3V0Y29tZXModGhpcy5hY3RpdmVEZWYsIGF1ZGl0LnBoYXNlKTtcbiAgICBjb25zdCB0cnVlRXYgPSBjb21wdXRlVHJ1ZUV2KG91dGNvbWVzKTtcbiAgICBjb25zdCBwYXJzZWQgPSBwYXJzZU51bWVyaWNJbnB1dCh0aGlzLnRvdGFsRXZJbnB1dC52YWx1ZSk7XG5cbiAgICBpZiAocGFyc2VkID09PSBudWxsKSB7XG4gICAgICB0aGlzLnRvdGFsRXZJbnB1dC5jbGFzc0xpc3QucmVtb3ZlKCdleGFjdCcsICd3cm9uZycpO1xuICAgICAgdGhpcy5ldkNoZWNrTWFyay50ZXh0Q29udGVudCA9ICcnO1xuICAgICAgdGhpcy5ldkNoZWNrTWFyay5jbGFzc05hbWUgPSAncm93LWNoZWNrJztcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBjb25zdCBvayA9IE1hdGguYWJzKHBhcnNlZCAtIHRydWVFdikgPCAwLjAwNjtcbiAgICB0aGlzLnRvdGFsRXZJbnB1dC5jbGFzc0xpc3QudG9nZ2xlKCdleGFjdCcsIG9rKTtcbiAgICB0aGlzLnRvdGFsRXZJbnB1dC5jbGFzc0xpc3QudG9nZ2xlKCd3cm9uZycsICFvayk7XG4gICAgdGhpcy5ldkNoZWNrTWFyay50ZXh0Q29udGVudCA9IG9rID8gJ1x1MjcxMycgOiAnXHUyNzE3JztcbiAgICB0aGlzLmV2Q2hlY2tNYXJrLmNsYXNzTmFtZSA9IG9rID8gJ3Jvdy1jaGVjayBvaycgOiAncm93LWNoZWNrIGJhZCc7XG4gICAgcmV0dXJuIG9rO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jVmVyZGljdEJ1dHRvbnMoKTogdm9pZCB7XG4gICAgY29uc3Qgc2VsZWN0ZWQgPSB0aGlzLmFjdGl2ZUF1ZGl0LnNlbGVjdGVkVmVyZGljdDtcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLnZlcmRpY3QtYnRuJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnc2VsZWN0ZWQnLCBidG4uZGF0YXNldC52ZXJkaWN0ID09PSBzZWxlY3RlZCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckhpbnRCb3goKTogdm9pZCB7XG4gICAgY29uc3QgYXVkaXQgPSB0aGlzLmFjdGl2ZUF1ZGl0O1xuICAgIGlmICghYXVkaXQuc2hvd0hpbnQpIHtcbiAgICAgIHRoaXMuaGludEJveC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgb3V0Y29tZXMgPSBnZXRBY3RpdmVPdXRjb21lcyh0aGlzLmFjdGl2ZURlZiwgYXVkaXQucGhhc2UpO1xuICAgIGNvbnN0IHBhcnRzID0gb3V0Y29tZXMubWFwKFxuICAgICAgKG8pID0+IGAoJHtmb3JtYXRNb25leShvLm5ldFBheW9mZil9IFx1MDBENyAke28ucHJvYmFiaWxpdHl9KSA9ICR7Zm9ybWF0TW9uZXkoby5uZXRQYXlvZmYgKiBvLnByb2JhYmlsaXR5KX1gXG4gICAgKTtcbiAgICBjb25zdCB0cnVlRXYgPSBjb21wdXRlVHJ1ZUV2KG91dGNvbWVzKTtcbiAgICB0aGlzLmhpbnRCb3guaW5uZXJIVE1MID0gYEZvcm11bGE6IEVWID0gJlNpZ21hOyAoTmV0IFBheW9mZiAmdGltZXM7IFByb2JhYmlsaXR5KTxici8+JHtwYXJ0cy5qb2luKCcgKyAnKX08YnIvPjxzdHJvbmc+RXhhY3QgRVYgPSAke2Zvcm1hdE1vbmV5KHRydWVFdil9ICZyYXJyOyAke3ZlcmRpY3RMYWJlbChnZXRFeHBlY3RlZFZlcmRpY3QodHJ1ZUV2KSl9PC9zdHJvbmc+YDtcbiAgICB0aGlzLmhpbnRCb3guY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gIH1cblxuICBwdWJsaWMgYXV0b0ZpbGxDdXJyZW50KCk6IHZvaWQge1xuICAgIGNvbnN0IGF1ZGl0ID0gdGhpcy5hY3RpdmVBdWRpdDtcbiAgICBjb25zdCBvdXRjb21lcyA9IGdldEFjdGl2ZU91dGNvbWVzKHRoaXMuYWN0aXZlRGVmLCBhdWRpdC5waGFzZSk7XG4gICAgY29uc3QgdHJ1ZUV2ID0gY29tcHV0ZVRydWVFdihvdXRjb21lcyk7XG4gICAgZm9yIChjb25zdCBvIG9mIG91dGNvbWVzKSB7XG4gICAgICBhdWRpdC5yb3dJbnB1dHNbby5pZF0gPSAoby5uZXRQYXlvZmYgKiBvLnByb2JhYmlsaXR5KS50b0ZpeGVkKDIpO1xuICAgIH1cbiAgICBhdWRpdC5ldklucHV0ID0gdHJ1ZUV2LnRvRml4ZWQoMik7XG4gICAgYXVkaXQuc2VsZWN0ZWRWZXJkaWN0ID0gZ2V0RXhwZWN0ZWRWZXJkaWN0KHRydWVFdik7XG4gICAgdGhpcy5yZW5kZXJBY3RpdmVDYXNlVUkoKTtcbiAgfVxuXG4gIHB1YmxpYyBzdWJtaXRQcmVkaWN0aW9uKCk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IGRlZiA9IHRoaXMuYWN0aXZlRGVmO1xuICAgIGNvbnN0IGF1ZGl0ID0gdGhpcy5hY3RpdmVBdWRpdDtcbiAgICBjb25zdCBvdXRjb21lcyA9IGdldEFjdGl2ZU91dGNvbWVzKGRlZiwgYXVkaXQucGhhc2UpO1xuICAgIGNvbnN0IHRydWVFdiA9IGNvbXB1dGVUcnVlRXYob3V0Y29tZXMpO1xuICAgIGNvbnN0IGV4cGVjdGVkVmVyZGljdCA9IGdldEV4cGVjdGVkVmVyZGljdCh0cnVlRXYpO1xuXG4gICAgLy8gQ2hlY2sgZXZlcnkgcm93IHByb2R1Y3RcbiAgICBsZXQgYWxsUm93c09rID0gdHJ1ZTtcbiAgICBmb3IgKGNvbnN0IG8gb2Ygb3V0Y29tZXMpIHtcbiAgICAgIGNvbnN0IHZhbCA9IHBhcnNlTnVtZXJpY0lucHV0KGF1ZGl0LnJvd0lucHV0c1tvLmlkXSA/PyAnJyk7XG4gICAgICBjb25zdCBleHBlY3RlZCA9IE1hdGgucm91bmQoby5uZXRQYXlvZmYgKiBvLnByb2JhYmlsaXR5ICogMTAwMCkgLyAxMDAwO1xuICAgICAgY29uc3QgaW5wID0gdGhpcy5ldlRhYmxlQm9keS5xdWVyeVNlbGVjdG9yPEhUTUxJbnB1dEVsZW1lbnQ+KGBpbnB1dFtkYXRhLW91dGNvbWU9XCIke28uaWR9XCJdYCk7XG4gICAgICBpZiAodmFsID09PSBudWxsIHx8IE1hdGguYWJzKHZhbCAtIGV4cGVjdGVkKSA+PSAwLjAwNikge1xuICAgICAgICBhbGxSb3dzT2sgPSBmYWxzZTtcbiAgICAgICAgaWYgKGlucCkge1xuICAgICAgICAgIGlucC5jbGFzc0xpc3QuYWRkKCd3cm9uZycpO1xuICAgICAgICAgIGlucC5jbGFzc0xpc3QucmVtb3ZlKCdleGFjdCcpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKCFhbGxSb3dzT2spIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUVycm9yKCk7XG4gICAgICB0aGlzLnNldEZlZWRiYWNrKCdDaGVjayBlYWNoIG91dGNvbWUgcm93OiBtdWx0aXBseSBOZXQgUGF5b2ZmICh4KSBieSBQcm9iYWJpbGl0eSBQKHgpLicsIGZhbHNlKTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICBjb25zdCB0b3RhbFZhbCA9IHBhcnNlTnVtZXJpY0lucHV0KGF1ZGl0LmV2SW5wdXQpO1xuICAgIGlmICh0b3RhbFZhbCA9PT0gbnVsbCB8fCBNYXRoLmFicyh0b3RhbFZhbCAtIHRydWVFdikgPj0gMC4wMDYpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUVycm9yKCk7XG4gICAgICB0aGlzLnRvdGFsRXZJbnB1dC5jbGFzc0xpc3QuYWRkKCd3cm9uZycpO1xuICAgICAgdGhpcy5zZXRGZWVkYmFjaygnU3VtIGFsbCB4XHUwMEI3UCh4KSBjb250cmlidXRpb25zIGNhcmVmdWxseSAod2F0Y2ggbmVnYXRpdmUgc2lnbnMhKS4nLCBmYWxzZSk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgaWYgKGF1ZGl0LnNlbGVjdGVkVmVyZGljdCAhPT0gZXhwZWN0ZWRWZXJkaWN0KSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlFcnJvcigpO1xuICAgICAgdGhpcy5zZXRGZWVkYmFjayhcbiAgICAgICAgYEVWIGlzICR7Zm9ybWF0TW9uZXkodHJ1ZUV2KX1cdTIwMTRzZWxlY3QgdGhlIG1hdGNoaW5nIEF1ZGl0IFZlcmRpY3QgYnV0dG9uIWAsXG4gICAgICAgIGZhbHNlXG4gICAgICApO1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cblxuICAgIC8vIEVYQUNUIE1BVENIIVxuICAgIGNvbnN0IGFscmVhZHlWZXJpZmllZCA9IGF1ZGl0LnBoYXNlID09PSAxID8gYXVkaXQucGhhc2UxVmVyaWZpZWQgOiBhdWRpdC5waGFzZTJWZXJpZmllZDtcbiAgICBpZiAoYXVkaXQucGhhc2UgPT09IDEpIHtcbiAgICAgIGF1ZGl0LnBoYXNlMVZlcmlmaWVkID0gdHJ1ZTtcbiAgICAgIGF1ZGl0LnByZWRpY3RlZEV2UGhhc2UxID0gdHJ1ZUV2O1xuICAgIH0gZWxzZSB7XG4gICAgICBhdWRpdC5waGFzZTJWZXJpZmllZCA9IHRydWU7XG4gICAgICBhdWRpdC5wcmVkaWN0ZWRFdlBoYXNlMiA9IHRydWVFdjtcbiAgICAgIGF1ZGl0LmF3YWl0aW5nUmVjYWxjID0gZmFsc2U7XG4gICAgfVxuXG4gICAgaWYgKCFhbHJlYWR5VmVyaWZpZWQpIHtcbiAgICAgIHRoaXMuZXhhY3RDYWxjdWxhdGlvbnMgKz0gMTtcbiAgICAgIHRoaXMuc2NvcmUgKz0gYXVkaXQuc2hvd0hpbnQgPyAxNTAgOiAyNTA7XG4gICAgfVxuXG4gICAgdGhpcy5hdWRpby5wbGF5Q2VsZWJyYXRlKCk7XG4gICAgdGhpcy5meC50cmlnZ2VyRXhhY3RFdlNob3dlcih0cnVlRXYgPCAwKTtcbiAgICB0aGlzLnNldEZlZWRiYWNrKFxuICAgICAgYXVkaXQucGhhc2UgPT09IDJcbiAgICAgICAgPyBgRXhhY3QgUGhhc2UgMiBFViAoJHtmb3JtYXRNb25leSh0cnVlRXYpfSkgbG9ja2VkIGluISBSZXN1bWUgc2ltdWxhdGlvbiB0byBUcmlhbCAxLDAwMCFgXG4gICAgICAgIDogYEV4YWN0IEVWICgke2Zvcm1hdE1vbmV5KHRydWVFdil9KSB2ZXJpZmllZCEgUHJlc3MgUExBWSB0byBydW4gMSwwMDAgTW9udGUgQ2FybG8gdHJpYWxzIWAsXG4gICAgICB0cnVlXG4gICAgKTtcblxuICAgIHRoaXMuY2hlY2tDYXNlQ29tcGxldGlvbihhdWRpdCk7XG4gICAgdGhpcy5yZW5kZXJBY3RpdmVDYXNlVUkoKTtcbiAgICB0aGlzLnVwZGF0ZUhhbmRsZVN0YXRlKCk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICBwcml2YXRlIHNldEZlZWRiYWNrKG1zZzogc3RyaW5nLCBpc09rOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5jYWxjRmVlZGJhY2sudGV4dENvbnRlbnQgPSBtc2c7XG4gICAgdGhpcy5jYWxjRmVlZGJhY2suY2xhc3NOYW1lID0gbXNnXG4gICAgICA/IGlzT2tcbiAgICAgICAgPyAnY2FsYy1mZWVkYmFjayBvaydcbiAgICAgICAgOiAnY2FsYy1mZWVkYmFjayBlcnInXG4gICAgICA6ICdjYWxjLWZlZWRiYWNrJztcbiAgfVxuXG4gIHByaXZhdGUgc3luY1NwZWVkQnV0dG9ucygpOiB2b2lkIHtcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLnNwZWVkLWJ0bicpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIE51bWJlcihidG4uZGF0YXNldC5zcGVlZCkgPT09IHRoaXMuc2ltU3BlZWQpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jUGxheUJ1dHRvbigpOiB2b2lkIHtcbiAgICBjb25zdCBhdWRpdCA9IHRoaXMuYWN0aXZlQXVkaXQ7XG4gICAgdGhpcy5idG5QbGF5U2ltLmRpc2FibGVkID0gYXVkaXQuYXdhaXRpbmdSZWNhbGM7XG4gICAgdGhpcy5idG5QbGF5U2ltLmNsYXNzTGlzdC50b2dnbGUoJ3J1bm5pbmcnLCB0aGlzLnNpbVJ1bm5pbmcpO1xuICAgIGlmIChhdWRpdC5hd2FpdGluZ1JlY2FsYykge1xuICAgICAgdGhpcy5idG5QbGF5U2ltLnRleHRDb250ZW50ID0gJ0xPQ0tFRCc7XG4gICAgfSBlbHNlIGlmICh0aGlzLnNpbVJ1bm5pbmcpIHtcbiAgICAgIHRoaXMuYnRuUGxheVNpbS50ZXh0Q29udGVudCA9ICdQQVVTRSc7XG4gICAgfSBlbHNlIGlmIChhdWRpdC50cmlhbHNSdW4gPj0gYXVkaXQubWF4VHJpYWxzKSB7XG4gICAgICB0aGlzLmJ0blBsYXlTaW0udGV4dENvbnRlbnQgPSAnUkUtUlVOJztcbiAgICB9IGVsc2UgaWYgKGF1ZGl0LnRyaWFsc1J1biA+IDApIHtcbiAgICAgIHRoaXMuYnRuUGxheVNpbS50ZXh0Q29udGVudCA9ICdSRVNVTUUnO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmJ0blBsYXlTaW0udGV4dENvbnRlbnQgPSAnUExBWSc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzeW5jTXV0ZUJ1dHRvbigpOiB2b2lkIHtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICAgIHRoaXMuYnRuTXV0ZS5jbGFzc0xpc3QudG9nZ2xlKCdtdXRlZCcsIG11dGVkKTtcbiAgICB0aGlzLm11dGVJY29uLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnTVVURUQnIDogJ1NGWCBPTic7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUNhbGxpb3BlVGVtcG8oKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNpbVJ1bm5pbmcpIHtcbiAgICAgIHRoaXMuYXVkaW8uc2V0VGVtcG9NdWx0aXBsaWVyKDEuMCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IG11bHQgPVxuICAgICAgdGhpcy5zaW1TcGVlZCA9PT0gMVxuICAgICAgICA/IDEuMDVcbiAgICAgICAgOiB0aGlzLnNpbVNwZWVkID09PSAxMFxuICAgICAgICAgID8gMS4yOFxuICAgICAgICAgIDogdGhpcy5zaW1TcGVlZCA9PT0gMTAwXG4gICAgICAgICAgICA/IDEuNTZcbiAgICAgICAgICAgIDogMS44ODtcbiAgICB0aGlzLmF1ZGlvLnNldFRlbXBvTXVsdGlwbGllcihtdWx0KTtcbiAgfVxuXG4gIHByaXZhdGUgc2FtcGxlT3V0Y29tZShvdXRjb21lczogT3V0Y29tZURlZltdKTogT3V0Y29tZURlZiB7XG4gICAgY29uc3QgciA9IE1hdGgucmFuZG9tKCk7XG4gICAgbGV0IGFjYyA9IDA7XG4gICAgZm9yIChjb25zdCBvIG9mIG91dGNvbWVzKSB7XG4gICAgICBhY2MgKz0gby5wcm9iYWJpbGl0eTtcbiAgICAgIGlmIChyIDw9IGFjYykgcmV0dXJuIG87XG4gICAgfVxuICAgIHJldHVybiBvdXRjb21lc1tvdXRjb21lcy5sZW5ndGggLSAxXTtcbiAgfVxuXG4gIHByaXZhdGUgc3RlcFNpbXVsYXRpb24oZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5zaW1SdW5uaW5nKSByZXR1cm47XG4gICAgY29uc3QgZGVmID0gdGhpcy5hY3RpdmVEZWY7XG4gICAgY29uc3QgYXVkaXQgPSB0aGlzLmFjdGl2ZUF1ZGl0O1xuICAgIGlmIChhdWRpdC5hd2FpdGluZ1JlY2FsYykge1xuICAgICAgdGhpcy5zaW1SdW5uaW5nID0gZmFsc2U7XG4gICAgICB0aGlzLnN5bmNQbGF5QnV0dG9uKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gVHJpYWxzIHBlciBzZWNvbmQgYnkgc3BlZWQgc2V0dGluZ1xuICAgIGNvbnN0IHRyaWFsc1BlclNlYyA9XG4gICAgICB0aGlzLnNpbVNwZWVkID09PSAxXG4gICAgICAgID8gNFxuICAgICAgICA6IHRoaXMuc2ltU3BlZWQgPT09IDEwXG4gICAgICAgICAgPyAzNlxuICAgICAgICAgIDogdGhpcy5zaW1TcGVlZCA9PT0gMTAwXG4gICAgICAgICAgICA/IDI0MFxuICAgICAgICAgICAgOiAxMjAwO1xuXG4gICAgdGhpcy5zaW1BY2N1bXVsYXRvciArPSBkdCAqIHRyaWFsc1BlclNlYztcbiAgICBjb25zdCB0b1J1biA9IE1hdGguZmxvb3IodGhpcy5zaW1BY2N1bXVsYXRvcik7XG4gICAgaWYgKHRvUnVuIDw9IDApIHJldHVybjtcbiAgICB0aGlzLnNpbUFjY3VtdWxhdG9yIC09IHRvUnVuO1xuXG4gICAgY29uc3Qgb3V0Y29tZXMgPSBnZXRBY3RpdmVPdXRjb21lcyhkZWYsIGF1ZGl0LnBoYXNlKTtcbiAgICBsZXQgcmFuQW55ID0gZmFsc2U7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRvUnVuOyBpKyspIHtcbiAgICAgIGlmIChhdWRpdC50cmlhbHNSdW4gPj0gYXVkaXQubWF4VHJpYWxzKSB7XG4gICAgICAgIHRoaXMuc2ltUnVubmluZyA9IGZhbHNlO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cblxuICAgICAgLy8gQ2hlY2sgSGlkZGVuIFdlaWdodCBTaGlmdCByaWdodCBhdCBUcmlhbCA1MDAhXG4gICAgICBpZiAoZGVmLnNoaWZ0QXRUcmlhbCAmJiAhYXVkaXQud2VpZ2h0U2hpZnRlZCAmJiBhdWRpdC50cmlhbHNSdW4gPj0gZGVmLnNoaWZ0QXRUcmlhbCkge1xuICAgICAgICB0aGlzLnRyaWdnZXJIaWRkZW5XZWlnaHRTaGlmdChkZWYsIGF1ZGl0KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IG91dCA9IHRoaXMuc2FtcGxlT3V0Y29tZShvdXRjb21lcyk7XG4gICAgICBhdWRpdC50cmlhbHNSdW4gKz0gMTtcbiAgICAgIGF1ZGl0LnRvdGFsTmV0UHJvZml0ICs9IG91dC5uZXRQYXlvZmY7XG4gICAgICBhdWRpdC5vdXRjb21lQ291bnRzW291dC5pZF0gPSAoYXVkaXQub3V0Y29tZUNvdW50c1tvdXQuaWRdID8/IDApICsgMTtcbiAgICAgIGF1ZGl0Lmxhc3RPdXRjb21lSWQgPSBvdXQuaWQ7XG4gICAgICBhdWRpdC5sYXN0TmV0RGVsdGEgPSBvdXQubmV0UGF5b2ZmO1xuICAgICAgYXVkaXQuYXZnSGlzdG9yeS5wdXNoKGF1ZGl0LnRvdGFsTmV0UHJvZml0IC8gYXVkaXQudHJpYWxzUnVuKTtcblxuICAgICAgaWYgKGF1ZGl0LndlaWdodFNoaWZ0ZWQpIHtcbiAgICAgICAgYXVkaXQucGhhc2UyVHJpYWxzUnVuICs9IDE7XG4gICAgICAgIGF1ZGl0LnBoYXNlMk5ldFByb2ZpdCArPSBvdXQubmV0UGF5b2ZmO1xuICAgICAgICBhdWRpdC5waGFzZTJBdmdIaXN0b3J5LnB1c2goYXVkaXQucGhhc2UyTmV0UHJvZml0IC8gYXVkaXQucGhhc2UyVHJpYWxzUnVuKTtcbiAgICAgIH1cblxuICAgICAgcmFuQW55ID0gdHJ1ZTtcblxuICAgICAgLy8gSW1tZWRpYXRlbHkgcGF1c2Ugd2hlbiBoaXR0aW5nIHNoaWZ0QXRUcmlhbFxuICAgICAgaWYgKGRlZi5zaGlmdEF0VHJpYWwgJiYgIWF1ZGl0LndlaWdodFNoaWZ0ZWQgJiYgYXVkaXQudHJpYWxzUnVuID09PSBkZWYuc2hpZnRBdFRyaWFsKSB7XG4gICAgICAgIHRoaXMudHJpZ2dlckhpZGRlbldlaWdodFNoaWZ0KGRlZiwgYXVkaXQpO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAocmFuQW55KSB7XG4gICAgICB0aGlzLnNpbVZpc3VhbC5vblRyaWFsRHJhd24oZGVmLCBhdWRpdCwgdGhpcy5zaW1TcGVlZCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlUaWNrKDEgKyBNYXRoLm1pbigwLjQ1LCBNYXRoLmxvZzEwKHRoaXMuc2ltU3BlZWQpICogMC4xNCkpO1xuICAgICAgdGhpcy5yZW5kZXJUZWxlbWV0cnkoKTtcbiAgICAgIHRoaXMucmVuZGVyRnJlcVN0cmlwKCk7XG4gICAgfVxuXG4gICAgaWYgKGF1ZGl0LnRyaWFsc1J1biA+PSBhdWRpdC5tYXhUcmlhbHMpIHtcbiAgICAgIHRoaXMuc2ltUnVubmluZyA9IGZhbHNlO1xuICAgICAgdGhpcy5zeW5jUGxheUJ1dHRvbigpO1xuICAgICAgdGhpcy51cGRhdGVDYWxsaW9wZVRlbXBvKCk7XG4gICAgICB0aGlzLmNoZWNrQ2FzZUNvbXBsZXRpb24oYXVkaXQpO1xuICAgICAgdGhpcy51cGRhdGVIYW5kbGVTdGF0ZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdHJpZ2dlckhpZGRlbldlaWdodFNoaWZ0KGRlZjogQXVkaXRDYXNlRGVmLCBhdWRpdDogQ2FzZUF1ZGl0U3RhdGUpOiB2b2lkIHtcbiAgICB0aGlzLnNpbVJ1bm5pbmcgPSBmYWxzZTtcbiAgICBhdWRpdC53ZWlnaHRTaGlmdGVkID0gdHJ1ZTtcbiAgICBhdWRpdC5hd2FpdGluZ1JlY2FsYyA9IHRydWU7XG4gICAgYXVkaXQucGhhc2UgPSAyO1xuICAgIGF1ZGl0LnBoYXNlMlZlcmlmaWVkID0gZmFsc2U7XG4gICAgYXVkaXQucHJlZGljdGVkRXZQaGFzZTIgPSBudWxsO1xuICAgIGF1ZGl0LmV2SW5wdXQgPSAnJztcbiAgICBhdWRpdC5zZWxlY3RlZFZlcmRpY3QgPSBudWxsO1xuICAgIGF1ZGl0LnNob3dIaW50ID0gZmFsc2U7XG4gICAgZm9yIChjb25zdCBvIG9mIGRlZi5vdXRjb21lcykge1xuICAgICAgYXVkaXQucm93SW5wdXRzW28uaWRdID0gJyc7XG4gICAgfVxuXG4gICAgdGhpcy5hdWRpby5wbGF5QWxhcm0oKTtcbiAgICB0aGlzLmZ4LnRyaWdnZXJNaW5pU3BhcmsoMC42MiwgMC40OCwgJyNlNjM5NDYnKTtcbiAgICB0aGlzLnVwZGF0ZUNhbGxpb3BlVGVtcG8oKTtcbiAgICB0aGlzLnJlbmRlckFjdGl2ZUNhc2VVSSgpO1xuICAgIHRoaXMudXBkYXRlSGFuZGxlU3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgY2hlY2tDYXNlQ29tcGxldGlvbihhdWRpdDogQ2FzZUF1ZGl0U3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCBkZWYgPSBnZXRDYXNlQnlJZChhdWRpdC5jYXNlSWQpO1xuICAgIGNvbnN0IGV2RG9uZSA9IGRlZi5zaGlmdEF0VHJpYWxcbiAgICAgID8gYXVkaXQucGhhc2UxVmVyaWZpZWQgJiYgYXVkaXQucGhhc2UyVmVyaWZpZWRcbiAgICAgIDogYXVkaXQucGhhc2UxVmVyaWZpZWQ7XG4gICAgY29uc3Qgc2ltRG9uZSA9IGF1ZGl0LnRyaWFsc1J1biA+PSBhdWRpdC5tYXhUcmlhbHM7XG5cbiAgICBpZiAoZXZEb25lICYmIHNpbURvbmUgJiYgIWF1ZGl0LmF1ZGl0UGFzc2VkKSB7XG4gICAgICBhdWRpdC5hdWRpdFBhc3NlZCA9IHRydWU7XG4gICAgICB0aGlzLnNjb3JlICs9IDMwMDtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUF1ZGl0Q29tcGxldGUoKTtcbiAgICAgIHRoaXMuZngudHJpZ2dlckV4YWN0RXZTaG93ZXIoZmFsc2UpO1xuICAgICAgdGhpcy5yZW5kZXJBY3RpdmVDYXNlVUkoKTtcbiAgICAgIHRoaXMudXBkYXRlSHVkKCk7XG5cbiAgICAgIGNvbnN0IGFsbFBhc3NlZCA9IEFVRElUX0NBU0VTLmV2ZXJ5KChjKSA9PiB0aGlzLmF1ZGl0c1tjLmlkXS5hdWRpdFBhc3NlZCk7XG4gICAgICBpZiAoYWxsUGFzc2VkICYmICF0aGlzLmdhbWVvdmVyRGlzbWlzc2VkKSB7XG4gICAgICAgIHRoaXMuc2hvd0dhbWVPdmVyKCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzaG93R2FtZU92ZXIoKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAnZ2FtZW92ZXInO1xuICAgIHRoaXMuc2ltUnVubmluZyA9IGZhbHNlO1xuICAgIHRoaXMudXBkYXRlQ2FsbGlvcGVUZW1wbygpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmaW5hbC1zY29yZScpIS50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnNjb3JlKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmluYWwtaGl0cycpIS50ZXh0Q29udGVudCA9IGAke3RoaXMuZXhhY3RDYWxjdWxhdGlvbnN9IC8gNGA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZpbmFsLXJhbmsnKSEudGV4dENvbnRlbnQgPSB0aGlzLmNvbXB1dGVSYW5rKCk7XG4gICAgdGhpcy5nYW1lb3Zlck92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy51cGRhdGVIYW5kbGVTdGF0ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjb21wdXRlUmFuaygpOiBzdHJpbmcge1xuICAgIGNvbnN0IGNvbXBsZXRlZCA9IEFVRElUX0NBU0VTLmZpbHRlcigoYykgPT4gdGhpcy5hdWRpdHNbYy5pZF0uYXVkaXRQYXNzZWQpLmxlbmd0aDtcbiAgICBpZiAoY29tcGxldGVkID49IDMpIHJldHVybiAnQ2hpZWYgQ2Fybml2YWwgQWN0dWFyeSc7XG4gICAgaWYgKGNvbXBsZXRlZCA9PT0gMikgcmV0dXJuICdTZW5pb3IgUmlzayBJbnNwZWN0b3InO1xuICAgIGlmIChjb21wbGV0ZWQgPT09IDEpIHJldHVybiAnQ2VydGlmaWVkIEF1ZGl0b3InO1xuICAgIHJldHVybiAnSnVuaW9yIEFjdHVhcnknO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVIdWQoKTogdm9pZCB7XG4gICAgY29uc3QgY29tcGxldGVkID0gQVVESVRfQ0FTRVMuZmlsdGVyKChjKSA9PiB0aGlzLmF1ZGl0c1tjLmlkXS5hdWRpdFBhc3NlZCkubGVuZ3RoO1xuICAgIHRoaXMuaHVkU2NvcmUudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5zY29yZSk7XG4gICAgdGhpcy5odWRQcm9ncmVzcy50ZXh0Q29udGVudCA9IGAke2NvbXBsZXRlZH0vJHtBVURJVF9DQVNFUy5sZW5ndGh9YDtcbiAgICB0aGlzLmh1ZFJhbmsudGV4dENvbnRlbnQgPSB0aGlzLmNvbXB1dGVSYW5rKCk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclRlbGVtZXRyeSgpOiB2b2lkIHtcbiAgICBjb25zdCBhdWRpdCA9IHRoaXMuYWN0aXZlQXVkaXQ7XG4gICAgdGhpcy50ZWxlVHJpYWxzLnRleHRDb250ZW50ID0gYCR7YXVkaXQudHJpYWxzUnVuLnRvTG9jYWxlU3RyaW5nKCl9IC8gJHthdWRpdC5tYXhUcmlhbHMudG9Mb2NhbGVTdHJpbmcoKX1gO1xuXG4gICAgY29uc3QgYXZnID1cbiAgICAgIGF1ZGl0LndlaWdodFNoaWZ0ZWQgJiYgYXVkaXQucGhhc2UyVHJpYWxzUnVuID4gMFxuICAgICAgICA/IGF1ZGl0LnBoYXNlMk5ldFByb2ZpdCAvIGF1ZGl0LnBoYXNlMlRyaWFsc1J1blxuICAgICAgICA6IGF1ZGl0LnRyaWFsc1J1biA+IDBcbiAgICAgICAgICA/IGF1ZGl0LnRvdGFsTmV0UHJvZml0IC8gYXVkaXQudHJpYWxzUnVuXG4gICAgICAgICAgOiAwO1xuXG4gICAgdGhpcy50ZWxlQXZnLnRleHRDb250ZW50ID0gYXVkaXQudHJpYWxzUnVuID4gMCA/IGZvcm1hdE1vbmV5KGF2ZykgOiAnJDAuMDAnO1xuICAgIHRoaXMudGVsZUF2Zy5jbGFzc05hbWUgPVxuICAgICAgYXVkaXQudHJpYWxzUnVuID09PSAwXG4gICAgICAgID8gJ3RlbGUtdmFsJ1xuICAgICAgICA6IGF2ZyA+PSAwXG4gICAgICAgICAgPyAndGVsZS12YWwgcG9zJ1xuICAgICAgICAgIDogJ3RlbGUtdmFsIG5lZyc7XG5cbiAgICBjb25zdCBwcmVkID0gYXVkaXQucGhhc2UgPT09IDIgPyBhdWRpdC5wcmVkaWN0ZWRFdlBoYXNlMiA6IGF1ZGl0LnByZWRpY3RlZEV2UGhhc2UxO1xuICAgIHRoaXMudGVsZVByZWQudGV4dENvbnRlbnQgPSBwcmVkICE9PSBudWxsID8gZm9ybWF0TW9uZXkocHJlZCkgOiAnLS0nO1xuXG4gICAgdGhpcy50ZWxlVG90YWwudGV4dENvbnRlbnQgPSBmb3JtYXRNb25leShhdWRpdC50b3RhbE5ldFByb2ZpdCk7XG4gICAgdGhpcy50ZWxlVG90YWwuY2xhc3NOYW1lID1cbiAgICAgIGF1ZGl0LnRyaWFsc1J1biA9PT0gMFxuICAgICAgICA/ICd0ZWxlLXZhbCdcbiAgICAgICAgOiBhdWRpdC50b3RhbE5ldFByb2ZpdCA+PSAwXG4gICAgICAgICAgPyAndGVsZS12YWwgcG9zJ1xuICAgICAgICAgIDogJ3RlbGUtdmFsIG5lZyc7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckZyZXFTdHJpcCgpOiB2b2lkIHtcbiAgICBjb25zdCBkZWYgPSB0aGlzLmFjdGl2ZURlZjtcbiAgICBjb25zdCBhdWRpdCA9IHRoaXMuYWN0aXZlQXVkaXQ7XG4gICAgY29uc3Qgb3V0Y29tZXMgPSBnZXRBY3RpdmVPdXRjb21lcyhkZWYsIGF1ZGl0LnBoYXNlKTtcbiAgICBjb25zdCB0b3RhbCA9IE1hdGgubWF4KDEsIGF1ZGl0LnRyaWFsc1J1bik7XG5cbiAgICB0aGlzLmZyZXFTdHJpcC5pbm5lckhUTUwgPSAnJztcbiAgICBmb3IgKGNvbnN0IG8gb2Ygb3V0Y29tZXMpIHtcbiAgICAgIGNvbnN0IGNvdW50ID0gYXVkaXQub3V0Y29tZUNvdW50c1tvLmlkXSA/PyAwO1xuICAgICAgY29uc3QgcGN0ID0gYXVkaXQudHJpYWxzUnVuID4gMCA/IChjb3VudCAvIHRvdGFsKSAqIDEwMCA6IDA7XG4gICAgICBjb25zdCBpdGVtID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBpdGVtLmNsYXNzTmFtZSA9ICdmcmVxLWl0ZW0nO1xuICAgICAgaXRlbS5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJmcmVxLXRvcFwiPlxuICAgICAgICAgIDxzcGFuIHN0eWxlPVwiY29sb3I6JHtvLmNvbG9yfVwiPiR7by5zaG9ydExhYmVsfTwvc3Bhbj5cbiAgICAgICAgICA8c3Bhbj4ke2NvdW50fSAoJHtwY3QudG9GaXhlZCgxKX0lKTwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJmcmVxLWJhci1iZ1wiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJmcmVxLWJhci1maWxsXCIgc3R5bGU9XCJ3aWR0aDoke01hdGgubWluKDEwMCwgcGN0KX0lOyBiYWNrZ3JvdW5kOiR7by5jb2xvcn1cIj48L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuICAgICAgdGhpcy5mcmVxU3RyaXAuYXBwZW5kQ2hpbGQoaXRlbSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzdGFydExvb3AoKTogdm9pZCB7XG4gICAgdGhpcy5sYXN0RnJhbWVUaW1lID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgY29uc3QgdGljayA9IChub3c6IG51bWJlcik6IHZvaWQgPT4ge1xuICAgICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjA1LCBNYXRoLm1heCgwLjAwMSwgKG5vdyAtIHRoaXMubGFzdEZyYW1lVGltZSkgLyAxMDAwKSk7XG4gICAgICB0aGlzLmxhc3RGcmFtZVRpbWUgPSBub3c7XG4gICAgICBpZiAoIXRoaXMucGF1c2VkKSB7XG4gICAgICAgIHRoaXMuc3RlcEZyYW1lKGR0KTtcbiAgICAgIH1cbiAgICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGljayk7XG4gICAgfTtcbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRpY2spO1xuICB9XG5cbiAgcHJpdmF0ZSBzdGVwRnJhbWUoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgIHRoaXMuc2ltVmlzdWFsLnVwZGF0ZShkdCwgdGhpcy5zaW1SdW5uaW5nLCB0aGlzLnNpbVNwZWVkLCB0aGlzLmFjdGl2ZUF1ZGl0KTtcbiAgICB0aGlzLmZ4LnVwZGF0ZShkdCk7XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMuc2ltVmlzdWFsLnJlbmRlcih0aGlzLmFjdGl2ZURlZiwgdGhpcy5hY3RpdmVBdWRpdCk7XG4gICAgICB0aGlzLmNoYXJ0LnJlbmRlcih0aGlzLmFjdGl2ZURlZiwgdGhpcy5hY3RpdmVBdWRpdCk7XG4gICAgfVxuICAgIHRoaXMuZngucmVuZGVyKCk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkU3RhdGVTbmFwc2hvdCgpOiBHYW1lU3RhdGVTbmFwc2hvdCB7XG4gICAgY29uc3QgYXVkaXQgPSB0aGlzLmFjdGl2ZUF1ZGl0O1xuICAgIGNvbnN0IGNvbXBsZXRlZENhc2VzID0gQVVESVRfQ0FTRVMuZmlsdGVyKChjKSA9PiB0aGlzLmF1ZGl0c1tjLmlkXS5hdWRpdFBhc3NlZCkubWFwKFxuICAgICAgKGMpID0+IGMuaWRcbiAgICApO1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBsaXZlczogMyxcbiAgICAgIGFjdGl2ZUNhc2VJZDogdGhpcy5hY3RpdmVDYXNlSWQsXG4gICAgICBjb21wbGV0ZWRDYXNlcyxcbiAgICAgIHNpbVJ1bm5pbmc6IHRoaXMuc2ltUnVubmluZyxcbiAgICAgIHNpbVNwZWVkOiB0aGlzLnNpbVNwZWVkLFxuICAgICAgdHJpYWxzUnVuOiBhdWRpdC50cmlhbHNSdW4sXG4gICAgICB3ZWlnaHRTaGlmdGVkOiBhdWRpdC53ZWlnaHRTaGlmdGVkLFxuICAgICAgYXdhaXRpbmdSZWNhbGM6IGF1ZGl0LmF3YWl0aW5nUmVjYWxjLFxuICAgICAgcGhhc2UxVmVyaWZpZWQ6IGF1ZGl0LnBoYXNlMVZlcmlmaWVkLFxuICAgICAgcGhhc2UyVmVyaWZpZWQ6IGF1ZGl0LnBoYXNlMlZlcmlmaWVkLFxuICAgICAgbXV0ZWQ6IHRoaXMuYXVkaW8uaXNNdXRlZCgpLFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHJhbms6IHRoaXMuY29tcHV0ZVJhbmsoKSxcbiAgICAgICAgZXhhY3RDYWxjdWxhdGlvbnM6IHRoaXMuZXhhY3RDYWxjdWxhdGlvbnMsXG4gICAgICAgIGF1ZGl0c0NlcnRpZmllZDogY29tcGxldGVkQ2FzZXMubGVuZ3RoLFxuICAgICAgfSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVIYW5kbGVTdGF0ZSgpOiB2b2lkIHtcbiAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlID0gdGhpcy5idWlsZFN0YXRlU25hcHNob3QoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IGhhbmRsZTogR2FtZUhhbmRsZSA9IHtcbiAgICAgIHN0YXRlOiB0aGlzLmJ1aWxkU3RhdGVTbmFwc2hvdCgpLFxuICAgICAgc2ltOiAoc2Vjb25kczogbnVtYmVyKSA9PiB7XG4gICAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5yb3VuZChzZWNvbmRzICogNjApKTtcbiAgICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHRoaXMuc3RlcEZyYW1lKGR0KTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnVwZGF0ZUhhbmRsZVN0YXRlKCk7XG4gICAgICB9LFxuICAgICAgcGF1c2U6ICgpID0+IHtcbiAgICAgICAgdGhpcy5wYXVzZWQgPSB0cnVlO1xuICAgICAgfSxcbiAgICAgIHJlc3VtZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIHNlbGVjdENhc2U6IChpZDogQ2FzZUlkKSA9PiB0aGlzLnNlbGVjdENhc2UoaWQpLFxuICAgICAgc3RhcnRBdWRpdDogKCkgPT4gdGhpcy5zdGFydEF1ZGl0KCksXG4gICAgICBhdXRvRmlsbEN1cnJlbnQ6ICgpID0+IHRoaXMuYXV0b0ZpbGxDdXJyZW50KCksXG4gICAgICBzdWJtaXRQcmVkaWN0aW9uOiAoKSA9PiB0aGlzLnN1Ym1pdFByZWRpY3Rpb24oKSxcbiAgICAgIHNldFNwZWVkOiAoc3BlZWQ6IFNpbVNwZWVkKSA9PiB0aGlzLnNldFNwZWVkKHNwZWVkKSxcbiAgICAgIHRvZ2dsZVNpbTogKCkgPT4gdGhpcy50b2dnbGVTaW0oKSxcbiAgICB9O1xuICAgIHdpbmRvdy5nYW1lID0gaGFuZGxlO1xuICB9XG5cbiAgcHVibGljIGRpc3Bvc2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucmFmSWQgIT09IG51bGwpIHtcbiAgICAgIGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMucmFmSWQpO1xuICAgIH1cbiAgICB0aGlzLmF1ZGlvLmRpc3Bvc2UoKTtcbiAgfVxufVxuXG5kb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdET01Db250ZW50TG9hZGVkJywgKCkgPT4ge1xuICB2b2lkIGRvY3VtZW50LmZvbnRzLnJlYWR5LnRoZW4oKCkgPT4ge1xuICAgIG5ldyBIb3VzZUVkZ2VBdWRpdG9yQXBwKCk7XG4gIH0pO1xufSk7XG4iXSwKICAibWFwcGluZ3MiOiAiOztBQTREQSxNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFDekQ7QUFFQSxXQUFTLGdCQUNQLFNBQ0EsSUFDWTtBQUNaLFFBQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLGFBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLElBQzNEO0FBQ0EsV0FBTyxJQUFJLFFBQVcsQ0FBQyxTQUFTLFdBQVc7QUFDekMsVUFBSSxVQUFVO0FBQ2QsWUFBTSxRQUFRLFdBQVcsTUFBTTtBQUM3QixZQUFJLFFBQVM7QUFDYixrQkFBVTtBQUNWLHlCQUFpQixJQUFJLE9BQU87QUFDNUIsZ0JBQVE7QUFBQSxVQUNOO0FBQUEsUUFDRjtBQUNBLGVBQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsTUFDNUMsR0FBRyx1QkFBdUI7QUFFMUIsY0FBUSxRQUFRLEVBQ2IsS0FBSyxFQUFFLEVBQ1A7QUFBQSxRQUNDLENBQUMsVUFBVTtBQUNULHVCQUFhLEtBQUs7QUFDbEIsY0FBSSxDQUFDLFNBQVM7QUFDWixzQkFBVTtBQUNWLG9CQUFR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LFFBQUMsQ0FBQztBQUFBLE1BQ3hDO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7OztBQ3piQSxNQUFNLGVBQXlCO0FBQUEsSUFDN0I7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFDNUI7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFDNUI7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFDNUI7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFDNUI7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFDNUI7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFDNUI7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFDNUI7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsRUFDOUI7QUFHQSxNQUFNLGFBQXVCO0FBQUEsSUFDM0I7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFDNUI7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FBQUEsSUFBSTtBQUFBLElBQUk7QUFBQSxJQUFJO0FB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
