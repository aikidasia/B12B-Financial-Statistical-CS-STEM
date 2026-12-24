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
  var VaultAudio = class {
    mgr;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.mgr = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.72,
        muteStorageKey: "cipher_wheel_vault_muted",
        defaultSfxMinGapMs: 28
      });
    }
    async init() {
      if (this.loaded) return;
      this.loaded = true;
      await this.mgr.load({
        bgm: "assets/audio/bgm_cipher_lab.mp3",
        click: "assets/audio/sfx_click.wav",
        snap: "assets/audio/sfx_snap.wav",
        error: "assets/audio/sfx_error.wav",
        shuffle: "assets/audio/sfx_shuffle.wav",
        mix: "assets/audio/sfx_mix.wav",
        ui: "assets/audio/sfx_ui.wav"
      });
    }
    unlockAndStartBgm() {
      this.mgr.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.mgr.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 650 });
      }
    }
    playClick() {
      this.mgr.playSfx("click", { volume: 0.65, jitter: 0.06, minGapMs: 22 });
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try {
          navigator.vibrate(8);
        } catch {
        }
      }
    }
    playSnap() {
      this.mgr.playSfx("snap", { volume: 0.88, minGapMs: 80 });
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try {
          navigator.vibrate([18, 24, 30]);
        } catch {
        }
      }
    }
    playError() {
      this.mgr.playSfx("error", { volume: 0.75, minGapMs: 100 });
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try {
          navigator.vibrate(35);
        } catch {
        }
      }
    }
    playShuffle() {
      this.mgr.playSfx("shuffle", { volume: 0.72, minGapMs: 120 });
    }
    playMix() {
      this.mgr.playSfx("mix", { volume: 0.78, minGapMs: 100 });
    }
    playUi() {
      this.mgr.playSfx("ui", { volume: 0.55, minGapMs: 40 });
    }
    toggleMute() {
      this.mgr.toggleMute();
      return this.mgr.isMuted();
    }
    isMuted() {
      return this.mgr.isMuted();
    }
    dispose() {
      this.mgr.dispose();
    }
  };

  // src/ciphers.ts
  var ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  var ENGLISH_FREQ = {
    A: 8.17,
    B: 1.49,
    C: 2.78,
    D: 4.25,
    E: 12.7,
    F: 2.23,
    G: 2.02,
    H: 6.09,
    I: 6.97,
    J: 0.15,
    K: 0.77,
    L: 4.03,
    M: 2.41,
    N: 6.75,
    O: 7.51,
    P: 1.93,
    Q: 0.1,
    R: 5.99,
    S: 6.33,
    T: 9.06,
    U: 2.76,
    V: 0.98,
    W: 2.36,
    X: 0.15,
    Y: 1.97,
    Z: 0.07
  };
  var TOP_ENGLISH_LETTERS = /* @__PURE__ */ new Set(["E", "T", "A", "O", "I", "N"]);
  function mod(n, m) {
    return (n % m + m) % m;
  }
  function modPow(base, exp, modulus) {
    if (modulus === 1) return 0;
    let result = 1;
    let b = mod(base, modulus);
    let e = exp;
    while (e > 0) {
      if (e & 1) result = result * b % modulus;
      e >>= 1;
      b = b * b % modulus;
    }
    return result;
  }
  function shiftChar(ch, shift) {
    const idx = ALPHABET.indexOf(ch.toUpperCase());
    if (idx === -1) return ch;
    return ALPHABET[mod(idx + shift, 26)];
  }
  function caesarEncrypt(text, shift) {
    let out = "";
    for (const ch of text) {
      out += shiftChar(ch, shift);
    }
    return out;
  }
  function caesarDecrypt(text, shift) {
    return caesarEncrypt(text, -shift);
  }
  function vigenereEncrypt(text, keyShifts) {
    let out = "";
    let k = 0;
    for (const ch of text) {
      const idx = ALPHABET.indexOf(ch.toUpperCase());
      if (idx === -1) {
        out += ch;
      } else {
        const s = keyShifts[k % keyShifts.length];
        out += ALPHABET[mod(idx + s, 26)];
        k++;
      }
    }
    return out;
  }
  function vigenereDecrypt(text, keyShifts) {
    return vigenereEncrypt(
      text,
      keyShifts.map((s) => -s)
    );
  }
  function computeLetterFrequencies(text) {
    const counts = new Array(26).fill(0);
    let total = 0;
    for (const ch of text) {
      const idx = ALPHABET.indexOf(ch.toUpperCase());
      if (idx !== -1) {
        counts[idx]++;
        total++;
      }
    }
    if (total === 0) return counts;
    return counts.map((c) => c / total * 100);
  }
  function computeEnglishResonance(decryptedText) {
    const freqs = computeLetterFrequencies(decryptedText);
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < 26; i++) {
      const ref = ENGLISH_FREQ[ALPHABET[i]];
      const obs = freqs[i];
      dot += ref * obs;
      normA += ref * ref;
      normB += obs * obs;
    }
    if (normA === 0 || normB === 0) return 0;
    const cosine = dot / (Math.sqrt(normA) * Math.sqrt(normB));
    return Math.max(0, Math.min(100, Math.round((cosine - 0.35) / 0.62 * 100)));
  }
  var CAESAR_POOL = [
    { plaintext: "MEET AT THE BRASS ARCHIVE AT DAWN", tag: "RELAY-01" },
    { plaintext: "MODULAR ARITHMETIC UNLOCKS THE VAULT", tag: "RELAY-02" },
    { plaintext: "ROTATE THE INNER DIAL SEVEN NOTCHES", tag: "RELAY-03" },
    { plaintext: "CIPHER WHEELS GUARD EVERY SECRET KEY", tag: "RELAY-04" },
    { plaintext: "INTERCEPT CONFIRMED OVER NORTH WIRE", tag: "RELAY-05" },
    { plaintext: "PRIME NUMBERS SHIELD PUBLIC CHANNELS", tag: "RELAY-06" },
    { plaintext: "HOLD THE LINE UNTIL THE SIGNAL CLEARS", tag: "RELAY-07" },
    { plaintext: "ALIGN THE GOLDEN GEAR WITH LETTER E", tag: "RELAY-08" },
    { plaintext: "SHIFT TWENTY SIX RETURNS TO ORIGIN", tag: "RELAY-09" },
    { plaintext: "TRANSMIT COORDINATES VIA SECURE FEED", tag: "RELAY-10" },
    { plaintext: "CHECK FREQUENCY PEAKS BEFORE LOCKING", tag: "RELAY-11" },
    { plaintext: "VAULT CHAMBER FOUR IS NOW UNSEALED", tag: "RELAY-12" }
  ];
  var VIGENERE_POOL = [
    { plaintext: "OPEN THE IRON GATE", key: "KEY", tag: "VIG-2A" },
    { plaintext: "SEND THE PRIME KEY", key: "MOD", tag: "VIG-2B" },
    { plaintext: "LOCK THE BRASS DOOR", key: "BIT", tag: "VIG-3A" },
    { plaintext: "CRACK THE CODE FAST", key: "XOR", tag: "VIG-3B" },
    { plaintext: "SAFE CHANNEL ONLINE", key: "HEX", tag: "VIG-3C" },
    { plaintext: "THE VAULT IS SECURE", key: "ARC", tag: "VIG-3D" },
    { plaintext: "MEET BY THE CLOCK", key: "PY", tag: "VIG-2C" },
    { plaintext: "HIDE THE SECRET MAP", key: "GO", tag: "VIG-2D" }
  ];
  var FREQUENCY_POOL = [
    {
      plaintext: "THE SECRET MESSAGE TRAVELS ACROSS THE WIRE WHILE THE ANALYST MEASURES EVERY LETTER TO REVEAL THE HIDDEN SHIFT",
      tag: "HIST-01"
    },
    {
      plaintext: "EVEN THE STRONGEST CAESAR CIPHER LEAVES CLEAR FINGERPRINTS BECAUSE ENGLISH TEXT REPEATS THE LETTERS E T A AND O",
      tag: "HIST-02"
    },
    {
      plaintext: "ROTATE THE FREQUENCY BARS UNTIL THE TALLEST SPIKES ALIGN WITH THE GOLDEN REFERENCE PEAKS TO CRACK THE INTERCEPT",
      tag: "HIST-03"
    },
    {
      plaintext: "IN THE QUIET LABORATORY OF BRASS GEARS AND NEON CIRCUITS EVERY INTERCEPTED SIGNAL OBEYS THE PATTERNS OF LANGUAGE",
      tag: "HIST-04"
    },
    {
      plaintext: "THE WATCHER LISTENS ON THE OPEN CHANNEL YET CANNOT HIDE THE NATURAL RHYTHM OF COMMON VOWELS IN THE TRANSMISSION",
      tag: "HIST-05"
    },
    {
      plaintext: "WHEN THE TALLEST COLUMN MATCHES THE LETTER E THE REST OF THE ALPHABET SNAPS INTO PLACE WITH MATHEMATICAL PRECISION",
      tag: "HIST-06"
    }
  ];
  var wheelCounter = 0;
  var freqCounter = 0;
  var diffieCounter = 0;
  function generateWheelChallenge(crackedCount, avoidId) {
    const useVigenere = crackedCount >= 2 && crackedCount % 3 === 2;
    if (useVigenere) {
      const candidates2 = VIGENERE_POOL.filter((item) => item.tag !== avoidId);
      const pick2 = candidates2[Math.floor(Math.random() * candidates2.length) % candidates2.length] ?? VIGENERE_POOL[0];
      const keyWord = crackedCount < 5 ? pick2.key.slice(0, 2) : pick2.key;
      const keyShifts = keyWord.split("").map((c) => Math.max(1, ALPHABET.indexOf(c)));
      const ciphertext2 = vigenereEncrypt(pick2.plaintext, keyShifts);
      wheelCounter++;
      return {
        id: `${pick2.tag}-${wheelCounter}`,
        cipherType: "vigenere",
        plaintext: pick2.plaintext,
        ciphertext: ciphertext2,
        keyShifts,
        keyWord: keyShifts.map((s) => ALPHABET[s]).join(""),
        samplePlainIndex: 0,
        tag: `${pick2.tag} \xB7 VIGEN\xC8RE`
      };
    }
    const candidates = CAESAR_POOL.filter((item) => item.tag !== avoidId);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? CAESAR_POOL[0];
    const shift = 2 + Math.floor(Math.random() * 23);
    const ciphertext = caesarEncrypt(pick.plaintext, shift);
    wheelCounter++;
    return {
      id: `${pick.tag}-${wheelCounter}`,
      cipherType: "caesar",
      plaintext: pick.plaintext,
      ciphertext,
      keyShifts: [shift],
      keyWord: ALPHABET[shift],
      samplePlainIndex: 0,
      tag: `${pick.tag} \xB7 CAESAR`
    };
  }
  function generateFrequencyChallenge(avoidId) {
    const candidates = FREQUENCY_POOL.filter((item) => item.tag !== avoidId);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? FREQUENCY_POOL[0];
    const shift = 3 + Math.floor(Math.random() * 21);
    const ciphertext = caesarEncrypt(pick.plaintext, shift);
    freqCounter++;
    return {
      id: `${pick.tag}-${freqCounter}`,
      plaintext: pick.plaintext,
      ciphertext,
      shift,
      tag: `${pick.tag} \xB7 FREQ`
    };
  }
  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }
  function rgbToHex(r, g, b) {
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
    return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
  }
  function mixPigments(hexes) {
    let r = 0;
    let g = 0;
    let b = 0;
    for (const h of hexes) {
      const [cr, cg, cb] = hexToRgb(h);
      r += cr;
      g += cg;
      b += cb;
    }
    const n = Math.max(1, hexes.length);
    const avgR = r / n;
    const avgG = g / n;
    const avgB = b / n;
    const lum = (avgR + avgG + avgB) / 3;
    const boost = 1.18;
    return rgbToHex(
      lum + (avgR - lum) * boost,
      lum + (avgG - lum) * boost,
      lum + (avgB - lum) * boost
    );
  }
  var DIFFIE_SCENARIOS = [
    {
      p: 23,
      g: 5,
      baseHex: "#f5c542",
      baseName: "Solar Gold",
      partnerSecretB: 15,
      partnerHex: "#2ee6c5",
      options: [
        { name: "Crimson", secret: 6, hex: "#ff4d6d" },
        { name: "Cobalt", secret: 9, hex: "#3a86ff" },
        { name: "Violet", secret: 11, hex: "#a855f7" },
        { name: "Coral", secret: 13, hex: "#ff8c42" }
      ]
    },
    {
      p: 29,
      g: 2,
      baseHex: "#f4b942",
      baseName: "Amber Ochre",
      partnerSecretB: 12,
      partnerHex: "#38bdf8",
      options: [
        { name: "Ruby", secret: 5, hex: "#f43f5e" },
        { name: "Emerald", secret: 7, hex: "#10b981" },
        { name: "Orchid", secret: 10, hex: "#d946ef" },
        { name: "Tangerine", secret: 14, hex: "#fb923c" }
      ]
    },
    {
      p: 19,
      g: 2,
      baseHex: "#eab308",
      baseName: "Brass Ochre",
      partnerSecretB: 11,
      partnerHex: "#22d3ee",
      options: [
        { name: "Scarlet", secret: 4, hex: "#ef4444" },
        { name: "Indigo", secret: 7, hex: "#6366f1" },
        { name: "Magenta", secret: 9, hex: "#ec4899" },
        { name: "Jade", secret: 13, hex: "#34d399" }
      ]
    },
    {
      p: 31,
      g: 3,
      baseHex: "#fbbf24",
      baseName: "Gilded Yellow",
      partnerSecretB: 14,
      partnerHex: "#2dd4bf",
      options: [
        { name: "Garnet", secret: 6, hex: "#e11d48" },
        { name: "Azure", secret: 8, hex: "#2563eb" },
        { name: "Amethyst", secret: 11, hex: "#9333ea" },
        { name: "Vermilion", secret: 15, hex: "#f97316" }
      ]
    }
  ];
  function generateDiffieChallenge() {
    const scenario = DIFFIE_SCENARIOS[diffieCounter % DIFFIE_SCENARIOS.length];
    diffieCounter++;
    const publicB = modPow(scenario.g, scenario.partnerSecretB, scenario.p);
    const publicMixBHex = mixPigments([scenario.baseHex, scenario.partnerHex]);
    return {
      p: scenario.p,
      g: scenario.g,
      baseHex: scenario.baseHex,
      baseName: scenario.baseName,
      options: scenario.options,
      selectedOptionIndex: null,
      playerSecretA: null,
      partnerSecretB: scenario.partnerSecretB,
      partnerHex: scenario.partnerHex,
      publicA: null,
      publicB,
      publicMixAHex: null,
      publicMixBHex,
      sharedSecret: null,
      sharedHex: null,
      candidateSecrets: [],
      stage: "pick_secret",
      eveAttempts: 0,
      flowProgress: 0
    };
  }
  function buildCandidateSecrets(trueSecret, p, publicA, publicB) {
    const set = /* @__PURE__ */ new Set([trueSecret]);
    const distractors = [
      mod(publicA + publicB, p) || 1,
      mod(publicA * publicB, p) || 2,
      mod(trueSecret + 3, p) || 3,
      mod(trueSecret + 7, p) || 4,
      mod(trueSecret + 11, p) || 5
    ];
    for (const d of distractors) {
      if (set.size >= 4) break;
      if (d > 0 && d < p) set.add(d);
    }
    let fallback = 1;
    while (set.size < 4) {
      if (!set.has(fallback)) set.add(fallback);
      fallback++;
    }
    return Array.from(set).sort((a, b) => a - b);
  }

  // src/renderer.ts
  var CIRCUIT_TRACES = [
    { points: [[0.03, 0.16], [0.18, 0.16], [0.24, 0.24], [0.42, 0.24]], speed: 0.22, offset: 0, width: 1.8 },
    { points: [[0.04, 0.84], [0.22, 0.84], [0.29, 0.74], [0.46, 0.74]], speed: 0.19, offset: 0.35, width: 1.8 },
    { points: [[0.96, 0.2], [0.82, 0.2], [0.76, 0.3], [0.62, 0.3]], speed: 0.24, offset: 0.6, width: 1.6 },
    { points: [[0.95, 0.82], [0.78, 0.82], [0.7, 0.7], [0.58, 0.7]], speed: 0.21, offset: 0.18, width: 1.6 },
    { points: [[0.12, 0.05], [0.12, 0.36], [0.2, 0.44], [0.34, 0.44]], speed: 0.16, offset: 0.72, width: 1.4 },
    { points: [[0.14, 0.96], [0.14, 0.64], [0.22, 0.56], [0.34, 0.56]], speed: 0.18, offset: 0.48, width: 1.4 },
    { points: [[0.5, 0.05], [0.5, 0.18], [0.58, 0.26]], speed: 0.2, offset: 0.85, width: 1.4 },
    { points: [[0.48, 0.96], [0.48, 0.82], [0.56, 0.74]], speed: 0.17, offset: 0.25, width: 1.4 }
  ];
  var WorkbenchRenderer = class {
    canvas;
    ctx;
    dpr = 1;
    width = 1280;
    height = 720;
    // Safe work area in CSS pixels (left of the HUD console, below top bar)
    safeLeft = 24;
    safeTop = 76;
    safeRight = 760;
    safeBottom = 700;
    // Loaded raster images
    imgBg = null;
    imgOuterWheel = null;
    imgInnerWheel = null;
    imgEavesdropper = null;
    imgPaintVat = null;
    // VFX state
    goldenFlash = 0;
    // 0..1
    errorFlash = 0;
    // 0..1
    shakeTime = 0;
    particles = [];
    shockwaves = [];
    // Exposed interactive hitboxes
    wheelGeom = { cx: 360, cy: 380, outerR: 200, innerR: 136 };
    histGeom = { x: 40, y: 110, w: 620, h: 260 };
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable");
      this.ctx = ctx;
      this.loadAssets();
    }
    loadAssets() {
      const load = (src, cb) => {
        const img = new Image();
        img.onload = () => cb(img);
        img.src = src;
      };
      load("assets/backgrounds/slate_workbench.png", (i) => this.imgBg = i);
      load("assets/sprites/wheel_outer_brass.png", (i) => this.imgOuterWheel = i);
      load("assets/sprites/wheel_inner_brass.png", (i) => this.imgInnerWheel = i);
      load("assets/sprites/eavesdropper_lens.png", (i) => this.imgEavesdropper = i);
      load("assets/sprites/paint_vat.png", (i) => this.imgPaintVat = i);
    }
    resize(width, height) {
      this.width = Math.max(320, width);
      this.height = Math.max(240, height);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
    }
    setSafeArea(left, top, right, bottom) {
      this.safeLeft = left;
      this.safeTop = top;
      this.safeRight = Math.max(left + 200, right);
      this.safeBottom = Math.max(top + 180, bottom);
    }
    triggerGoldenFlash(cx, cy) {
      this.goldenFlash = 1;
      const x = cx ?? (this.safeLeft + this.safeRight) * 0.5;
      const y = cy ?? (this.safeTop + this.safeBottom) * 0.5;
      this.shockwaves.push({
        x,
        y,
        radius: 24,
        maxRadius: Math.min(this.safeRight - this.safeLeft, this.safeBottom - this.safeTop) * 0.62,
        alpha: 0.95,
        color: "#ffd86b"
      });
      this.shockwaves.push({
        x,
        y,
        radius: 12,
        maxRadius: Math.min(this.safeRight - this.safeLeft, this.safeBottom - this.safeTop) * 0.42,
        alpha: 0.85,
        color: "#22e6d6"
      });
      for (let i = 0; i < 36; i++) {
        const ang = Math.PI * 2 * i / 36 + (Math.random() - 0.5) * 0.18;
        const spd = 110 + Math.random() * 240;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.4,
          size: 2.2 + Math.random() * 3.2,
          color: i % 3 === 0 ? "#22e6d6" : i % 2 === 0 ? "#ffe58f" : "#d4a33a"
        });
      }
    }
    triggerErrorFlash() {
      this.errorFlash = 0.85;
      this.shakeTime = 0.28;
      const x = (this.safeLeft + this.safeRight) * 0.5;
      const y = (this.safeTop + this.safeBottom) * 0.5;
      for (let i = 0; i < 16; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 140;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 0.32 + Math.random() * 0.25,
          size: 2.2 + Math.random() * 2.5,
          color: "#ff4d5a"
        });
      }
    }
    triggerShuffleBurst() {
      const x = (this.safeLeft + this.safeRight) * 0.5;
      const y = (this.safeTop + this.safeBottom) * 0.5;
      this.shockwaves.push({
        x,
        y,
        radius: 16,
        maxRadius: 190,
        alpha: 0.7,
        color: "#22e6d6"
      });
    }
    updateVfx(dt) {
      if (this.goldenFlash > 0) this.goldenFlash = Math.max(0, this.goldenFlash - dt * 2.1);
      if (this.errorFlash > 0) this.errorFlash = Math.max(0, this.errorFlash - dt * 2.6);
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= Math.pow(0.18, dt);
          p.vy *= Math.pow(0.18, dt);
        }
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const s = this.shockwaves[i];
        s.radius += (s.maxRadius - s.radius) * Math.min(1, dt * 8.5);
        s.alpha -= dt * 1.9;
        if (s.alpha <= 0.01) this.shockwaves.splice(i, 1);
      }
    }
    render(state) {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      if (this.shakeTime > 0) {
        const mag = this.shakeTime / 0.28 * 6;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }
      this.drawWorkbenchBackground(ctx);
      this.drawCircuitTraces(ctx, state.time, state.heat, state.secureFeedRemaining > 0);
      if (state.isTitle || state.station === "wheel") {
        this.drawCipherWheelStation(ctx, state);
      } else if (state.station === "frequency") {
        this.drawFrequencyStation(ctx, state);
      } else if (state.station === "diffie") {
        this.drawDiffieStation(ctx, state);
      }
      this.drawVfx(ctx, state.heat, state.time);
      ctx.restore();
    }
    drawWorkbenchBackground(ctx) {
      ctx.fillStyle = "#0a111a";
      ctx.fillRect(0, 0, this.width, this.height);
      if (this.imgBg) {
        const imgAspect = this.imgBg.width / this.imgBg.height;
        const viewAspect = this.width / this.height;
        let dw = this.width;
        let dh = this.height;
        let dx = 0;
        let dy = 0;
        if (viewAspect > imgAspect) {
          dh = this.width / imgAspect;
          dy = (this.height - dh) * 0.5;
        } else {
          dw = this.height * imgAspect;
          dx = (this.width - dw) * 0.5;
        }
        ctx.globalAlpha = 0.92;
        ctx.drawImage(this.imgBg, dx, dy, dw, dh);
        ctx.globalAlpha = 1;
      }
      const cx = (this.safeLeft + this.safeRight) * 0.5;
      const cy = (this.safeTop + this.safeBottom) * 0.5;
      const rad = Math.max(this.safeRight - this.safeLeft, this.safeBottom - this.safeTop) * 0.75;
      const grad = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
      grad.addColorStop(0, "rgba(34, 230, 214, 0.07)");
      grad.addColorStop(0.55, "rgba(11, 18, 28, 0.16)");
      grad.addColorStop(1, "rgba(5, 9, 15, 0.52)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
    }
    drawCircuitTraces(ctx, time, heat, secureFeed) {
      const heatFactor = Math.max(0, Math.min(1, (heat - 55) / 45));
      const traceColor = heatFactor > 0.35 ? `rgba(255, ${Math.round(160 - heatFactor * 90)}, 90, 0.24)` : secureFeed ? "rgba(244, 211, 120, 0.24)" : "rgba(34, 230, 214, 0.22)";
      const pulseColor = heatFactor > 0.35 ? "#ff6b6b" : secureFeed ? "#ffd86b" : "#2ef2e2";
      ctx.save();
      for (const trace of CIRCUIT_TRACES) {
        ctx.beginPath();
        trace.points.forEach(([nx, ny], idx) => {
          const px2 = nx * this.width;
          const py2 = ny * this.height;
          if (idx === 0) ctx.moveTo(px2, py2);
          else ctx.lineTo(px2, py2);
        });
        ctx.strokeStyle = traceColor;
        ctx.lineWidth = trace.width;
        ctx.stroke();
        const last = trace.points[trace.points.length - 1];
        ctx.beginPath();
        ctx.arc(last[0] * this.width, last[1] * this.height, 3, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(200, 155, 60, 0.55)";
        ctx.fill();
        const t = (time * trace.speed * (1 + heatFactor * 0.9) + trace.offset) % 1;
        const segCount = trace.points.length - 1;
        const scaled = t * segCount;
        const segIdx = Math.min(segCount - 1, Math.floor(scaled));
        const localT = scaled - segIdx;
        const [x0, y0] = trace.points[segIdx];
        const [x1, y1] = trace.points[segIdx + 1];
        const px = (x0 + (x1 - x0) * localT) * this.width;
        const py = (y0 + (y1 - y0) * localT) * this.height;
        const glow = ctx.createRadialGradient(px, py, 0, px, py, 12);
        glow.addColorStop(0, pulseColor);
        glow.addColorStop(0.4, `${pulseColor}66`);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    drawCipherWheelStation(ctx, state) {
      const areaW = this.safeRight - this.safeLeft;
      const areaH = this.safeBottom - this.safeTop;
      const cx = this.safeLeft + areaW * 0.5;
      const cy = this.safeTop + areaH * 0.51;
      const maxDiameter = Math.min(areaW * 0.88, areaH * 0.86, 480);
      const outerR = Math.max(108, maxDiameter * 0.5);
      const innerR = outerR * 0.67;
      this.wheelGeom = { cx, cy, outerR, innerR };
      this.drawBrassWheelAssembly(
        ctx,
        cx,
        cy,
        outerR,
        innerR,
        state.displayAngleRad,
        state.targetShift,
        state.time,
        state.cipherType === "vigenere" ? state.keyLength : 1,
        state.activeWheelIndex,
        true
      );
    }
    drawBrassWheelAssembly(ctx, cx, cy, outerR, innerR, innerAngleRad, shiftInt, time, keyLength, activeWheelIndex, showFullLabels) {
      ctx.save();
      const underGlow = ctx.createRadialGradient(cx, cy, outerR * 0.5, cx, cy, outerR * 1.18);
      underGlow.addColorStop(0, "rgba(34, 230, 214, 0.16)");
      underGlow.addColorStop(0.7, "rgba(200, 155, 60, 0.08)");
      underGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = underGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.68)";
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      if (this.imgOuterWheel) {
        const size = outerR * 2.12;
        ctx.drawImage(this.imgOuterWheel, cx - size * 0.5, cy - size * 0.5, size, size);
      } else {
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
        ctx.fillStyle = "#a37b2c";
        ctx.fill();
      }
      ctx.restore();
      const outerTrackMid = outerR * 0.805;
      const outerTrackWidth = outerR * 0.19;
      ctx.beginPath();
      ctx.arc(cx, cy, outerTrackMid, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(10, 17, 26, 0.82)";
      ctx.lineWidth = outerTrackWidth;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, outerTrackMid + outerTrackWidth * 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(244, 211, 120, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, outerTrackMid - outerTrackWidth * 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(34, 230, 214, 0.42)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      const step = Math.PI * 2 / 26;
      const outerFontPx = Math.max(10, Math.round(outerR * 0.105));
      ctx.font = `700 ${outerFontPx}px "Space Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < 26; i++) {
        const ang = -Math.PI * 0.5 + i * step;
        const lx = cx + Math.cos(ang) * outerTrackMid;
        const ly = cy + Math.sin(ang) * outerTrackMid;
        const tx0 = cx + Math.cos(ang + step * 0.5) * (outerTrackMid - outerTrackWidth * 0.48);
        const ty0 = cy + Math.sin(ang + step * 0.5) * (outerTrackMid - outerTrackWidth * 0.48);
        const tx1 = cx + Math.cos(ang + step * 0.5) * (outerTrackMid + outerTrackWidth * 0.48);
        const ty1 = cy + Math.sin(ang + step * 0.5) * (outerTrackMid + outerTrackWidth * 0.48);
        ctx.beginPath();
        ctx.moveTo(tx0, ty0);
        ctx.lineTo(tx1, ty1);
        ctx.strokeStyle = "rgba(244, 211, 120, 0.2)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang + Math.PI * 0.5);
        ctx.fillStyle = i === 0 ? "#ffd86b" : "#f3e5c3";
        ctx.fillText(ALPHABET[i], 0, 0);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(innerAngleRad);
      if (this.imgInnerWheel) {
        const drawSize = innerR * 2.02 / 0.75;
        ctx.drawImage(this.imgInnerWheel, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, innerR, 0, Math.PI * 2);
        ctx.fillStyle = "#182636";
        ctx.fill();
      }
      const innerTrackMid = innerR * 0.77;
      const innerTrackWidth = innerR * 0.25;
      ctx.beginPath();
      ctx.arc(0, 0, innerTrackMid, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(8, 15, 24, 0.88)";
      ctx.lineWidth = innerTrackWidth;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, innerTrackMid + innerTrackWidth * 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(200, 155, 60, 0.65)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      const innerFontPx = Math.max(9, Math.round(outerR * 0.092));
      ctx.font = `700 ${innerFontPx}px "Space Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < 26; i++) {
        const ang = -Math.PI * 0.5 + i * step;
        const lx = Math.cos(ang) * innerTrackMid;
        const ly = Math.sin(ang) * innerTrackMid;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang + Math.PI * 0.5);
        const isAlignedTop = mod(i - shiftInt, 26) === 0;
        ctx.fillStyle = isAlignedTop ? "#ffffff" : "#4ef5e8";
        ctx.fillText(ALPHABET[i], 0, 0);
        ctx.restore();
      }
      ctx.restore();
      const hubR = innerR * 0.42;
      ctx.beginPath();
      ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(9, 16, 26, 0.9)";
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = "#d4a33a";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, hubR * 0.86, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(34, 230, 214, ${0.45 + 0.2 * Math.sin(time * 3)})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      const hubNumSize = Math.max(16, Math.round(hubR * 0.72));
      ctx.font = `700 ${hubNumSize}px "Space Mono", monospace`;
      ctx.fillStyle = "#ffd86b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`+${shiftInt}`, cx, cy - hubR * 0.12);
      const hubSubSize = Math.max(9, Math.round(hubR * 0.27));
      ctx.font = `700 ${hubSubSize}px "Chakra Petch", sans-serif`;
      ctx.fillStyle = "#5eead4";
      ctx.fillText(`A \u2192 ${ALPHABET[mod(shiftInt, 26)]}`, cx, cy + hubR * 0.42);
      const winW = outerR * 0.18;
      const winTop = cy - outerR * 0.95;
      const winBot = cy - innerR * 0.55;
      ctx.save();
      ctx.strokeStyle = "#ffd86b";
      ctx.lineWidth = 2.2;
      ctx.fillStyle = "rgba(255, 216, 107, 0.1)";
      ctx.beginPath();
      ctx.roundRect(cx - winW * 0.5, winTop, winW, winBot - winTop, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, winTop + 6);
      ctx.lineTo(cx - 7, winTop - 7);
      ctx.lineTo(cx + 7, winTop - 7);
      ctx.closePath();
      ctx.fillStyle = "#ffd86b";
      ctx.fill();
      ctx.restore();
      if (showFullLabels && keyLength > 1) {
        const pipY = cy + outerR + 18;
        const spacing = 26;
        const startX = cx - (keyLength - 1) * spacing * 0.5;
        for (let k = 0; k < keyLength; k++) {
          const px = startX + k * spacing;
          const active = k === activeWheelIndex;
          ctx.beginPath();
          ctx.arc(px, pipY, active ? 7 : 5, 0, Math.PI * 2);
          ctx.fillStyle = active ? "#ffd86b" : "rgba(34, 230, 214, 0.25)";
          ctx.fill();
          ctx.strokeStyle = active ? "#ffffff" : "#22e6d6";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    drawFrequencyStation(ctx, state) {
      const areaW = this.safeRight - this.safeLeft;
      const areaH = this.safeBottom - this.safeTop;
      const padX = Math.max(16, areaW * 0.04);
      const padY = Math.max(12, areaH * 0.03);
      const histX = this.safeLeft + padX;
      const histY = this.safeTop + padY;
      const histW = areaW - padX * 2;
      const histH = Math.max(135, areaH * 0.52);
      this.histGeom = { x: histX, y: histY, w: histW, h: histH };
      ctx.save();
      ctx.fillStyle = "rgba(9, 16, 26, 0.86)";
      ctx.strokeStyle = "rgba(200, 155, 60, 0.65)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(histX, histY, histW, histH, 10);
      ctx.fill();
      ctx.stroke();
      const freqs = computeLetterFrequencies(state.freqDecryptedText);
      const resonance = computeEnglishResonance(state.freqDecryptedText);
      const titleSize = Math.max(11, Math.min(14, Math.round(histW * 0.022)));
      ctx.font = `700 ${titleSize}px "Chakra Petch", sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#f4d378";
      ctx.fillText("ENGLISH FREQUENCY REFERENCE (GOLD) vs DECODED SIGNAL (CYAN)", histX + 14, histY + 10);
      const resColor = resonance >= 85 ? "#4ade80" : resonance >= 60 ? "#ffd86b" : "#22e6d6";
      ctx.textAlign = "right";
      ctx.fillStyle = resColor;
      ctx.fillText(`MATCH RESONANCE: ${resonance}%`, histX + histW - 14, histY + 10);
      const chartLeft = histX + 16;
      const chartRight = histX + histW - 16;
      const chartTop = histY + 38;
      const chartBottom = histY + histH - 30;
      const chartW = chartRight - chartLeft;
      const chartH = Math.max(40, chartBottom - chartTop);
      const maxPct = 18;
      ctx.strokeStyle = "rgba(34, 230, 214, 0.12)";
      ctx.lineWidth = 1;
      for (const pct of [5, 10, 15]) {
        const gy = chartBottom - pct / maxPct * chartH;
        ctx.beginPath();
        ctx.moveTo(chartLeft, gy);
        ctx.lineTo(chartRight, gy);
        ctx.stroke();
      }
      const colW = chartW / 26;
      const barW = Math.max(4, colW * 0.66);
      for (let i = 0; i < 26; i++) {
        const letter = ALPHABET[i];
        const refVal = ENGLISH_FREQ[letter];
        const obsVal = freqs[i];
        const isTop = TOP_ENGLISH_LETTERS.has(letter);
        const bx = chartLeft + i * colW + (colW - barW) * 0.5;
        const refH = Math.min(chartH, refVal / maxPct * chartH);
        const obsH = Math.min(chartH, obsVal / maxPct * chartH);
        if (obsH > 0.5) {
          const barGrad = ctx.createLinearGradient(0, chartBottom - obsH, 0, chartBottom);
          barGrad.addColorStop(0, resonance >= 85 ? "#4ade80" : "#2ef2e2");
          barGrad.addColorStop(1, "rgba(18, 128, 138, 0.45)");
          ctx.fillStyle = barGrad;
          ctx.fillRect(bx, chartBottom - obsH, barW, obsH);
        }
        ctx.strokeStyle = isTop ? "#ffd86b" : "rgba(200, 155, 60, 0.52)";
        ctx.lineWidth = isTop ? 2 : 1.1;
        ctx.strokeRect(bx - 1, chartBottom - refH, barW + 2, refH);
        if (letter === "E" || letter === "T" || letter === "A" || letter === "O") {
          ctx.beginPath();
          ctx.arc(bx + barW * 0.5, chartBottom - refH - 5, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = "#ffd86b";
          ctx.fill();
        }
        ctx.font = `700 ${Math.max(9, Math.min(12, Math.floor(colW * 0.62)))}px "Space Mono", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = isTop ? "#ffd86b" : "#94a3b8";
        ctx.fillText(letter, bx + barW * 0.5, chartBottom + 6);
      }
      ctx.restore();
      const wheelAreaTop = histY + histH + 10;
      const wheelAreaH = Math.max(100, this.safeBottom - wheelAreaTop - 6);
      const outerR = Math.max(54, Math.min(wheelAreaH * 0.47, areaW * 0.24, 124));
      const innerR = outerR * 0.67;
      const cx = this.safeLeft + areaW * 0.5;
      const cy = wheelAreaTop + wheelAreaH * 0.5;
      this.wheelGeom = { cx, cy, outerR, innerR };
      const angleRad = -state.freqDisplayShift * Math.PI * 2 / 26;
      this.drawBrassWheelAssembly(
        ctx,
        cx,
        cy,
        outerR,
        innerR,
        angleRad,
        state.freqShift,
        state.time,
        1,
        0,
        false
      );
    }
    drawDiffieStation(ctx, state) {
      const d = state.diffie;
      const areaW = this.safeRight - this.safeLeft;
      const areaH = this.safeBottom - this.safeTop;
      const cx = this.safeLeft + areaW * 0.5;
      const topY = this.safeTop + Math.max(46, areaH * 0.14);
      const midY = this.safeTop + areaH * 0.48;
      const botY = this.safeTop + areaH * 0.81;
      const leftX = this.safeLeft + areaW * 0.22;
      const rightX = this.safeLeft + areaW * 0.78;
      const vatR = Math.max(30, Math.min(areaW * 0.088, areaH * 0.125, 58));
      ctx.save();
      this.drawPipe(ctx, cx - vatR * 0.72, topY + vatR * 0.42, leftX, midY - vatR * 0.85, d.baseHex, 1, state.time);
      this.drawPipe(ctx, cx + vatR * 0.72, topY + vatR * 0.42, rightX, midY - vatR * 0.85, d.baseHex, 1, state.time);
      const sent = d.stage !== "pick_secret";
      this.drawPipe(
        ctx,
        leftX + vatR * 0.8,
        midY - 10,
        rightX - vatR * 0.8,
        midY - 10,
        d.publicMixAHex ?? "#334155",
        sent ? d.flowProgress : 0,
        state.time
      );
      this.drawPipe(
        ctx,
        rightX - vatR * 0.8,
        midY + 10,
        leftX + vatR * 0.8,
        midY + 10,
        d.publicMixBHex,
        sent ? d.flowProgress : 0.25,
        state.time
      );
      const locked = d.stage === "locked";
      this.drawPipe(
        ctx,
        leftX,
        midY + vatR * 0.8,
        leftX,
        botY - vatR * 0.8,
        locked && d.sharedHex ? d.sharedHex : "#334155",
        locked ? 1 : 0,
        state.time
      );
      this.drawPipe(
        ctx,
        rightX,
        midY + vatR * 0.8,
        rightX,
        botY - vatR * 0.8,
        locked && d.sharedHex ? d.sharedHex : "#334155",
        locked ? 1 : 0,
        state.time
      );
      this.drawPaintVat(
        ctx,
        cx,
        topY,
        vatR * 0.92,
        d.baseHex,
        `PUBLIC BASE (${d.baseName})`,
        `p=${d.p}  g=${d.g}`,
        state.time
      );
      const playerLabel = d.publicA !== null ? `YOUR PUBLIC MIX A=${d.publicA}` : "YOUR MIXING VAT";
      const playerSub = d.playerSecretA !== null ? `g^${d.playerSecretA} mod ${d.p}` : "Pick secret a";
      this.drawPaintVat(
        ctx,
        leftX,
        midY,
        vatR,
        d.publicMixAHex ?? (d.selectedOptionIndex !== null ? d.options[d.selectedOptionIndex].hex : "#1e293b"),
        playerLabel,
        playerSub,
        state.time
      );
      this.drawPaintVat(
        ctx,
        rightX,
        midY,
        vatR,
        d.publicMixBHex,
        `PARTNER MIX B=${d.publicB}`,
        `g^b mod ${d.p} (b hidden)`,
        state.time
      );
      const lensR = vatR * 0.86;
      ctx.save();
      ctx.translate(cx, midY);
      const scanAng = Math.sin(state.time * 2.2) * 0.55;
      ctx.save();
      ctx.rotate(scanAng);
      const cone = ctx.createRadialGradient(0, 0, lensR * 0.2, 0, 0, lensR * 1.9);
      cone.addColorStop(0, "rgba(255, 77, 90, 0.32)");
      cone.addColorStop(1, "rgba(255, 77, 90, 0)");
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, lensR * 1.9, -0.4, 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (this.imgEavesdropper) {
        const sz = lensR * 2.25;
        ctx.drawImage(this.imgEavesdropper, -sz * 0.5, -sz * 0.5, sz, sz);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, lensR, 0, Math.PI * 2);
        ctx.fillStyle = "#3b1520";
        ctx.fill();
      }
      ctx.restore();
      this.drawPillBadge(
        ctx,
        cx,
        midY + lensR + 18,
        locked ? "EVE BLOCKED: CANNOT UNMIX" : "EAVESDROPPER ON PUBLIC WIRE",
        locked ? "#4ade80" : "#ff6b6b"
      );
      this.drawPaintVat(
        ctx,
        leftX,
        botY,
        vatR * 0.96,
        locked && d.sharedHex ? d.sharedHex : "#141e2c",
        locked ? `YOUR SECRET s=${d.sharedSecret}` : "YOUR SHARED SECRET",
        locked ? `B^a mod ${d.p} MATCHED!` : "Mix B with secret a",
        state.time,
        locked
      );
      this.drawPaintVat(
        ctx,
        rightX,
        botY,
        vatR * 0.96,
        locked && d.sharedHex ? d.sharedHex : "#141e2c",
        locked ? `PARTNER SECRET s=${d.sharedSecret}` : "PARTNER SHARED SECRET",
        locked ? `A^b mod ${d.p} MATCHED!` : "Awaits public mix A",
        state.time,
        locked
      );
      ctx.restore();
    }
    drawPipe(ctx, x0, y0, x1, y1, colorHex, progress, time) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.strokeStyle = "rgba(200, 155, 60, 0.35)";
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.strokeStyle = "#0c1623";
      ctx.lineWidth = 4.5;
      ctx.stroke();
      if (progress > 0.02) {
        const ex = x0 + (x1 - x0) * Math.min(1, progress);
        const ey = y0 + (y1 - y0) * Math.min(1, progress);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = colorHex;
        ctx.lineWidth = 3.5;
        ctx.stroke();
        const pulseT = time * 0.75 % 1;
        if (pulseT <= progress) {
          const px = x0 + (x1 - x0) * pulseT;
          const py = y0 + (y1 - y0) * pulseT;
          ctx.beginPath();
          ctx.arc(px, py, 5, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
        }
      }
      ctx.restore();
    }
    drawPaintVat(ctx, x, y, r, fillHex, title, sub, time, glowGold = false) {
      ctx.save();
      if (glowGold) {
        const g = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 1.55);
        g.addColorStop(0, "rgba(255, 216, 107, 0.55)");
        g.addColorStop(1, "rgba(255, 216, 107, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r * 1.55, 0, Math.PI * 2);
        ctx.fill();
      }
      const basinR = r * 0.68;
      const poolGrad = ctx.createRadialGradient(
        x - basinR * 0.25,
        y - basinR * 0.25,
        basinR * 0.1,
        x,
        y,
        basinR
      );
      poolGrad.addColorStop(0, "#ffffff55");
      poolGrad.addColorStop(0.28, fillHex);
      poolGrad.addColorStop(1, "#09111c");
      ctx.beginPath();
      ctx.arc(x, y, basinR, 0, Math.PI * 2);
      ctx.fillStyle = fillHex;
      ctx.fill();
      ctx.fillStyle = poolGrad;
      ctx.fill();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 0.9);
      ctx.beginPath();
      ctx.arc(0, 0, basinR * 0.55, 0, Math.PI * 1.1);
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      if (this.imgPaintVat) {
        const sz = r * 2.28;
        ctx.globalCompositeOperation = "source-over";
        ctx.drawImage(this.imgPaintVat, x - sz * 0.5, y - sz * 0.5, sz, sz);
        ctx.beginPath();
        ctx.arc(x, y, basinR * 0.85, 0, Math.PI * 2);
        ctx.fillStyle = `${fillHex}aa`;
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.strokeStyle = "#c89b3c";
        ctx.lineWidth = 6;
        ctx.stroke();
      }
      this.drawPillBadge(ctx, x, y - r - 14, title, glowGold ? "#ffd86b" : "#f1f5f9");
      ctx.font = '700 11px "Space Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = glowGold ? "#ffd86b" : "#7dd3fc";
      ctx.fillText(sub, x, y + r + 5);
      ctx.restore();
    }
    drawPillBadge(ctx, x, y, text, textColor) {
      ctx.save();
      ctx.font = '700 11px "Chakra Petch", sans-serif';
      const w = ctx.measureText(text).width + 16;
      const h = 20;
      ctx.fillStyle = "rgba(9, 15, 24, 0.88)";
      ctx.strokeStyle = "rgba(200, 155, 60, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x - w * 0.5, y - h * 0.5, w, h, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x, y + 0.5);
      ctx.restore();
    }
    drawVfx(ctx, heat, time) {
      for (const s of this.shockwaves) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.restore();
      }
      for (const p of this.particles) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha + 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (this.goldenFlash > 0) {
        const cx = (this.safeLeft + this.safeRight) * 0.5;
        const cy = (this.safeTop + this.safeBottom) * 0.5;
        const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, this.width * 0.7);
        grad.addColorStop(0, `rgba(255, 232, 145, ${this.goldenFlash * 0.62})`);
        grad.addColorStop(0.5, `rgba(212, 163, 58, ${this.goldenFlash * 0.25})`);
        grad.addColorStop(1, "rgba(212, 163, 58, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
      }
      if (this.errorFlash > 0) {
        ctx.fillStyle = `rgba(255, 65, 85, ${this.errorFlash * 0.24})`;
        ctx.fillRect(0, 0, this.width, this.height);
      }
      if (heat >= 70) {
        const intensity = (heat - 70) / 30 * (0.22 + 0.1 * Math.sin(time * 7));
        const vig = ctx.createRadialGradient(
          this.width * 0.5,
          this.height * 0.5,
          this.height * 0.35,
          this.width * 0.5,
          this.height * 0.5,
          this.width * 0.65
        );
        vig.addColorStop(0, "rgba(255, 50, 70, 0)");
        vig.addColorStop(1, `rgba(255, 45, 65, ${intensity})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, this.width, this.height);
      }
    }
  };

  // src/main.ts
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    highScore: 0,
    bestStreak: 0,
    totalCracked: 0,
    totalExchanges: 0
  };
  var CipherWheelVaultGame = class {
    canvas;
    renderer;
    audio;
    // Core game state
    screen = "title";
    station = "wheel";
    paused = false;
    time = 0;
    score = 0;
    highScore = 0;
    streak = 0;
    bestStreak = 0;
    heat = 0;
    crackedCount = 0;
    exchangesCount = 0;
    secureFeedRemaining = 0;
    // Station 1: Modular Cipher Wheel
    wheelChallenge;
    wheelShifts = [0];
    activeWheelIndex = 0;
    wheelDisplayAngle = 0;
    // smoothed radians
    // Station 2: Frequency Analysis Board
    freqChallenge;
    freqShift = 0;
    freqDisplayShift = 0;
    // Station 3: Diffie-Hellman Paint Lab
    diffie;
    // Pointer drag state for canvas wheel / histogram
    draggingMode = "none";
    dragStartAngle = 0;
    dragStartShift = 0;
    dragStartX = 0;
    // Gamepad polling state
    lastGamepadActionTime = 0;
    // Timing
    rafId = 0;
    lastFrameTs = 0;
    // DOM references
    titleOverlay;
    hudLayer;
    gameoverOverlay;
    topBar;
    consolePanel;
    feedbackToast;
    constructor() {
      const canvas = document.getElementById("vault-canvas");
      if (!canvas) throw new Error("Missing #vault-canvas");
      this.canvas = canvas;
      this.renderer = new WorkbenchRenderer(canvas);
      this.audio = new VaultAudio();
      this.titleOverlay = document.getElementById("title-overlay");
      this.hudLayer = document.getElementById("hud-layer");
      this.gameoverOverlay = document.getElementById("gameover-overlay");
      this.topBar = document.getElementById("top-bar");
      this.consolePanel = document.getElementById("console-panel");
      this.feedbackToast = document.getElementById("feedback-toast");
      this.wheelChallenge = generateWheelChallenge(0);
      this.wheelShifts = this.wheelChallenge.keyShifts.map(() => 0);
      this.freqChallenge = generateFrequencyChallenge();
      this.diffie = generateDiffieChallenge();
      this.bindEvents();
      this.handleResize();
      this.syncAllUi();
      this.registerWindowHandle();
      this.hydrateSave();
      if (window.matchMedia?.("(pointer: coarse)").matches) {
        const hint = document.getElementById("wheel-input-hint");
        if (hint) hint.textContent = "Drag wheel or tap \xB1";
      }
      this.audio.init().catch(() => {
      });
      this.lastFrameTs = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
    async hydrateSave() {
      try {
        const saved = await loadState("vault_records", DEFAULT_SAVE);
        if (saved && typeof saved === "object") {
          this.highScore = Number.isFinite(saved.highScore) ? saved.highScore : 0;
          this.bestStreak = Number.isFinite(saved.bestStreak) ? saved.bestStreak : 0;
        }
        registerAutoSave(
          () => ({
            vault_records: {
              schemaVersion: 1,
              highScore: Math.max(this.highScore, this.score),
              bestStreak: Math.max(this.bestStreak, this.streak),
              totalCracked: this.crackedCount,
              totalExchanges: this.exchangesCount
            }
          }),
          { intervalMs: 12e3, key: "vault_records" }
        );
      } catch {
      }
    }
    persistRecords() {
      this.highScore = Math.max(this.highScore, this.score);
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      saveState("vault_records", {
        schemaVersion: 1,
        highScore: this.highScore,
        bestStreak: this.bestStreak,
        totalCracked: this.crackedCount,
        totalExchanges: this.exchangesCount
      }).catch(() => {
      });
    }
    bindEvents() {
      window.addEventListener("resize", () => this.handleResize());
      const startAction = (e) => {
        e.stopPropagation();
        this.startGame();
      };
      document.getElementById("start-btn")?.addEventListener("click", startAction);
      this.titleOverlay.addEventListener("click", startAction);
      document.getElementById("btn-restart")?.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        this.audio.playUi();
        this.resetRun();
      });
      document.getElementById("mute-btn")?.addEventListener("click", () => {
        this.audio.unlockAndStartBgm();
        const muted = this.audio.toggleMute();
        const btn = document.getElementById("mute-btn");
        if (btn) btn.textContent = muted ? "MUTED" : "SFX ON";
      });
      document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const st = btn.dataset.station;
          if (st) {
            this.audio.unlockAndStartBgm();
            this.audio.playUi();
            this.setStation(st);
          }
        });
      });
      document.getElementById("btn-shift-m5")?.addEventListener("click", () => this.stepCurrentShift(-5));
      document.getElementById("btn-shift-m1")?.addEventListener("click", () => this.stepCurrentShift(-1));
      document.getElementById("btn-shift-p1")?.addEventListener("click", () => this.stepCurrentShift(1));
      document.getElementById("btn-shift-p5")?.addEventListener("click", () => this.stepCurrentShift(5));
      document.getElementById("btn-wheel-lock")?.addEventListener("click", () => this.submitWheel());
      document.getElementById("btn-wheel-shuffle")?.addEventListener("click", () => this.shuffleCurrentPuzzle());
      document.getElementById("btn-freq-m5")?.addEventListener("click", () => this.stepCurrentShift(-5));
      document.getElementById("btn-freq-m1")?.addEventListener("click", () => this.stepCurrentShift(-1));
      document.getElementById("btn-freq-p1")?.addEventListener("click", () => this.stepCurrentShift(1));
      document.getElementById("btn-freq-p5")?.addEventListener("click", () => this.stepCurrentShift(5));
      document.getElementById("btn-freq-lock")?.addEventListener("click", () => this.submitFrequency());
      document.getElementById("btn-freq-shuffle")?.addEventListener("click", () => this.shuffleCurrentPuzzle());
      document.getElementById("btn-diffie-action")?.addEventListener("click", () => this.handleDiffiePrimaryAction());
      document.getElementById("btn-diffie-shuffle")?.addEventListener("click", () => this.shuffleCurrentPuzzle());
      this.canvas.addEventListener("pointerdown", (e) => this.onPointerDown(e));
      window.addEventListener("pointermove", (e) => this.onPointerMove(e));
      window.addEventListener("pointerup", () => this.onPointerUp());
      window.addEventListener("pointercancel", () => this.onPointerUp());
      this.canvas.addEventListener(
        "wheel",
        (e) => {
          if (this.screen !== "playing") return;
          if (this.station === "wheel" || this.station === "frequency") {
            e.preventDefault();
            this.stepCurrentShift(e.deltaY > 0 ? 1 : -1);
          }
        },
        { passive: false }
      );
      window.addEventListener("keydown", (e) => this.onKeyDown(e));
      this.canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    }
    startGame() {
      this.audio.unlockAndStartBgm();
      this.audio.playSnap();
      this.screen = "playing";
      this.titleOverlay.classList.add("hidden");
      this.gameoverOverlay.classList.add("hidden");
      this.hudLayer.classList.remove("hidden");
      this.handleResize();
      this.renderer.triggerGoldenFlash();
      this.setToast("Spin the brass dial to match (C \u2212 k) mod 26 and crack the intercept.", "info");
      this.syncAllUi();
    }
    resetRun() {
      this.screen = "playing";
      this.score = 0;
      this.streak = 0;
      this.heat = 0;
      this.crackedCount = 0;
      this.exchangesCount = 0;
      this.secureFeedRemaining = 0;
      this.wheelChallenge = generateWheelChallenge(0);
      this.wheelShifts = this.wheelChallenge.keyShifts.map(() => 0);
      this.activeWheelIndex = 0;
      this.freqChallenge = generateFrequencyChallenge();
      this.freqShift = 0;
      this.diffie = generateDiffieChallenge();
      this.gameoverOverlay.classList.add("hidden");
      this.hudLayer.classList.remove("hidden");
      this.handleResize();
      this.setToast("Vault rebooted. Fresh line established.", "info");
      this.syncAllUi();
    }
    setStation(next) {
      this.station = next;
      document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.station === next);
      });
      document.getElementById("section-wheel")?.classList.toggle("active", next === "wheel");
      document.getElementById("section-frequency")?.classList.toggle("active", next === "frequency");
      document.getElementById("section-diffie")?.classList.toggle("active", next === "diffie");
      if (next === "wheel") {
        this.setToast("Spin the brass dial to compute (C \u2212 k) mod 26 and crack the intercept.", "info");
      } else if (next === "frequency") {
        this.setToast("Slide the histogram or spin the wheel to line up tallest bars with E, T, A, O.", "info");
      } else {
        this.setToast("Mix a private pigment with the public base to establish a 2\xD7 Secure Feed.", "info");
      }
      this.handleResize();
      this.syncAllUi();
    }
    handleResize() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      this.renderer.resize(vw, vh);
      if (this.screen === "title") {
        this.renderer.setSafeArea(20, 24, Math.max(260, vw * 0.54), vh - 24);
        return;
      }
      const topRect = this.topBar.getBoundingClientRect();
      const consoleRect = this.consolePanel.getBoundingClientRect();
      const safeTop = Math.max(66, topRect.bottom + 8);
      const safeRight = consoleRect.width > 0 ? Math.max(220, consoleRect.left - 12) : vw - 20;
      this.renderer.setSafeArea(14, safeTop, safeRight, vh - 14);
    }
    onPointerDown(e) {
      if (this.screen !== "playing") return;
      this.audio.unlockAndStartBgm();
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (this.station === "frequency") {
        const h = this.renderer.histGeom;
        if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) {
          this.draggingMode = "histogram";
          this.dragStartX = x;
          this.dragStartShift = this.freqShift;
          this.canvas.classList.add("dragging");
          return;
        }
      }
      if (this.station === "wheel" || this.station === "frequency") {
        const w = this.renderer.wheelGeom;
        const dist = Math.hypot(x - w.cx, y - w.cy);
        if (dist <= w.outerR * 1.15) {
          this.draggingMode = "wheel";
          this.dragStartAngle = Math.atan2(y - w.cy, x - w.cx);
          this.dragStartShift = this.station === "wheel" ? this.wheelShifts[this.activeWheelIndex] : this.freqShift;
          this.canvas.classList.add("dragging");
        }
      }
    }
    onPointerMove(e) {
      if (this.draggingMode === "none") return;
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (this.draggingMode === "wheel") {
        const w = this.renderer.wheelGeom;
        const curAngle = Math.atan2(y - w.cy, x - w.cx);
        let delta = curAngle - this.dragStartAngle;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        const notchDelta = Math.round(-delta / (Math.PI * 2) * 26);
        this.setCurrentShift(mod(this.dragStartShift + notchDelta, 26));
      } else if (this.draggingMode === "histogram") {
        const dx = x - this.dragStartX;
        const colW = Math.max(12, this.renderer.histGeom.w / 26);
        const notchDelta = Math.round(-dx / colW);
        this.setCurrentShift(mod(this.dragStartShift + notchDelta, 26));
      }
    }
    onPointerUp() {
      this.draggingMode = "none";
      this.canvas.classList.remove("dragging");
    }
    onKeyDown(e) {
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
          this.resetRun();
        }
        return;
      }
      if (e.key === "1") {
        this.audio.playUi();
        this.setStation("wheel");
      } else if (e.key === "2") {
        this.audio.playUi();
        this.setStation("frequency");
      } else if (e.key === "3") {
        this.audio.playUi();
        this.setStation("diffie");
      } else if (e.key === "m" || e.key === "M") {
        const muted = this.audio.toggleMute();
        const btn = document.getElementById("mute-btn");
        if (btn) btn.textContent = muted ? "MUTED" : "SFX ON";
      } else if (e.key === "r" || e.key === "R") {
        this.shuffleCurrentPuzzle();
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        this.stepCurrentShift(1);
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        this.stepCurrentShift(-1);
      } else if ((e.key === "Tab" || e.key === "ArrowUp" || e.key === "ArrowDown") && this.station === "wheel" && this.wheelShifts.length > 1) {
        e.preventDefault();
        this.activeWheelIndex = mod(this.activeWheelIndex + 1, this.wheelShifts.length);
        this.audio.playUi();
        this.syncWheelUi();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (this.station === "wheel") this.submitWheel();
        else if (this.station === "frequency") this.submitFrequency();
        else if (this.station === "diffie") this.handleDiffiePrimaryAction();
      }
    }
    setCurrentShift(val) {
      const clean = mod(val, 26);
      if (this.station === "wheel") {
        if (this.wheelShifts[this.activeWheelIndex] !== clean) {
          this.wheelShifts[this.activeWheelIndex] = clean;
          this.audio.playClick();
          this.syncWheelUi();
        }
      } else if (this.station === "frequency") {
        if (this.freqShift !== clean) {
          this.freqShift = clean;
          this.audio.playClick();
          this.syncFrequencyUi();
        }
      }
    }
    stepCurrentShift(delta) {
      this.audio.unlockAndStartBgm();
      if (this.station === "wheel") {
        this.setCurrentShift(this.wheelShifts[this.activeWheelIndex] + delta);
      } else if (this.station === "frequency") {
        this.setCurrentShift(this.freqShift + delta);
      }
    }
    submitWheel() {
      this.audio.unlockAndStartBgm();
      const isCorrect = this.wheelChallenge.keyShifts.every(
        (k, idx) => mod(this.wheelShifts[idx], 26) === mod(k, 26)
      );
      if (isCorrect) {
        this.onDecryptSuccess(
          this.wheelChallenge.cipherType === "vigenere" ? 240 : 150,
          `DECRYPTED! Key "${this.wheelChallenge.keyWord}" snapped into place.`
        );
        this.wheelChallenge = generateWheelChallenge(this.crackedCount, this.wheelChallenge.id);
        this.wheelShifts = this.wheelChallenge.keyShifts.map(() => 0);
        this.activeWheelIndex = 0;
        this.syncAllUi();
      } else {
        this.onWrongGuess("Incorrect modular alignment \u2014 Eavesdropper Heat spiked!");
      }
    }
    submitFrequency() {
      this.audio.unlockAndStartBgm();
      if (mod(this.freqShift, 26) === mod(this.freqChallenge.shift, 26)) {
        this.onDecryptSuccess(
          200,
          `FREQUENCY LOCKED! Shift +${this.freqChallenge.shift} aligned with English E/T/A/O.`
        );
        this.freqChallenge = generateFrequencyChallenge(this.freqChallenge.id);
        this.freqShift = 0;
        this.syncAllUi();
      } else {
        this.onWrongGuess("Spikes misaligned \u2014 line up the tallest cyan bars with E, T, A, O!");
      }
    }
    handleDiffiePrimaryAction() {
      this.audio.unlockAndStartBgm();
      const d = this.diffie;
      if (d.stage === "pick_secret") {
        if (d.selectedOptionIndex === null) {
          this.setToast("Pick one of the four private secret pigments first!", "error");
          this.audio.playError();
          return;
        }
        const opt = d.options[d.selectedOptionIndex];
        d.playerSecretA = opt.secret;
        d.publicA = modPow(d.g, opt.secret, d.p);
        d.publicMixAHex = mixPigments([d.baseHex, opt.hex]);
        const trueShared = modPow(d.publicB, opt.secret, d.p);
        d.sharedSecret = trueShared;
        d.sharedHex = mixPigments([d.baseHex, opt.hex, d.partnerHex]);
        d.candidateSecrets = buildCandidateSecrets(trueShared, d.p, d.publicA, d.publicB);
        d.stage = "verify_shared";
        d.flowProgress = 0.08;
        this.audio.playMix();
        this.setToast(
          `Public mix A=${d.publicA} sent! Now compute s = ${d.publicB}^${opt.secret} mod ${d.p}.`,
          "info"
        );
        this.syncDiffieUi();
      } else if (d.stage === "locked") {
        this.diffie = generateDiffieChallenge();
        this.audio.playUi();
        this.setToast("Fresh public prime channel opened.", "info");
        this.syncDiffieUi();
      }
    }
    selectDiffieCandidate(val) {
      const d = this.diffie;
      if (d.stage !== "verify_shared" || d.sharedSecret === null) return;
      this.audio.unlockAndStartBgm();
      if (val === d.sharedSecret) {
        d.stage = "locked";
        d.flowProgress = 1;
        this.exchangesCount++;
        this.secureFeedRemaining += 3;
        this.heat = 0;
        const bonus = 300 + this.streak * 35;
        this.score += bonus;
        this.streak++;
        this.persistRecords();
        this.audio.playSnap();
        this.renderer.triggerGoldenFlash();
        this.setToast(
          `SHARED SECRET s=${val} VERIFIED! +${bonus} pts & 2\xD7 SECURE FEED UNLOCKED!`,
          "success"
        );
        this.syncAllUi();
      } else {
        this.onWrongGuess(`s=${val} does not match B^a mod p! Eavesdropper Heat +18%.`, 18);
      }
    }
    onDecryptSuccess(basePts, message) {
      this.crackedCount++;
      this.streak++;
      const mult = this.secureFeedRemaining > 0 ? 2 : 1;
      if (this.secureFeedRemaining > 0) this.secureFeedRemaining--;
      const heatBonus = Math.round((100 - this.heat) * 0.5);
      const earned = (basePts + this.streak * 25 + heatBonus) * mult;
      this.score += earned;
      this.heat = Math.max(0, this.heat - 24);
      this.persistRecords();
      this.audio.playSnap();
      this.renderer.triggerGoldenFlash(this.renderer.wheelGeom.cx, this.renderer.wheelGeom.cy);
      this.setToast(`${message} (+${earned} pts${mult > 1 ? " \xB7 2\xD7 FEED" : ""})`, "success");
    }
    onWrongGuess(message, heatDelta = 22) {
      this.heat = Math.min(100, this.heat + heatDelta);
      this.audio.playError();
      this.renderer.triggerErrorFlash();
      this.setToast(message, "error");
      this.syncHudMetrics();
      if (this.heat >= 100) this.triggerGameOver();
    }
    shuffleCurrentPuzzle() {
      this.audio.unlockAndStartBgm();
      this.audio.playShuffle();
      this.heat = 0;
      this.renderer.triggerShuffleBurst();
      if (this.station === "wheel") {
        this.wheelChallenge = generateWheelChallenge(this.crackedCount, this.wheelChallenge.id);
        this.wheelShifts = this.wheelChallenge.keyShifts.map(() => 0);
        this.activeWheelIndex = 0;
      } else if (this.station === "frequency") {
        this.freqChallenge = generateFrequencyChallenge(this.freqChallenge.id);
        this.freqShift = 0;
      } else {
        this.diffie = generateDiffieChallenge();
      }
      this.setToast("Puzzle shuffled \u2014 Eavesdropper Heat cleared & Streak saved!", "info");
      this.syncAllUi();
    }
    triggerGameOver() {
      this.screen = "gameover";
      this.persistRecords();
      this.gameoverOverlay.classList.remove("hidden");
      document.getElementById("go-score").textContent = String(this.score);
      document.getElementById("go-high").textContent = String(this.highScore);
      document.getElementById("go-cracked").textContent = String(this.crackedCount);
      document.getElementById("go-streak").textContent = String(this.bestStreak);
    }
    setToast(msg, tone) {
      this.feedbackToast.textContent = msg;
      this.feedbackToast.className = `feedback-toast ${tone === "info" ? "" : tone}`;
    }
    syncAllUi() {
      this.syncHudMetrics();
      this.syncWheelUi();
      this.syncFrequencyUi();
      this.syncDiffieUi();
    }
    syncHudMetrics() {
      document.getElementById("hud-score").textContent = String(this.score);
      document.getElementById("hud-streak").textContent = String(this.streak);
      const heatRounded = Math.round(this.heat);
      document.getElementById("hud-heat-pct").textContent = `${heatRounded}%`;
      document.getElementById("hud-heat-fill").style.width = `${heatRounded}%`;
      const badge = document.getElementById("secure-badge");
      badge.classList.toggle("active", this.secureFeedRemaining > 0);
      document.getElementById("secure-count").textContent = String(this.secureFeedRemaining);
    }
    syncWheelUi() {
      const ch = this.wheelChallenge;
      document.getElementById("wheel-tag").textContent = ch.tag;
      document.getElementById("wheel-ciphertext").textContent = ch.ciphertext;
      const decoded = ch.cipherType === "vigenere" ? vigenereDecrypt(ch.ciphertext, this.wheelShifts) : caesarDecrypt(ch.ciphertext, this.wheelShifts[0]);
      document.getElementById("wheel-plaintext").textContent = decoded;
      const activeShift = this.wheelShifts[this.activeWheelIndex] ?? 0;
      const sampleCipherCh = ch.ciphertext.replace(/[^A-Z]/g, "")[this.activeWheelIndex] ?? "E";
      const cIdx = ALPHABET.indexOf(sampleCipherCh);
      const pIdx = mod(cIdx - activeShift, 26);
      const formulaEl = document.getElementById("wheel-formula");
      if (ch.cipherType === "vigenere") {
        const keyPreview = this.wheelShifts.map((s) => ALPHABET[s]).join("");
        formulaEl.innerHTML = `VIGEN\xC8RE KEY: <strong>${keyPreview}</strong> \xB7 Slot ${this.activeWheelIndex + 1}: <strong>(C \u2212 ${activeShift}) mod 26</strong> \xB7 ${sampleCipherCh}(${cIdx}) \u2192 ${ALPHABET[pIdx]}(${pIdx})`;
      } else {
        formulaEl.innerHTML = `DECRYPT: <strong>(C \u2212 ${activeShift}) mod 26</strong> \xB7 ${sampleCipherCh}(${cIdx}) \u2212 ${activeShift} \u2261 <strong>${ALPHABET[pIdx]}(${pIdx})</strong>`;
      }
      const slotsEl = document.getElementById("vigenere-slots");
      if (ch.cipherType === "vigenere") {
        slotsEl.classList.add("visible");
        slotsEl.innerHTML = "";
        this.wheelShifts.forEach((s, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `key-slot-btn ${idx === this.activeWheelIndex ? "active" : ""}`;
          btn.textContent = `DIAL ${idx + 1}: ${ALPHABET[s]} (+${s})`;
          btn.addEventListener("click", () => {
            this.activeWheelIndex = idx;
            this.audio.playUi();
            this.syncWheelUi();
          });
          slotsEl.appendChild(btn);
        });
      } else {
        slotsEl.classList.remove("visible");
        slotsEl.innerHTML = "";
      }
    }
    syncFrequencyUi() {
      const ch = this.freqChallenge;
      document.getElementById("freq-tag").textContent = ch.tag;
      const decoded = caesarDecrypt(ch.ciphertext, this.freqShift);
      document.getElementById("freq-plaintext").textContent = decoded;
      const freqs = computeLetterFrequencies(decoded);
      let maxIdx = 0;
      for (let i = 1; i < 26; i++) {
        if (freqs[i] > freqs[maxIdx]) maxIdx = i;
      }
      document.getElementById("freq-formula").innerHTML = `SHIFT k = <strong>+${this.freqShift}</strong> \xB7 (C \u2212 ${this.freqShift}) mod 26 \xB7 Tallest Bar: <strong>${ALPHABET[maxIdx]} (${freqs[maxIdx].toFixed(1)}%)</strong>`;
    }
    syncDiffieUi() {
      const d = this.diffie;
      const formulaEl = document.getElementById("diffie-formula");
      const pickWrap = document.getElementById("diffie-step-pick");
      const verifyWrap = document.getElementById("diffie-step-verify");
      const actionBtn = document.getElementById("btn-diffie-action");
      if (d.stage === "pick_secret") {
        pickWrap.style.display = "block";
        verifyWrap.style.display = "none";
        actionBtn.style.display = "block";
        actionBtn.textContent = "MIX & SEND PUBLIC KEY";
        const sel = d.selectedOptionIndex !== null ? d.options[d.selectedOptionIndex] : null;
        formulaEl.innerHTML = sel ? `PUBLIC: <strong>p=${d.p}, g=${d.g}</strong> \xB7 Secret <strong>a=${sel.secret}</strong> \u2192 A = ${d.g}^${sel.secret} mod ${d.p} = <strong>${modPow(d.g, sel.secret, d.p)}</strong>` : `PUBLIC: <strong>p=${d.p}, g=${d.g}</strong> \xB7 Select your private secret pigment <strong>a</strong>.`;
        const grid = document.getElementById("diffie-pigments");
        grid.innerHTML = "";
        d.options.forEach((opt, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `pigment-btn ${d.selectedOptionIndex === idx ? "selected" : ""}`;
          btn.innerHTML = `<span class="swatch-dot" style="background:${opt.hex}"></span><span>${opt.name} (a=${opt.secret})</span>`;
          btn.addEventListener("click", () => {
            this.audio.unlockAndStartBgm();
            this.audio.playClick();
            d.selectedOptionIndex = idx;
            this.syncDiffieUi();
          });
          grid.appendChild(btn);
        });
      } else if (d.stage === "verify_shared") {
        pickWrap.style.display = "none";
        verifyWrap.style.display = "block";
        actionBtn.style.display = "none";
        formulaEl.innerHTML = `PUBLIC CHANNEL: <strong>A=${d.publicA}</strong>, <strong>B=${d.publicB}</strong> (p=${d.p}).<br/>Mix B with your secret a=${d.playerSecretA}: <strong>s = ${d.publicB}^${d.playerSecretA} mod ${d.p}</strong>`;
        document.getElementById("diffie-verify-label").textContent = `Step 2 \xB7 Lock Shared Secret s = ${d.publicB}^${d.playerSecretA} mod ${d.p}`;
        const candGrid = document.getElementById("diffie-candidates");
        candGrid.innerHTML = "";
        d.candidateSecrets.forEach((cand) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "candidate-btn";
          btn.textContent = `s = ${cand}`;
          btn.addEventListener("click", () => this.selectDiffieCandidate(cand));
          candGrid.appendChild(btn);
        });
      } else {
        pickWrap.style.display = "none";
        verifyWrap.style.display = "none";
        actionBtn.style.display = "block";
        actionBtn.textContent = "START NEW KEY EXCHANGE";
        formulaEl.innerHTML = `<strong>SHARED SECRET s = ${d.sharedSecret} LOCKED!</strong><br/>Both labs share the same mixed paint without revealing a or b. 2\xD7 Secure Feed active!`;
      }
    }
    pollGamepad(nowSec) {
      if (this.screen !== "playing" || !navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const gp = pads?.[0];
      if (!gp) return;
      if (nowSec - this.lastGamepadActionTime < 0.16) return;
      const axisX = gp.axes[0] ?? 0;
      const dpadLeft = gp.buttons[14]?.pressed;
      const dpadRight = gp.buttons[15]?.pressed;
      const btnA = gp.buttons[0]?.pressed;
      const btnY = gp.buttons[3]?.pressed;
      if (dpadRight || axisX > 0.55) {
        this.lastGamepadActionTime = nowSec;
        this.stepCurrentShift(1);
      } else if (dpadLeft || axisX < -0.55) {
        this.lastGamepadActionTime = nowSec;
        this.stepCurrentShift(-1);
      } else if (btnA) {
        this.lastGamepadActionTime = nowSec;
        if (this.station === "wheel") this.submitWheel();
        else if (this.station === "frequency") this.submitFrequency();
        else this.handleDiffiePrimaryAction();
      } else if (btnY) {
        this.lastGamepadActionTime = nowSec;
        this.shuffleCurrentPuzzle();
      }
    }
    stepSim(dt) {
      const clampedDt = Math.min(0.1, Math.max(0, dt));
      this.time += clampedDt;
      this.renderer.updateVfx(clampedDt);
      if (this.screen === "title") {
        this.wheelDisplayAngle += clampedDt * 0.14;
        return;
      }
      if (this.screen !== "playing" || this.paused) return;
      const targetShift = this.wheelShifts[this.activeWheelIndex] ?? 0;
      const targetRad = -targetShift * Math.PI * 2 / 26;
      let diff = targetRad - this.wheelDisplayAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.wheelDisplayAngle += diff * Math.min(1, clampedDt * 14);
      let fDiff = this.freqShift - this.freqDisplayShift;
      if (fDiff > 13) fDiff -= 26;
      if (fDiff < -13) fDiff += 26;
      this.freqDisplayShift += fDiff * Math.min(1, clampedDt * 14);
      if (this.diffie.stage === "verify_shared" && this.diffie.flowProgress < 1) {
        this.diffie.flowProgress = Math.min(1, this.diffie.flowProgress + clampedDt * 0.85);
      }
      const heatRate = 1.05 + Math.min(1.6, this.streak * 0.14);
      this.heat = Math.min(100, this.heat + heatRate * clampedDt);
      this.syncHudMetrics();
      if (this.heat >= 100) {
        this.triggerGameOver();
      }
    }
    renderFrame() {
      const activeShift = this.wheelShifts[this.activeWheelIndex] ?? 0;
      const freqDecoded = caesarDecrypt(this.freqChallenge.ciphertext, this.freqShift);
      this.renderer.render({
        station: this.station,
        time: this.time,
        heat: this.heat,
        secureFeedRemaining: this.secureFeedRemaining,
        targetShift: activeShift,
        displayAngleRad: this.wheelDisplayAngle,
        cipherType: this.wheelChallenge.cipherType,
        keyLength: this.wheelChallenge.keyShifts.length,
        activeWheelIndex: this.activeWheelIndex,
        samplePlainIdx: 0,
        freqShift: this.freqShift,
        freqDisplayShift: this.freqDisplayShift,
        freqDecryptedText: freqDecoded,
        diffie: this.diffie,
        isTitle: this.screen === "title"
      });
    }
    loop = (ts) => {
      const dt = (ts - this.lastFrameTs) / 1e3;
      this.lastFrameTs = ts;
      this.pollGamepad(this.time);
      this.stepSim(dt);
      this.renderFrame();
      this.rafId = requestAnimationFrame(this.loop);
    };
    getSnapshot() {
      return {
        screen: this.screen,
        station: this.station,
        score: this.score,
        highScore: this.highScore,
        streak: this.streak,
        bestStreak: this.bestStreak,
        heat: Math.round(this.heat * 10) / 10,
        crackedCount: this.crackedCount,
        exchangesCount: this.exchangesCount,
        secureFeedRemaining: this.secureFeedRemaining,
        wheelShifts: [...this.wheelShifts],
        activeWheelIndex: this.activeWheelIndex,
        freqShift: this.freqShift,
        diffieStage: this.diffie.stage,
        lives: this.screen === "gameover" ? 0 : 1,
        player: {
          station: this.station,
          streak: this.streak,
          heat: Math.round(this.heat * 10) / 10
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
            self.stepSim(dt);
          }
          self.renderFrame();
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
        },
        setStation(st) {
          self.setStation(st);
          self.renderFrame();
        },
        startGame() {
          self.startGame();
          self.renderFrame();
        }
      };
    }
  };
  async function bootstrap() {
    if (document.fonts?.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    new CipherWheelVaultGame();
  }
  bootstrap();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvY2lwaGVycy50cyIsICIuLi9zcmMvcmVuZGVyZXIudHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcblxuZXhwb3J0IGNsYXNzIFZhdWx0QXVkaW8ge1xuICBwcml2YXRlIG1ncjogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLm1nciA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4zNCxcbiAgICAgIHNmeFZvbHVtZTogMC43MixcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnY2lwaGVyX3doZWVsX3ZhdWx0X211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogMjgsXG4gICAgfSk7XG4gIH1cblxuICBhc3luYyBpbml0KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICBhd2FpdCB0aGlzLm1nci5sb2FkKHtcbiAgICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fY2lwaGVyX2xhYi5tcDMnLFxuICAgICAgY2xpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X2NsaWNrLndhdicsXG4gICAgICBzbmFwOiAnYXNzZXRzL2F1ZGlvL3NmeF9zbmFwLndhdicsXG4gICAgICBlcnJvcjogJ2Fzc2V0cy9hdWRpby9zZnhfZXJyb3Iud2F2JyxcbiAgICAgIHNodWZmbGU6ICdhc3NldHMvYXVkaW8vc2Z4X3NodWZmbGUud2F2JyxcbiAgICAgIG1peDogJ2Fzc2V0cy9hdWRpby9zZnhfbWl4LndhdicsXG4gICAgICB1aTogJ2Fzc2V0cy9hdWRpby9zZnhfdWkud2F2JyxcbiAgICB9KTtcbiAgfVxuXG4gIHVubG9ja0FuZFN0YXJ0QmdtKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5tZ3IucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMzQsIGZhZGVNczogNjUwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHBsYXlDbGljaygpOiB2b2lkIHtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdjbGljaycsIHsgdm9sdW1lOiAwLjY1LCBqaXR0ZXI6IDAuMDYsIG1pbkdhcE1zOiAyMiB9KTtcbiAgICBpZiAodHlwZW9mIG5hdmlnYXRvciAhPT0gJ3VuZGVmaW5lZCcgJiYgbmF2aWdhdG9yLnZpYnJhdGUpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIG5hdmlnYXRvci52aWJyYXRlKDgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIC8vIGlnbm9yZVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHBsYXlTbmFwKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3NuYXAnLCB7IHZvbHVtZTogMC44OCwgbWluR2FwTXM6IDgwIH0pO1xuICAgIGlmICh0eXBlb2YgbmF2aWdhdG9yICE9PSAndW5kZWZpbmVkJyAmJiBuYXZpZ2F0b3IudmlicmF0ZSkge1xuICAgICAgdHJ5IHtcbiAgICAgICAgbmF2aWdhdG9yLnZpYnJhdGUoWzE4LCAyNCwgMzBdKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICAvLyBpZ25vcmVcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwbGF5RXJyb3IoKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnZXJyb3InLCB7IHZvbHVtZTogMC43NSwgbWluR2FwTXM6IDEwMCB9KTtcbiAgICBpZiAodHlwZW9mIG5hdmlnYXRvciAhPT0gJ3VuZGVmaW5lZCcgJiYgbmF2aWdhdG9yLnZpYnJhdGUpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIG5hdmlnYXRvci52aWJyYXRlKDM1KTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICAvLyBpZ25vcmVcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwbGF5U2h1ZmZsZSgpOiB2b2lkIHtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdzaHVmZmxlJywgeyB2b2x1bWU6IDAuNzIsIG1pbkdhcE1zOiAxMjAgfSk7XG4gIH1cblxuICBwbGF5TWl4KCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ21peCcsIHsgdm9sdW1lOiAwLjc4LCBtaW5HYXBNczogMTAwIH0pO1xuICB9XG5cbiAgcGxheVVpKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3VpJywgeyB2b2x1bWU6IDAuNTUsIG1pbkdhcE1zOiA0MCB9KTtcbiAgfVxuXG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgdGhpcy5tZ3IudG9nZ2xlTXV0ZSgpO1xuICAgIHJldHVybiB0aGlzLm1nci5pc011dGVkKCk7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1nci5pc011dGVkKCk7XG4gIH1cblxuICBkaXNwb3NlKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLmRpc3Bvc2UoKTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHtcbiAgRGlmZmllU3RlcFN0YXRlLFxuICBGcmVxdWVuY3lDaGFsbGVuZ2UsXG4gIFBpZ21lbnRPcHRpb24sXG4gIFdoZWVsQ2hhbGxlbmdlLFxufSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IEFMUEhBQkVUID0gJ0FCQ0RFRkdISUpLTE1OT1BRUlNUVVZXWFlaJztcblxuLy8gU3RhbmRhcmQgRW5nbGlzaCBsZXR0ZXIgZnJlcXVlbmNpZXMgKCUpXG5leHBvcnQgY29uc3QgRU5HTElTSF9GUkVROiBSZWNvcmQ8c3RyaW5nLCBudW1iZXI+ID0ge1xuICBBOiA4LjE3LCBCOiAxLjQ5LCBDOiAyLjc4LCBEOiA0LjI1LCBFOiAxMi43LCBGOiAyLjIzLCBHOiAyLjAyLCBIOiA2LjA5LFxuICBJOiA2Ljk3LCBKOiAwLjE1LCBLOiAwLjc3LCBMOiA0LjAzLCBNOiAyLjQxLCBOOiA2Ljc1LCBPOiA3LjUxLCBQOiAxLjkzLFxuICBROiAwLjEsIFI6IDUuOTksIFM6IDYuMzMsIFQ6IDkuMDYsIFU6IDIuNzYsIFY6IDAuOTgsIFc6IDIuMzYsIFg6IDAuMTUsXG4gIFk6IDEuOTcsIFo6IDAuMDcsXG59O1xuXG5leHBvcnQgY29uc3QgVE9QX0VOR0xJU0hfTEVUVEVSUyA9IG5ldyBTZXQoWydFJywgJ1QnLCAnQScsICdPJywgJ0knLCAnTiddKTtcblxuZXhwb3J0IGZ1bmN0aW9uIG1vZChuOiBudW1iZXIsIG06IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiAoKG4gJSBtKSArIG0pICUgbTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG1vZFBvdyhiYXNlOiBudW1iZXIsIGV4cDogbnVtYmVyLCBtb2R1bHVzOiBudW1iZXIpOiBudW1iZXIge1xuICBpZiAobW9kdWx1cyA9PT0gMSkgcmV0dXJuIDA7XG4gIGxldCByZXN1bHQgPSAxO1xuICBsZXQgYiA9IG1vZChiYXNlLCBtb2R1bHVzKTtcbiAgbGV0IGUgPSBleHA7XG4gIHdoaWxlIChlID4gMCkge1xuICAgIGlmIChlICYgMSkgcmVzdWx0ID0gKHJlc3VsdCAqIGIpICUgbW9kdWx1cztcbiAgICBlID4+PSAxO1xuICAgIGIgPSAoYiAqIGIpICUgbW9kdWx1cztcbiAgfVxuICByZXR1cm4gcmVzdWx0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gc2hpZnRDaGFyKGNoOiBzdHJpbmcsIHNoaWZ0OiBudW1iZXIpOiBzdHJpbmcge1xuICBjb25zdCBpZHggPSBBTFBIQUJFVC5pbmRleE9mKGNoLnRvVXBwZXJDYXNlKCkpO1xuICBpZiAoaWR4ID09PSAtMSkgcmV0dXJuIGNoO1xuICByZXR1cm4gQUxQSEFCRVRbbW9kKGlkeCArIHNoaWZ0LCAyNildO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY2Flc2FyRW5jcnlwdCh0ZXh0OiBzdHJpbmcsIHNoaWZ0OiBudW1iZXIpOiBzdHJpbmcge1xuICBsZXQgb3V0ID0gJyc7XG4gIGZvciAoY29uc3QgY2ggb2YgdGV4dCkge1xuICAgIG91dCArPSBzaGlmdENoYXIoY2gsIHNoaWZ0KTtcbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY2Flc2FyRGVjcnlwdCh0ZXh0OiBzdHJpbmcsIHNoaWZ0OiBudW1iZXIpOiBzdHJpbmcge1xuICByZXR1cm4gY2Flc2FyRW5jcnlwdCh0ZXh0LCAtc2hpZnQpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdmlnZW5lcmVFbmNyeXB0KHRleHQ6IHN0cmluZywga2V5U2hpZnRzOiBudW1iZXJbXSk6IHN0cmluZyB7XG4gIGxldCBvdXQgPSAnJztcbiAgbGV0IGsgPSAwO1xuICBmb3IgKGNvbnN0IGNoIG9mIHRleHQpIHtcbiAgICBjb25zdCBpZHggPSBBTFBIQUJFVC5pbmRleE9mKGNoLnRvVXBwZXJDYXNlKCkpO1xuICAgIGlmIChpZHggPT09IC0xKSB7XG4gICAgICBvdXQgKz0gY2g7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IHMgPSBrZXlTaGlmdHNbayAlIGtleVNoaWZ0cy5sZW5ndGhdO1xuICAgICAgb3V0ICs9IEFMUEhBQkVUW21vZChpZHggKyBzLCAyNildO1xuICAgICAgaysrO1xuICAgIH1cbiAgfVxuICByZXR1cm4gb3V0O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdmlnZW5lcmVEZWNyeXB0KHRleHQ6IHN0cmluZywga2V5U2hpZnRzOiBudW1iZXJbXSk6IHN0cmluZyB7XG4gIHJldHVybiB2aWdlbmVyZUVuY3J5cHQoXG4gICAgdGV4dCxcbiAgICBrZXlTaGlmdHMubWFwKChzKSA9PiAtcyksXG4gICk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlTGV0dGVyRnJlcXVlbmNpZXModGV4dDogc3RyaW5nKTogbnVtYmVyW10ge1xuICBjb25zdCBjb3VudHMgPSBuZXcgQXJyYXk8bnVtYmVyPigyNikuZmlsbCgwKTtcbiAgbGV0IHRvdGFsID0gMDtcbiAgZm9yIChjb25zdCBjaCBvZiB0ZXh0KSB7XG4gICAgY29uc3QgaWR4ID0gQUxQSEFCRVQuaW5kZXhPZihjaC50b1VwcGVyQ2FzZSgpKTtcbiAgICBpZiAoaWR4ICE9PSAtMSkge1xuICAgICAgY291bnRzW2lkeF0rKztcbiAgICAgIHRvdGFsKys7XG4gICAgfVxuICB9XG4gIGlmICh0b3RhbCA9PT0gMCkgcmV0dXJuIGNvdW50cztcbiAgcmV0dXJuIGNvdW50cy5tYXAoKGMpID0+IChjIC8gdG90YWwpICogMTAwKTtcbn1cblxuLyoqXG4gKiBSZXR1cm5zIGEgMC4uMTAwIHZpc3VhbCByZXNvbmFuY2Ugc2NvcmUgc2hvd2luZyBob3cgY2xvc2VseSB0aGUgZGVjcnlwdGVkXG4gKiBjaXBoZXJ0ZXh0IGRpc3RyaWJ1dGlvbiBtYXRjaGVzIHN0YW5kYXJkIEVuZ2xpc2ggbGV0dGVyIGZyZXF1ZW5jaWVzLlxuICovXG5leHBvcnQgZnVuY3Rpb24gY29tcHV0ZUVuZ2xpc2hSZXNvbmFuY2UoZGVjcnlwdGVkVGV4dDogc3RyaW5nKTogbnVtYmVyIHtcbiAgY29uc3QgZnJlcXMgPSBjb21wdXRlTGV0dGVyRnJlcXVlbmNpZXMoZGVjcnlwdGVkVGV4dCk7XG4gIGxldCBkb3QgPSAwO1xuICBsZXQgbm9ybUEgPSAwO1xuICBsZXQgbm9ybUIgPSAwO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IDI2OyBpKyspIHtcbiAgICBjb25zdCByZWYgPSBFTkdMSVNIX0ZSRVFbQUxQSEFCRVRbaV1dO1xuICAgIGNvbnN0IG9icyA9IGZyZXFzW2ldO1xuICAgIGRvdCArPSByZWYgKiBvYnM7XG4gICAgbm9ybUEgKz0gcmVmICogcmVmO1xuICAgIG5vcm1CICs9IG9icyAqIG9icztcbiAgfVxuICBpZiAobm9ybUEgPT09IDAgfHwgbm9ybUIgPT09IDApIHJldHVybiAwO1xuICBjb25zdCBjb3NpbmUgPSBkb3QgLyAoTWF0aC5zcXJ0KG5vcm1BKSAqIE1hdGguc3FydChub3JtQikpO1xuICAvLyBSZW1hcCBjb3NpbmUgWzAuMzUuLjAuOThdIC0+IFswLi4xMDBdXG4gIHJldHVybiBNYXRoLm1heCgwLCBNYXRoLm1pbigxMDAsIE1hdGgucm91bmQoKChjb3NpbmUgLSAwLjM1KSAvIDAuNjIpICogMTAwKSkpO1xufVxuXG5jb25zdCBDQUVTQVJfUE9PTDogQXJyYXk8eyBwbGFpbnRleHQ6IHN0cmluZzsgdGFnOiBzdHJpbmcgfT4gPSBbXG4gIHsgcGxhaW50ZXh0OiAnTUVFVCBBVCBUSEUgQlJBU1MgQVJDSElWRSBBVCBEQVdOJywgdGFnOiAnUkVMQVktMDEnIH0sXG4gIHsgcGxhaW50ZXh0OiAnTU9EVUxBUiBBUklUSE1FVElDIFVOTE9DS1MgVEhFIFZBVUxUJywgdGFnOiAnUkVMQVktMDInIH0sXG4gIHsgcGxhaW50ZXh0OiAnUk9UQVRFIFRIRSBJTk5FUiBESUFMIFNFVkVOIE5PVENIRVMnLCB0YWc6ICdSRUxBWS0wMycgfSxcbiAgeyBwbGFpbnRleHQ6ICdDSVBIRVIgV0hFRUxTIEdVQVJEIEVWRVJZIFNFQ1JFVCBLRVknLCB0YWc6ICdSRUxBWS0wNCcgfSxcbiAgeyBwbGFpbnRleHQ6ICdJTlRFUkNFUFQgQ09ORklSTUVEIE9WRVIgTk9SVEggV0lSRScsIHRhZzogJ1JFTEFZLTA1JyB9LFxuICB7IHBsYWludGV4dDogJ1BSSU1FIE5VTUJFUlMgU0hJRUxEIFBVQkxJQyBDSEFOTkVMUycsIHRhZzogJ1JFTEFZLTA2JyB9LFxuICB7IHBsYWludGV4dDogJ0hPTEQgVEhFIExJTkUgVU5USUwgVEhFIFNJR05BTCBDTEVBUlMnLCB0YWc6ICdSRUxBWS0wNycgfSxcbiAgeyBwbGFpbnRleHQ6ICdBTElHTiBUSEUgR09MREVOIEdFQVIgV0lUSCBMRVRURVIgRScsIHRhZzogJ1JFTEFZLTA4JyB9LFxuICB7IHBsYWludGV4dDogJ1NISUZUIFRXRU5UWSBTSVggUkVUVVJOUyBUTyBPUklHSU4nLCB0YWc6ICdSRUxBWS0wOScgfSxcbiAgeyBwbGFpbnRleHQ6ICdUUkFOU01JVCBDT09SRElOQVRFUyBWSUEgU0VDVVJFIEZFRUQnLCB0YWc6ICdSRUxBWS0xMCcgfSxcbiAgeyBwbGFpbnRleHQ6ICdDSEVDSyBGUkVRVUVOQ1kgUEVBS1MgQkVGT1JFIExPQ0tJTkcnLCB0YWc6ICdSRUxBWS0xMScgfSxcbiAgeyBwbGFpbnRleHQ6ICdWQVVMVCBDSEFNQkVSIEZPVVIgSVMgTk9XIFVOU0VBTEVEJywgdGFnOiAnUkVMQVktMTInIH0sXG5dO1xuXG5jb25zdCBWSUdFTkVSRV9QT09MOiBBcnJheTx7IHBsYWludGV4dDogc3RyaW5nOyBrZXk6IHN0cmluZzsgdGFnOiBzdHJpbmcgfT4gPSBbXG4gIHsgcGxhaW50ZXh0OiAnT1BFTiBUSEUgSVJPTiBHQVRFJywga2V5OiAnS0VZJywgdGFnOiAnVklHLTJBJyB9LFxuICB7IHBsYWludGV4dDogJ1NFTkQgVEhFIFBSSU1FIEtFWScsIGtleTogJ01PRCcsIHRhZzogJ1ZJRy0yQicgfSxcbiAgeyBwbGFpbnRleHQ6ICdMT0NLIFRIRSBCUkFTUyBET09SJywga2V5OiAnQklUJywgdGFnOiAnVklHLTNBJyB9LFxuICB7IHBsYWludGV4dDogJ0NSQUNLIFRIRSBDT0RFIEZBU1QnLCBrZXk6ICdYT1InLCB0YWc6ICdWSUctM0InIH0sXG4gIHsgcGxhaW50ZXh0OiAnU0FGRSBDSEFOTkVMIE9OTElORScsIGtleTogJ0hFWCcsIHRhZzogJ1ZJRy0zQycgfSxcbiAgeyBwbGFpbnRleHQ6ICdUSEUgVkFVTFQgSVMgU0VDVVJFJywga2V5OiAnQVJDJywgdGFnOiAnVklHLTNEJyB9LFxuICB7IHBsYWludGV4dDogJ01FRVQgQlkgVEhFIENMT0NLJywga2V5OiAnUFknLCB0YWc6ICdWSUctMkMnIH0sXG4gIHsgcGxhaW50ZXh0OiAnSElERSBUSEUgU0VDUkVUIE1BUCcsIGtleTogJ0dPJywgdGFnOiAnVklHLTJEJyB9LFxuXTtcblxuY29uc3QgRlJFUVVFTkNZX1BPT0w6IEFycmF5PHsgcGxhaW50ZXh0OiBzdHJpbmc7IHRhZzogc3RyaW5nIH0+ID0gW1xuICB7XG4gICAgcGxhaW50ZXh0OlxuICAgICAgJ1RIRSBTRUNSRVQgTUVTU0FHRSBUUkFWRUxTIEFDUk9TUyBUSEUgV0lSRSBXSElMRSBUSEUgQU5BTFlTVCBNRUFTVVJFUyBFVkVSWSBMRVRURVIgVE8gUkVWRUFMIFRIRSBISURERU4gU0hJRlQnLFxuICAgIHRhZzogJ0hJU1QtMDEnLFxuICB9LFxuICB7XG4gICAgcGxhaW50ZXh0OlxuICAgICAgJ0VWRU4gVEhFIFNUUk9OR0VTVCBDQUVTQVIgQ0lQSEVSIExFQVZFUyBDTEVBUiBGSU5HRVJQUklOVFMgQkVDQVVTRSBFTkdMSVNIIFRFWFQgUkVQRUFUUyBUSEUgTEVUVEVSUyBFIFQgQSBBTkQgTycsXG4gICAgdGFnOiAnSElTVC0wMicsXG4gIH0sXG4gIHtcbiAgICBwbGFpbnRleHQ6XG4gICAgICAnUk9UQVRFIFRIRSBGUkVRVUVOQ1kgQkFSUyBVTlRJTCBUSEUgVEFMTEVTVCBTUElLRVMgQUxJR04gV0lUSCBUSEUgR09MREVOIFJFRkVSRU5DRSBQRUFLUyBUTyBDUkFDSyBUSEUgSU5URVJDRVBUJyxcbiAgICB0YWc6ICdISVNULTAzJyxcbiAgfSxcbiAge1xuICAgIHBsYWludGV4dDpcbiAgICAgICdJTiBUSEUgUVVJRVQgTEFCT1JBVE9SWSBPRiBCUkFTUyBHRUFSUyBBTkQgTkVPTiBDSVJDVUlUUyBFVkVSWSBJTlRFUkNFUFRFRCBTSUdOQUwgT0JFWVMgVEhFIFBBVFRFUk5TIE9GIExBTkdVQUdFJyxcbiAgICB0YWc6ICdISVNULTA0JyxcbiAgfSxcbiAge1xuICAgIHBsYWludGV4dDpcbiAgICAgICdUSEUgV0FUQ0hFUiBMSVNURU5TIE9OIFRIRSBPUEVOIENIQU5ORUwgWUVUIENBTk5PVCBISURFIFRIRSBOQVRVUkFMIFJIWVRITSBPRiBDT01NT04gVk9XRUxTIElOIFRIRSBUUkFOU01JU1NJT04nLFxuICAgIHRhZzogJ0hJU1QtMDUnLFxuICB9LFxuICB7XG4gICAgcGxhaW50ZXh0OlxuICAgICAgJ1dIRU4gVEhFIFRBTExFU1QgQ09MVU1OIE1BVENIRVMgVEhFIExFVFRFUiBFIFRIRSBSRVNUIE9GIFRIRSBBTFBIQUJFVCBTTkFQUyBJTlRPIFBMQUNFIFdJVEggTUFUSEVNQVRJQ0FMIFBSRUNJU0lPTicsXG4gICAgdGFnOiAnSElTVC0wNicsXG4gIH0sXG5dO1xuXG5sZXQgd2hlZWxDb3VudGVyID0gMDtcbmxldCBmcmVxQ291bnRlciA9IDA7XG5sZXQgZGlmZmllQ291bnRlciA9IDA7XG5cbmV4cG9ydCBmdW5jdGlvbiBnZW5lcmF0ZVdoZWVsQ2hhbGxlbmdlKFxuICBjcmFja2VkQ291bnQ6IG51bWJlcixcbiAgYXZvaWRJZD86IHN0cmluZyxcbik6IFdoZWVsQ2hhbGxlbmdlIHtcbiAgLy8gSW50cm9kdWNlIFZpZ2VuXHUwMEU4cmUgY2hhbGxlbmdlcyBhZnRlciAyIGNyYWNrZWQgbWVzc2FnZXMsIGFsdGVybmF0aW5nIENhZXNhciAmIFZpZ2VuXHUwMEU4cmVcbiAgY29uc3QgdXNlVmlnZW5lcmUgPSBjcmFja2VkQ291bnQgPj0gMiAmJiBjcmFja2VkQ291bnQgJSAzID09PSAyO1xuXG4gIGlmICh1c2VWaWdlbmVyZSkge1xuICAgIGNvbnN0IGNhbmRpZGF0ZXMgPSBWSUdFTkVSRV9QT09MLmZpbHRlcigoaXRlbSkgPT4gaXRlbS50YWcgIT09IGF2b2lkSWQpO1xuICAgIGNvbnN0IHBpY2sgPVxuICAgICAgY2FuZGlkYXRlc1tcbiAgICAgICAgTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogY2FuZGlkYXRlcy5sZW5ndGgpICUgY2FuZGlkYXRlcy5sZW5ndGhcbiAgICAgIF0gPz8gVklHRU5FUkVfUE9PTFswXTtcbiAgICAvLyBVc2UgMi1sZXR0ZXIga2V5IGZvciBlYXJseSBWaWdlblx1MDBFOHJlLCAzLWxldHRlciBmb3IgYWR2YW5jZWRcbiAgICBjb25zdCBrZXlXb3JkID0gY3JhY2tlZENvdW50IDwgNSA/IHBpY2sua2V5LnNsaWNlKDAsIDIpIDogcGljay5rZXk7XG4gICAgY29uc3Qga2V5U2hpZnRzID0ga2V5V29yZFxuICAgICAgLnNwbGl0KCcnKVxuICAgICAgLm1hcCgoYykgPT4gTWF0aC5tYXgoMSwgQUxQSEFCRVQuaW5kZXhPZihjKSkpO1xuICAgIGNvbnN0IGNpcGhlcnRleHQgPSB2aWdlbmVyZUVuY3J5cHQocGljay5wbGFpbnRleHQsIGtleVNoaWZ0cyk7XG4gICAgd2hlZWxDb3VudGVyKys7XG4gICAgcmV0dXJuIHtcbiAgICAgIGlkOiBgJHtwaWNrLnRhZ30tJHt3aGVlbENvdW50ZXJ9YCxcbiAgICAgIGNpcGhlclR5cGU6ICd2aWdlbmVyZScsXG4gICAgICBwbGFpbnRleHQ6IHBpY2sucGxhaW50ZXh0LFxuICAgICAgY2lwaGVydGV4dCxcbiAgICAgIGtleVNoaWZ0cyxcbiAgICAgIGtleVdvcmQ6IGtleVNoaWZ0cy5tYXAoKHMpID0+IEFMUEhBQkVUW3NdKS5qb2luKCcnKSxcbiAgICAgIHNhbXBsZVBsYWluSW5kZXg6IDAsXG4gICAgICB0YWc6IGAke3BpY2sudGFnfSBcdTAwQjcgVklHRU5cdTAwQzhSRWAsXG4gICAgfTtcbiAgfVxuXG4gIGNvbnN0IGNhbmRpZGF0ZXMgPSBDQUVTQVJfUE9PTC5maWx0ZXIoKGl0ZW0pID0+IGl0ZW0udGFnICE9PSBhdm9pZElkKTtcbiAgY29uc3QgcGljayA9XG4gICAgY2FuZGlkYXRlc1tNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBjYW5kaWRhdGVzLmxlbmd0aCldID8/IENBRVNBUl9QT09MWzBdO1xuICAvLyBOb24temVybyBzaGlmdCBiZXR3ZWVuIDIgYW5kIDI0IHNvIGl0J3MgbmV2ZXIgdHJpdmlhbGx5IGFscmVhZHkgc29sdmVkXG4gIGNvbnN0IHNoaWZ0ID0gMiArIE1hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIDIzKTtcbiAgY29uc3QgY2lwaGVydGV4dCA9IGNhZXNhckVuY3J5cHQocGljay5wbGFpbnRleHQsIHNoaWZ0KTtcbiAgd2hlZWxDb3VudGVyKys7XG4gIHJldHVybiB7XG4gICAgaWQ6IGAke3BpY2sudGFnfS0ke3doZWVsQ291bnRlcn1gLFxuICAgIGNpcGhlclR5cGU6ICdjYWVzYXInLFxuICAgIHBsYWludGV4dDogcGljay5wbGFpbnRleHQsXG4gICAgY2lwaGVydGV4dCxcbiAgICBrZXlTaGlmdHM6IFtzaGlmdF0sXG4gICAga2V5V29yZDogQUxQSEFCRVRbc2hpZnRdLFxuICAgIHNhbXBsZVBsYWluSW5kZXg6IDAsXG4gICAgdGFnOiBgJHtwaWNrLnRhZ30gXHUwMEI3IENBRVNBUmAsXG4gIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZW5lcmF0ZUZyZXF1ZW5jeUNoYWxsZW5nZShcbiAgYXZvaWRJZD86IHN0cmluZyxcbik6IEZyZXF1ZW5jeUNoYWxsZW5nZSB7XG4gIGNvbnN0IGNhbmRpZGF0ZXMgPSBGUkVRVUVOQ1lfUE9PTC5maWx0ZXIoKGl0ZW0pID0+IGl0ZW0udGFnICE9PSBhdm9pZElkKTtcbiAgY29uc3QgcGljayA9XG4gICAgY2FuZGlkYXRlc1tNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBjYW5kaWRhdGVzLmxlbmd0aCldID8/XG4gICAgRlJFUVVFTkNZX1BPT0xbMF07XG4gIGNvbnN0IHNoaWZ0ID0gMyArIE1hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIDIxKTtcbiAgY29uc3QgY2lwaGVydGV4dCA9IGNhZXNhckVuY3J5cHQocGljay5wbGFpbnRleHQsIHNoaWZ0KTtcbiAgZnJlcUNvdW50ZXIrKztcbiAgcmV0dXJuIHtcbiAgICBpZDogYCR7cGljay50YWd9LSR7ZnJlcUNvdW50ZXJ9YCxcbiAgICBwbGFpbnRleHQ6IHBpY2sucGxhaW50ZXh0LFxuICAgIGNpcGhlcnRleHQsXG4gICAgc2hpZnQsXG4gICAgdGFnOiBgJHtwaWNrLnRhZ30gXHUwMEI3IEZSRVFgLFxuICB9O1xufVxuXG4vLyBDb2xvciBtaXhpbmcgdXRpbGl0aWVzIGZvciBEaWZmaWUtSGVsbG1hbiBwYWludCBsYWJcbmV4cG9ydCBmdW5jdGlvbiBoZXhUb1JnYihoZXg6IHN0cmluZyk6IFtudW1iZXIsIG51bWJlciwgbnVtYmVyXSB7XG4gIGNvbnN0IGNsZWFuID0gaGV4LnJlcGxhY2UoJyMnLCAnJyk7XG4gIHJldHVybiBbXG4gICAgcGFyc2VJbnQoY2xlYW4uc2xpY2UoMCwgMiksIDE2KSxcbiAgICBwYXJzZUludChjbGVhbi5zbGljZSgyLCA0KSwgMTYpLFxuICAgIHBhcnNlSW50KGNsZWFuLnNsaWNlKDQsIDYpLCAxNiksXG4gIF07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZ2JUb0hleChyOiBudW1iZXIsIGc6IG51bWJlciwgYjogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3QgY2xhbXAgPSAodjogbnVtYmVyKSA9PlxuICAgIE1hdGgubWF4KDAsIE1hdGgubWluKDI1NSwgTWF0aC5yb3VuZCh2KSkpXG4gICAgICAudG9TdHJpbmcoMTYpXG4gICAgICAucGFkU3RhcnQoMiwgJzAnKTtcbiAgcmV0dXJuIGAjJHtjbGFtcChyKX0ke2NsYW1wKGcpfSR7Y2xhbXAoYil9YDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIG1peFBpZ21lbnRzKGhleGVzOiBzdHJpbmdbXSk6IHN0cmluZyB7XG4gIGxldCByID0gMDtcbiAgbGV0IGcgPSAwO1xuICBsZXQgYiA9IDA7XG4gIGZvciAoY29uc3QgaCBvZiBoZXhlcykge1xuICAgIGNvbnN0IFtjciwgY2csIGNiXSA9IGhleFRvUmdiKGgpO1xuICAgIHIgKz0gY3I7XG4gICAgZyArPSBjZztcbiAgICBiICs9IGNiO1xuICB9XG4gIGNvbnN0IG4gPSBNYXRoLm1heCgxLCBoZXhlcy5sZW5ndGgpO1xuICAvLyBTbGlnaHQgdmlicmFuY3kgYm9vc3Qgc28gbWl4ZWQgcGFpbnRzIHN0YXkgbHVtaW5vdXMgb24gZGFyayBjeWJlci1zbGF0ZVxuICBjb25zdCBhdmdSID0gciAvIG47XG4gIGNvbnN0IGF2Z0cgPSBnIC8gbjtcbiAgY29uc3QgYXZnQiA9IGIgLyBuO1xuICBjb25zdCBsdW0gPSAoYXZnUiArIGF2Z0cgKyBhdmdCKSAvIDM7XG4gIGNvbnN0IGJvb3N0ID0gMS4xODtcbiAgcmV0dXJuIHJnYlRvSGV4KFxuICAgIGx1bSArIChhdmdSIC0gbHVtKSAqIGJvb3N0LFxuICAgIGx1bSArIChhdmdHIC0gbHVtKSAqIGJvb3N0LFxuICAgIGx1bSArIChhdmdCIC0gbHVtKSAqIGJvb3N0LFxuICApO1xufVxuXG5jb25zdCBESUZGSUVfU0NFTkFSSU9TOiBBcnJheTx7XG4gIHA6IG51bWJlcjtcbiAgZzogbnVtYmVyO1xuICBiYXNlSGV4OiBzdHJpbmc7XG4gIGJhc2VOYW1lOiBzdHJpbmc7XG4gIHBhcnRuZXJTZWNyZXRCOiBudW1iZXI7XG4gIHBhcnRuZXJIZXg6IHN0cmluZztcbiAgb3B0aW9uczogUGlnbWVudE9wdGlvbltdO1xufT4gPSBbXG4gIHtcbiAgICBwOiAyMyxcbiAgICBnOiA1LFxuICAgIGJhc2VIZXg6ICcjZjVjNTQyJyxcbiAgICBiYXNlTmFtZTogJ1NvbGFyIEdvbGQnLFxuICAgIHBhcnRuZXJTZWNyZXRCOiAxNSxcbiAgICBwYXJ0bmVySGV4OiAnIzJlZTZjNScsXG4gICAgb3B0aW9uczogW1xuICAgICAgeyBuYW1lOiAnQ3JpbXNvbicsIHNlY3JldDogNiwgaGV4OiAnI2ZmNGQ2ZCcgfSxcbiAgICAgIHsgbmFtZTogJ0NvYmFsdCcsIHNlY3JldDogOSwgaGV4OiAnIzNhODZmZicgfSxcbiAgICAgIHsgbmFtZTogJ1Zpb2xldCcsIHNlY3JldDogMTEsIGhleDogJyNhODU1ZjcnIH0sXG4gICAgICB7IG5hbWU6ICdDb3JhbCcsIHNlY3JldDogMTMsIGhleDogJyNmZjhjNDInIH0sXG4gICAgXSxcbiAgfSxcbiAge1xuICAgIHA6IDI5LFxuICAgIGc6IDIsXG4gICAgYmFzZUhleDogJyNmNGI5NDInLFxuICAgIGJhc2VOYW1lOiAnQW1iZXIgT2NocmUnLFxuICAgIHBhcnRuZXJTZWNyZXRCOiAxMixcbiAgICBwYXJ0bmVySGV4OiAnIzM4YmRmOCcsXG4gICAgb3B0aW9uczogW1xuICAgICAgeyBuYW1lOiAnUnVieScsIHNlY3JldDogNSwgaGV4OiAnI2Y0M2Y1ZScgfSxcbiAgICAgIHsgbmFtZTogJ0VtZXJhbGQnLCBzZWNyZXQ6IDcsIGhleDogJyMxMGI5ODEnIH0sXG4gICAgICB7IG5hbWU6ICdPcmNoaWQnLCBzZWNyZXQ6IDEwLCBoZXg6ICcjZDk0NmVmJyB9LFxuICAgICAgeyBuYW1lOiAnVGFuZ2VyaW5lJywgc2VjcmV0OiAxNCwgaGV4OiAnI2ZiOTIzYycgfSxcbiAgICBdLFxuICB9LFxuICB7XG4gICAgcDogMTksXG4gICAgZzogMixcbiAgICBiYXNlSGV4OiAnI2VhYjMwOCcsXG4gICAgYmFzZU5hbWU6ICdCcmFzcyBPY2hyZScsXG4gICAgcGFydG5lclNlY3JldEI6IDExLFxuICAgIHBhcnRuZXJIZXg6ICcjMjJkM2VlJyxcbiAgICBvcHRpb25zOiBbXG4gICAgICB7IG5hbWU6ICdTY2FybGV0Jywgc2VjcmV0OiA0LCBoZXg6ICcjZWY0NDQ0JyB9LFxuICAgICAgeyBuYW1lOiAnSW5kaWdvJywgc2VjcmV0OiA3LCBoZXg6ICcjNjM2NmYxJyB9LFxuICAgICAgeyBuYW1lOiAnTWFnZW50YScsIHNlY3JldDogOSwgaGV4OiAnI2VjNDg5OScgfSxcbiAgICAgIHsgbmFtZTogJ0phZGUnLCBzZWNyZXQ6IDEzLCBoZXg6ICcjMzRkMzk5JyB9LFxuICAgIF0sXG4gIH0sXG4gIHtcbiAgICBwOiAzMSxcbiAgICBnOiAzLFxuICAgIGJhc2VIZXg6ICcjZmJiZjI0JyxcbiAgICBiYXNlTmFtZTogJ0dpbGRlZCBZZWxsb3cnLFxuICAgIHBhcnRuZXJTZWNyZXRCOiAxNCxcbiAgICBwYXJ0bmVySGV4OiAnIzJkZDRiZicsXG4gICAgb3B0aW9uczogW1xuICAgICAgeyBuYW1lOiAnR2FybmV0Jywgc2VjcmV0OiA2LCBoZXg6ICcjZTExZDQ4JyB9LFxuICAgICAgeyBuYW1lOiAnQXp1cmUnLCBzZWNyZXQ6IDgsIGhleDogJyMyNTYzZWInIH0sXG4gICAgICB7IG5hbWU6ICdBbWV0aHlzdCcsIHNlY3JldDogMTEsIGhleDogJyM5MzMzZWEnIH0sXG4gICAgICB7IG5hbWU6ICdWZXJtaWxpb24nLCBzZWNyZXQ6IDE1LCBoZXg6ICcjZjk3MzE2JyB9LFxuICAgIF0sXG4gIH0sXG5dO1xuXG5leHBvcnQgZnVuY3Rpb24gZ2VuZXJhdGVEaWZmaWVDaGFsbGVuZ2UoKTogRGlmZmllU3RlcFN0YXRlIHtcbiAgY29uc3Qgc2NlbmFyaW8gPSBESUZGSUVfU0NFTkFSSU9TW2RpZmZpZUNvdW50ZXIgJSBESUZGSUVfU0NFTkFSSU9TLmxlbmd0aF07XG4gIGRpZmZpZUNvdW50ZXIrKztcbiAgY29uc3QgcHVibGljQiA9IG1vZFBvdyhzY2VuYXJpby5nLCBzY2VuYXJpby5wYXJ0bmVyU2VjcmV0Qiwgc2NlbmFyaW8ucCk7XG4gIGNvbnN0IHB1YmxpY01peEJIZXggPSBtaXhQaWdtZW50cyhbc2NlbmFyaW8uYmFzZUhleCwgc2NlbmFyaW8ucGFydG5lckhleF0pO1xuICByZXR1cm4ge1xuICAgIHA6IHNjZW5hcmlvLnAsXG4gICAgZzogc2NlbmFyaW8uZyxcbiAgICBiYXNlSGV4OiBzY2VuYXJpby5iYXNlSGV4LFxuICAgIGJhc2VOYW1lOiBzY2VuYXJpby5iYXNlTmFtZSxcbiAgICBvcHRpb25zOiBzY2VuYXJpby5vcHRpb25zLFxuICAgIHNlbGVjdGVkT3B0aW9uSW5kZXg6IG51bGwsXG4gICAgcGxheWVyU2VjcmV0QTogbnVsbCxcbiAgICBwYXJ0bmVyU2VjcmV0Qjogc2NlbmFyaW8ucGFydG5lclNlY3JldEIsXG4gICAgcGFydG5lckhleDogc2NlbmFyaW8ucGFydG5lckhleCxcbiAgICBwdWJsaWNBOiBudWxsLFxuICAgIHB1YmxpY0IsXG4gICAgcHVibGljTWl4QUhleDogbnVsbCxcbiAgICBwdWJsaWNNaXhCSGV4LFxuICAgIHNoYXJlZFNlY3JldDogbnVsbCxcbiAgICBzaGFyZWRIZXg6IG51bGwsXG4gICAgY2FuZGlkYXRlU2VjcmV0czogW10sXG4gICAgc3RhZ2U6ICdwaWNrX3NlY3JldCcsXG4gICAgZXZlQXR0ZW1wdHM6IDAsXG4gICAgZmxvd1Byb2dyZXNzOiAwLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gYnVpbGRDYW5kaWRhdGVTZWNyZXRzKFxuICB0cnVlU2VjcmV0OiBudW1iZXIsXG4gIHA6IG51bWJlcixcbiAgcHVibGljQTogbnVtYmVyLFxuICBwdWJsaWNCOiBudW1iZXIsXG4pOiBudW1iZXJbXSB7XG4gIGNvbnN0IHNldCA9IG5ldyBTZXQ8bnVtYmVyPihbdHJ1ZVNlY3JldF0pO1xuICAvLyBBZGQgcGxhdXNpYmxlIG1vZHVsYXIgZGlzdHJhY3RvcnMgKGxpa2UgKEErQikgbW9kIHAsIChBKkIpIG1vZCBwLCBldGMuKVxuICBjb25zdCBkaXN0cmFjdG9ycyA9IFtcbiAgICBtb2QocHVibGljQSArIHB1YmxpY0IsIHApIHx8IDEsXG4gICAgbW9kKHB1YmxpY0EgKiBwdWJsaWNCLCBwKSB8fCAyLFxuICAgIG1vZCh0cnVlU2VjcmV0ICsgMywgcCkgfHwgMyxcbiAgICBtb2QodHJ1ZVNlY3JldCArIDcsIHApIHx8IDQsXG4gICAgbW9kKHRydWVTZWNyZXQgKyAxMSwgcCkgfHwgNSxcbiAgXTtcbiAgZm9yIChjb25zdCBkIG9mIGRpc3RyYWN0b3JzKSB7XG4gICAgaWYgKHNldC5zaXplID49IDQpIGJyZWFrO1xuICAgIGlmIChkID4gMCAmJiBkIDwgcCkgc2V0LmFkZChkKTtcbiAgfVxuICBsZXQgZmFsbGJhY2sgPSAxO1xuICB3aGlsZSAoc2V0LnNpemUgPCA0KSB7XG4gICAgaWYgKCFzZXQuaGFzKGZhbGxiYWNrKSkgc2V0LmFkZChmYWxsYmFjayk7XG4gICAgZmFsbGJhY2srKztcbiAgfVxuICByZXR1cm4gQXJyYXkuZnJvbShzZXQpLnNvcnQoKGEsIGIpID0+IGEgLSBiKTtcbn1cbiIsICJpbXBvcnQge1xuICBBTFBIQUJFVCxcbiAgRU5HTElTSF9GUkVRLFxuICBUT1BfRU5HTElTSF9MRVRURVJTLFxuICBjb21wdXRlRW5nbGlzaFJlc29uYW5jZSxcbiAgY29tcHV0ZUxldHRlckZyZXF1ZW5jaWVzLFxuICBtb2QsXG59IGZyb20gJy4vY2lwaGVycyc7XG5pbXBvcnQgdHlwZSB7XG4gIERpZmZpZVN0ZXBTdGF0ZSxcbiAgUGFydGljbGUsXG4gIFNob2Nrd2F2ZSxcbiAgU3RhdGlvbk1vZGUsXG59IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJlbmRlckNvbnRleHRTdGF0ZSB7XG4gIHN0YXRpb246IFN0YXRpb25Nb2RlO1xuICB0aW1lOiBudW1iZXI7XG4gIGhlYXQ6IG51bWJlcjtcbiAgc2VjdXJlRmVlZFJlbWFpbmluZzogbnVtYmVyO1xuICAvLyBTdGF0aW9uIDE6IHdoZWVsXG4gIHRhcmdldFNoaWZ0OiBudW1iZXI7XG4gIGRpc3BsYXlBbmdsZVJhZDogbnVtYmVyOyAvLyBzbW9vdGhlZCBhbmdsZSBmb3IgaW5uZXIgd2hlZWxcbiAgY2lwaGVyVHlwZTogJ2NhZXNhcicgfCAndmlnZW5lcmUnO1xuICBrZXlMZW5ndGg6IG51bWJlcjtcbiAgYWN0aXZlV2hlZWxJbmRleDogbnVtYmVyO1xuICBzYW1wbGVQbGFpbklkeDogbnVtYmVyO1xuICAvLyBTdGF0aW9uIDI6IGZyZXF1ZW5jeVxuICBmcmVxU2hpZnQ6IG51bWJlcjtcbiAgZnJlcURpc3BsYXlTaGlmdDogbnVtYmVyO1xuICBmcmVxRGVjcnlwdGVkVGV4dDogc3RyaW5nO1xuICAvLyBTdGF0aW9uIDM6IGRpZmZpZVxuICBkaWZmaWU6IERpZmZpZVN0ZXBTdGF0ZTtcbiAgLy8gVGl0bGUgLyBBbWJpZW50XG4gIGlzVGl0bGU6IGJvb2xlYW47XG59XG5cbmludGVyZmFjZSBDaXJjdWl0VHJhY2Uge1xuICBwb2ludHM6IEFycmF5PFtudW1iZXIsIG51bWJlcl0+OyAvLyBub3JtYWxpemVkIDAuLjFcbiAgc3BlZWQ6IG51bWJlcjtcbiAgb2Zmc2V0OiBudW1iZXI7XG4gIHdpZHRoOiBudW1iZXI7XG59XG5cbmNvbnN0IENJUkNVSVRfVFJBQ0VTOiBDaXJjdWl0VHJhY2VbXSA9IFtcbiAgeyBwb2ludHM6IFtbMC4wMywgMC4xNl0sIFswLjE4LCAwLjE2XSwgWzAuMjQsIDAuMjRdLCBbMC40MiwgMC4yNF1dLCBzcGVlZDogMC4yMiwgb2Zmc2V0OiAwLjAsIHdpZHRoOiAxLjggfSxcbiAgeyBwb2ludHM6IFtbMC4wNCwgMC44NF0sIFswLjIyLCAwLjg0XSwgWzAuMjksIDAuNzRdLCBbMC40NiwgMC43NF1dLCBzcGVlZDogMC4xOSwgb2Zmc2V0OiAwLjM1LCB3aWR0aDogMS44IH0sXG4gIHsgcG9pbnRzOiBbWzAuOTYsIDAuMl0sIFswLjgyLCAwLjJdLCBbMC43NiwgMC4zXSwgWzAuNjIsIDAuM11dLCBzcGVlZDogMC4yNCwgb2Zmc2V0OiAwLjYsIHdpZHRoOiAxLjYgfSxcbiAgeyBwb2ludHM6IFtbMC45NSwgMC44Ml0sIFswLjc4LCAwLjgyXSwgWzAuNywgMC43XSwgWzAuNTgsIDAuN11dLCBzcGVlZDogMC4yMSwgb2Zmc2V0OiAwLjE4LCB3aWR0aDogMS42IH0sXG4gIHsgcG9pbnRzOiBbWzAuMTIsIDAuMDVdLCBbMC4xMiwgMC4zNl0sIFswLjIsIDAuNDRdLCBbMC4zNCwgMC40NF1dLCBzcGVlZDogMC4xNiwgb2Zmc2V0OiAwLjcyLCB3aWR0aDogMS40IH0sXG4gIHsgcG9pbnRzOiBbWzAuMTQsIDAuOTZdLCBbMC4xNCwgMC42NF0sIFswLjIyLCAwLjU2XSwgWzAuMzQsIDAuNTZdXSwgc3BlZWQ6IDAuMTgsIG9mZnNldDogMC40OCwgd2lkdGg6IDEuNCB9LFxuICB7IHBvaW50czogW1swLjUsIDAuMDVdLCBbMC41LCAwLjE4XSwgWzAuNTgsIDAuMjZdXSwgc3BlZWQ6IDAuMiwgb2Zmc2V0OiAwLjg1LCB3aWR0aDogMS40IH0sXG4gIHsgcG9pbnRzOiBbWzAuNDgsIDAuOTZdLCBbMC40OCwgMC44Ml0sIFswLjU2LCAwLjc0XV0sIHNwZWVkOiAwLjE3LCBvZmZzZXQ6IDAuMjUsIHdpZHRoOiAxLjQgfSxcbl07XG5cbmV4cG9ydCBpbnRlcmZhY2UgV2hlZWxHZW9tZXRyeSB7XG4gIGN4OiBudW1iZXI7XG4gIGN5OiBudW1iZXI7XG4gIG91dGVyUjogbnVtYmVyO1xuICBpbm5lclI6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBIaXN0b2dyYW1HZW9tZXRyeSB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB3OiBudW1iZXI7XG4gIGg6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNsYXNzIFdvcmtiZW5jaFJlbmRlcmVyIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIGRwciA9IDE7XG4gIHByaXZhdGUgd2lkdGggPSAxMjgwO1xuICBwcml2YXRlIGhlaWdodCA9IDcyMDtcblxuICAvLyBTYWZlIHdvcmsgYXJlYSBpbiBDU1MgcGl4ZWxzIChsZWZ0IG9mIHRoZSBIVUQgY29uc29sZSwgYmVsb3cgdG9wIGJhcilcbiAgcHJpdmF0ZSBzYWZlTGVmdCA9IDI0O1xuICBwcml2YXRlIHNhZmVUb3AgPSA3NjtcbiAgcHJpdmF0ZSBzYWZlUmlnaHQgPSA3NjA7XG4gIHByaXZhdGUgc2FmZUJvdHRvbSA9IDcwMDtcblxuICAvLyBMb2FkZWQgcmFzdGVyIGltYWdlc1xuICBwcml2YXRlIGltZ0JnOiBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaW1nT3V0ZXJXaGVlbDogSFRNTEltYWdlRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGltZ0lubmVyV2hlZWw6IEhUTUxJbWFnZUVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBpbWdFYXZlc2Ryb3BwZXI6IEhUTUxJbWFnZUVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBpbWdQYWludFZhdDogSFRNTEltYWdlRWxlbWVudCB8IG51bGwgPSBudWxsO1xuXG4gIC8vIFZGWCBzdGF0ZVxuICBwcml2YXRlIGdvbGRlbkZsYXNoID0gMDsgLy8gMC4uMVxuICBwcml2YXRlIGVycm9yRmxhc2ggPSAwOyAvLyAwLi4xXG4gIHByaXZhdGUgc2hha2VUaW1lID0gMDtcbiAgcHJpdmF0ZSBwYXJ0aWNsZXM6IFBhcnRpY2xlW10gPSBbXTtcbiAgcHJpdmF0ZSBzaG9ja3dhdmVzOiBTaG9ja3dhdmVbXSA9IFtdO1xuXG4gIC8vIEV4cG9zZWQgaW50ZXJhY3RpdmUgaGl0Ym94ZXNcbiAgcHVibGljIHdoZWVsR2VvbTogV2hlZWxHZW9tZXRyeSA9IHsgY3g6IDM2MCwgY3k6IDM4MCwgb3V0ZXJSOiAyMDAsIGlubmVyUjogMTM2IH07XG4gIHB1YmxpYyBoaXN0R2VvbTogSGlzdG9ncmFtR2VvbWV0cnkgPSB7IHg6IDQwLCB5OiAxMTAsIHc6IDYyMCwgaDogMjYwIH07XG5cbiAgY29uc3RydWN0b3IoY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0NhbnZhcyAyRCBjb250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgdGhpcy5jdHggPSBjdHg7XG4gICAgdGhpcy5sb2FkQXNzZXRzKCk7XG4gIH1cblxuICBwcml2YXRlIGxvYWRBc3NldHMoKTogdm9pZCB7XG4gICAgY29uc3QgbG9hZCA9IChzcmM6IHN0cmluZywgY2I6IChpbWc6IEhUTUxJbWFnZUVsZW1lbnQpID0+IHZvaWQpID0+IHtcbiAgICAgIGNvbnN0IGltZyA9IG5ldyBJbWFnZSgpO1xuICAgICAgaW1nLm9ubG9hZCA9ICgpID0+IGNiKGltZyk7XG4gICAgICBpbWcuc3JjID0gc3JjO1xuICAgIH07XG4gICAgbG9hZCgnYXNzZXRzL2JhY2tncm91bmRzL3NsYXRlX3dvcmtiZW5jaC5wbmcnLCAoaSkgPT4gKHRoaXMuaW1nQmcgPSBpKSk7XG4gICAgbG9hZCgnYXNzZXRzL3Nwcml0ZXMvd2hlZWxfb3V0ZXJfYnJhc3MucG5nJywgKGkpID0+ICh0aGlzLmltZ091dGVyV2hlZWwgPSBpKSk7XG4gICAgbG9hZCgnYXNzZXRzL3Nwcml0ZXMvd2hlZWxfaW5uZXJfYnJhc3MucG5nJywgKGkpID0+ICh0aGlzLmltZ0lubmVyV2hlZWwgPSBpKSk7XG4gICAgbG9hZCgnYXNzZXRzL3Nwcml0ZXMvZWF2ZXNkcm9wcGVyX2xlbnMucG5nJywgKGkpID0+ICh0aGlzLmltZ0VhdmVzZHJvcHBlciA9IGkpKTtcbiAgICBsb2FkKCdhc3NldHMvc3ByaXRlcy9wYWludF92YXQucG5nJywgKGkpID0+ICh0aGlzLmltZ1BhaW50VmF0ID0gaSkpO1xuICB9XG5cbiAgcHVibGljIHJlc2l6ZSh3aWR0aDogbnVtYmVyLCBoZWlnaHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMud2lkdGggPSBNYXRoLm1heCgzMjAsIHdpZHRoKTtcbiAgICB0aGlzLmhlaWdodCA9IE1hdGgubWF4KDI0MCwgaGVpZ2h0KTtcbiAgICB0aGlzLmRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5yb3VuZCh0aGlzLndpZHRoICogdGhpcy5kcHIpO1xuICAgIHRoaXMuY2FudmFzLmhlaWdodCA9IE1hdGgucm91bmQodGhpcy5oZWlnaHQgKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jYW52YXMuc3R5bGUud2lkdGggPSBgJHt0aGlzLndpZHRofXB4YDtcbiAgICB0aGlzLmNhbnZhcy5zdHlsZS5oZWlnaHQgPSBgJHt0aGlzLmhlaWdodH1weGA7XG4gIH1cblxuICBwdWJsaWMgc2V0U2FmZUFyZWEobGVmdDogbnVtYmVyLCB0b3A6IG51bWJlciwgcmlnaHQ6IG51bWJlciwgYm90dG9tOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnNhZmVMZWZ0ID0gbGVmdDtcbiAgICB0aGlzLnNhZmVUb3AgPSB0b3A7XG4gICAgdGhpcy5zYWZlUmlnaHQgPSBNYXRoLm1heChsZWZ0ICsgMjAwLCByaWdodCk7XG4gICAgdGhpcy5zYWZlQm90dG9tID0gTWF0aC5tYXgodG9wICsgMTgwLCBib3R0b20pO1xuICB9XG5cbiAgcHVibGljIHRyaWdnZXJHb2xkZW5GbGFzaChjeD86IG51bWJlciwgY3k/OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmdvbGRlbkZsYXNoID0gMS4wO1xuICAgIGNvbnN0IHggPSBjeCA/PyAodGhpcy5zYWZlTGVmdCArIHRoaXMuc2FmZVJpZ2h0KSAqIDAuNTtcbiAgICBjb25zdCB5ID0gY3kgPz8gKHRoaXMuc2FmZVRvcCArIHRoaXMuc2FmZUJvdHRvbSkgKiAwLjU7XG4gICAgdGhpcy5zaG9ja3dhdmVzLnB1c2goe1xuICAgICAgeCxcbiAgICAgIHksXG4gICAgICByYWRpdXM6IDI0LFxuICAgICAgbWF4UmFkaXVzOiBNYXRoLm1pbih0aGlzLnNhZmVSaWdodCAtIHRoaXMuc2FmZUxlZnQsIHRoaXMuc2FmZUJvdHRvbSAtIHRoaXMuc2FmZVRvcCkgKiAwLjYyLFxuICAgICAgYWxwaGE6IDAuOTUsXG4gICAgICBjb2xvcjogJyNmZmQ4NmInLFxuICAgIH0pO1xuICAgIHRoaXMuc2hvY2t3YXZlcy5wdXNoKHtcbiAgICAgIHgsXG4gICAgICB5LFxuICAgICAgcmFkaXVzOiAxMixcbiAgICAgIG1heFJhZGl1czogTWF0aC5taW4odGhpcy5zYWZlUmlnaHQgLSB0aGlzLnNhZmVMZWZ0LCB0aGlzLnNhZmVCb3R0b20gLSB0aGlzLnNhZmVUb3ApICogMC40MixcbiAgICAgIGFscGhhOiAwLjg1LFxuICAgICAgY29sb3I6ICcjMjJlNmQ2JyxcbiAgICB9KTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM2OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IChNYXRoLlBJICogMiAqIGkpIC8gMzYgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjE4O1xuICAgICAgY29uc3Qgc3BkID0gMTEwICsgTWF0aC5yYW5kb20oKSAqIDI0MDtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICB4LFxuICAgICAgICB5LFxuICAgICAgICB2eDogTWF0aC5jb3MoYW5nKSAqIHNwZCxcbiAgICAgICAgdnk6IE1hdGguc2luKGFuZykgKiBzcGQsXG4gICAgICAgIGxpZmU6IDAsXG4gICAgICAgIG1heExpZmU6IDAuNDUgKyBNYXRoLnJhbmRvbSgpICogMC40LFxuICAgICAgICBzaXplOiAyLjIgKyBNYXRoLnJhbmRvbSgpICogMy4yLFxuICAgICAgICBjb2xvcjogaSAlIDMgPT09IDAgPyAnIzIyZTZkNicgOiBpICUgMiA9PT0gMCA/ICcjZmZlNThmJyA6ICcjZDRhMzNhJyxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB0cmlnZ2VyRXJyb3JGbGFzaCgpOiB2b2lkIHtcbiAgICB0aGlzLmVycm9yRmxhc2ggPSAwLjg1O1xuICAgIHRoaXMuc2hha2VUaW1lID0gMC4yODtcbiAgICBjb25zdCB4ID0gKHRoaXMuc2FmZUxlZnQgKyB0aGlzLnNhZmVSaWdodCkgKiAwLjU7XG4gICAgY29uc3QgeSA9ICh0aGlzLnNhZmVUb3AgKyB0aGlzLnNhZmVCb3R0b20pICogMC41O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTY7IGkrKykge1xuICAgICAgY29uc3QgYW5nID0gTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyO1xuICAgICAgY29uc3Qgc3BkID0gNzAgKyBNYXRoLnJhbmRvbSgpICogMTQwO1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHgsXG4gICAgICAgIHksXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmcpICogc3BkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nKSAqIHNwZCxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMC4zMiArIE1hdGgucmFuZG9tKCkgKiAwLjI1LFxuICAgICAgICBzaXplOiAyLjIgKyBNYXRoLnJhbmRvbSgpICogMi41LFxuICAgICAgICBjb2xvcjogJyNmZjRkNWEnLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHRyaWdnZXJTaHVmZmxlQnVyc3QoKTogdm9pZCB7XG4gICAgY29uc3QgeCA9ICh0aGlzLnNhZmVMZWZ0ICsgdGhpcy5zYWZlUmlnaHQpICogMC41O1xuICAgIGNvbnN0IHkgPSAodGhpcy5zYWZlVG9wICsgdGhpcy5zYWZlQm90dG9tKSAqIDAuNTtcbiAgICB0aGlzLnNob2Nrd2F2ZXMucHVzaCh7XG4gICAgICB4LFxuICAgICAgeSxcbiAgICAgIHJhZGl1czogMTYsXG4gICAgICBtYXhSYWRpdXM6IDE5MCxcbiAgICAgIGFscGhhOiAwLjcsXG4gICAgICBjb2xvcjogJyMyMmU2ZDYnLFxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZVZmeChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZ29sZGVuRmxhc2ggPiAwKSB0aGlzLmdvbGRlbkZsYXNoID0gTWF0aC5tYXgoMCwgdGhpcy5nb2xkZW5GbGFzaCAtIGR0ICogMi4xKTtcbiAgICBpZiAodGhpcy5lcnJvckZsYXNoID4gMCkgdGhpcy5lcnJvckZsYXNoID0gTWF0aC5tYXgoMCwgdGhpcy5lcnJvckZsYXNoIC0gZHQgKiAyLjYpO1xuICAgIGlmICh0aGlzLnNoYWtlVGltZSA+IDApIHRoaXMuc2hha2VUaW1lID0gTWF0aC5tYXgoMCwgdGhpcy5zaGFrZVRpbWUgLSBkdCk7XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy5wYXJ0aWNsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnBhcnRpY2xlc1tpXTtcbiAgICAgIHAubGlmZSArPSBkdDtcbiAgICAgIGlmIChwLmxpZmUgPj0gcC5tYXhMaWZlKSB7XG4gICAgICAgIHRoaXMucGFydGljbGVzLnNwbGljZShpLCAxKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHAueCArPSBwLnZ4ICogZHQ7XG4gICAgICAgIHAueSArPSBwLnZ5ICogZHQ7XG4gICAgICAgIHAudnggKj0gTWF0aC5wb3coMC4xOCwgZHQpO1xuICAgICAgICBwLnZ5ICo9IE1hdGgucG93KDAuMTgsIGR0KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy5zaG9ja3dhdmVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBzID0gdGhpcy5zaG9ja3dhdmVzW2ldO1xuICAgICAgcy5yYWRpdXMgKz0gKHMubWF4UmFkaXVzIC0gcy5yYWRpdXMpICogTWF0aC5taW4oMSwgZHQgKiA4LjUpO1xuICAgICAgcy5hbHBoYSAtPSBkdCAqIDEuOTtcbiAgICAgIGlmIChzLmFscGhhIDw9IDAuMDEpIHRoaXMuc2hvY2t3YXZlcy5zcGxpY2UoaSwgMSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHJlbmRlcihzdGF0ZTogUmVuZGVyQ29udGV4dFN0YXRlKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc2NhbGUodGhpcy5kcHIsIHRoaXMuZHByKTtcblxuICAgIC8vIFN1YnRsZSBjYW1lcmEgc2hha2Ugb24gd3JvbmcgZ3Vlc3NcbiAgICBpZiAodGhpcy5zaGFrZVRpbWUgPiAwKSB7XG4gICAgICBjb25zdCBtYWcgPSAodGhpcy5zaGFrZVRpbWUgLyAwLjI4KSAqIDY7XG4gICAgICBjdHgudHJhbnNsYXRlKChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIG1hZywgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogbWFnKTtcbiAgICB9XG5cbiAgICAvLyAxLiBEYXJrIGN5YmVyLXNsYXRlIHdvcmtiZW5jaCBiYWNrZ3JvdW5kXG4gICAgdGhpcy5kcmF3V29ya2JlbmNoQmFja2dyb3VuZChjdHgpO1xuXG4gICAgLy8gMi4gQW5pbWF0ZWQgbmVvbiBjeWFuL3RlYWwgY2lyY3VpdCBsaW5lcyBzdXJnaW5nIGFjcm9zcyB0aGUgc2xhdGVcbiAgICB0aGlzLmRyYXdDaXJjdWl0VHJhY2VzKGN0eCwgc3RhdGUudGltZSwgc3RhdGUuaGVhdCwgc3RhdGUuc2VjdXJlRmVlZFJlbWFpbmluZyA+IDApO1xuXG4gICAgLy8gMy4gQWN0aXZlIHN0YXRpb24gY2VudGVycGllY2VcbiAgICBpZiAoc3RhdGUuaXNUaXRsZSB8fCBzdGF0ZS5zdGF0aW9uID09PSAnd2hlZWwnKSB7XG4gICAgICB0aGlzLmRyYXdDaXBoZXJXaGVlbFN0YXRpb24oY3R4LCBzdGF0ZSk7XG4gICAgfSBlbHNlIGlmIChzdGF0ZS5zdGF0aW9uID09PSAnZnJlcXVlbmN5Jykge1xuICAgICAgdGhpcy5kcmF3RnJlcXVlbmN5U3RhdGlvbihjdHgsIHN0YXRlKTtcbiAgICB9IGVsc2UgaWYgKHN0YXRlLnN0YXRpb24gPT09ICdkaWZmaWUnKSB7XG4gICAgICB0aGlzLmRyYXdEaWZmaWVTdGF0aW9uKGN0eCwgc3RhdGUpO1xuICAgIH1cblxuICAgIC8vIDQuIFZGWDogc2hvY2t3YXZlcywgYnJhc3Mgc3BhcmtzLCBnb2xkZW4gZmxhc2gsIGhlYXQgZGFuZ2VyIHZpZ25ldHRlXG4gICAgdGhpcy5kcmF3VmZ4KGN0eCwgc3RhdGUuaGVhdCwgc3RhdGUudGltZSk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3V29ya2JlbmNoQmFja2dyb3VuZChjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCk6IHZvaWQge1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzBhMTExYSc7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KTtcblxuICAgIGlmICh0aGlzLmltZ0JnKSB7XG4gICAgICBjb25zdCBpbWdBc3BlY3QgPSB0aGlzLmltZ0JnLndpZHRoIC8gdGhpcy5pbWdCZy5oZWlnaHQ7XG4gICAgICBjb25zdCB2aWV3QXNwZWN0ID0gdGhpcy53aWR0aCAvIHRoaXMuaGVpZ2h0O1xuICAgICAgbGV0IGR3ID0gdGhpcy53aWR0aDtcbiAgICAgIGxldCBkaCA9IHRoaXMuaGVpZ2h0O1xuICAgICAgbGV0IGR4ID0gMDtcbiAgICAgIGxldCBkeSA9IDA7XG4gICAgICBpZiAodmlld0FzcGVjdCA+IGltZ0FzcGVjdCkge1xuICAgICAgICBkaCA9IHRoaXMud2lkdGggLyBpbWdBc3BlY3Q7XG4gICAgICAgIGR5ID0gKHRoaXMuaGVpZ2h0IC0gZGgpICogMC41O1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZHcgPSB0aGlzLmhlaWdodCAqIGltZ0FzcGVjdDtcbiAgICAgICAgZHggPSAodGhpcy53aWR0aCAtIGR3KSAqIDAuNTtcbiAgICAgIH1cbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuOTI7XG4gICAgICBjdHguZHJhd0ltYWdlKHRoaXMuaW1nQmcsIGR4LCBkeSwgZHcsIGRoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDE7XG4gICAgfVxuXG4gICAgLy8gU3VidGxlIHJhZGlhbCBzcG90bGlnaHQgb3ZlciB0aGUgYWN0aXZlIHdvcmtiZW5jaCB6b25lXG4gICAgY29uc3QgY3ggPSAodGhpcy5zYWZlTGVmdCArIHRoaXMuc2FmZVJpZ2h0KSAqIDAuNTtcbiAgICBjb25zdCBjeSA9ICh0aGlzLnNhZmVUb3AgKyB0aGlzLnNhZmVCb3R0b20pICogMC41O1xuICAgIGNvbnN0IHJhZCA9IE1hdGgubWF4KHRoaXMuc2FmZVJpZ2h0IC0gdGhpcy5zYWZlTGVmdCwgdGhpcy5zYWZlQm90dG9tIC0gdGhpcy5zYWZlVG9wKSAqIDAuNzU7XG4gICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChjeCwgY3ksIHJhZCAqIDAuMDgsIGN4LCBjeSwgcmFkKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgzNCwgMjMwLCAyMTQsIDAuMDcpJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMC41NSwgJ3JnYmEoMTEsIDE4LCAyOCwgMC4xNiknKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSg1LCA5LCAxNSwgMC41MiknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q2lyY3VpdFRyYWNlcyhcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICB0aW1lOiBudW1iZXIsXG4gICAgaGVhdDogbnVtYmVyLFxuICAgIHNlY3VyZUZlZWQ6IGJvb2xlYW4sXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGhlYXRGYWN0b3IgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCAoaGVhdCAtIDU1KSAvIDQ1KSk7XG4gICAgY29uc3QgdHJhY2VDb2xvciA9XG4gICAgICBoZWF0RmFjdG9yID4gMC4zNVxuICAgICAgICA/IGByZ2JhKDI1NSwgJHtNYXRoLnJvdW5kKDE2MCAtIGhlYXRGYWN0b3IgKiA5MCl9LCA5MCwgMC4yNClgXG4gICAgICAgIDogc2VjdXJlRmVlZFxuICAgICAgICAgID8gJ3JnYmEoMjQ0LCAyMTEsIDEyMCwgMC4yNCknXG4gICAgICAgICAgOiAncmdiYSgzNCwgMjMwLCAyMTQsIDAuMjIpJztcbiAgICBjb25zdCBwdWxzZUNvbG9yID1cbiAgICAgIGhlYXRGYWN0b3IgPiAwLjM1XG4gICAgICAgID8gJyNmZjZiNmInXG4gICAgICAgIDogc2VjdXJlRmVlZFxuICAgICAgICAgID8gJyNmZmQ4NmInXG4gICAgICAgICAgOiAnIzJlZjJlMic7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGZvciAoY29uc3QgdHJhY2Ugb2YgQ0lSQ1VJVF9UUkFDRVMpIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIHRyYWNlLnBvaW50cy5mb3JFYWNoKChbbngsIG55XSwgaWR4KSA9PiB7XG4gICAgICAgIGNvbnN0IHB4ID0gbnggKiB0aGlzLndpZHRoO1xuICAgICAgICBjb25zdCBweSA9IG55ICogdGhpcy5oZWlnaHQ7XG4gICAgICAgIGlmIChpZHggPT09IDApIGN0eC5tb3ZlVG8ocHgsIHB5KTtcbiAgICAgICAgZWxzZSBjdHgubGluZVRvKHB4LCBweSk7XG4gICAgICB9KTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHRyYWNlQ29sb3I7XG4gICAgICBjdHgubGluZVdpZHRoID0gdHJhY2Uud2lkdGg7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIERyYXcgdGlueSBicmFzcyBub2RlIGRvdHMgYXQgZW5kcG9pbnRzXG4gICAgICBjb25zdCBsYXN0ID0gdHJhY2UucG9pbnRzW3RyYWNlLnBvaW50cy5sZW5ndGggLSAxXTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMobGFzdFswXSAqIHRoaXMud2lkdGgsIGxhc3RbMV0gKiB0aGlzLmhlaWdodCwgMywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDIwMCwgMTU1LCA2MCwgMC41NSknO1xuICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgLy8gVHJhdmVsbGluZyBzdXJnZSBwdWxzZSBhbG9uZyBwb2x5bGluZVxuICAgICAgY29uc3QgdCA9ICh0aW1lICogdHJhY2Uuc3BlZWQgKiAoMSArIGhlYXRGYWN0b3IgKiAwLjkpICsgdHJhY2Uub2Zmc2V0KSAlIDE7XG4gICAgICBjb25zdCBzZWdDb3VudCA9IHRyYWNlLnBvaW50cy5sZW5ndGggLSAxO1xuICAgICAgY29uc3Qgc2NhbGVkID0gdCAqIHNlZ0NvdW50O1xuICAgICAgY29uc3Qgc2VnSWR4ID0gTWF0aC5taW4oc2VnQ291bnQgLSAxLCBNYXRoLmZsb29yKHNjYWxlZCkpO1xuICAgICAgY29uc3QgbG9jYWxUID0gc2NhbGVkIC0gc2VnSWR4O1xuICAgICAgY29uc3QgW3gwLCB5MF0gPSB0cmFjZS5wb2ludHNbc2VnSWR4XTtcbiAgICAgIGNvbnN0IFt4MSwgeTFdID0gdHJhY2UucG9pbnRzW3NlZ0lkeCArIDFdO1xuICAgICAgY29uc3QgcHggPSAoeDAgKyAoeDEgLSB4MCkgKiBsb2NhbFQpICogdGhpcy53aWR0aDtcbiAgICAgIGNvbnN0IHB5ID0gKHkwICsgKHkxIC0geTApICogbG9jYWxUKSAqIHRoaXMuaGVpZ2h0O1xuXG4gICAgICBjb25zdCBnbG93ID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KHB4LCBweSwgMCwgcHgsIHB5LCAxMik7XG4gICAgICBnbG93LmFkZENvbG9yU3RvcCgwLCBwdWxzZUNvbG9yKTtcbiAgICAgIGdsb3cuYWRkQ29sb3JTdG9wKDAuNCwgYCR7cHVsc2VDb2xvcn02NmApO1xuICAgICAgZ2xvdy5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMCwwLDAsMCknKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBnbG93O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhweCwgcHksIDEyLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q2lwaGVyV2hlZWxTdGF0aW9uKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHN0YXRlOiBSZW5kZXJDb250ZXh0U3RhdGUsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGFyZWFXID0gdGhpcy5zYWZlUmlnaHQgLSB0aGlzLnNhZmVMZWZ0O1xuICAgIGNvbnN0IGFyZWFIID0gdGhpcy5zYWZlQm90dG9tIC0gdGhpcy5zYWZlVG9wO1xuICAgIGNvbnN0IGN4ID0gdGhpcy5zYWZlTGVmdCArIGFyZWFXICogMC41O1xuICAgIGNvbnN0IGN5ID0gdGhpcy5zYWZlVG9wICsgYXJlYUggKiAwLjUxO1xuICAgIGNvbnN0IG1heERpYW1ldGVyID0gTWF0aC5taW4oYXJlYVcgKiAwLjg4LCBhcmVhSCAqIDAuODYsIDQ4MCk7XG4gICAgY29uc3Qgb3V0ZXJSID0gTWF0aC5tYXgoMTA4LCBtYXhEaWFtZXRlciAqIDAuNSk7XG4gICAgY29uc3QgaW5uZXJSID0gb3V0ZXJSICogMC42NztcblxuICAgIHRoaXMud2hlZWxHZW9tID0geyBjeCwgY3ksIG91dGVyUiwgaW5uZXJSIH07XG5cbiAgICB0aGlzLmRyYXdCcmFzc1doZWVsQXNzZW1ibHkoXG4gICAgICBjdHgsXG4gICAgICBjeCxcbiAgICAgIGN5LFxuICAgICAgb3V0ZXJSLFxuICAgICAgaW5uZXJSLFxuICAgICAgc3RhdGUuZGlzcGxheUFuZ2xlUmFkLFxuICAgICAgc3RhdGUudGFyZ2V0U2hpZnQsXG4gICAgICBzdGF0ZS50aW1lLFxuICAgICAgc3RhdGUuY2lwaGVyVHlwZSA9PT0gJ3ZpZ2VuZXJlJyA/IHN0YXRlLmtleUxlbmd0aCA6IDEsXG4gICAgICBzdGF0ZS5hY3RpdmVXaGVlbEluZGV4LFxuICAgICAgdHJ1ZSxcbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QnJhc3NXaGVlbEFzc2VtYmx5KFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIGN4OiBudW1iZXIsXG4gICAgY3k6IG51bWJlcixcbiAgICBvdXRlclI6IG51bWJlcixcbiAgICBpbm5lclI6IG51bWJlcixcbiAgICBpbm5lckFuZ2xlUmFkOiBudW1iZXIsXG4gICAgc2hpZnRJbnQ6IG51bWJlcixcbiAgICB0aW1lOiBudW1iZXIsXG4gICAga2V5TGVuZ3RoOiBudW1iZXIsXG4gICAgYWN0aXZlV2hlZWxJbmRleDogbnVtYmVyLFxuICAgIHNob3dGdWxsTGFiZWxzOiBib29sZWFuLFxuICApOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuXG4gICAgLy8gU3VidGxlIGFtYmllbnQgY3lhbiBoYWxvIGJlbmVhdGggdGhlIGJyYXNzIHdoZWVsXG4gICAgY29uc3QgdW5kZXJHbG93ID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KGN4LCBjeSwgb3V0ZXJSICogMC41LCBjeCwgY3ksIG91dGVyUiAqIDEuMTgpO1xuICAgIHVuZGVyR2xvdy5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMzQsIDIzMCwgMjE0LCAwLjE2KScpO1xuICAgIHVuZGVyR2xvdy5hZGRDb2xvclN0b3AoMC43LCAncmdiYSgyMDAsIDE1NSwgNjAsIDAuMDgpJyk7XG4gICAgdW5kZXJHbG93LmFkZENvbG9yU3RvcCgxLCAncmdiYSgwLCAwLCAwLCAwKScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSB1bmRlckdsb3c7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoY3gsIGN5LCBvdXRlclIgKiAxLjE4LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIERyb3Agc2hhZG93XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc2hhZG93Q29sb3IgPSAncmdiYSgwLCAwLCAwLCAwLjY4KSc7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAyNDtcbiAgICBjdHguc2hhZG93T2Zmc2V0WSA9IDg7XG5cbiAgICAvLyBPdXRlciBzdGF0aW9uYXJ5IGJyYXNzIGdlYXIgcmluZyAocmFzdGVyIHNwcml0ZSlcbiAgICBpZiAodGhpcy5pbWdPdXRlcldoZWVsKSB7XG4gICAgICBjb25zdCBzaXplID0gb3V0ZXJSICogMi4xMjtcbiAgICAgIGN0eC5kcmF3SW1hZ2UodGhpcy5pbWdPdXRlcldoZWVsLCBjeCAtIHNpemUgKiAwLjUsIGN5IC0gc2l6ZSAqIDAuNSwgc2l6ZSwgc2l6ZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoY3gsIGN5LCBvdXRlclIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2EzN2IyYyc7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gRGFyayByZWNlc3NlZCBhbm51bGFyIHRyYWNrIGZvciBjcmlzcCBvdXRlciBBLVogcGxhaW50ZXh0IGVuZ3JhdmluZ1xuICAgIGNvbnN0IG91dGVyVHJhY2tNaWQgPSBvdXRlclIgKiAwLjgwNTtcbiAgICBjb25zdCBvdXRlclRyYWNrV2lkdGggPSBvdXRlclIgKiAwLjE5O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKGN4LCBjeSwgb3V0ZXJUcmFja01pZCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDEwLCAxNywgMjYsIDAuODIpJztcbiAgICBjdHgubGluZVdpZHRoID0gb3V0ZXJUcmFja1dpZHRoO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFN1YnRsZSBnb2xkZW4gdHJpbSByaW5ncyBhcm91bmQgb3V0ZXIgdHJhY2tcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhjeCwgY3ksIG91dGVyVHJhY2tNaWQgKyBvdXRlclRyYWNrV2lkdGggKiAwLjUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNDQsIDIxMSwgMTIwLCAwLjU1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoY3gsIGN5LCBvdXRlclRyYWNrTWlkIC0gb3V0ZXJUcmFja1dpZHRoICogMC41LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMzQsIDIzMCwgMjE0LCAwLjQyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBEcmF3IDI2IG91dGVyIFBMQUlOVEVYVCBsZXR0ZXJzIChzdGF0aW9uYXJ5LCBBIGF0IDEyIG8nY2xvY2spXG4gICAgY29uc3Qgc3RlcCA9IChNYXRoLlBJICogMikgLyAyNjtcbiAgICBjb25zdCBvdXRlckZvbnRQeCA9IE1hdGgubWF4KDEwLCBNYXRoLnJvdW5kKG91dGVyUiAqIDAuMTA1KSk7XG4gICAgY3R4LmZvbnQgPSBgNzAwICR7b3V0ZXJGb250UHh9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMjY7IGkrKykge1xuICAgICAgY29uc3QgYW5nID0gLU1hdGguUEkgKiAwLjUgKyBpICogc3RlcDtcbiAgICAgIGNvbnN0IGx4ID0gY3ggKyBNYXRoLmNvcyhhbmcpICogb3V0ZXJUcmFja01pZDtcbiAgICAgIGNvbnN0IGx5ID0gY3kgKyBNYXRoLnNpbihhbmcpICogb3V0ZXJUcmFja01pZDtcblxuICAgICAgLy8gU3VidGxlIHRpY2sgbm90Y2hcbiAgICAgIGNvbnN0IHR4MCA9IGN4ICsgTWF0aC5jb3MoYW5nICsgc3RlcCAqIDAuNSkgKiAob3V0ZXJUcmFja01pZCAtIG91dGVyVHJhY2tXaWR0aCAqIDAuNDgpO1xuICAgICAgY29uc3QgdHkwID0gY3kgKyBNYXRoLnNpbihhbmcgKyBzdGVwICogMC41KSAqIChvdXRlclRyYWNrTWlkIC0gb3V0ZXJUcmFja1dpZHRoICogMC40OCk7XG4gICAgICBjb25zdCB0eDEgPSBjeCArIE1hdGguY29zKGFuZyArIHN0ZXAgKiAwLjUpICogKG91dGVyVHJhY2tNaWQgKyBvdXRlclRyYWNrV2lkdGggKiAwLjQ4KTtcbiAgICAgIGNvbnN0IHR5MSA9IGN5ICsgTWF0aC5zaW4oYW5nICsgc3RlcCAqIDAuNSkgKiAob3V0ZXJUcmFja01pZCArIG91dGVyVHJhY2tXaWR0aCAqIDAuNDgpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh0eDAsIHR5MCk7XG4gICAgICBjdHgubGluZVRvKHR4MSwgdHkxKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI0NCwgMjExLCAxMjAsIDAuMiknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHgudHJhbnNsYXRlKGx4LCBseSk7XG4gICAgICBjdHgucm90YXRlKGFuZyArIE1hdGguUEkgKiAwLjUpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGkgPT09IDAgPyAnI2ZmZDg2YicgOiAnI2YzZTVjMyc7XG4gICAgICBjdHguZmlsbFRleHQoQUxQSEFCRVRbaV0sIDAsIDApO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyBSb3RhdGluZyBJTk5FUiB3aGVlbCAoY2lwaGVydGV4dCBhbHBoYWJldCByb3RhdGVkIGJ5IC1zaGlmdClcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC50cmFuc2xhdGUoY3gsIGN5KTtcbiAgICBjdHgucm90YXRlKGlubmVyQW5nbGVSYWQpO1xuXG4gICAgaWYgKHRoaXMuaW1nSW5uZXJXaGVlbCkge1xuICAgICAgLy8gd2hlZWxfaW5uZXJfYnJhc3MucG5nIGhhcyAzODRweCBib2R5IGluc2lkZSA1MTJweCBjYW52YXMgKHJhdGlvIDAuNzUpXG4gICAgICBjb25zdCBkcmF3U2l6ZSA9IChpbm5lclIgKiAyLjAyKSAvIDAuNzU7XG4gICAgICBjdHguZHJhd0ltYWdlKHRoaXMuaW1nSW5uZXJXaGVlbCwgLWRyYXdTaXplICogMC41LCAtZHJhd1NpemUgKiAwLjUsIGRyYXdTaXplLCBkcmF3U2l6ZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoMCwgMCwgaW5uZXJSLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMxODI2MzYnO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG5cbiAgICAvLyBEYXJrIHNsYXRlIHRyYWNrIG9uIGlubmVyIHdoZWVsIGZvciBjcmlzcCBuZW9uLWN5YW4gY2lwaGVydGV4dCBsZXR0ZXJzXG4gICAgY29uc3QgaW5uZXJUcmFja01pZCA9IGlubmVyUiAqIDAuNzc7XG4gICAgY29uc3QgaW5uZXJUcmFja1dpZHRoID0gaW5uZXJSICogMC4yNTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAwLCBpbm5lclRyYWNrTWlkLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoOCwgMTUsIDI0LCAwLjg4KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IGlubmVyVHJhY2tXaWR0aDtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAwLCBpbm5lclRyYWNrTWlkICsgaW5uZXJUcmFja1dpZHRoICogMC41LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjAwLCAxNTUsIDYwLCAwLjY1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjb25zdCBpbm5lckZvbnRQeCA9IE1hdGgubWF4KDksIE1hdGgucm91bmQob3V0ZXJSICogMC4wOTIpKTtcbiAgICBjdHguZm9udCA9IGA3MDAgJHtpbm5lckZvbnRQeH1weCBcIlNwYWNlIE1vbm9cIiwgbW9ub3NwYWNlYDtcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAyNjsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSAtTWF0aC5QSSAqIDAuNSArIGkgKiBzdGVwO1xuICAgICAgY29uc3QgbHggPSBNYXRoLmNvcyhhbmcpICogaW5uZXJUcmFja01pZDtcbiAgICAgIGNvbnN0IGx5ID0gTWF0aC5zaW4oYW5nKSAqIGlubmVyVHJhY2tNaWQ7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHgudHJhbnNsYXRlKGx4LCBseSk7XG4gICAgICBjdHgucm90YXRlKGFuZyArIE1hdGguUEkgKiAwLjUpO1xuICAgICAgY29uc3QgaXNBbGlnbmVkVG9wID0gbW9kKGkgLSBzaGlmdEludCwgMjYpID09PSAwO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzQWxpZ25lZFRvcCA/ICcjZmZmZmZmJyA6ICcjNGVmNWU4JztcbiAgICAgIGN0eC5maWxsVGV4dChBTFBIQUJFVFtpXSwgMCwgMCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gQ2VudHJhbCBzaGlmdCByZWFkb3V0IG1lZGFsbGlvbiBvdmVyIHRoZSBodWJcbiAgICBjb25zdCBodWJSID0gaW5uZXJSICogMC40MjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhjeCwgY3ksIGh1YlIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoOSwgMTYsIDI2LCAwLjkpJztcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjI7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyNkNGEzM2EnO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIEdsb3dpbmcgY3lhbiBpbm5lciByaW5nIG9uIGh1YlxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKGN4LCBjeSwgaHViUiAqIDAuODYsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgzNCwgMjMwLCAyMTQsICR7MC40NSArIDAuMiAqIE1hdGguc2luKHRpbWUgKiAzKX0pYDtcbiAgICBjdHgubGluZVdpZHRoID0gMS40O1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFNoaWZ0IG51bWJlciBpbnNpZGUgY2VudGVyIGh1YlxuICAgIGNvbnN0IGh1Yk51bVNpemUgPSBNYXRoLm1heCgxNiwgTWF0aC5yb3VuZChodWJSICogMC43MikpO1xuICAgIGN0eC5mb250ID0gYDcwMCAke2h1Yk51bVNpemV9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZkODZiJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dChgKyR7c2hpZnRJbnR9YCwgY3gsIGN5IC0gaHViUiAqIDAuMTIpO1xuXG4gICAgY29uc3QgaHViU3ViU2l6ZSA9IE1hdGgubWF4KDksIE1hdGgucm91bmQoaHViUiAqIDAuMjcpKTtcbiAgICBjdHguZm9udCA9IGA3MDAgJHtodWJTdWJTaXplfXB4IFwiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWZgO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzVlZWFkNCc7XG4gICAgY3R4LmZpbGxUZXh0KGBBIFx1MjE5MiAke0FMUEhBQkVUW21vZChzaGlmdEludCwgMjYpXX1gLCBjeCwgY3kgKyBodWJSICogMC40Mik7XG5cbiAgICAvLyAxMi1vJ2Nsb2NrIGJyYXNzIGFsaWdubWVudCB3aW5kb3cgLyBpbmRleCBuZWVkbGVcbiAgICBjb25zdCB3aW5XID0gb3V0ZXJSICogMC4xODtcbiAgICBjb25zdCB3aW5Ub3AgPSBjeSAtIG91dGVyUiAqIDAuOTU7XG4gICAgY29uc3Qgd2luQm90ID0gY3kgLSBpbm5lclIgKiAwLjU1O1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmZmQ4NmInO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjI7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDI1NSwgMjE2LCAxMDcsIDAuMSknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KGN4IC0gd2luVyAqIDAuNSwgd2luVG9wLCB3aW5XLCB3aW5Cb3QgLSB3aW5Ub3AsIDYpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gU21hbGwgZ29sZGVuIHRyaWFuZ2xlIHBvaW50ZXIgYXQgdGhlIHZlcnkgdG9wIHJpbVxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGN4LCB3aW5Ub3AgKyA2KTtcbiAgICBjdHgubGluZVRvKGN4IC0gNywgd2luVG9wIC0gNyk7XG4gICAgY3R4LmxpbmVUbyhjeCArIDcsIHdpblRvcCAtIDcpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyNmZmQ4NmInO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIFZpZ2VuXHUwMEU4cmUgbXVsdGkta2V5IHNsb3QgcGlwcyBiZW5lYXRoIHdoZWVsIGlmIGFjdGl2ZVxuICAgIGlmIChzaG93RnVsbExhYmVscyAmJiBrZXlMZW5ndGggPiAxKSB7XG4gICAgICBjb25zdCBwaXBZID0gY3kgKyBvdXRlclIgKyAxODtcbiAgICAgIGNvbnN0IHNwYWNpbmcgPSAyNjtcbiAgICAgIGNvbnN0IHN0YXJ0WCA9IGN4IC0gKChrZXlMZW5ndGggLSAxKSAqIHNwYWNpbmcpICogMC41O1xuICAgICAgZm9yIChsZXQgayA9IDA7IGsgPCBrZXlMZW5ndGg7IGsrKykge1xuICAgICAgICBjb25zdCBweCA9IHN0YXJ0WCArIGsgKiBzcGFjaW5nO1xuICAgICAgICBjb25zdCBhY3RpdmUgPSBrID09PSBhY3RpdmVXaGVlbEluZGV4O1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMocHgsIHBpcFksIGFjdGl2ZSA/IDcgOiA1LCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBhY3RpdmUgPyAnI2ZmZDg2YicgOiAncmdiYSgzNCwgMjMwLCAyMTQsIDAuMjUpJztcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYWN0aXZlID8gJyNmZmZmZmYnIDogJyMyMmU2ZDYnO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0ZyZXF1ZW5jeVN0YXRpb24oXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgc3RhdGU6IFJlbmRlckNvbnRleHRTdGF0ZSxcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgYXJlYVcgPSB0aGlzLnNhZmVSaWdodCAtIHRoaXMuc2FmZUxlZnQ7XG4gICAgY29uc3QgYXJlYUggPSB0aGlzLnNhZmVCb3R0b20gLSB0aGlzLnNhZmVUb3A7XG4gICAgY29uc3QgcGFkWCA9IE1hdGgubWF4KDE2LCBhcmVhVyAqIDAuMDQpO1xuICAgIGNvbnN0IHBhZFkgPSBNYXRoLm1heCgxMiwgYXJlYUggKiAwLjAzKTtcblxuICAgIC8vIFVwcGVyIDU4JSA9IEludGVyYWN0aXZlIDI2LWxldHRlciBIaXN0b2dyYW07IExvd2VyIDQyJSA9IENvdXBsZWQgQnJhc3MgU2hpZnQgV2hlZWxcbiAgICBjb25zdCBoaXN0WCA9IHRoaXMuc2FmZUxlZnQgKyBwYWRYO1xuICAgIGNvbnN0IGhpc3RZID0gdGhpcy5zYWZlVG9wICsgcGFkWTtcbiAgICBjb25zdCBoaXN0VyA9IGFyZWFXIC0gcGFkWCAqIDI7XG4gICAgY29uc3QgaGlzdEggPSBNYXRoLm1heCgxMzUsIGFyZWFIICogMC41Mik7XG4gICAgdGhpcy5oaXN0R2VvbSA9IHsgeDogaGlzdFgsIHk6IGhpc3RZLCB3OiBoaXN0VywgaDogaGlzdEggfTtcblxuICAgIC8vIERyYXcgZGFyayBzbGF0ZSBoaXN0b2dyYW0gYm9hcmQgZnJhbWVcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg5LCAxNiwgMjYsIDAuODYpJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyMDAsIDE1NSwgNjAsIDAuNjUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMS44O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KGhpc3RYLCBoaXN0WSwgaGlzdFcsIGhpc3RILCAxMCk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBIZWFkZXIgYmFyIGluc2lkZSBoaXN0b2dyYW1cbiAgICBjb25zdCBmcmVxcyA9IGNvbXB1dGVMZXR0ZXJGcmVxdWVuY2llcyhzdGF0ZS5mcmVxRGVjcnlwdGVkVGV4dCk7XG4gICAgY29uc3QgcmVzb25hbmNlID0gY29tcHV0ZUVuZ2xpc2hSZXNvbmFuY2Uoc3RhdGUuZnJlcURlY3J5cHRlZFRleHQpO1xuICAgIGNvbnN0IHRpdGxlU2l6ZSA9IE1hdGgubWF4KDExLCBNYXRoLm1pbigxNCwgTWF0aC5yb3VuZChoaXN0VyAqIDAuMDIyKSkpO1xuICAgIGN0eC5mb250ID0gYDcwMCAke3RpdGxlU2l6ZX1weCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmYDtcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBjdHguZmlsbFN0eWxlID0gJyNmNGQzNzgnO1xuICAgIGN0eC5maWxsVGV4dCgnRU5HTElTSCBGUkVRVUVOQ1kgUkVGRVJFTkNFIChHT0xEKSB2cyBERUNPREVEIFNJR05BTCAoQ1lBTiknLCBoaXN0WCArIDE0LCBoaXN0WSArIDEwKTtcblxuICAgIC8vIFJlc29uYW5jZSBiYWRnZSB0b3AtcmlnaHRcbiAgICBjb25zdCByZXNDb2xvciA9IHJlc29uYW5jZSA+PSA4NSA/ICcjNGFkZTgwJyA6IHJlc29uYW5jZSA+PSA2MCA/ICcjZmZkODZiJyA6ICcjMjJlNmQ2JztcbiAgICBjdHgudGV4dEFsaWduID0gJ3JpZ2h0JztcbiAgICBjdHguZmlsbFN0eWxlID0gcmVzQ29sb3I7XG4gICAgY3R4LmZpbGxUZXh0KGBNQVRDSCBSRVNPTkFOQ0U6ICR7cmVzb25hbmNlfSVgLCBoaXN0WCArIGhpc3RXIC0gMTQsIGhpc3RZICsgMTApO1xuXG4gICAgLy8gQmFyIGNoYXJ0IGlubmVyIGJvdW5kc1xuICAgIGNvbnN0IGNoYXJ0TGVmdCA9IGhpc3RYICsgMTY7XG4gICAgY29uc3QgY2hhcnRSaWdodCA9IGhpc3RYICsgaGlzdFcgLSAxNjtcbiAgICBjb25zdCBjaGFydFRvcCA9IGhpc3RZICsgMzg7XG4gICAgY29uc3QgY2hhcnRCb3R0b20gPSBoaXN0WSArIGhpc3RIIC0gMzA7XG4gICAgY29uc3QgY2hhcnRXID0gY2hhcnRSaWdodCAtIGNoYXJ0TGVmdDtcbiAgICBjb25zdCBjaGFydEggPSBNYXRoLm1heCg0MCwgY2hhcnRCb3R0b20gLSBjaGFydFRvcCk7XG4gICAgY29uc3QgbWF4UGN0ID0gMTg7IC8vIHZlcnRpY2FsIHNjYWxlIGNhcCAoJSlcblxuICAgIC8vIEhvcml6b250YWwgcmVmZXJlbmNlIGdyaWQgbGluZXMgKDUlLCAxMCUsIDE1JSlcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgzNCwgMjMwLCAyMTQsIDAuMTIpJztcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBmb3IgKGNvbnN0IHBjdCBvZiBbNSwgMTAsIDE1XSkge1xuICAgICAgY29uc3QgZ3kgPSBjaGFydEJvdHRvbSAtIChwY3QgLyBtYXhQY3QpICogY2hhcnRIO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhjaGFydExlZnQsIGd5KTtcbiAgICAgIGN0eC5saW5lVG8oY2hhcnRSaWdodCwgZ3kpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIGNvbnN0IGNvbFcgPSBjaGFydFcgLyAyNjtcbiAgICBjb25zdCBiYXJXID0gTWF0aC5tYXgoNCwgY29sVyAqIDAuNjYpO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAyNjsgaSsrKSB7XG4gICAgICBjb25zdCBsZXR0ZXIgPSBBTFBIQUJFVFtpXTtcbiAgICAgIGNvbnN0IHJlZlZhbCA9IEVOR0xJU0hfRlJFUVtsZXR0ZXJdO1xuICAgICAgY29uc3Qgb2JzVmFsID0gZnJlcXNbaV07XG4gICAgICBjb25zdCBpc1RvcCA9IFRPUF9FTkdMSVNIX0xFVFRFUlMuaGFzKGxldHRlcik7XG5cbiAgICAgIGNvbnN0IGJ4ID0gY2hhcnRMZWZ0ICsgaSAqIGNvbFcgKyAoY29sVyAtIGJhclcpICogMC41O1xuICAgICAgY29uc3QgcmVmSCA9IE1hdGgubWluKGNoYXJ0SCwgKHJlZlZhbCAvIG1heFBjdCkgKiBjaGFydEgpO1xuICAgICAgY29uc3Qgb2JzSCA9IE1hdGgubWluKGNoYXJ0SCwgKG9ic1ZhbCAvIG1heFBjdCkgKiBjaGFydEgpO1xuXG4gICAgICAvLyBPYnNlcnZlZCBjaXBoZXJ0ZXh0IGJhciAoZ2xvd2luZyBjeWFuIGZpbGwpXG4gICAgICBpZiAob2JzSCA+IDAuNSkge1xuICAgICAgICBjb25zdCBiYXJHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIGNoYXJ0Qm90dG9tIC0gb2JzSCwgMCwgY2hhcnRCb3R0b20pO1xuICAgICAgICBiYXJHcmFkLmFkZENvbG9yU3RvcCgwLCByZXNvbmFuY2UgPj0gODUgPyAnIzRhZGU4MCcgOiAnIzJlZjJlMicpO1xuICAgICAgICBiYXJHcmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgxOCwgMTI4LCAxMzgsIDAuNDUpJyk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBiYXJHcmFkO1xuICAgICAgICBjdHguZmlsbFJlY3QoYngsIGNoYXJ0Qm90dG9tIC0gb2JzSCwgYmFyVywgb2JzSCk7XG4gICAgICB9XG5cbiAgICAgIC8vIEVuZ2xpc2ggcmVmZXJlbmNlIG91dGxpbmUgYmFyIChnb2xkLWJyYXNzKVxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNUb3AgPyAnI2ZmZDg2YicgOiAncmdiYSgyMDAsIDE1NSwgNjAsIDAuNTIpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBpc1RvcCA/IDIgOiAxLjE7XG4gICAgICBjdHguc3Ryb2tlUmVjdChieCAtIDEsIGNoYXJ0Qm90dG9tIC0gcmVmSCwgYmFyVyArIDIsIHJlZkgpO1xuXG4gICAgICAvLyBIaWdobGlnaHQgc3Bpa2UgbWFya2VyIGZvciBFLCBULCBBLCBPXG4gICAgICBpZiAobGV0dGVyID09PSAnRScgfHwgbGV0dGVyID09PSAnVCcgfHwgbGV0dGVyID09PSAnQScgfHwgbGV0dGVyID09PSAnTycpIHtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKGJ4ICsgYmFyVyAqIDAuNSwgY2hhcnRCb3R0b20gLSByZWZIIC0gNSwgMi41LCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmZDg2Yic7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICB9XG5cbiAgICAgIC8vIFgtYXhpcyBsZXR0ZXIgbGFiZWxcbiAgICAgIGN0eC5mb250ID0gYDcwMCAke01hdGgubWF4KDksIE1hdGgubWluKDEyLCBNYXRoLmZsb29yKGNvbFcgKiAwLjYyKSkpfXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICd0b3AnO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzVG9wID8gJyNmZmQ4NmInIDogJyM5NGEzYjgnO1xuICAgICAgY3R4LmZpbGxUZXh0KGxldHRlciwgYnggKyBiYXJXICogMC41LCBjaGFydEJvdHRvbSArIDYpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBDb3VwbGVkIGNvbXBhY3QgaW50ZXJhY3RpdmUgYnJhc3Mgd2hlZWwgYmVsb3cgdGhlIGhpc3RvZ3JhbVxuICAgIGNvbnN0IHdoZWVsQXJlYVRvcCA9IGhpc3RZICsgaGlzdEggKyAxMDtcbiAgICBjb25zdCB3aGVlbEFyZWFIID0gTWF0aC5tYXgoMTAwLCB0aGlzLnNhZmVCb3R0b20gLSB3aGVlbEFyZWFUb3AgLSA2KTtcbiAgICBjb25zdCBvdXRlclIgPSBNYXRoLm1heCg1NCwgTWF0aC5taW4od2hlZWxBcmVhSCAqIDAuNDcsIGFyZWFXICogMC4yNCwgMTI0KSk7XG4gICAgY29uc3QgaW5uZXJSID0gb3V0ZXJSICogMC42NztcbiAgICBjb25zdCBjeCA9IHRoaXMuc2FmZUxlZnQgKyBhcmVhVyAqIDAuNTtcbiAgICBjb25zdCBjeSA9IHdoZWVsQXJlYVRvcCArIHdoZWVsQXJlYUggKiAwLjU7XG4gICAgdGhpcy53aGVlbEdlb20gPSB7IGN4LCBjeSwgb3V0ZXJSLCBpbm5lclIgfTtcblxuICAgIGNvbnN0IGFuZ2xlUmFkID0gKC1zdGF0ZS5mcmVxRGlzcGxheVNoaWZ0ICogTWF0aC5QSSAqIDIpIC8gMjY7XG4gICAgdGhpcy5kcmF3QnJhc3NXaGVlbEFzc2VtYmx5KFxuICAgICAgY3R4LFxuICAgICAgY3gsXG4gICAgICBjeSxcbiAgICAgIG91dGVyUixcbiAgICAgIGlubmVyUixcbiAgICAgIGFuZ2xlUmFkLFxuICAgICAgc3RhdGUuZnJlcVNoaWZ0LFxuICAgICAgc3RhdGUudGltZSxcbiAgICAgIDEsXG4gICAgICAwLFxuICAgICAgZmFsc2UsXG4gICAgKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0RpZmZpZVN0YXRpb24oXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgc3RhdGU6IFJlbmRlckNvbnRleHRTdGF0ZSxcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgZCA9IHN0YXRlLmRpZmZpZTtcbiAgICBjb25zdCBhcmVhVyA9IHRoaXMuc2FmZVJpZ2h0IC0gdGhpcy5zYWZlTGVmdDtcbiAgICBjb25zdCBhcmVhSCA9IHRoaXMuc2FmZUJvdHRvbSAtIHRoaXMuc2FmZVRvcDtcbiAgICBjb25zdCBjeCA9IHRoaXMuc2FmZUxlZnQgKyBhcmVhVyAqIDAuNTtcbiAgICBjb25zdCB0b3BZID0gdGhpcy5zYWZlVG9wICsgTWF0aC5tYXgoNDYsIGFyZWFIICogMC4xNCk7XG4gICAgY29uc3QgbWlkWSA9IHRoaXMuc2FmZVRvcCArIGFyZWFIICogMC40ODtcbiAgICBjb25zdCBib3RZID0gdGhpcy5zYWZlVG9wICsgYXJlYUggKiAwLjgxO1xuXG4gICAgY29uc3QgbGVmdFggPSB0aGlzLnNhZmVMZWZ0ICsgYXJlYVcgKiAwLjIyO1xuICAgIGNvbnN0IHJpZ2h0WCA9IHRoaXMuc2FmZUxlZnQgKyBhcmVhVyAqIDAuNzg7XG4gICAgY29uc3QgdmF0UiA9IE1hdGgubWF4KDMwLCBNYXRoLm1pbihhcmVhVyAqIDAuMDg4LCBhcmVhSCAqIDAuMTI1LCA1OCkpO1xuXG4gICAgY3R4LnNhdmUoKTtcblxuICAgIC8vIERyYXcgZ2xhc3MgY29uZHVpdHMgY29ubmVjdGluZyBCYXNlIC0+IExlZnQvUmlnaHQsIExlZnQgPC0+IFJpZ2h0IChQdWJsaWMgQ2hhbm5lbCksIGFuZCAtPiBTaGFyZWQgU2VjcmV0XG4gICAgdGhpcy5kcmF3UGlwZShjdHgsIGN4IC0gdmF0UiAqIDAuNzIsIHRvcFkgKyB2YXRSICogMC40MiwgbGVmdFgsIG1pZFkgLSB2YXRSICogMC44NSwgZC5iYXNlSGV4LCAxLCBzdGF0ZS50aW1lKTtcbiAgICB0aGlzLmRyYXdQaXBlKGN0eCwgY3ggKyB2YXRSICogMC43MiwgdG9wWSArIHZhdFIgKiAwLjQyLCByaWdodFgsIG1pZFkgLSB2YXRSICogMC44NSwgZC5iYXNlSGV4LCAxLCBzdGF0ZS50aW1lKTtcblxuICAgIC8vIFB1YmxpYyBleGNoYW5nZSBjaGFubmVsIGFjcm9zcyBjZW50ZXIgKHdhdGNoZWQgYnkgRWF2ZXNkcm9wcGVyKVxuICAgIGNvbnN0IHNlbnQgPSBkLnN0YWdlICE9PSAncGlja19zZWNyZXQnO1xuICAgIHRoaXMuZHJhd1BpcGUoXG4gICAgICBjdHgsXG4gICAgICBsZWZ0WCArIHZhdFIgKiAwLjgsXG4gICAgICBtaWRZIC0gMTAsXG4gICAgICByaWdodFggLSB2YXRSICogMC44LFxuICAgICAgbWlkWSAtIDEwLFxuICAgICAgZC5wdWJsaWNNaXhBSGV4ID8/ICcjMzM0MTU1JyxcbiAgICAgIHNlbnQgPyBkLmZsb3dQcm9ncmVzcyA6IDAsXG4gICAgICBzdGF0ZS50aW1lLFxuICAgICk7XG4gICAgdGhpcy5kcmF3UGlwZShcbiAgICAgIGN0eCxcbiAgICAgIHJpZ2h0WCAtIHZhdFIgKiAwLjgsXG4gICAgICBtaWRZICsgMTAsXG4gICAgICBsZWZ0WCArIHZhdFIgKiAwLjgsXG4gICAgICBtaWRZICsgMTAsXG4gICAgICBkLnB1YmxpY01peEJIZXgsXG4gICAgICBzZW50ID8gZC5mbG93UHJvZ3Jlc3MgOiAwLjI1LFxuICAgICAgc3RhdGUudGltZSxcbiAgICApO1xuXG4gICAgLy8gRG93bndhcmQgY29uZHVpdHMgaW50byBTaGFyZWQgU2VjcmV0IFZhdHNcbiAgICBjb25zdCBsb2NrZWQgPSBkLnN0YWdlID09PSAnbG9ja2VkJztcbiAgICB0aGlzLmRyYXdQaXBlKFxuICAgICAgY3R4LFxuICAgICAgbGVmdFgsXG4gICAgICBtaWRZICsgdmF0UiAqIDAuOCxcbiAgICAgIGxlZnRYLFxuICAgICAgYm90WSAtIHZhdFIgKiAwLjgsXG4gICAgICBsb2NrZWQgJiYgZC5zaGFyZWRIZXggPyBkLnNoYXJlZEhleCA6ICcjMzM0MTU1JyxcbiAgICAgIGxvY2tlZCA/IDEgOiAwLFxuICAgICAgc3RhdGUudGltZSxcbiAgICApO1xuICAgIHRoaXMuZHJhd1BpcGUoXG4gICAgICBjdHgsXG4gICAgICByaWdodFgsXG4gICAgICBtaWRZICsgdmF0UiAqIDAuOCxcbiAgICAgIHJpZ2h0WCxcbiAgICAgIGJvdFkgLSB2YXRSICogMC44LFxuICAgICAgbG9ja2VkICYmIGQuc2hhcmVkSGV4ID8gZC5zaGFyZWRIZXggOiAnIzMzNDE1NScsXG4gICAgICBsb2NrZWQgPyAxIDogMCxcbiAgICAgIHN0YXRlLnRpbWUsXG4gICAgKTtcblxuICAgIC8vIDEuIFB1YmxpYyBCYXNlIFBhaW50IFZhdCAodG9wIGNlbnRlcilcbiAgICB0aGlzLmRyYXdQYWludFZhdChcbiAgICAgIGN0eCxcbiAgICAgIGN4LFxuICAgICAgdG9wWSxcbiAgICAgIHZhdFIgKiAwLjkyLFxuICAgICAgZC5iYXNlSGV4LFxuICAgICAgYFBVQkxJQyBCQVNFICgke2QuYmFzZU5hbWV9KWAsXG4gICAgICBgcD0ke2QucH0gIGc9JHtkLmd9YCxcbiAgICAgIHN0YXRlLnRpbWUsXG4gICAgKTtcblxuICAgIC8vIDIuIFBsYXllciBQdWJsaWMgTWl4IFZhdCAobWlkLWxlZnQpXG4gICAgY29uc3QgcGxheWVyTGFiZWwgPVxuICAgICAgZC5wdWJsaWNBICE9PSBudWxsID8gYFlPVVIgUFVCTElDIE1JWCBBPSR7ZC5wdWJsaWNBfWAgOiAnWU9VUiBNSVhJTkcgVkFUJztcbiAgICBjb25zdCBwbGF5ZXJTdWIgPVxuICAgICAgZC5wbGF5ZXJTZWNyZXRBICE9PSBudWxsID8gYGdeJHtkLnBsYXllclNlY3JldEF9IG1vZCAke2QucH1gIDogJ1BpY2sgc2VjcmV0IGEnO1xuICAgIHRoaXMuZHJhd1BhaW50VmF0KFxuICAgICAgY3R4LFxuICAgICAgbGVmdFgsXG4gICAgICBtaWRZLFxuICAgICAgdmF0UixcbiAgICAgIGQucHVibGljTWl4QUhleCA/PyAoZC5zZWxlY3RlZE9wdGlvbkluZGV4ICE9PSBudWxsID8gZC5vcHRpb25zW2Quc2VsZWN0ZWRPcHRpb25JbmRleF0uaGV4IDogJyMxZTI5M2InKSxcbiAgICAgIHBsYXllckxhYmVsLFxuICAgICAgcGxheWVyU3ViLFxuICAgICAgc3RhdGUudGltZSxcbiAgICApO1xuXG4gICAgLy8gMy4gUGFydG5lciBQdWJsaWMgTWl4IFZhdCAobWlkLXJpZ2h0KVxuICAgIHRoaXMuZHJhd1BhaW50VmF0KFxuICAgICAgY3R4LFxuICAgICAgcmlnaHRYLFxuICAgICAgbWlkWSxcbiAgICAgIHZhdFIsXG4gICAgICBkLnB1YmxpY01peEJIZXgsXG4gICAgICBgUEFSVE5FUiBNSVggQj0ke2QucHVibGljQn1gLFxuICAgICAgYGdeYiBtb2QgJHtkLnB9IChiIGhpZGRlbilgLFxuICAgICAgc3RhdGUudGltZSxcbiAgICApO1xuXG4gICAgLy8gNC4gRWF2ZXNkcm9wcGVyIExlbnMgaG92ZXJpbmcgcmlnaHQgb3ZlciB0aGUgcHVibGljIGNoYW5uZWwhXG4gICAgY29uc3QgbGVuc1IgPSB2YXRSICogMC44NjtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC50cmFuc2xhdGUoY3gsIG1pZFkpO1xuICAgIC8vIFJvdGF0aW5nIGNyaW1zb24gc2Nhbm5lciBjb25lXG4gICAgY29uc3Qgc2NhbkFuZyA9IE1hdGguc2luKHN0YXRlLnRpbWUgKiAyLjIpICogMC41NTtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5yb3RhdGUoc2NhbkFuZyk7XG4gICAgY29uc3QgY29uZSA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudCgwLCAwLCBsZW5zUiAqIDAuMiwgMCwgMCwgbGVuc1IgKiAxLjkpO1xuICAgIGNvbmUuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwgNzcsIDkwLCAwLjMyKScpO1xuICAgIGNvbmUuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwgNzcsIDkwLCAwKScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBjb25lO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKDAsIDApO1xuICAgIGN0eC5hcmMoMCwgMCwgbGVuc1IgKiAxLjksIC0wLjQsIDAuNCk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIGlmICh0aGlzLmltZ0VhdmVzZHJvcHBlcikge1xuICAgICAgY29uc3Qgc3ogPSBsZW5zUiAqIDIuMjU7XG4gICAgICBjdHguZHJhd0ltYWdlKHRoaXMuaW1nRWF2ZXNkcm9wcGVyLCAtc3ogKiAwLjUsIC1zeiAqIDAuNSwgc3osIHN6KTtcbiAgICB9IGVsc2Uge1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYygwLCAwLCBsZW5zUiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjM2IxNTIwJztcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBFYXZlc2Ryb3BwZXIgbGFiZWwgYmFkZ2VcbiAgICB0aGlzLmRyYXdQaWxsQmFkZ2UoXG4gICAgICBjdHgsXG4gICAgICBjeCxcbiAgICAgIG1pZFkgKyBsZW5zUiArIDE4LFxuICAgICAgbG9ja2VkID8gJ0VWRSBCTE9DS0VEOiBDQU5OT1QgVU5NSVgnIDogJ0VBVkVTRFJPUFBFUiBPTiBQVUJMSUMgV0lSRScsXG4gICAgICBsb2NrZWQgPyAnIzRhZGU4MCcgOiAnI2ZmNmI2YicsXG4gICAgKTtcblxuICAgIC8vIDUuIFNoYXJlZCBTZWNyZXQgVmF0cyAoYm90dG9tLWxlZnQgJiBib3R0b20tcmlnaHQpXG4gICAgdGhpcy5kcmF3UGFpbnRWYXQoXG4gICAgICBjdHgsXG4gICAgICBsZWZ0WCxcbiAgICAgIGJvdFksXG4gICAgICB2YXRSICogMC45NixcbiAgICAgIGxvY2tlZCAmJiBkLnNoYXJlZEhleCA/IGQuc2hhcmVkSGV4IDogJyMxNDFlMmMnLFxuICAgICAgbG9ja2VkID8gYFlPVVIgU0VDUkVUIHM9JHtkLnNoYXJlZFNlY3JldH1gIDogJ1lPVVIgU0hBUkVEIFNFQ1JFVCcsXG4gICAgICBsb2NrZWQgPyBgQl5hIG1vZCAke2QucH0gTUFUQ0hFRCFgIDogJ01peCBCIHdpdGggc2VjcmV0IGEnLFxuICAgICAgc3RhdGUudGltZSxcbiAgICAgIGxvY2tlZCxcbiAgICApO1xuXG4gICAgdGhpcy5kcmF3UGFpbnRWYXQoXG4gICAgICBjdHgsXG4gICAgICByaWdodFgsXG4gICAgICBib3RZLFxuICAgICAgdmF0UiAqIDAuOTYsXG4gICAgICBsb2NrZWQgJiYgZC5zaGFyZWRIZXggPyBkLnNoYXJlZEhleCA6ICcjMTQxZTJjJyxcbiAgICAgIGxvY2tlZCA/IGBQQVJUTkVSIFNFQ1JFVCBzPSR7ZC5zaGFyZWRTZWNyZXR9YCA6ICdQQVJUTkVSIFNIQVJFRCBTRUNSRVQnLFxuICAgICAgbG9ja2VkID8gYEFeYiBtb2QgJHtkLnB9IE1BVENIRUQhYCA6ICdBd2FpdHMgcHVibGljIG1peCBBJyxcbiAgICAgIHN0YXRlLnRpbWUsXG4gICAgICBsb2NrZWQsXG4gICAgKTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdQaXBlKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHgwOiBudW1iZXIsXG4gICAgeTA6IG51bWJlcixcbiAgICB4MTogbnVtYmVyLFxuICAgIHkxOiBudW1iZXIsXG4gICAgY29sb3JIZXg6IHN0cmluZyxcbiAgICBwcm9ncmVzczogbnVtYmVyLFxuICAgIHRpbWU6IG51bWJlcixcbiAgKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICAvLyBPdXRlciBicmFzcy9zbGF0ZSBwaXBlIGNhc2luZ1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHgwLCB5MCk7XG4gICAgY3R4LmxpbmVUbyh4MSwgeTEpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDIwMCwgMTU1LCA2MCwgMC4zNSknO1xuICAgIGN0eC5saW5lV2lkdGggPSA4O1xuICAgIGN0eC5saW5lQ2FwID0gJ3JvdW5kJztcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBJbm5lciBkYXJrIGdsYXNzIGNvbmR1aXRcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzBjMTYyMyc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDQuNTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBBY3RpdmUgZmxvd2luZyBwaWdtZW50XG4gICAgaWYgKHByb2dyZXNzID4gMC4wMikge1xuICAgICAgY29uc3QgZXggPSB4MCArICh4MSAtIHgwKSAqIE1hdGgubWluKDEsIHByb2dyZXNzKTtcbiAgICAgIGNvbnN0IGV5ID0geTAgKyAoeTEgLSB5MCkgKiBNYXRoLm1pbigxLCBwcm9ncmVzcyk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHgwLCB5MCk7XG4gICAgICBjdHgubGluZVRvKGV4LCBleSk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBjb2xvckhleDtcbiAgICAgIGN0eC5saW5lV2lkdGggPSAzLjU7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIFRyYXZlbGxpbmcgbHVtaW5vdXMgZHJvcGxldFxuICAgICAgY29uc3QgcHVsc2VUID0gKHRpbWUgKiAwLjc1KSAlIDE7XG4gICAgICBpZiAocHVsc2VUIDw9IHByb2dyZXNzKSB7XG4gICAgICAgIGNvbnN0IHB4ID0geDAgKyAoeDEgLSB4MCkgKiBwdWxzZVQ7XG4gICAgICAgIGNvbnN0IHB5ID0geTAgKyAoeTEgLSB5MCkgKiBwdWxzZVQ7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhweCwgcHksIDUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZmZmZmJztcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH1cbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhaW50VmF0KFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgcjogbnVtYmVyLFxuICAgIGZpbGxIZXg6IHN0cmluZyxcbiAgICB0aXRsZTogc3RyaW5nLFxuICAgIHN1Yjogc3RyaW5nLFxuICAgIHRpbWU6IG51bWJlcixcbiAgICBnbG93R29sZCA9IGZhbHNlLFxuICApOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuXG4gICAgaWYgKGdsb3dHb2xkKSB7XG4gICAgICBjb25zdCBnID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KHgsIHksIHIgKiAwLjQsIHgsIHksIHIgKiAxLjU1KTtcbiAgICAgIGcuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwgMjE2LCAxMDcsIDAuNTUpJyk7XG4gICAgICBnLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyNTUsIDIxNiwgMTA3LCAwKScpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHgsIHksIHIgKiAxLjU1LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cblxuICAgIC8vIEdsb3dpbmcgcGlnbWVudCBwb29sIGluc2lkZSB0aGUgZ2xhc3MgYmFzaW5cbiAgICBjb25zdCBiYXNpblIgPSByICogMC42ODtcbiAgICBjb25zdCBwb29sR3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChcbiAgICAgIHggLSBiYXNpblIgKiAwLjI1LFxuICAgICAgeSAtIGJhc2luUiAqIDAuMjUsXG4gICAgICBiYXNpblIgKiAwLjEsXG4gICAgICB4LFxuICAgICAgeSxcbiAgICAgIGJhc2luUixcbiAgICApO1xuICAgIHBvb2xHcmFkLmFkZENvbG9yU3RvcCgwLCAnI2ZmZmZmZjU1Jyk7XG4gICAgcG9vbEdyYWQuYWRkQ29sb3JTdG9wKDAuMjgsIGZpbGxIZXgpO1xuICAgIHBvb2xHcmFkLmFkZENvbG9yU3RvcCgxLCAnIzA5MTExYycpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHgsIHksIGJhc2luUiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBmaWxsSGV4O1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHBvb2xHcmFkO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBBbmltYXRlZCBzd2lybCBoaWdobGlnaHQgaW5zaWRlIHZhdFxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZSh4LCB5KTtcbiAgICBjdHgucm90YXRlKHRpbWUgKiAwLjkpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKDAsIDAsIGJhc2luUiAqIDAuNTUsIDAsIE1hdGguUEkgKiAxLjEpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1NSwyNTUsMjU1LDAuMjgpJztcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIFJhc3RlciBicmFzcy1hbmQtZ2xhc3MgYmV6ZWwgb3ZlciB0aGUgcGlnbWVudFxuICAgIGlmICh0aGlzLmltZ1BhaW50VmF0KSB7XG4gICAgICBjb25zdCBzeiA9IHIgKiAyLjI4O1xuICAgICAgY3R4Lmdsb2JhbENvbXBvc2l0ZU9wZXJhdGlvbiA9ICdzb3VyY2Utb3Zlcic7XG4gICAgICBjdHguZHJhd0ltYWdlKHRoaXMuaW1nUGFpbnRWYXQsIHggLSBzeiAqIDAuNSwgeSAtIHN6ICogMC41LCBzeiwgc3opO1xuICAgICAgLy8gVGludCBjZW50ZXIgZ2xhc3Mgc2xpZ2h0bHkgd2l0aCBwaWdtZW50IHNvIGNvbG9yIHJlYWRzIHZpYnJhbnRseVxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyh4LCB5LCBiYXNpblIgKiAwLjg1LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYCR7ZmlsbEhleH1hYWA7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH0gZWxzZSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHgsIHksIHIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjYzg5YjNjJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSA2O1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIENyaXNwIGJhY2tpbmcgcGlsbCBmb3IgdGl0bGUgJiBzdWJ0aXRsZVxuICAgIHRoaXMuZHJhd1BpbGxCYWRnZShjdHgsIHgsIHkgLSByIC0gMTQsIHRpdGxlLCBnbG93R29sZCA/ICcjZmZkODZiJyA6ICcjZjFmNWY5Jyk7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDExcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBjdHguZmlsbFN0eWxlID0gZ2xvd0dvbGQgPyAnI2ZmZDg2YicgOiAnIzdkZDNmYyc7XG4gICAgY3R4LmZpbGxUZXh0KHN1YiwgeCwgeSArIHIgKyA1KTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdQaWxsQmFkZ2UoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgeDogbnVtYmVyLFxuICAgIHk6IG51bWJlcixcbiAgICB0ZXh0OiBzdHJpbmcsXG4gICAgdGV4dENvbG9yOiBzdHJpbmcsXG4gICk6IHZvaWQge1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDExcHggXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZic7XG4gICAgY29uc3QgdyA9IGN0eC5tZWFzdXJlVGV4dCh0ZXh0KS53aWR0aCArIDE2O1xuICAgIGNvbnN0IGggPSAyMDtcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoOSwgMTUsIDI0LCAwLjg4KSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjAwLCAxNTUsIDYwLCAwLjU1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QoeCAtIHcgKiAwLjUsIHkgLSBoICogMC41LCB3LCBoLCA1KTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguZmlsbFN0eWxlID0gdGV4dENvbG9yO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZpbGxUZXh0KHRleHQsIHgsIHkgKyAwLjUpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdWZngoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIGhlYXQ6IG51bWJlciwgdGltZTogbnVtYmVyKTogdm9pZCB7XG4gICAgLy8gU2hvY2t3YXZlc1xuICAgIGZvciAoY29uc3QgcyBvZiB0aGlzLnNob2Nrd2F2ZXMpIHtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHMueCwgcy55LCBzLnJhZGl1cywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gcy5jb2xvcjtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IE1hdGgubWF4KDAsIHMuYWxwaGEpO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDMuNTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gQnJhc3MgLyBjeWFuIHNwYXJrc1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBhcnRpY2xlcykge1xuICAgICAgY29uc3QgYWxwaGEgPSBNYXRoLm1heCgwLCAxIC0gcC5saWZlIC8gcC5tYXhMaWZlKTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBhbHBoYTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBwLmNvbG9yO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhwLngsIHAueSwgcC5zaXplICogYWxwaGEgKyAwLjYsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIFNoYXJwIGdvbGRlbiBmbGFzaCBvbiBsb2NrL2RlY3J5cHRcbiAgICBpZiAodGhpcy5nb2xkZW5GbGFzaCA+IDApIHtcbiAgICAgIGNvbnN0IGN4ID0gKHRoaXMuc2FmZUxlZnQgKyB0aGlzLnNhZmVSaWdodCkgKiAwLjU7XG4gICAgICBjb25zdCBjeSA9ICh0aGlzLnNhZmVUb3AgKyB0aGlzLnNhZmVCb3R0b20pICogMC41O1xuICAgICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChjeCwgY3ksIDEwLCBjeCwgY3ksIHRoaXMud2lkdGggKiAwLjcpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgYHJnYmEoMjU1LCAyMzIsIDE0NSwgJHt0aGlzLmdvbGRlbkZsYXNoICogMC42Mn0pYCk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgwLjUsIGByZ2JhKDIxMiwgMTYzLCA1OCwgJHt0aGlzLmdvbGRlbkZsYXNoICogMC4yNX0pYCk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyMTIsIDE2MywgNTgsIDApJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICAgIGN0eC5maWxsUmVjdCgwLCAwLCB0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG4gICAgfVxuXG4gICAgLy8gRXJyb3IgZmxhc2hcbiAgICBpZiAodGhpcy5lcnJvckZsYXNoID4gMCkge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKDI1NSwgNjUsIDg1LCAke3RoaXMuZXJyb3JGbGFzaCAqIDAuMjR9KWA7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpO1xuICAgIH1cblxuICAgIC8vIEhpZ2ggRWF2ZXNkcm9wcGVyIEhlYXQgcHVsc2luZyBjcmltc29uIGVkZ2UgdmlnbmV0dGVcbiAgICBpZiAoaGVhdCA+PSA3MCkge1xuICAgICAgY29uc3QgaW50ZW5zaXR5ID0gKChoZWF0IC0gNzApIC8gMzApICogKDAuMjIgKyAwLjEgKiBNYXRoLnNpbih0aW1lICogNykpO1xuICAgICAgY29uc3QgdmlnID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KFxuICAgICAgICB0aGlzLndpZHRoICogMC41LFxuICAgICAgICB0aGlzLmhlaWdodCAqIDAuNSxcbiAgICAgICAgdGhpcy5oZWlnaHQgKiAwLjM1LFxuICAgICAgICB0aGlzLndpZHRoICogMC41LFxuICAgICAgICB0aGlzLmhlaWdodCAqIDAuNSxcbiAgICAgICAgdGhpcy53aWR0aCAqIDAuNjUsXG4gICAgICApO1xuICAgICAgdmlnLmFkZENvbG9yU3RvcCgwLCAncmdiYSgyNTUsIDUwLCA3MCwgMCknKTtcbiAgICAgIHZpZy5hZGRDb2xvclN0b3AoMSwgYHJnYmEoMjU1LCA0NSwgNjUsICR7aW50ZW5zaXR5fSlgKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSB2aWc7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpO1xuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCB7XG4gIGxvYWRTdGF0ZSxcbiAgcmVnaXN0ZXJBdXRvU2F2ZSxcbiAgc2F2ZVN0YXRlLFxufSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IFZhdWx0QXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7XG4gIEFMUEhBQkVULFxuICBidWlsZENhbmRpZGF0ZVNlY3JldHMsXG4gIGNhZXNhckRlY3J5cHQsXG4gIGNvbXB1dGVMZXR0ZXJGcmVxdWVuY2llcyxcbiAgZ2VuZXJhdGVEaWZmaWVDaGFsbGVuZ2UsXG4gIGdlbmVyYXRlRnJlcXVlbmN5Q2hhbGxlbmdlLFxuICBnZW5lcmF0ZVdoZWVsQ2hhbGxlbmdlLFxuICBtaXhQaWdtZW50cyxcbiAgbW9kLFxuICBtb2RQb3csXG4gIHZpZ2VuZXJlRGVjcnlwdCxcbn0gZnJvbSAnLi9jaXBoZXJzJztcbmltcG9ydCB7IFdvcmtiZW5jaFJlbmRlcmVyIH0gZnJvbSAnLi9yZW5kZXJlcic7XG5pbXBvcnQgdHlwZSB7XG4gIERpZmZpZVN0ZXBTdGF0ZSxcbiAgRnJlcXVlbmN5Q2hhbGxlbmdlLFxuICBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgU2NyZWVuU3RhdGUsXG4gIFN0YXRpb25Nb2RlLFxuICBWYXVsdFNhdmVEYXRhLFxuICBXaGVlbENoYWxsZW5nZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmNvbnN0IERFRkFVTFRfU0FWRTogVmF1bHRTYXZlRGF0YSA9IHtcbiAgc2NoZW1hVmVyc2lvbjogMSxcbiAgaGlnaFNjb3JlOiAwLFxuICBiZXN0U3RyZWFrOiAwLFxuICB0b3RhbENyYWNrZWQ6IDAsXG4gIHRvdGFsRXhjaGFuZ2VzOiAwLFxufTtcblxuY2xhc3MgQ2lwaGVyV2hlZWxWYXVsdEdhbWUge1xuICBwcml2YXRlIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgcmVuZGVyZXI6IFdvcmtiZW5jaFJlbmRlcmVyO1xuICBwcml2YXRlIGF1ZGlvOiBWYXVsdEF1ZGlvO1xuXG4gIC8vIENvcmUgZ2FtZSBzdGF0ZVxuICBwcml2YXRlIHNjcmVlbjogU2NyZWVuU3RhdGUgPSAndGl0bGUnO1xuICBwcml2YXRlIHN0YXRpb246IFN0YXRpb25Nb2RlID0gJ3doZWVsJztcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB0aW1lID0gMDtcblxuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSBoaWdoU2NvcmUgPSAwO1xuICBwcml2YXRlIHN0cmVhayA9IDA7XG4gIHByaXZhdGUgYmVzdFN0cmVhayA9IDA7XG4gIHByaXZhdGUgaGVhdCA9IDA7XG4gIHByaXZhdGUgY3JhY2tlZENvdW50ID0gMDtcbiAgcHJpdmF0ZSBleGNoYW5nZXNDb3VudCA9IDA7XG4gIHByaXZhdGUgc2VjdXJlRmVlZFJlbWFpbmluZyA9IDA7XG5cbiAgLy8gU3RhdGlvbiAxOiBNb2R1bGFyIENpcGhlciBXaGVlbFxuICBwcml2YXRlIHdoZWVsQ2hhbGxlbmdlOiBXaGVlbENoYWxsZW5nZTtcbiAgcHJpdmF0ZSB3aGVlbFNoaWZ0czogbnVtYmVyW10gPSBbMF07XG4gIHByaXZhdGUgYWN0aXZlV2hlZWxJbmRleCA9IDA7XG4gIHByaXZhdGUgd2hlZWxEaXNwbGF5QW5nbGUgPSAwOyAvLyBzbW9vdGhlZCByYWRpYW5zXG5cbiAgLy8gU3RhdGlvbiAyOiBGcmVxdWVuY3kgQW5hbHlzaXMgQm9hcmRcbiAgcHJpdmF0ZSBmcmVxQ2hhbGxlbmdlOiBGcmVxdWVuY3lDaGFsbGVuZ2U7XG4gIHByaXZhdGUgZnJlcVNoaWZ0ID0gMDtcbiAgcHJpdmF0ZSBmcmVxRGlzcGxheVNoaWZ0ID0gMDtcblxuICAvLyBTdGF0aW9uIDM6IERpZmZpZS1IZWxsbWFuIFBhaW50IExhYlxuICBwcml2YXRlIGRpZmZpZTogRGlmZmllU3RlcFN0YXRlO1xuXG4gIC8vIFBvaW50ZXIgZHJhZyBzdGF0ZSBmb3IgY2FudmFzIHdoZWVsIC8gaGlzdG9ncmFtXG4gIHByaXZhdGUgZHJhZ2dpbmdNb2RlOiAnbm9uZScgfCAnd2hlZWwnIHwgJ2hpc3RvZ3JhbScgPSAnbm9uZSc7XG4gIHByaXZhdGUgZHJhZ1N0YXJ0QW5nbGUgPSAwO1xuICBwcml2YXRlIGRyYWdTdGFydFNoaWZ0ID0gMDtcbiAgcHJpdmF0ZSBkcmFnU3RhcnRYID0gMDtcblxuICAvLyBHYW1lcGFkIHBvbGxpbmcgc3RhdGVcbiAgcHJpdmF0ZSBsYXN0R2FtZXBhZEFjdGlvblRpbWUgPSAwO1xuXG4gIC8vIFRpbWluZ1xuICBwcml2YXRlIHJhZklkID0gMDtcbiAgcHJpdmF0ZSBsYXN0RnJhbWVUcyA9IDA7XG5cbiAgLy8gRE9NIHJlZmVyZW5jZXNcbiAgcHJpdmF0ZSB0aXRsZU92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZExheWVyOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBnYW1lb3Zlck92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHRvcEJhcjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY29uc29sZVBhbmVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBmZWVkYmFja1RvYXN0OiBIVE1MRWxlbWVudDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBjb25zdCBjYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmF1bHQtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQgfCBudWxsO1xuICAgIGlmICghY2FudmFzKSB0aHJvdyBuZXcgRXJyb3IoJ01pc3NpbmcgI3ZhdWx0LWNhbnZhcycpO1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIHRoaXMucmVuZGVyZXIgPSBuZXcgV29ya2JlbmNoUmVuZGVyZXIoY2FudmFzKTtcbiAgICB0aGlzLmF1ZGlvID0gbmV3IFZhdWx0QXVkaW8oKTtcblxuICAgIHRoaXMudGl0bGVPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLW92ZXJsYXknKSE7XG4gICAgdGhpcy5odWRMYXllciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtbGF5ZXInKSE7XG4gICAgdGhpcy5nYW1lb3Zlck92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ2FtZW92ZXItb3ZlcmxheScpITtcbiAgICB0aGlzLnRvcEJhciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0b3AtYmFyJykhO1xuICAgIHRoaXMuY29uc29sZVBhbmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvbnNvbGUtcGFuZWwnKSE7XG4gICAgdGhpcy5mZWVkYmFja1RvYXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZlZWRiYWNrLXRvYXN0JykhO1xuXG4gICAgdGhpcy53aGVlbENoYWxsZW5nZSA9IGdlbmVyYXRlV2hlZWxDaGFsbGVuZ2UoMCk7XG4gICAgdGhpcy53aGVlbFNoaWZ0cyA9IHRoaXMud2hlZWxDaGFsbGVuZ2Uua2V5U2hpZnRzLm1hcCgoKSA9PiAwKTtcbiAgICB0aGlzLmZyZXFDaGFsbGVuZ2UgPSBnZW5lcmF0ZUZyZXF1ZW5jeUNoYWxsZW5nZSgpO1xuICAgIHRoaXMuZGlmZmllID0gZ2VuZXJhdGVEaWZmaWVDaGFsbGVuZ2UoKTtcblxuICAgIHRoaXMuYmluZEV2ZW50cygpO1xuICAgIHRoaXMuaGFuZGxlUmVzaXplKCk7XG4gICAgdGhpcy5zeW5jQWxsVWkoKTtcbiAgICB0aGlzLnJlZ2lzdGVyV2luZG93SGFuZGxlKCk7XG4gICAgdGhpcy5oeWRyYXRlU2F2ZSgpO1xuXG4gICAgLy8gVXBkYXRlIHRvdWNoIGhpbnQgY29weSBmb3IgY29hcnNlIHBvaW50ZXJzXG4gICAgaWYgKHdpbmRvdy5tYXRjaE1lZGlhPy4oJyhwb2ludGVyOiBjb2Fyc2UpJykubWF0Y2hlcykge1xuICAgICAgY29uc3QgaGludCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3aGVlbC1pbnB1dC1oaW50Jyk7XG4gICAgICBpZiAoaGludCkgaGludC50ZXh0Q29udGVudCA9ICdEcmFnIHdoZWVsIG9yIHRhcCBcdTAwQjEnO1xuICAgIH1cblxuICAgIHRoaXMuYXVkaW8uaW5pdCgpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB0aGlzLmxhc3RGcmFtZVRzID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgdGhpcy5yYWZJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aGlzLmxvb3ApO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBoeWRyYXRlU2F2ZSgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3Qgc2F2ZWQgPSBhd2FpdCBsb2FkU3RhdGU8VmF1bHRTYXZlRGF0YT4oJ3ZhdWx0X3JlY29yZHMnLCBERUZBVUxUX1NBVkUpO1xuICAgICAgaWYgKHNhdmVkICYmIHR5cGVvZiBzYXZlZCA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgdGhpcy5oaWdoU2NvcmUgPSBOdW1iZXIuaXNGaW5pdGUoc2F2ZWQuaGlnaFNjb3JlKSA/IHNhdmVkLmhpZ2hTY29yZSA6IDA7XG4gICAgICAgIHRoaXMuYmVzdFN0cmVhayA9IE51bWJlci5pc0Zpbml0ZShzYXZlZC5iZXN0U3RyZWFrKSA/IHNhdmVkLmJlc3RTdHJlYWsgOiAwO1xuICAgICAgfVxuICAgICAgcmVnaXN0ZXJBdXRvU2F2ZShcbiAgICAgICAgKCkgPT4gKHtcbiAgICAgICAgICB2YXVsdF9yZWNvcmRzOiB7XG4gICAgICAgICAgICBzY2hlbWFWZXJzaW9uOiAxLFxuICAgICAgICAgICAgaGlnaFNjb3JlOiBNYXRoLm1heCh0aGlzLmhpZ2hTY29yZSwgdGhpcy5zY29yZSksXG4gICAgICAgICAgICBiZXN0U3RyZWFrOiBNYXRoLm1heCh0aGlzLmJlc3RTdHJlYWssIHRoaXMuc3RyZWFrKSxcbiAgICAgICAgICAgIHRvdGFsQ3JhY2tlZDogdGhpcy5jcmFja2VkQ291bnQsXG4gICAgICAgICAgICB0b3RhbEV4Y2hhbmdlczogdGhpcy5leGNoYW5nZXNDb3VudCxcbiAgICAgICAgICB9LFxuICAgICAgICB9KSxcbiAgICAgICAgeyBpbnRlcnZhbE1zOiAxMjAwMCwga2V5OiAndmF1bHRfcmVjb3JkcycgfSxcbiAgICAgICk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBpZ25vcmUgc3RvcmFnZSBlcnJvcnMgaW4gcmVzdHJpY3RlZCBjb250ZXh0c1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcGVyc2lzdFJlY29yZHMoKTogdm9pZCB7XG4gICAgdGhpcy5oaWdoU2NvcmUgPSBNYXRoLm1heCh0aGlzLmhpZ2hTY29yZSwgdGhpcy5zY29yZSk7XG4gICAgdGhpcy5iZXN0U3RyZWFrID0gTWF0aC5tYXgodGhpcy5iZXN0U3RyZWFrLCB0aGlzLnN0cmVhayk7XG4gICAgc2F2ZVN0YXRlPFZhdWx0U2F2ZURhdGE+KCd2YXVsdF9yZWNvcmRzJywge1xuICAgICAgc2NoZW1hVmVyc2lvbjogMSxcbiAgICAgIGhpZ2hTY29yZTogdGhpcy5oaWdoU2NvcmUsXG4gICAgICBiZXN0U3RyZWFrOiB0aGlzLmJlc3RTdHJlYWssXG4gICAgICB0b3RhbENyYWNrZWQ6IHRoaXMuY3JhY2tlZENvdW50LFxuICAgICAgdG90YWxFeGNoYW5nZXM6IHRoaXMuZXhjaGFuZ2VzQ291bnQsXG4gICAgfSkuY2F0Y2goKCkgPT4ge30pO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRXZlbnRzKCk6IHZvaWQge1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCAoKSA9PiB0aGlzLmhhbmRsZVJlc2l6ZSgpKTtcblxuICAgIC8vIFN0YXJ0IENUQSAmIHRhcHBpbmcgYW55d2hlcmUgb24gdGl0bGUgb3ZlcmxheVxuICAgIGNvbnN0IHN0YXJ0QWN0aW9uID0gKGU6IEV2ZW50KSA9PiB7XG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICB9O1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdGFydC1idG4nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBzdGFydEFjdGlvbik7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBzdGFydEFjdGlvbik7XG5cbiAgICAvLyBSZXN0YXJ0IENUQVxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVzdGFydCcpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVVpKCk7XG4gICAgICB0aGlzLnJlc2V0UnVuKCk7XG4gICAgfSk7XG5cbiAgICAvLyBNdXRlIHRvZ2dsZVxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtdXRlLWJ0bicpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbXV0ZS1idG4nKTtcbiAgICAgIGlmIChidG4pIGJ0bi50ZXh0Q29udGVudCA9IG11dGVkID8gJ01VVEVEJyA6ICdTRlggT04nO1xuICAgIH0pO1xuXG4gICAgLy8gU3RhdGlvbiB0YWJzXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy50YWItYnRuJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIGNvbnN0IHN0ID0gYnRuLmRhdGFzZXQuc3RhdGlvbiBhcyBTdGF0aW9uTW9kZSB8IHVuZGVmaW5lZDtcbiAgICAgICAgaWYgKHN0KSB7XG4gICAgICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheVVpKCk7XG4gICAgICAgICAgdGhpcy5zZXRTdGF0aW9uKHN0KTtcbiAgICAgICAgfVxuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICAvLyBTdGF0aW9uIDEgd2hlZWwgc2hpZnQgYnV0dG9uc1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc2hpZnQtbTUnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnN0ZXBDdXJyZW50U2hpZnQoLTUpKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXNoaWZ0LW0xJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdGVwQ3VycmVudFNoaWZ0KC0xKSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zaGlmdC1wMScpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc3RlcEN1cnJlbnRTaGlmdCgxKSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zaGlmdC1wNScpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc3RlcEN1cnJlbnRTaGlmdCg1KSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi13aGVlbC1sb2NrJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdWJtaXRXaGVlbCgpKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXdoZWVsLXNodWZmbGUnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnNodWZmbGVDdXJyZW50UHV6emxlKCkpO1xuXG4gICAgLy8gU3RhdGlvbiAyIGZyZXF1ZW5jeSBzaGlmdCBidXR0b25zXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1mcmVxLW01Jyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdGVwQ3VycmVudFNoaWZ0KC01KSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1mcmVxLW0xJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdGVwQ3VycmVudFNoaWZ0KC0xKSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1mcmVxLXAxJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdGVwQ3VycmVudFNoaWZ0KDEpKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWZyZXEtcDUnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnN0ZXBDdXJyZW50U2hpZnQoNSkpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZnJlcS1sb2NrJyk/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdWJtaXRGcmVxdWVuY3koKSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1mcmVxLXNodWZmbGUnKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnNodWZmbGVDdXJyZW50UHV6emxlKCkpO1xuXG4gICAgLy8gU3RhdGlvbiAzIERpZmZpZS1IZWxsbWFuIGJ1dHRvbnNcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWRpZmZpZS1hY3Rpb24nKT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmhhbmRsZURpZmZpZVByaW1hcnlBY3Rpb24oKSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1kaWZmaWUtc2h1ZmZsZScpPy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc2h1ZmZsZUN1cnJlbnRQdXp6bGUoKSk7XG5cbiAgICAvLyBDYW52YXMgcG9pbnRlciBkcmFnIChzcGluIGJyYXNzIHdoZWVsIG9yIHNsaWRlIGhpc3RvZ3JhbSlcbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB0aGlzLm9uUG9pbnRlckRvd24oZSkpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB0aGlzLm9uUG9pbnRlck1vdmUoZSkpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCAoKSA9PiB0aGlzLm9uUG9pbnRlclVwKCkpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgKCkgPT4gdGhpcy5vblBvaW50ZXJVcCgpKTtcblxuICAgIC8vIE1vdXNlIHdoZWVsIG92ZXIgY2FudmFzIHJvdGF0ZXMgc2hpZnRcbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKFxuICAgICAgJ3doZWVsJyxcbiAgICAgIChlKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICAgIGlmICh0aGlzLnN0YXRpb24gPT09ICd3aGVlbCcgfHwgdGhpcy5zdGF0aW9uID09PSAnZnJlcXVlbmN5Jykge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICB0aGlzLnN0ZXBDdXJyZW50U2hpZnQoZS5kZWx0YVkgPiAwID8gMSA6IC0xKTtcbiAgICAgICAgfVxuICAgICAgfSxcbiAgICAgIHsgcGFzc2l2ZTogZmFsc2UgfSxcbiAgICApO1xuXG4gICAgLy8gS2V5Ym9hcmQgc2hvcnRjdXRzXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4gdGhpcy5vbktleURvd24oZSkpO1xuXG4gICAgLy8gSGFuZGxlIGNvbnRleHQgbG9zcyBncmFjZWZ1bGx5XG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiBlLnByZXZlbnREZWZhdWx0KCkpO1xuICB9XG5cbiAgcHVibGljIHN0YXJ0R2FtZSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5U25hcCgpO1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZ2FtZW92ZXJPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuaHVkTGF5ZXIuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5oYW5kbGVSZXNpemUoKTtcbiAgICB0aGlzLnJlbmRlcmVyLnRyaWdnZXJHb2xkZW5GbGFzaCgpO1xuICAgIHRoaXMuc2V0VG9hc3QoJ1NwaW4gdGhlIGJyYXNzIGRpYWwgdG8gbWF0Y2ggKEMgXHUyMjEyIGspIG1vZCAyNiBhbmQgY3JhY2sgdGhlIGludGVyY2VwdC4nLCAnaW5mbycpO1xuICAgIHRoaXMuc3luY0FsbFVpKCk7XG4gIH1cblxuICBwcml2YXRlIHJlc2V0UnVuKCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMuc2NvcmUgPSAwO1xuICAgIHRoaXMuc3RyZWFrID0gMDtcbiAgICB0aGlzLmhlYXQgPSAwO1xuICAgIHRoaXMuY3JhY2tlZENvdW50ID0gMDtcbiAgICB0aGlzLmV4Y2hhbmdlc0NvdW50ID0gMDtcbiAgICB0aGlzLnNlY3VyZUZlZWRSZW1haW5pbmcgPSAwO1xuICAgIHRoaXMud2hlZWxDaGFsbGVuZ2UgPSBnZW5lcmF0ZVdoZWVsQ2hhbGxlbmdlKDApO1xuICAgIHRoaXMud2hlZWxTaGlmdHMgPSB0aGlzLndoZWVsQ2hhbGxlbmdlLmtleVNoaWZ0cy5tYXAoKCkgPT4gMCk7XG4gICAgdGhpcy5hY3RpdmVXaGVlbEluZGV4ID0gMDtcbiAgICB0aGlzLmZyZXFDaGFsbGVuZ2UgPSBnZW5lcmF0ZUZyZXF1ZW5jeUNoYWxsZW5nZSgpO1xuICAgIHRoaXMuZnJlcVNoaWZ0ID0gMDtcbiAgICB0aGlzLmRpZmZpZSA9IGdlbmVyYXRlRGlmZmllQ2hhbGxlbmdlKCk7XG4gICAgdGhpcy5nYW1lb3Zlck92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5odWRMYXllci5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLmhhbmRsZVJlc2l6ZSgpO1xuICAgIHRoaXMuc2V0VG9hc3QoJ1ZhdWx0IHJlYm9vdGVkLiBGcmVzaCBsaW5lIGVzdGFibGlzaGVkLicsICdpbmZvJyk7XG4gICAgdGhpcy5zeW5jQWxsVWkoKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRTdGF0aW9uKG5leHQ6IFN0YXRpb25Nb2RlKTogdm9pZCB7XG4gICAgdGhpcy5zdGF0aW9uID0gbmV4dDtcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLnRhYi1idG4nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBidG4uZGF0YXNldC5zdGF0aW9uID09PSBuZXh0KTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2VjdGlvbi13aGVlbCcpPy5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBuZXh0ID09PSAnd2hlZWwnKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2VjdGlvbi1mcmVxdWVuY3knKT8uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgbmV4dCA9PT0gJ2ZyZXF1ZW5jeScpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzZWN0aW9uLWRpZmZpZScpPy5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBuZXh0ID09PSAnZGlmZmllJyk7XG4gICAgaWYgKG5leHQgPT09ICd3aGVlbCcpIHtcbiAgICAgIHRoaXMuc2V0VG9hc3QoJ1NwaW4gdGhlIGJyYXNzIGRpYWwgdG8gY29tcHV0ZSAoQyBcdTIyMTIgaykgbW9kIDI2IGFuZCBjcmFjayB0aGUgaW50ZXJjZXB0LicsICdpbmZvJyk7XG4gICAgfSBlbHNlIGlmIChuZXh0ID09PSAnZnJlcXVlbmN5Jykge1xuICAgICAgdGhpcy5zZXRUb2FzdCgnU2xpZGUgdGhlIGhpc3RvZ3JhbSBvciBzcGluIHRoZSB3aGVlbCB0byBsaW5lIHVwIHRhbGxlc3QgYmFycyB3aXRoIEUsIFQsIEEsIE8uJywgJ2luZm8nKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zZXRUb2FzdCgnTWl4IGEgcHJpdmF0ZSBwaWdtZW50IHdpdGggdGhlIHB1YmxpYyBiYXNlIHRvIGVzdGFibGlzaCBhIDJcdTAwRDcgU2VjdXJlIEZlZWQuJywgJ2luZm8nKTtcbiAgICB9XG4gICAgdGhpcy5oYW5kbGVSZXNpemUoKTtcbiAgICB0aGlzLnN5bmNBbGxVaSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVSZXNpemUoKTogdm9pZCB7XG4gICAgY29uc3QgdncgPSB3aW5kb3cuaW5uZXJXaWR0aDtcbiAgICBjb25zdCB2aCA9IHdpbmRvdy5pbm5lckhlaWdodDtcbiAgICB0aGlzLnJlbmRlcmVyLnJlc2l6ZSh2dywgdmgpO1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAvLyBPbiB0aXRsZSBzY3JlZW4sIGNlbnRlciB3aGVlbCBuaWNlbHkgb24gdGhlIGxlZnQgaGFsZlxuICAgICAgdGhpcy5yZW5kZXJlci5zZXRTYWZlQXJlYSgyMCwgMjQsIE1hdGgubWF4KDI2MCwgdncgKiAwLjU0KSwgdmggLSAyNCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgdG9wUmVjdCA9IHRoaXMudG9wQmFyLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IGNvbnNvbGVSZWN0ID0gdGhpcy5jb25zb2xlUGFuZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3Qgc2FmZVRvcCA9IE1hdGgubWF4KDY2LCB0b3BSZWN0LmJvdHRvbSArIDgpO1xuICAgIGNvbnN0IHNhZmVSaWdodCA9IGNvbnNvbGVSZWN0LndpZHRoID4gMCA/IE1hdGgubWF4KDIyMCwgY29uc29sZVJlY3QubGVmdCAtIDEyKSA6IHZ3IC0gMjA7XG4gICAgdGhpcy5yZW5kZXJlci5zZXRTYWZlQXJlYSgxNCwgc2FmZVRvcCwgc2FmZVJpZ2h0LCB2aCAtIDE0KTtcbiAgfVxuXG4gIHByaXZhdGUgb25Qb2ludGVyRG93bihlOiBQb2ludGVyRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcblxuICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCB4ID0gZS5jbGllbnRYIC0gcmVjdC5sZWZ0O1xuICAgIGNvbnN0IHkgPSBlLmNsaWVudFkgLSByZWN0LnRvcDtcblxuICAgIC8vIENoZWNrIGhpc3RvZ3JhbSBkcmFnIGluIFN0YXRpb24gMlxuICAgIGlmICh0aGlzLnN0YXRpb24gPT09ICdmcmVxdWVuY3knKSB7XG4gICAgICBjb25zdCBoID0gdGhpcy5yZW5kZXJlci5oaXN0R2VvbTtcbiAgICAgIGlmICh4ID49IGgueCAmJiB4IDw9IGgueCArIGgudyAmJiB5ID49IGgueSAmJiB5IDw9IGgueSArIGguaCkge1xuICAgICAgICB0aGlzLmRyYWdnaW5nTW9kZSA9ICdoaXN0b2dyYW0nO1xuICAgICAgICB0aGlzLmRyYWdTdGFydFggPSB4O1xuICAgICAgICB0aGlzLmRyYWdTdGFydFNoaWZ0ID0gdGhpcy5mcmVxU2hpZnQ7XG4gICAgICAgIHRoaXMuY2FudmFzLmNsYXNzTGlzdC5hZGQoJ2RyYWdnaW5nJyk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBDaGVjayBicmFzcyB3aGVlbCBkcmFnIGluIFN0YXRpb24gMSBvciAyXG4gICAgaWYgKHRoaXMuc3RhdGlvbiA9PT0gJ3doZWVsJyB8fCB0aGlzLnN0YXRpb24gPT09ICdmcmVxdWVuY3knKSB7XG4gICAgICBjb25zdCB3ID0gdGhpcy5yZW5kZXJlci53aGVlbEdlb207XG4gICAgICBjb25zdCBkaXN0ID0gTWF0aC5oeXBvdCh4IC0gdy5jeCwgeSAtIHcuY3kpO1xuICAgICAgaWYgKGRpc3QgPD0gdy5vdXRlclIgKiAxLjE1KSB7XG4gICAgICAgIHRoaXMuZHJhZ2dpbmdNb2RlID0gJ3doZWVsJztcbiAgICAgICAgdGhpcy5kcmFnU3RhcnRBbmdsZSA9IE1hdGguYXRhbjIoeSAtIHcuY3ksIHggLSB3LmN4KTtcbiAgICAgICAgdGhpcy5kcmFnU3RhcnRTaGlmdCA9XG4gICAgICAgICAgdGhpcy5zdGF0aW9uID09PSAnd2hlZWwnXG4gICAgICAgICAgICA/IHRoaXMud2hlZWxTaGlmdHNbdGhpcy5hY3RpdmVXaGVlbEluZGV4XVxuICAgICAgICAgICAgOiB0aGlzLmZyZXFTaGlmdDtcbiAgICAgICAgdGhpcy5jYW52YXMuY2xhc3NMaXN0LmFkZCgnZHJhZ2dpbmcnKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG9uUG9pbnRlck1vdmUoZTogUG9pbnRlckV2ZW50KTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZHJhZ2dpbmdNb2RlID09PSAnbm9uZScpIHJldHVybjtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgY29uc3QgeCA9IGUuY2xpZW50WCAtIHJlY3QubGVmdDtcbiAgICBjb25zdCB5ID0gZS5jbGllbnRZIC0gcmVjdC50b3A7XG5cbiAgICBpZiAodGhpcy5kcmFnZ2luZ01vZGUgPT09ICd3aGVlbCcpIHtcbiAgICAgIGNvbnN0IHcgPSB0aGlzLnJlbmRlcmVyLndoZWVsR2VvbTtcbiAgICAgIGNvbnN0IGN1ckFuZ2xlID0gTWF0aC5hdGFuMih5IC0gdy5jeSwgeCAtIHcuY3gpO1xuICAgICAgbGV0IGRlbHRhID0gY3VyQW5nbGUgLSB0aGlzLmRyYWdTdGFydEFuZ2xlO1xuICAgICAgd2hpbGUgKGRlbHRhID4gTWF0aC5QSSkgZGVsdGEgLT0gTWF0aC5QSSAqIDI7XG4gICAgICB3aGlsZSAoZGVsdGEgPCAtTWF0aC5QSSkgZGVsdGEgKz0gTWF0aC5QSSAqIDI7XG4gICAgICAvLyBJbm5lciB3aGVlbCByb3RhdGVzIGNvdW50ZXItY2xvY2t3aXNlIGFzIHNoaWZ0IGluY3JlYXNlc1xuICAgICAgY29uc3Qgbm90Y2hEZWx0YSA9IE1hdGgucm91bmQoKC1kZWx0YSAvIChNYXRoLlBJICogMikpICogMjYpO1xuICAgICAgdGhpcy5zZXRDdXJyZW50U2hpZnQobW9kKHRoaXMuZHJhZ1N0YXJ0U2hpZnQgKyBub3RjaERlbHRhLCAyNikpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5kcmFnZ2luZ01vZGUgPT09ICdoaXN0b2dyYW0nKSB7XG4gICAgICBjb25zdCBkeCA9IHggLSB0aGlzLmRyYWdTdGFydFg7XG4gICAgICBjb25zdCBjb2xXID0gTWF0aC5tYXgoMTIsIHRoaXMucmVuZGVyZXIuaGlzdEdlb20udyAvIDI2KTtcbiAgICAgIGNvbnN0IG5vdGNoRGVsdGEgPSBNYXRoLnJvdW5kKC1keCAvIGNvbFcpO1xuICAgICAgdGhpcy5zZXRDdXJyZW50U2hpZnQobW9kKHRoaXMuZHJhZ1N0YXJ0U2hpZnQgKyBub3RjaERlbHRhLCAyNikpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgb25Qb2ludGVyVXAoKTogdm9pZCB7XG4gICAgdGhpcy5kcmFnZ2luZ01vZGUgPSAnbm9uZSc7XG4gICAgdGhpcy5jYW52YXMuY2xhc3NMaXN0LnJlbW92ZSgnZHJhZ2dpbmcnKTtcbiAgfVxuXG4gIHByaXZhdGUgb25LZXlEb3duKGU6IEtleWJvYXJkRXZlbnQpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIGlmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAnZ2FtZW92ZXInKSB7XG4gICAgICBpZiAoZS5rZXkgPT09ICdFbnRlcicgfHwgZS5rZXkgPT09ICcgJykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMucmVzZXRSdW4oKTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAoZS5rZXkgPT09ICcxJykge1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWkoKTtcbiAgICAgIHRoaXMuc2V0U3RhdGlvbignd2hlZWwnKTtcbiAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnMicpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVVpKCk7XG4gICAgICB0aGlzLnNldFN0YXRpb24oJ2ZyZXF1ZW5jeScpO1xuICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICczJykge1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWkoKTtcbiAgICAgIHRoaXMuc2V0U3RhdGlvbignZGlmZmllJyk7XG4gICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ20nIHx8IGUua2V5ID09PSAnTScpIHtcbiAgICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbXV0ZS1idG4nKTtcbiAgICAgIGlmIChidG4pIGJ0bi50ZXh0Q29udGVudCA9IG11dGVkID8gJ01VVEVEJyA6ICdTRlggT04nO1xuICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdyJyB8fCBlLmtleSA9PT0gJ1InKSB7XG4gICAgICB0aGlzLnNodWZmbGVDdXJyZW50UHV6emxlKCk7XG4gICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0Fycm93UmlnaHQnIHx8IGUua2V5ID09PSAnZCcgfHwgZS5rZXkgPT09ICdEJykge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdGhpcy5zdGVwQ3VycmVudFNoaWZ0KDEpO1xuICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdBcnJvd0xlZnQnIHx8IGUua2V5ID09PSAnYScgfHwgZS5rZXkgPT09ICdBJykge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdGhpcy5zdGVwQ3VycmVudFNoaWZ0KC0xKTtcbiAgICB9IGVsc2UgaWYgKFxuICAgICAgKGUua2V5ID09PSAnVGFiJyB8fCBlLmtleSA9PT0gJ0Fycm93VXAnIHx8IGUua2V5ID09PSAnQXJyb3dEb3duJykgJiZcbiAgICAgIHRoaXMuc3RhdGlvbiA9PT0gJ3doZWVsJyAmJlxuICAgICAgdGhpcy53aGVlbFNoaWZ0cy5sZW5ndGggPiAxXG4gICAgKSB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB0aGlzLmFjdGl2ZVdoZWVsSW5kZXggPSBtb2QodGhpcy5hY3RpdmVXaGVlbEluZGV4ICsgMSwgdGhpcy53aGVlbFNoaWZ0cy5sZW5ndGgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWkoKTtcbiAgICAgIHRoaXMuc3luY1doZWVsVWkoKTtcbiAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGlmICh0aGlzLnN0YXRpb24gPT09ICd3aGVlbCcpIHRoaXMuc3VibWl0V2hlZWwoKTtcbiAgICAgIGVsc2UgaWYgKHRoaXMuc3RhdGlvbiA9PT0gJ2ZyZXF1ZW5jeScpIHRoaXMuc3VibWl0RnJlcXVlbmN5KCk7XG4gICAgICBlbHNlIGlmICh0aGlzLnN0YXRpb24gPT09ICdkaWZmaWUnKSB0aGlzLmhhbmRsZURpZmZpZVByaW1hcnlBY3Rpb24oKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNldEN1cnJlbnRTaGlmdCh2YWw6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGNsZWFuID0gbW9kKHZhbCwgMjYpO1xuICAgIGlmICh0aGlzLnN0YXRpb24gPT09ICd3aGVlbCcpIHtcbiAgICAgIGlmICh0aGlzLndoZWVsU2hpZnRzW3RoaXMuYWN0aXZlV2hlZWxJbmRleF0gIT09IGNsZWFuKSB7XG4gICAgICAgIHRoaXMud2hlZWxTaGlmdHNbdGhpcy5hY3RpdmVXaGVlbEluZGV4XSA9IGNsZWFuO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLnN5bmNXaGVlbFVpKCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLnN0YXRpb24gPT09ICdmcmVxdWVuY3knKSB7XG4gICAgICBpZiAodGhpcy5mcmVxU2hpZnQgIT09IGNsZWFuKSB7XG4gICAgICAgIHRoaXMuZnJlcVNoaWZ0ID0gY2xlYW47XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMuc3luY0ZyZXF1ZW5jeVVpKCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzdGVwQ3VycmVudFNoaWZ0KGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgaWYgKHRoaXMuc3RhdGlvbiA9PT0gJ3doZWVsJykge1xuICAgICAgdGhpcy5zZXRDdXJyZW50U2hpZnQodGhpcy53aGVlbFNoaWZ0c1t0aGlzLmFjdGl2ZVdoZWVsSW5kZXhdICsgZGVsdGEpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5zdGF0aW9uID09PSAnZnJlcXVlbmN5Jykge1xuICAgICAgdGhpcy5zZXRDdXJyZW50U2hpZnQodGhpcy5mcmVxU2hpZnQgKyBkZWx0YSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzdWJtaXRXaGVlbCgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgY29uc3QgaXNDb3JyZWN0ID0gdGhpcy53aGVlbENoYWxsZW5nZS5rZXlTaGlmdHMuZXZlcnkoXG4gICAgICAoaywgaWR4KSA9PiBtb2QodGhpcy53aGVlbFNoaWZ0c1tpZHhdLCAyNikgPT09IG1vZChrLCAyNiksXG4gICAgKTtcblxuICAgIGlmIChpc0NvcnJlY3QpIHtcbiAgICAgIHRoaXMub25EZWNyeXB0U3VjY2VzcyhcbiAgICAgICAgdGhpcy53aGVlbENoYWxsZW5nZS5jaXBoZXJUeXBlID09PSAndmlnZW5lcmUnID8gMjQwIDogMTUwLFxuICAgICAgICBgREVDUllQVEVEISBLZXkgXCIke3RoaXMud2hlZWxDaGFsbGVuZ2Uua2V5V29yZH1cIiBzbmFwcGVkIGludG8gcGxhY2UuYCxcbiAgICAgICk7XG4gICAgICB0aGlzLndoZWVsQ2hhbGxlbmdlID0gZ2VuZXJhdGVXaGVlbENoYWxsZW5nZSh0aGlzLmNyYWNrZWRDb3VudCwgdGhpcy53aGVlbENoYWxsZW5nZS5pZCk7XG4gICAgICB0aGlzLndoZWVsU2hpZnRzID0gdGhpcy53aGVlbENoYWxsZW5nZS5rZXlTaGlmdHMubWFwKCgpID0+IDApO1xuICAgICAgdGhpcy5hY3RpdmVXaGVlbEluZGV4ID0gMDtcbiAgICAgIHRoaXMuc3luY0FsbFVpKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMub25Xcm9uZ0d1ZXNzKCdJbmNvcnJlY3QgbW9kdWxhciBhbGlnbm1lbnQgXHUyMDE0IEVhdmVzZHJvcHBlciBIZWF0IHNwaWtlZCEnKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN1Ym1pdEZyZXF1ZW5jeSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgaWYgKG1vZCh0aGlzLmZyZXFTaGlmdCwgMjYpID09PSBtb2QodGhpcy5mcmVxQ2hhbGxlbmdlLnNoaWZ0LCAyNikpIHtcbiAgICAgIHRoaXMub25EZWNyeXB0U3VjY2VzcyhcbiAgICAgICAgMjAwLFxuICAgICAgICBgRlJFUVVFTkNZIExPQ0tFRCEgU2hpZnQgKyR7dGhpcy5mcmVxQ2hhbGxlbmdlLnNoaWZ0fSBhbGlnbmVkIHdpdGggRW5nbGlzaCBFL1QvQS9PLmAsXG4gICAgICApO1xuICAgICAgdGhpcy5mcmVxQ2hhbGxlbmdlID0gZ2VuZXJhdGVGcmVxdWVuY3lDaGFsbGVuZ2UodGhpcy5mcmVxQ2hhbGxlbmdlLmlkKTtcbiAgICAgIHRoaXMuZnJlcVNoaWZ0ID0gMDtcbiAgICAgIHRoaXMuc3luY0FsbFVpKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMub25Xcm9uZ0d1ZXNzKCdTcGlrZXMgbWlzYWxpZ25lZCBcdTIwMTQgbGluZSB1cCB0aGUgdGFsbGVzdCBjeWFuIGJhcnMgd2l0aCBFLCBULCBBLCBPIScpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlRGlmZmllUHJpbWFyeUFjdGlvbigpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgY29uc3QgZCA9IHRoaXMuZGlmZmllO1xuICAgIGlmIChkLnN0YWdlID09PSAncGlja19zZWNyZXQnKSB7XG4gICAgICBpZiAoZC5zZWxlY3RlZE9wdGlvbkluZGV4ID09PSBudWxsKSB7XG4gICAgICAgIHRoaXMuc2V0VG9hc3QoJ1BpY2sgb25lIG9mIHRoZSBmb3VyIHByaXZhdGUgc2VjcmV0IHBpZ21lbnRzIGZpcnN0IScsICdlcnJvcicpO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlFcnJvcigpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBvcHQgPSBkLm9wdGlvbnNbZC5zZWxlY3RlZE9wdGlvbkluZGV4XTtcbiAgICAgIGQucGxheWVyU2VjcmV0QSA9IG9wdC5zZWNyZXQ7XG4gICAgICBkLnB1YmxpY0EgPSBtb2RQb3coZC5nLCBvcHQuc2VjcmV0LCBkLnApO1xuICAgICAgZC5wdWJsaWNNaXhBSGV4ID0gbWl4UGlnbWVudHMoW2QuYmFzZUhleCwgb3B0LmhleF0pO1xuICAgICAgY29uc3QgdHJ1ZVNoYXJlZCA9IG1vZFBvdyhkLnB1YmxpY0IsIG9wdC5zZWNyZXQsIGQucCk7XG4gICAgICBkLnNoYXJlZFNlY3JldCA9IHRydWVTaGFyZWQ7XG4gICAgICBkLnNoYXJlZEhleCA9IG1peFBpZ21lbnRzKFtkLmJhc2VIZXgsIG9wdC5oZXgsIGQucGFydG5lckhleF0pO1xuICAgICAgZC5jYW5kaWRhdGVTZWNyZXRzID0gYnVpbGRDYW5kaWRhdGVTZWNyZXRzKHRydWVTaGFyZWQsIGQucCwgZC5wdWJsaWNBLCBkLnB1YmxpY0IpO1xuICAgICAgZC5zdGFnZSA9ICd2ZXJpZnlfc2hhcmVkJztcbiAgICAgIGQuZmxvd1Byb2dyZXNzID0gMC4wODtcbiAgICAgIHRoaXMuYXVkaW8ucGxheU1peCgpO1xuICAgICAgdGhpcy5zZXRUb2FzdChcbiAgICAgICAgYFB1YmxpYyBtaXggQT0ke2QucHVibGljQX0gc2VudCEgTm93IGNvbXB1dGUgcyA9ICR7ZC5wdWJsaWNCfV4ke29wdC5zZWNyZXR9IG1vZCAke2QucH0uYCxcbiAgICAgICAgJ2luZm8nLFxuICAgICAgKTtcbiAgICAgIHRoaXMuc3luY0RpZmZpZVVpKCk7XG4gICAgfSBlbHNlIGlmIChkLnN0YWdlID09PSAnbG9ja2VkJykge1xuICAgICAgdGhpcy5kaWZmaWUgPSBnZW5lcmF0ZURpZmZpZUNoYWxsZW5nZSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWkoKTtcbiAgICAgIHRoaXMuc2V0VG9hc3QoJ0ZyZXNoIHB1YmxpYyBwcmltZSBjaGFubmVsIG9wZW5lZC4nLCAnaW5mbycpO1xuICAgICAgdGhpcy5zeW5jRGlmZmllVWkoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNlbGVjdERpZmZpZUNhbmRpZGF0ZSh2YWw6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGQgPSB0aGlzLmRpZmZpZTtcbiAgICBpZiAoZC5zdGFnZSAhPT0gJ3ZlcmlmeV9zaGFyZWQnIHx8IGQuc2hhcmVkU2VjcmV0ID09PSBudWxsKSByZXR1cm47XG4gICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuXG4gICAgaWYgKHZhbCA9PT0gZC5zaGFyZWRTZWNyZXQpIHtcbiAgICAgIGQuc3RhZ2UgPSAnbG9ja2VkJztcbiAgICAgIGQuZmxvd1Byb2dyZXNzID0gMTtcbiAgICAgIHRoaXMuZXhjaGFuZ2VzQ291bnQrKztcbiAgICAgIHRoaXMuc2VjdXJlRmVlZFJlbWFpbmluZyArPSAzO1xuICAgICAgdGhpcy5oZWF0ID0gMDtcbiAgICAgIGNvbnN0IGJvbnVzID0gMzAwICsgdGhpcy5zdHJlYWsgKiAzNTtcbiAgICAgIHRoaXMuc2NvcmUgKz0gYm9udXM7XG4gICAgICB0aGlzLnN0cmVhaysrO1xuICAgICAgdGhpcy5wZXJzaXN0UmVjb3JkcygpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5U25hcCgpO1xuICAgICAgdGhpcy5yZW5kZXJlci50cmlnZ2VyR29sZGVuRmxhc2goKTtcbiAgICAgIHRoaXMuc2V0VG9hc3QoXG4gICAgICAgIGBTSEFSRUQgU0VDUkVUIHM9JHt2YWx9IFZFUklGSUVEISArJHtib251c30gcHRzICYgMlx1MDBENyBTRUNVUkUgRkVFRCBVTkxPQ0tFRCFgLFxuICAgICAgICAnc3VjY2VzcycsXG4gICAgICApO1xuICAgICAgdGhpcy5zeW5jQWxsVWkoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5vbldyb25nR3Vlc3MoYHM9JHt2YWx9IGRvZXMgbm90IG1hdGNoIEJeYSBtb2QgcCEgRWF2ZXNkcm9wcGVyIEhlYXQgKzE4JS5gLCAxOCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBvbkRlY3J5cHRTdWNjZXNzKGJhc2VQdHM6IG51bWJlciwgbWVzc2FnZTogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5jcmFja2VkQ291bnQrKztcbiAgICB0aGlzLnN0cmVhaysrO1xuICAgIGNvbnN0IG11bHQgPSB0aGlzLnNlY3VyZUZlZWRSZW1haW5pbmcgPiAwID8gMiA6IDE7XG4gICAgaWYgKHRoaXMuc2VjdXJlRmVlZFJlbWFpbmluZyA+IDApIHRoaXMuc2VjdXJlRmVlZFJlbWFpbmluZy0tO1xuICAgIGNvbnN0IGhlYXRCb251cyA9IE1hdGgucm91bmQoKDEwMCAtIHRoaXMuaGVhdCkgKiAwLjUpO1xuICAgIGNvbnN0IGVhcm5lZCA9IChiYXNlUHRzICsgdGhpcy5zdHJlYWsgKiAyNSArIGhlYXRCb251cykgKiBtdWx0O1xuICAgIHRoaXMuc2NvcmUgKz0gZWFybmVkO1xuICAgIHRoaXMuaGVhdCA9IE1hdGgubWF4KDAsIHRoaXMuaGVhdCAtIDI0KTtcbiAgICB0aGlzLnBlcnNpc3RSZWNvcmRzKCk7XG4gICAgdGhpcy5hdWRpby5wbGF5U25hcCgpO1xuICAgIHRoaXMucmVuZGVyZXIudHJpZ2dlckdvbGRlbkZsYXNoKHRoaXMucmVuZGVyZXIud2hlZWxHZW9tLmN4LCB0aGlzLnJlbmRlcmVyLndoZWVsR2VvbS5jeSk7XG4gICAgdGhpcy5zZXRUb2FzdChgJHttZXNzYWdlfSAoKyR7ZWFybmVkfSBwdHMke211bHQgPiAxID8gJyBcdTAwQjcgMlx1MDBENyBGRUVEJyA6ICcnfSlgLCAnc3VjY2VzcycpO1xuICB9XG5cbiAgcHJpdmF0ZSBvbldyb25nR3Vlc3MobWVzc2FnZTogc3RyaW5nLCBoZWF0RGVsdGEgPSAyMik6IHZvaWQge1xuICAgIHRoaXMuaGVhdCA9IE1hdGgubWluKDEwMCwgdGhpcy5oZWF0ICsgaGVhdERlbHRhKTtcbiAgICB0aGlzLmF1ZGlvLnBsYXlFcnJvcigpO1xuICAgIHRoaXMucmVuZGVyZXIudHJpZ2dlckVycm9yRmxhc2goKTtcbiAgICB0aGlzLnNldFRvYXN0KG1lc3NhZ2UsICdlcnJvcicpO1xuICAgIHRoaXMuc3luY0h1ZE1ldHJpY3MoKTtcbiAgICBpZiAodGhpcy5oZWF0ID49IDEwMCkgdGhpcy50cmlnZ2VyR2FtZU92ZXIoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2h1ZmZsZUN1cnJlbnRQdXp6bGUoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMuYXVkaW8ucGxheVNodWZmbGUoKTtcbiAgICAvLyBRdWljayBwdXp6bGUgc2h1ZmZsZSBjbGVhcnMgZWF2ZXNkcm9wcGVyIGhlYXQgYW5kIHByZXNlcnZlcyBzdHJlYWshXG4gICAgdGhpcy5oZWF0ID0gMDtcbiAgICB0aGlzLnJlbmRlcmVyLnRyaWdnZXJTaHVmZmxlQnVyc3QoKTtcblxuICAgIGlmICh0aGlzLnN0YXRpb24gPT09ICd3aGVlbCcpIHtcbiAgICAgIHRoaXMud2hlZWxDaGFsbGVuZ2UgPSBnZW5lcmF0ZVdoZWVsQ2hhbGxlbmdlKHRoaXMuY3JhY2tlZENvdW50LCB0aGlzLndoZWVsQ2hhbGxlbmdlLmlkKTtcbiAgICAgIHRoaXMud2hlZWxTaGlmdHMgPSB0aGlzLndoZWVsQ2hhbGxlbmdlLmtleVNoaWZ0cy5tYXAoKCkgPT4gMCk7XG4gICAgICB0aGlzLmFjdGl2ZVdoZWVsSW5kZXggPSAwO1xuICAgIH0gZWxzZSBpZiAodGhpcy5zdGF0aW9uID09PSAnZnJlcXVlbmN5Jykge1xuICAgICAgdGhpcy5mcmVxQ2hhbGxlbmdlID0gZ2VuZXJhdGVGcmVxdWVuY3lDaGFsbGVuZ2UodGhpcy5mcmVxQ2hhbGxlbmdlLmlkKTtcbiAgICAgIHRoaXMuZnJlcVNoaWZ0ID0gMDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5kaWZmaWUgPSBnZW5lcmF0ZURpZmZpZUNoYWxsZW5nZSgpO1xuICAgIH1cblxuICAgIHRoaXMuc2V0VG9hc3QoJ1B1enpsZSBzaHVmZmxlZCBcdTIwMTQgRWF2ZXNkcm9wcGVyIEhlYXQgY2xlYXJlZCAmIFN0cmVhayBzYXZlZCEnLCAnaW5mbycpO1xuICAgIHRoaXMuc3luY0FsbFVpKCk7XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJHYW1lT3ZlcigpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgdGhpcy5wZXJzaXN0UmVjb3JkcygpO1xuICAgIHRoaXMuZ2FtZW92ZXJPdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnby1zY29yZScpIS50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnNjb3JlKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ28taGlnaCcpIS50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLmhpZ2hTY29yZSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dvLWNyYWNrZWQnKSEudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5jcmFja2VkQ291bnQpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnby1zdHJlYWsnKSEudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5iZXN0U3RyZWFrKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0VG9hc3QobXNnOiBzdHJpbmcsIHRvbmU6ICdpbmZvJyB8ICdzdWNjZXNzJyB8ICdlcnJvcicpOiB2b2lkIHtcbiAgICB0aGlzLmZlZWRiYWNrVG9hc3QudGV4dENvbnRlbnQgPSBtc2c7XG4gICAgdGhpcy5mZWVkYmFja1RvYXN0LmNsYXNzTmFtZSA9IGBmZWVkYmFjay10b2FzdCAke3RvbmUgPT09ICdpbmZvJyA/ICcnIDogdG9uZX1gO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jQWxsVWkoKTogdm9pZCB7XG4gICAgdGhpcy5zeW5jSHVkTWV0cmljcygpO1xuICAgIHRoaXMuc3luY1doZWVsVWkoKTtcbiAgICB0aGlzLnN5bmNGcmVxdWVuY3lVaSgpO1xuICAgIHRoaXMuc3luY0RpZmZpZVVpKCk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNIdWRNZXRyaWNzKCk6IHZvaWQge1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2NvcmUnKSEudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5zY29yZSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zdHJlYWsnKSEudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5zdHJlYWspO1xuICAgIGNvbnN0IGhlYXRSb3VuZGVkID0gTWF0aC5yb3VuZCh0aGlzLmhlYXQpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtaGVhdC1wY3QnKSEudGV4dENvbnRlbnQgPSBgJHtoZWF0Um91bmRlZH0lYDtcbiAgICAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1oZWF0LWZpbGwnKSBhcyBIVE1MRWxlbWVudCkuc3R5bGUud2lkdGggPSBgJHtoZWF0Um91bmRlZH0lYDtcblxuICAgIGNvbnN0IGJhZGdlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlY3VyZS1iYWRnZScpITtcbiAgICBiYWRnZS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCB0aGlzLnNlY3VyZUZlZWRSZW1haW5pbmcgPiAwKTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2VjdXJlLWNvdW50JykhLnRleHRDb250ZW50ID0gU3RyaW5nKHRoaXMuc2VjdXJlRmVlZFJlbWFpbmluZyk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNXaGVlbFVpKCk6IHZvaWQge1xuICAgIGNvbnN0IGNoID0gdGhpcy53aGVlbENoYWxsZW5nZTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd2hlZWwtdGFnJykhLnRleHRDb250ZW50ID0gY2gudGFnO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3aGVlbC1jaXBoZXJ0ZXh0JykhLnRleHRDb250ZW50ID0gY2guY2lwaGVydGV4dDtcblxuICAgIGNvbnN0IGRlY29kZWQgPVxuICAgICAgY2guY2lwaGVyVHlwZSA9PT0gJ3ZpZ2VuZXJlJ1xuICAgICAgICA/IHZpZ2VuZXJlRGVjcnlwdChjaC5jaXBoZXJ0ZXh0LCB0aGlzLndoZWVsU2hpZnRzKVxuICAgICAgICA6IGNhZXNhckRlY3J5cHQoY2guY2lwaGVydGV4dCwgdGhpcy53aGVlbFNoaWZ0c1swXSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3doZWVsLXBsYWludGV4dCcpIS50ZXh0Q29udGVudCA9IGRlY29kZWQ7XG5cbiAgICAvLyBMaXZlIG1vZHVsYXIgYXJpdGhtZXRpYyBmb3JtdWxhXG4gICAgY29uc3QgYWN0aXZlU2hpZnQgPSB0aGlzLndoZWVsU2hpZnRzW3RoaXMuYWN0aXZlV2hlZWxJbmRleF0gPz8gMDtcbiAgICBjb25zdCBzYW1wbGVDaXBoZXJDaCA9IGNoLmNpcGhlcnRleHQucmVwbGFjZSgvW15BLVpdL2csICcnKVt0aGlzLmFjdGl2ZVdoZWVsSW5kZXhdID8/ICdFJztcbiAgICBjb25zdCBjSWR4ID0gQUxQSEFCRVQuaW5kZXhPZihzYW1wbGVDaXBoZXJDaCk7XG4gICAgY29uc3QgcElkeCA9IG1vZChjSWR4IC0gYWN0aXZlU2hpZnQsIDI2KTtcbiAgICBjb25zdCBmb3JtdWxhRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd2hlZWwtZm9ybXVsYScpITtcbiAgICBpZiAoY2guY2lwaGVyVHlwZSA9PT0gJ3ZpZ2VuZXJlJykge1xuICAgICAgY29uc3Qga2V5UHJldmlldyA9IHRoaXMud2hlZWxTaGlmdHMubWFwKChzKSA9PiBBTFBIQUJFVFtzXSkuam9pbignJyk7XG4gICAgICBmb3JtdWxhRWwuaW5uZXJIVE1MID0gYFZJR0VOXHUwMEM4UkUgS0VZOiA8c3Ryb25nPiR7a2V5UHJldmlld308L3N0cm9uZz4gXHUwMEI3IFNsb3QgJHt0aGlzLmFjdGl2ZVdoZWVsSW5kZXggKyAxfTogPHN0cm9uZz4oQyBcdTIyMTIgJHthY3RpdmVTaGlmdH0pIG1vZCAyNjwvc3Ryb25nPiBcdTAwQjcgJHtzYW1wbGVDaXBoZXJDaH0oJHtjSWR4fSkgXHUyMTkyICR7QUxQSEFCRVRbcElkeF19KCR7cElkeH0pYDtcbiAgICB9IGVsc2Uge1xuICAgICAgZm9ybXVsYUVsLmlubmVySFRNTCA9IGBERUNSWVBUOiA8c3Ryb25nPihDIFx1MjIxMiAke2FjdGl2ZVNoaWZ0fSkgbW9kIDI2PC9zdHJvbmc+IFx1MDBCNyAke3NhbXBsZUNpcGhlckNofSgke2NJZHh9KSBcdTIyMTIgJHthY3RpdmVTaGlmdH0gXHUyMjYxIDxzdHJvbmc+JHtBTFBIQUJFVFtwSWR4XX0oJHtwSWR4fSk8L3N0cm9uZz5gO1xuICAgIH1cblxuICAgIC8vIFZpZ2VuXHUwMEU4cmUgbXVsdGktd2hlZWwgc2xvdCBidXR0b25zXG4gICAgY29uc3Qgc2xvdHNFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2aWdlbmVyZS1zbG90cycpITtcbiAgICBpZiAoY2guY2lwaGVyVHlwZSA9PT0gJ3ZpZ2VuZXJlJykge1xuICAgICAgc2xvdHNFbC5jbGFzc0xpc3QuYWRkKCd2aXNpYmxlJyk7XG4gICAgICBzbG90c0VsLmlubmVySFRNTCA9ICcnO1xuICAgICAgdGhpcy53aGVlbFNoaWZ0cy5mb3JFYWNoKChzLCBpZHgpID0+IHtcbiAgICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICAgIGJ0bi5jbGFzc05hbWUgPSBga2V5LXNsb3QtYnRuICR7aWR4ID09PSB0aGlzLmFjdGl2ZVdoZWVsSW5kZXggPyAnYWN0aXZlJyA6ICcnfWA7XG4gICAgICAgIGJ0bi50ZXh0Q29udGVudCA9IGBESUFMICR7aWR4ICsgMX06ICR7QUxQSEFCRVRbc119ICgrJHtzfSlgO1xuICAgICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgICAgdGhpcy5hY3RpdmVXaGVlbEluZGV4ID0gaWR4O1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheVVpKCk7XG4gICAgICAgICAgdGhpcy5zeW5jV2hlZWxVaSgpO1xuICAgICAgICB9KTtcbiAgICAgICAgc2xvdHNFbC5hcHBlbmRDaGlsZChidG4pO1xuICAgICAgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHNsb3RzRWwuY2xhc3NMaXN0LnJlbW92ZSgndmlzaWJsZScpO1xuICAgICAgc2xvdHNFbC5pbm5lckhUTUwgPSAnJztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN5bmNGcmVxdWVuY3lVaSgpOiB2b2lkIHtcbiAgICBjb25zdCBjaCA9IHRoaXMuZnJlcUNoYWxsZW5nZTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZnJlcS10YWcnKSEudGV4dENvbnRlbnQgPSBjaC50YWc7XG4gICAgY29uc3QgZGVjb2RlZCA9IGNhZXNhckRlY3J5cHQoY2guY2lwaGVydGV4dCwgdGhpcy5mcmVxU2hpZnQpO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmcmVxLXBsYWludGV4dCcpIS50ZXh0Q29udGVudCA9IGRlY29kZWQ7XG5cbiAgICAvLyBGaW5kIGN1cnJlbnQgdGFsbGVzdCBsZXR0ZXIgaW4gZGVjb2RlZCB0ZXh0XG4gICAgY29uc3QgZnJlcXMgPSBjb21wdXRlTGV0dGVyRnJlcXVlbmNpZXMoZGVjb2RlZCk7XG4gICAgbGV0IG1heElkeCA9IDA7XG4gICAgZm9yIChsZXQgaSA9IDE7IGkgPCAyNjsgaSsrKSB7XG4gICAgICBpZiAoZnJlcXNbaV0gPiBmcmVxc1ttYXhJZHhdKSBtYXhJZHggPSBpO1xuICAgIH1cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZnJlcS1mb3JtdWxhJykhLmlubmVySFRNTCA9XG4gICAgICBgU0hJRlQgayA9IDxzdHJvbmc+KyR7dGhpcy5mcmVxU2hpZnR9PC9zdHJvbmc+IFx1MDBCNyAoQyBcdTIyMTIgJHt0aGlzLmZyZXFTaGlmdH0pIG1vZCAyNiBcdTAwQjcgVGFsbGVzdCBCYXI6IDxzdHJvbmc+JHtBTFBIQUJFVFttYXhJZHhdfSAoJHtmcmVxc1ttYXhJZHhdLnRvRml4ZWQoMSl9JSk8L3N0cm9uZz5gO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jRGlmZmllVWkoKTogdm9pZCB7XG4gICAgY29uc3QgZCA9IHRoaXMuZGlmZmllO1xuICAgIGNvbnN0IGZvcm11bGFFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkaWZmaWUtZm9ybXVsYScpITtcbiAgICBjb25zdCBwaWNrV3JhcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkaWZmaWUtc3RlcC1waWNrJykhO1xuICAgIGNvbnN0IHZlcmlmeVdyYXAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGlmZmllLXN0ZXAtdmVyaWZ5JykhO1xuICAgIGNvbnN0IGFjdGlvbkJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZGlmZmllLWFjdGlvbicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gICAgaWYgKGQuc3RhZ2UgPT09ICdwaWNrX3NlY3JldCcpIHtcbiAgICAgIHBpY2tXcmFwLnN0eWxlLmRpc3BsYXkgPSAnYmxvY2snO1xuICAgICAgdmVyaWZ5V3JhcC5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgICAgYWN0aW9uQnRuLnN0eWxlLmRpc3BsYXkgPSAnYmxvY2snO1xuICAgICAgYWN0aW9uQnRuLnRleHRDb250ZW50ID0gJ01JWCAmIFNFTkQgUFVCTElDIEtFWSc7XG4gICAgICBjb25zdCBzZWwgPVxuICAgICAgICBkLnNlbGVjdGVkT3B0aW9uSW5kZXggIT09IG51bGwgPyBkLm9wdGlvbnNbZC5zZWxlY3RlZE9wdGlvbkluZGV4XSA6IG51bGw7XG4gICAgICBmb3JtdWxhRWwuaW5uZXJIVE1MID0gc2VsXG4gICAgICAgID8gYFBVQkxJQzogPHN0cm9uZz5wPSR7ZC5wfSwgZz0ke2QuZ308L3N0cm9uZz4gXHUwMEI3IFNlY3JldCA8c3Ryb25nPmE9JHtzZWwuc2VjcmV0fTwvc3Ryb25nPiBcdTIxOTIgQSA9ICR7ZC5nfV4ke3NlbC5zZWNyZXR9IG1vZCAke2QucH0gPSA8c3Ryb25nPiR7bW9kUG93KGQuZywgc2VsLnNlY3JldCwgZC5wKX08L3N0cm9uZz5gXG4gICAgICAgIDogYFBVQkxJQzogPHN0cm9uZz5wPSR7ZC5wfSwgZz0ke2QuZ308L3N0cm9uZz4gXHUwMEI3IFNlbGVjdCB5b3VyIHByaXZhdGUgc2VjcmV0IHBpZ21lbnQgPHN0cm9uZz5hPC9zdHJvbmc+LmA7XG5cbiAgICAgIGNvbnN0IGdyaWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGlmZmllLXBpZ21lbnRzJykhO1xuICAgICAgZ3JpZC5pbm5lckhUTUwgPSAnJztcbiAgICAgIGQub3B0aW9ucy5mb3JFYWNoKChvcHQsIGlkeCkgPT4ge1xuICAgICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgICAgYnRuLmNsYXNzTmFtZSA9IGBwaWdtZW50LWJ0biAke2Quc2VsZWN0ZWRPcHRpb25JbmRleCA9PT0gaWR4ID8gJ3NlbGVjdGVkJyA6ICcnfWA7XG4gICAgICAgIGJ0bi5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJzd2F0Y2gtZG90XCIgc3R5bGU9XCJiYWNrZ3JvdW5kOiR7b3B0LmhleH1cIj48L3NwYW4+PHNwYW4+JHtvcHQubmFtZX0gKGE9JHtvcHQuc2VjcmV0fSk8L3NwYW4+YDtcbiAgICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgICAgIGQuc2VsZWN0ZWRPcHRpb25JbmRleCA9IGlkeDtcbiAgICAgICAgICB0aGlzLnN5bmNEaWZmaWVVaSgpO1xuICAgICAgICB9KTtcbiAgICAgICAgZ3JpZC5hcHBlbmRDaGlsZChidG4pO1xuICAgICAgfSk7XG4gICAgfSBlbHNlIGlmIChkLnN0YWdlID09PSAndmVyaWZ5X3NoYXJlZCcpIHtcbiAgICAgIHBpY2tXcmFwLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgICB2ZXJpZnlXcmFwLnN0eWxlLmRpc3BsYXkgPSAnYmxvY2snO1xuICAgICAgYWN0aW9uQnRuLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgICBmb3JtdWxhRWwuaW5uZXJIVE1MID0gYFBVQkxJQyBDSEFOTkVMOiA8c3Ryb25nPkE9JHtkLnB1YmxpY0F9PC9zdHJvbmc+LCA8c3Ryb25nPkI9JHtkLnB1YmxpY0J9PC9zdHJvbmc+IChwPSR7ZC5wfSkuPGJyLz5NaXggQiB3aXRoIHlvdXIgc2VjcmV0IGE9JHtkLnBsYXllclNlY3JldEF9OiA8c3Ryb25nPnMgPSAke2QucHVibGljQn1eJHtkLnBsYXllclNlY3JldEF9IG1vZCAke2QucH08L3N0cm9uZz5gO1xuICAgICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RpZmZpZS12ZXJpZnktbGFiZWwnKSEudGV4dENvbnRlbnQgPVxuICAgICAgICBgU3RlcCAyIFx1MDBCNyBMb2NrIFNoYXJlZCBTZWNyZXQgcyA9ICR7ZC5wdWJsaWNCfV4ke2QucGxheWVyU2VjcmV0QX0gbW9kICR7ZC5wfWA7XG5cbiAgICAgIGNvbnN0IGNhbmRHcmlkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RpZmZpZS1jYW5kaWRhdGVzJykhO1xuICAgICAgY2FuZEdyaWQuaW5uZXJIVE1MID0gJyc7XG4gICAgICBkLmNhbmRpZGF0ZVNlY3JldHMuZm9yRWFjaCgoY2FuZCkgPT4ge1xuICAgICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgICAgYnRuLmNsYXNzTmFtZSA9ICdjYW5kaWRhdGUtYnRuJztcbiAgICAgICAgYnRuLnRleHRDb250ZW50ID0gYHMgPSAke2NhbmR9YDtcbiAgICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zZWxlY3REaWZmaWVDYW5kaWRhdGUoY2FuZCkpO1xuICAgICAgICBjYW5kR3JpZC5hcHBlbmRDaGlsZChidG4pO1xuICAgICAgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHBpY2tXcmFwLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgICB2ZXJpZnlXcmFwLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gICAgICBhY3Rpb25CdG4uc3R5bGUuZGlzcGxheSA9ICdibG9jayc7XG4gICAgICBhY3Rpb25CdG4udGV4dENvbnRlbnQgPSAnU1RBUlQgTkVXIEtFWSBFWENIQU5HRSc7XG4gICAgICBmb3JtdWxhRWwuaW5uZXJIVE1MID0gYDxzdHJvbmc+U0hBUkVEIFNFQ1JFVCBzID0gJHtkLnNoYXJlZFNlY3JldH0gTE9DS0VEITwvc3Ryb25nPjxici8+Qm90aCBsYWJzIHNoYXJlIHRoZSBzYW1lIG1peGVkIHBhaW50IHdpdGhvdXQgcmV2ZWFsaW5nIGEgb3IgYi4gMlx1MDBENyBTZWN1cmUgRmVlZCBhY3RpdmUhYDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHBvbGxHYW1lcGFkKG5vd1NlYzogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgIW5hdmlnYXRvci5nZXRHYW1lcGFkcykgcmV0dXJuO1xuICAgIGNvbnN0IHBhZHMgPSBuYXZpZ2F0b3IuZ2V0R2FtZXBhZHMoKTtcbiAgICBjb25zdCBncCA9IHBhZHM/LlswXTtcbiAgICBpZiAoIWdwKSByZXR1cm47XG4gICAgaWYgKG5vd1NlYyAtIHRoaXMubGFzdEdhbWVwYWRBY3Rpb25UaW1lIDwgMC4xNikgcmV0dXJuO1xuXG4gICAgY29uc3QgYXhpc1ggPSBncC5heGVzWzBdID8/IDA7XG4gICAgY29uc3QgZHBhZExlZnQgPSBncC5idXR0b25zWzE0XT8ucHJlc3NlZDtcbiAgICBjb25zdCBkcGFkUmlnaHQgPSBncC5idXR0b25zWzE1XT8ucHJlc3NlZDtcbiAgICBjb25zdCBidG5BID0gZ3AuYnV0dG9uc1swXT8ucHJlc3NlZDtcbiAgICBjb25zdCBidG5ZID0gZ3AuYnV0dG9uc1szXT8ucHJlc3NlZDtcblxuICAgIGlmIChkcGFkUmlnaHQgfHwgYXhpc1ggPiAwLjU1KSB7XG4gICAgICB0aGlzLmxhc3RHYW1lcGFkQWN0aW9uVGltZSA9IG5vd1NlYztcbiAgICAgIHRoaXMuc3RlcEN1cnJlbnRTaGlmdCgxKTtcbiAgICB9IGVsc2UgaWYgKGRwYWRMZWZ0IHx8IGF4aXNYIDwgLTAuNTUpIHtcbiAgICAgIHRoaXMubGFzdEdhbWVwYWRBY3Rpb25UaW1lID0gbm93U2VjO1xuICAgICAgdGhpcy5zdGVwQ3VycmVudFNoaWZ0KC0xKTtcbiAgICB9IGVsc2UgaWYgKGJ0bkEpIHtcbiAgICAgIHRoaXMubGFzdEdhbWVwYWRBY3Rpb25UaW1lID0gbm93U2VjO1xuICAgICAgaWYgKHRoaXMuc3RhdGlvbiA9PT0gJ3doZWVsJykgdGhpcy5zdWJtaXRXaGVlbCgpO1xuICAgICAgZWxzZSBpZiAodGhpcy5zdGF0aW9uID09PSAnZnJlcXVlbmN5JykgdGhpcy5zdWJtaXRGcmVxdWVuY3koKTtcbiAgICAgIGVsc2UgdGhpcy5oYW5kbGVEaWZmaWVQcmltYXJ5QWN0aW9uKCk7XG4gICAgfSBlbHNlIGlmIChidG5ZKSB7XG4gICAgICB0aGlzLmxhc3RHYW1lcGFkQWN0aW9uVGltZSA9IG5vd1NlYztcbiAgICAgIHRoaXMuc2h1ZmZsZUN1cnJlbnRQdXp6bGUoKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc3RlcFNpbShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZER0ID0gTWF0aC5taW4oMC4xLCBNYXRoLm1heCgwLCBkdCkpO1xuICAgIHRoaXMudGltZSArPSBjbGFtcGVkRHQ7XG4gICAgdGhpcy5yZW5kZXJlci51cGRhdGVWZngoY2xhbXBlZER0KTtcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgLy8gR2VudGxlIGFtYmllbnQgd2hlZWwgcm90YXRpb24gb24gdGhlIGxpdmUgdGl0bGUgd29ya2JlbmNoXG4gICAgICB0aGlzLndoZWVsRGlzcGxheUFuZ2xlICs9IGNsYW1wZWREdCAqIDAuMTQ7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgdGhpcy5wYXVzZWQpIHJldHVybjtcblxuICAgIC8vIFNtb290aCBzcHJpbmcgaW50ZXJwb2xhdGlvbiBmb3IgU3RhdGlvbiAxIGJyYXNzIHdoZWVsIGFuZ2xlXG4gICAgY29uc3QgdGFyZ2V0U2hpZnQgPSB0aGlzLndoZWVsU2hpZnRzW3RoaXMuYWN0aXZlV2hlZWxJbmRleF0gPz8gMDtcbiAgICBjb25zdCB0YXJnZXRSYWQgPSAoLXRhcmdldFNoaWZ0ICogTWF0aC5QSSAqIDIpIC8gMjY7XG4gICAgbGV0IGRpZmYgPSB0YXJnZXRSYWQgLSB0aGlzLndoZWVsRGlzcGxheUFuZ2xlO1xuICAgIHdoaWxlIChkaWZmID4gTWF0aC5QSSkgZGlmZiAtPSBNYXRoLlBJICogMjtcbiAgICB3aGlsZSAoZGlmZiA8IC1NYXRoLlBJKSBkaWZmICs9IE1hdGguUEkgKiAyO1xuICAgIHRoaXMud2hlZWxEaXNwbGF5QW5nbGUgKz0gZGlmZiAqIE1hdGgubWluKDEsIGNsYW1wZWREdCAqIDE0KTtcblxuICAgIC8vIFNtb290aCBzaGlmdCBpbnRlcnBvbGF0aW9uIGZvciBTdGF0aW9uIDIgd2hlZWxcbiAgICBsZXQgZkRpZmYgPSB0aGlzLmZyZXFTaGlmdCAtIHRoaXMuZnJlcURpc3BsYXlTaGlmdDtcbiAgICBpZiAoZkRpZmYgPiAxMykgZkRpZmYgLT0gMjY7XG4gICAgaWYgKGZEaWZmIDwgLTEzKSBmRGlmZiArPSAyNjtcbiAgICB0aGlzLmZyZXFEaXNwbGF5U2hpZnQgKz0gZkRpZmYgKiBNYXRoLm1pbigxLCBjbGFtcGVkRHQgKiAxNCk7XG5cbiAgICAvLyBBbmltYXRlIERpZmZpZS1IZWxsbWFuIGxpcXVpZCBjb25kdWl0c1xuICAgIGlmICh0aGlzLmRpZmZpZS5zdGFnZSA9PT0gJ3ZlcmlmeV9zaGFyZWQnICYmIHRoaXMuZGlmZmllLmZsb3dQcm9ncmVzcyA8IDEpIHtcbiAgICAgIHRoaXMuZGlmZmllLmZsb3dQcm9ncmVzcyA9IE1hdGgubWluKDEsIHRoaXMuZGlmZmllLmZsb3dQcm9ncmVzcyArIGNsYW1wZWREdCAqIDAuODUpO1xuICAgIH1cblxuICAgIC8vIEdyYWR1YWwgRWF2ZXNkcm9wcGVyIEhlYXQgcmlzZSB3aGlsZSBjaGFubmVsIGlzIG9wZW5cbiAgICBjb25zdCBoZWF0UmF0ZSA9IDEuMDUgKyBNYXRoLm1pbigxLjYsIHRoaXMuc3RyZWFrICogMC4xNCk7XG4gICAgdGhpcy5oZWF0ID0gTWF0aC5taW4oMTAwLCB0aGlzLmhlYXQgKyBoZWF0UmF0ZSAqIGNsYW1wZWREdCk7XG4gICAgdGhpcy5zeW5jSHVkTWV0cmljcygpO1xuICAgIGlmICh0aGlzLmhlYXQgPj0gMTAwKSB7XG4gICAgICB0aGlzLnRyaWdnZXJHYW1lT3ZlcigpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyRnJhbWUoKTogdm9pZCB7XG4gICAgY29uc3QgYWN0aXZlU2hpZnQgPSB0aGlzLndoZWVsU2hpZnRzW3RoaXMuYWN0aXZlV2hlZWxJbmRleF0gPz8gMDtcbiAgICBjb25zdCBmcmVxRGVjb2RlZCA9IGNhZXNhckRlY3J5cHQodGhpcy5mcmVxQ2hhbGxlbmdlLmNpcGhlcnRleHQsIHRoaXMuZnJlcVNoaWZ0KTtcbiAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcih7XG4gICAgICBzdGF0aW9uOiB0aGlzLnN0YXRpb24sXG4gICAgICB0aW1lOiB0aGlzLnRpbWUsXG4gICAgICBoZWF0OiB0aGlzLmhlYXQsXG4gICAgICBzZWN1cmVGZWVkUmVtYWluaW5nOiB0aGlzLnNlY3VyZUZlZWRSZW1haW5pbmcsXG4gICAgICB0YXJnZXRTaGlmdDogYWN0aXZlU2hpZnQsXG4gICAgICBkaXNwbGF5QW5nbGVSYWQ6IHRoaXMud2hlZWxEaXNwbGF5QW5nbGUsXG4gICAgICBjaXBoZXJUeXBlOiB0aGlzLndoZWVsQ2hhbGxlbmdlLmNpcGhlclR5cGUsXG4gICAgICBrZXlMZW5ndGg6IHRoaXMud2hlZWxDaGFsbGVuZ2Uua2V5U2hpZnRzLmxlbmd0aCxcbiAgICAgIGFjdGl2ZVdoZWVsSW5kZXg6IHRoaXMuYWN0aXZlV2hlZWxJbmRleCxcbiAgICAgIHNhbXBsZVBsYWluSWR4OiAwLFxuICAgICAgZnJlcVNoaWZ0OiB0aGlzLmZyZXFTaGlmdCxcbiAgICAgIGZyZXFEaXNwbGF5U2hpZnQ6IHRoaXMuZnJlcURpc3BsYXlTaGlmdCxcbiAgICAgIGZyZXFEZWNyeXB0ZWRUZXh0OiBmcmVxRGVjb2RlZCxcbiAgICAgIGRpZmZpZTogdGhpcy5kaWZmaWUsXG4gICAgICBpc1RpdGxlOiB0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJyxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgbG9vcCA9ICh0czogbnVtYmVyKTogdm9pZCA9PiB7XG4gICAgY29uc3QgZHQgPSAodHMgLSB0aGlzLmxhc3RGcmFtZVRzKSAvIDEwMDA7XG4gICAgdGhpcy5sYXN0RnJhbWVUcyA9IHRzO1xuICAgIHRoaXMucG9sbEdhbWVwYWQodGhpcy50aW1lKTtcbiAgICB0aGlzLnN0ZXBTaW0oZHQpO1xuICAgIHRoaXMucmVuZGVyRnJhbWUoKTtcbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRoaXMubG9vcCk7XG4gIH07XG5cbiAgcHJpdmF0ZSBnZXRTbmFwc2hvdCgpOiBHYW1lU3RhdGVTbmFwc2hvdCB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBzdGF0aW9uOiB0aGlzLnN0YXRpb24sXG4gICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICAgIGhpZ2hTY29yZTogdGhpcy5oaWdoU2NvcmUsXG4gICAgICBzdHJlYWs6IHRoaXMuc3RyZWFrLFxuICAgICAgYmVzdFN0cmVhazogdGhpcy5iZXN0U3RyZWFrLFxuICAgICAgaGVhdDogTWF0aC5yb3VuZCh0aGlzLmhlYXQgKiAxMCkgLyAxMCxcbiAgICAgIGNyYWNrZWRDb3VudDogdGhpcy5jcmFja2VkQ291bnQsXG4gICAgICBleGNoYW5nZXNDb3VudDogdGhpcy5leGNoYW5nZXNDb3VudCxcbiAgICAgIHNlY3VyZUZlZWRSZW1haW5pbmc6IHRoaXMuc2VjdXJlRmVlZFJlbWFpbmluZyxcbiAgICAgIHdoZWVsU2hpZnRzOiBbLi4udGhpcy53aGVlbFNoaWZ0c10sXG4gICAgICBhY3RpdmVXaGVlbEluZGV4OiB0aGlzLmFjdGl2ZVdoZWVsSW5kZXgsXG4gICAgICBmcmVxU2hpZnQ6IHRoaXMuZnJlcVNoaWZ0LFxuICAgICAgZGlmZmllU3RhZ2U6IHRoaXMuZGlmZmllLnN0YWdlLFxuICAgICAgbGl2ZXM6IHRoaXMuc2NyZWVuID09PSAnZ2FtZW92ZXInID8gMCA6IDEsXG4gICAgICBwbGF5ZXI6IHtcbiAgICAgICAgc3RhdGlvbjogdGhpcy5zdGF0aW9uLFxuICAgICAgICBzdHJlYWs6IHRoaXMuc3RyZWFrLFxuICAgICAgICBoZWF0OiBNYXRoLnJvdW5kKHRoaXMuaGVhdCAqIDEwKSAvIDEwLFxuICAgICAgfSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlcldpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBzZWxmID0gdGhpcztcbiAgICB3aW5kb3cuZ2FtZSA9IHtcbiAgICAgIGdldCBzdGF0ZSgpOiBHYW1lU3RhdGVTbmFwc2hvdCB7XG4gICAgICAgIHJldHVybiBzZWxmLmdldFNuYXBzaG90KCk7XG4gICAgICB9LFxuICAgICAgc2ltKHNlY29uZHM6IG51bWJlcik6IHZvaWQge1xuICAgICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGguY2VpbChzZWNvbmRzIC8gKDEgLyA2MCkpKTtcbiAgICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHNlbGYuc3RlcFNpbShkdCk7XG4gICAgICAgIH1cbiAgICAgICAgc2VsZi5yZW5kZXJGcmFtZSgpO1xuICAgICAgfSxcbiAgICAgIHBhdXNlKCk6IHZvaWQge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCk6IHZvaWQge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIHNldFN0YXRpb24oc3Q6IFN0YXRpb25Nb2RlKTogdm9pZCB7XG4gICAgICAgIHNlbGYuc2V0U3RhdGlvbihzdCk7XG4gICAgICAgIHNlbGYucmVuZGVyRnJhbWUoKTtcbiAgICAgIH0sXG4gICAgICBzdGFydEdhbWUoKTogdm9pZCB7XG4gICAgICAgIHNlbGYuc3RhcnRHYW1lKCk7XG4gICAgICAgIHNlbGYucmVuZGVyRnJhbWUoKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBib290c3RyYXAoKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkb2N1bWVudC5mb250cz8ucmVhZHkpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgZG9jdW1lbnQuZm9udHMucmVhZHk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBpZ25vcmVcbiAgICB9XG4gIH1cbiAgbmV3IENpcGhlcldoZWVsVmF1bHRHYW1lKCk7XG59XG5cbmJvb3RzdHJhcCgpO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7QUE0REEsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQsV0FBUyxnQkFBOEM7QUFDckQsV0FBUSxXQUErQztBQUFBLEVBQ3pEO0FBRUEsV0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixRQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxhQUFPLFFBQVEsT0FBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxJQUMzRDtBQUNBLFdBQU8sSUFBSSxRQUFXLENBQUMsU0FBUyxXQUFXO0FBQ3pDLFVBQUksVUFBVTtBQUNkLFlBQU0sUUFBUSxXQUFXLE1BQU07QUFDN0IsWUFBSSxRQUFTO0FBQ2Isa0JBQVU7QUFDVix5QkFBaUIsSUFBSSxPQUFPO0FBQzVCLGdCQUFRO0FBQUEsVUFDTjtBQUFBLFFBQ0Y7QUFDQSxlQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLE1BQzVDLEdBQUcsdUJBQXVCO0FBRTFCLGNBQVEsUUFBUSxFQUNiLEtBQUssRUFBRSxFQUNQO0FBQUEsUUFDQyxDQUFDLFVBQVU7QUFDVCx1QkFBYSxLQUFLO0FBQ2xCLGNBQUksQ0FBQyxTQUFTO0FBQ1osc0JBQVU7QUFDVixvQkFBUSxLQUFLO0FBQUEsVUFDZjtBQUFBLFFBQ0Y7QUFBQSxRQUNBLENBQUMsUUFBUTtBQUNQLHVCQUFhLEtBQUs7QUFDbEIsY0FBSSxDQUFDLFNBQVM7QUFDWixzQkFBVTtBQUNWLG1CQUFPLEdBQUc7QUFBQSxVQUNaO0FBQUEsUUFDRjtBQUFBLE1BQ0Y7QUFBQSxJQUNKLENBQUM7QUFBQSxFQUNIO0FBRUEsV0FBUyxpQkFBb0IsS0FBYSxjQUFvQjtBQUM1RCxRQUFJO0FBQ0YsWUFBTSxNQUFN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QUFBLElBRVEsY0FBaUM7QUFDdkMsYUFBTztBQUFBLFFBQ0wsUUFBUSxLQUFLO0FBQUEsUUFDYixTQUFTLEtBQUs7QUFBQSxRQUNkLE9BQU8sS0FBSztBQUFBLFFBQ1osV0FBVyxLQUFLO0FBQUEsUUFDaEIsUUFBUSxLQUFLO0FBQUEsUUFDYixZQUFZLEtBQUs7QUFBQSxRQUNqQixNQUFNLEtBQUssTUFBTSxLQUFLLE9BQU8sRUFBRSxJQUFJO0FBQUEsUUFDbkMsY0FBYyxLQUFLO0FBQUEsUUFDbkIsZ0JBQWdCLEtBQUs7QUFBQSxRQUNyQixxQkFBcUIsS0FBSztBQUFBLFFBQzFCLGFBQWEsQ0FBQyxHQUFHLEtBQUssV0FBVztBQUFBLFFBQ2pDLGtCQUFrQixLQUFLO0FBQUEsUUFDdkIsV0FBVyxLQUFLO0FBQUEsUUFDaEIsYUFBYSxLQUFLLE9BQU87QUFBQSxRQUN6QixPQUFPLEtBQUssV0FBVyxhQUFhLElBQUk7QUFBQSxRQUN4QyxRQUFRO0FBQUEsVUFDTixTQUFTLEtBQUs7QUFBQSxVQUNkLFFBQVEsS0FBSztBQUFBLFVBQ2IsTUFBTSxLQUFLLE1BQU0sS0FBSyxPQUFPLEVBQUUsSUFBSTtBQUFBLFFBQ3JDO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFBQSxJQUVRLHVCQUE2QjtBQUNuQyxZQUFNLE9BQU87QUFDYixhQUFPLE9BQU87QUFBQSxRQUNaLElBQUksUUFBMkI7QUFDN0IsaUJBQU8sS0FBSyxZQUFZO0FBQUEsUUFDMUI7QUFBQSxRQUNBLElBQUksU0FBdUI7QUFDekIsZ0JBQU0sUUFBUSxLQUFLLElBQUksR0FBRyxLQUFLLEtBQUssV0FBVyxJQUFJLEdBQUcsQ0FBQztBQUN2RCxnQkFBTSxLQUFLLFVBQVU7QUFDckIsbUJBQVMsSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLO0FBQzlCLGlCQUFLLFFBQVEsRUFBRTtBQUFBLFVBQ2pCO0FBQ0EsZUFBSyxZQUFZO0FBQUEsUUFDbkI7QUFBQSxRQUNBLFFBQWM7QUFDWixlQUFLLFNBQVM7QUFBQSxRQUNoQjtBQUFBLFFBQ0EsU0FBZTtBQUNiLGVBQUssU0FBUztBQUFBLFFBQ2hCO0FBQUEsUUFDQSxXQUFXLElBQXVCO0FBQ2hDLGVBQUssV0FBVyxFQUFFO0FBQ2xCLGVBQUssWUFBWTtBQUFBLFFBQ25CO0FBQUEsUUFDQSxZQUFrQjtBQUNoQixlQUFLLFVBQVU7QUFDZixlQUFLLFlBQVk7QUFBQSxRQUNuQjtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUVBLGlCQUFlLFlBQTJCO0FBQ3hDLFFBQUksU0FBUyxPQUFPLE9BQU87QUFDekIsVUFBSTtBQUNGLGNBQU0sU0FBUyxNQUFNO0FBQUEsTUFDdkIsUUFBUTtBQUFBLE1BRVI7QUFBQSxJQUNGO0FBQ0EsUUFBSSxxQkFBcUI7QUFBQSxFQUMzQjtBQUVBLFlBQVU7IiwKICAibmFtZXMiOiBbImNhbmRpZGF0ZXMiLCAicGljayIsICJjaXBoZXJ0ZXh0IiwgInB4IiwgInB5Il0KfQo=
