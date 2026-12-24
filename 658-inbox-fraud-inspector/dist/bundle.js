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
  var SFX_TRACKS = {
    bgm: "assets/audio/cyber_bgm.mp3",
    scan: "assets/audio/scan_blip.wav",
    quarantine: "assets/audio/quarantine_stamp.wav",
    approve: "assets/audio/approve_chime.wav",
    urgent: "assets/audio/urgent_alert.wav",
    trustDrop: "assets/audio/trust_drop.wav",
    click: "assets/audio/ui_click.wav"
  };
  var SoundController = class {
    manager;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.manager = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.55,
        muteStorageKey: "inbox_fraud_inspector_muted",
        defaultSfxMinGapMs: 45
      });
    }
    async preload() {
      if (this.loaded) return;
      this.loaded = true;
      await this.manager.load(SFX_TRACKS);
    }
    unlockAndStartBgm() {
      this.manager.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.manager.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
      }
    }
    playScan() {
      this.manager.playSfx("scan", { volume: 0.5, jitter: 0.06, minGapMs: 80 });
    }
    playQuarantine() {
      this.manager.playSfx("quarantine", { volume: 0.65, jitter: 0.03 });
    }
    playApprove() {
      this.manager.playSfx("approve", { volume: 0.6, jitter: 0.02 });
    }
    playUrgent() {
      this.manager.playSfx("urgent", { volume: 0.48, minGapMs: 350 });
    }
    playTrustDrop() {
      this.manager.playSfx("trustDrop", { volume: 0.62 });
    }
    playClick() {
      this.manager.playSfx("click", { volume: 0.42, jitter: 0.04 });
    }
    toggleMute() {
      return this.manager.toggleMute();
    }
    isMuted() {
      return this.manager.isMuted();
    }
  };

  // src/cases.ts
  var MESSAGE_CASES = [
    // ===================== TIER 1: MORNING TRIAGE =====================
    {
      id: "bank-scam-vaultbanlc",
      tier: 1,
      category: "bank",
      channelLabel: "BANK ALERT",
      isScam: true,
      senderName: "VaultBank Security Desk",
      senderDisplay: "alerts@secure-vaultbanlc.com",
      subject: "URGENT: Account Locked \u2014 Verify Within 10 Minutes",
      timestamp: "09:04 AM",
      body: "Unusual sign-in detected from an unrecognized device. To prevent permanent suspension of your checking balance, confirm your card PIN and login credentials immediately.",
      actionLabel: "Unlock Account Now",
      actionUrlDisplay: "https://secure-vaultbanlc.com/verify-pin",
      finePrint: "Failure to verify within 10 minutes will freeze all outgoing transfers and incur a $75 compliance reactivation fee.",
      explanation: 'Spoofed domain "vaultbanlc.com" uses "lc" to mimic "k", and legitimate banks never ask for your PIN via email.',
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "danger",
          badge: "SPOOFED DOMAIN",
          headline: "Lookalike typo-squatted sender domain",
          detail: 'Official domain is vaultbank.com. Letters "lc" imitate "k". SPF/DKIM failed.',
          urlSegments: [
            { text: "alerts@secure-vaultban" },
            { text: "lc", spoof: true },
            { text: ".com" }
          ],
          domainMeta: "Registered 3 days ago \u2022 DKIM: FAIL"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "danger",
          badge: "CREDENTIAL PHISH",
          headline: "Redirects to credential harvesting form",
          detail: "Destination requests debit PIN and password on an unverified offshore host.",
          urlSegments: [
            { text: "https://secure-vaultban" },
            { text: "lc", spoof: true },
            { text: ".com/verify-pin" }
          ],
          domainMeta: "Mismatch vs. VaultBank Official Registry"
        },
        fineprint: {
          id: "fineprint",
          label: "URGENCY CLAUSE",
          verdict: "warning",
          badge: "ARTIFICIAL URGENCY",
          headline: "Coercive 10-minute deadline & fake fee",
          detail: "Scammers manufacture panic and fake reactivation fines to bypass careful checking."
        }
      }
    },
    {
      id: "crypto-scam-novacoin",
      tier: 1,
      category: "crypto",
      channelLabel: "CRYPTO",
      isScam: true,
      senderName: "NovaCoin Founders Event",
      senderDisplay: "airdrop@n0vacoin-bonus.xyz",
      subject: "2X Community Giveaway! Send 0.2 NVC, Get 0.4 Back",
      timestamp: "09:11 AM",
      body: "To celebrate our 5-million wallet milestone, the NovaCoin Foundation is doubling every deposit sent to our verification pool for the next 30 minutes!",
      actionLabel: "Claim 2X Giveaway",
      actionUrlDisplay: "https://n0vacoin-bonus.xyz/double-pool",
      finePrint: "Deposits are processed via smart-contract relay. Transactions are final and non-refundable once broadcast.",
      explanation: 'Classic "send crypto to get double back" giveaway scam on a zero-substituted domain (n0vacoin-bonus.xyz).',
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "danger",
          badge: "SPOOFED DOMAIN",
          headline: 'Digit "0" replaces letter "o" in brand name',
          detail: 'Official NovaCoin uses novacoin.org, never ".xyz" promotional domains.',
          urlSegments: [
            { text: "airdrop@n" },
            { text: "0", spoof: true },
            { text: "vacoin-bonus" },
            { text: ".xyz", spoof: true }
          ],
          domainMeta: "Registered 19 hours ago \u2022 High Risk TLD"
        },
        link: {
          id: "link",
          label: "PAYMENT REQUEST",
          verdict: "danger",
          badge: "WALLET DRAINER",
          headline: "Requests irreversible upfront crypto transfer",
          detail: 'No legitimate giveaway requires sending cryptocurrency first to "verify" a wallet.',
          urlSegments: [
            { text: "https://n" },
            { text: "0", spoof: true },
            { text: "vacoin-bonus.xyz/double-pool" }
          ],
          domainMeta: "Flagged by Civic Fraud Blacklist"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "danger",
          badge: "IRREVERSIBLE LOSS",
          headline: "Non-refundable transfer waiver",
          detail: "Once sent on-chain, stolen funds cannot be reversed or recovered."
        }
      }
    },
    {
      id: "billing-legit-northstar",
      tier: 1,
      category: "billing",
      channelLabel: "BILLING",
      isScam: false,
      senderName: "NorthStar Grid Electric",
      senderDisplay: "billing@northstar-grid.com",
      subject: "Your Monthly Electric Statement (#NS-48219) Is Ready",
      timestamp: "09:18 AM",
      body: "Your October electricity statement ($84.20) is available in your account portal. Auto-pay is scheduled for November 12. No action is required unless you wish to change payment settings.",
      actionLabel: "View Statement PDF",
      actionUrlDisplay: "https://portal.northstar-grid.com/statements",
      finePrint: "Questions? Call the number on the back of your meter card or visit northstar-grid.com directly. We never ask for passwords by email.",
      explanation: "Verified official utility billing notice with matching domain, DKIM pass, and no coercive urgency.",
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "safe",
          badge: "VERIFIED DOMAIN",
          headline: "Authenticated NorthStar Grid utility domain",
          detail: "SPF, DKIM, and DMARC all pass. Domain registered since 2011.",
          urlSegments: [{ text: "billing@northstar-grid.com" }],
          domainMeta: "Verified Civic Utility \u2022 DKIM: PASS"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "safe",
          badge: "OFFICIAL PORTAL",
          headline: "Matches verified HTTPS utility portal",
          detail: "Clean subdomain on northstar-grid.com with valid EV TLS certificate.",
          urlSegments: [{ text: "https://portal.northstar-grid.com/statements" }],
          domainMeta: "TLS Valid \u2022 Exact Domain Match"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "safe",
          badge: "STANDARD NOTICE",
          headline: "Transparent auto-pay date, no hidden fees",
          detail: "Encourages independent verification and sets no artificial countdown."
        }
      }
    },
    {
      id: "sms-scam-quickparcel",
      tier: 1,
      category: "sms",
      channelLabel: "SMS TEXT",
      isScam: true,
      senderName: "QuickParcel Delivery",
      senderDisplay: "+1 (555) 019-8842 [Unverified SMS]",
      subject: "Package Held: $1.99 Customs Fee Required Today",
      timestamp: "09:24 AM",
      body: "QuickParcel: Your parcel #QP992 cannot be delivered due to an incomplete street code. Pay $1.99 redelivery fee within 2 hours or package returns to sender.",
      actionLabel: "Pay $1.99 Fee",
      actionUrlDisplay: "http://quickparce1-fees.net/pay",
      finePrint: "By entering card details you agree to a $49.95/mo VIP Parcel Club membership billed automatically after 24 hours.",
      explanation: 'Smishing scam! Uses "1" instead of "l" in quickparce1-fees.net and hides a $49.95/mo recurring card trap.',
      hotspots: {
        sender: {
          id: "sender",
          label: "SMS ORIGIN",
          verdict: "danger",
          badge: "UNVERIFIED NUMBER",
          headline: "Random consumer phone number, not official short code",
          detail: "QuickParcel sends alerts only from verified short code 78425.",
          domainMeta: "Bulk VoIP Burner Number"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "danger",
          badge: "SPOOFED DOMAIN",
          headline: 'Insecure HTTP link with digit "1" for "l"',
          detail: "Official domain is quickparcel.com. This link steals credit card info.",
          urlSegments: [
            { text: "http://", spoof: true },
            { text: "quickparce" },
            { text: "1-fees.net", spoof: true },
            { text: "/pay" }
          ],
          domainMeta: "No HTTPS \u2022 Registered 12 hours ago"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "danger",
          badge: "HIDDEN SUBSCRIPTION",
          headline: "Buried $49.95/month recurring charge!",
          detail: 'The tiny "$1.99 fee" secretly enrolls your card into an expensive monthly trap.'
        }
      }
    },
    {
      id: "bnpl-scam-splitcart",
      tier: 1,
      category: "bnpl",
      channelLabel: "BNPL / SUB",
      isScam: true,
      senderName: "SplitCart Instant Promo",
      senderDisplay: "offers@splitcart-promo-deals.co",
      subject: "0% Interest Forever! Split Your $400 Sneakers Today",
      timestamp: "09:33 AM",
      body: "Approved instantly with zero credit check! Pay just $25 today and enjoy effortless monthly payments with our advertised 0% introductory headline rate.",
      actionLabel: "Accept Instant Plan",
      actionUrlDisplay: "https://splitcart-promo-deals.co/sign",
      finePrint: "*0% applies only for 14 days. Unpaid balance triggers 39.9% retroactive APR from day 1 plus a $19.95 monthly account servicing fee.",
      explanation: 'Predatory BNPL trap! Headline claims "0% Forever" while fine print hides 39.9% retroactive APR and $19.95/mo fees.',
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "warning",
          badge: "THIRD-PARTY BROKER",
          headline: "Not sent from official splitcart.com",
          detail: "Uses an aggressive lead-broker domain rather than an accredited lender.",
          urlSegments: [
            { text: "offers@splitcart" },
            { text: "-promo-deals.co", spoof: true }
          ],
          domainMeta: "Unaccredited Marketing Relay"
        },
        link: {
          id: "link",
          label: "PAYMENT TERMS",
          verdict: "warning",
          badge: "DECEPTIVE OFFER",
          headline: "One-click binding loan agreement",
          detail: "Bypasses standard Truth-in-Lending disclosure summary.",
          urlSegments: [
            { text: "https://splitcart" },
            { text: "-promo-deals.co", spoof: true },
            { text: "/sign" }
          ],
          domainMeta: "Missing Lender License ID"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "danger",
          badge: "PREDATORY APR TRAP",
          headline: "39.9% retroactive interest + $19.95/mo fee",
          detail: 'Contradicts the "0% Forever" headline with deferred interest penalties.'
        }
      }
    },
    {
      id: "billing-legit-metrowater",
      tier: 1,
      category: "billing",
      channelLabel: "BILLING",
      isScam: false,
      senderName: "MetroWater Civic Utilities",
      senderDisplay: "notices@metrowater.gov",
      subject: "Quarterly Water Usage Summary & Conservation Tip",
      timestamp: "09:42 AM",
      body: "Your quarterly water usage dropped 8% compared to last summer. Current balance of $41.50 is due in 21 days via your standard municipal portal.",
      actionLabel: "Open Civic Portal",
      actionUrlDisplay: "https://billing.metrowater.gov/summary",
      finePrint: "Official municipal communication. Late fee of $3 applies only after the 21-day grace period; no third-party collection links.",
      explanation: "Legitimate municipal utility notice from a verified .gov domain with clear, fair payment terms.",
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "safe",
          badge: "VERIFIED .GOV",
          headline: "Authenticated municipal .gov domain",
          detail: "Strict government registry verification + DMARC enforce policy.",
          urlSegments: [{ text: "notices@metrowater.gov" }],
          domainMeta: "Verified Government Entity \u2022 DKIM: PASS"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "safe",
          badge: "VERIFIED PORTAL",
          headline: "Direct official municipal billing URL",
          detail: "Matches metrowater.gov with valid HTTPS certificate.",
          urlSegments: [{ text: "https://billing.metrowater.gov/summary" }],
          domainMeta: "TLS Valid \u2022 Exact Domain Match"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "safe",
          badge: "FAIR DISCLOSURE",
          headline: "Standard 21-day grace period",
          detail: "Transparent municipal terms with no hidden subscriptions or urgency."
        }
      }
    },
    // ===================== TIER 2: MIDDAY SURGE =====================
    {
      id: "bank-scam-subdomain",
      tier: 2,
      category: "bank",
      channelLabel: "BANK ALERT",
      isScam: true,
      senderName: "SwiftPay Resolution Center",
      senderDisplay: "support@swiftpay.io.verify-case.cc",
      subject: "Pending $640.00 Wire Transfer \u2014 Cancel If Not You",
      timestamp: "10:15 AM",
      body: 'A transfer of $640.00 to "Apex Digital Goods" was initiated from your SwiftPay Wallet. If you did not authorize this transfer, click below immediately to block it.',
      actionLabel: "Cancel $640 Transfer",
      actionUrlDisplay: "https://swiftpay.io.verify-case.cc/cancel",
      finePrint: "Note: You must confirm your 6-digit SMS security code on the cancellation portal to halt disbursement.",
      explanation: 'Deceptive subdomain trick! The true domain is "verify-case.cc", not "swiftpay.io", and it harvests 2FA codes.',
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "danger",
          badge: "SUBDOMAIN SPOOF",
          headline: 'True root domain is "verify-case.cc"',
          detail: 'Attackers put "swiftpay.io" as a subdomain prefix to fool quick glances.',
          urlSegments: [
            { text: "support@swiftpay.io." },
            { text: "verify-case.cc", spoof: true }
          ],
          domainMeta: "True Host: verify-case.cc \u2022 DKIM: FAIL"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "danger",
          badge: "PHISHING PORTAL",
          headline: "Routes to verify-case.cc, not SwiftPay",
          detail: "Reads like swiftpay.io on the left, but the actual domain ends in .cc.",
          urlSegments: [
            { text: "https://swiftpay.io." },
            { text: "verify-case.cc", spoof: true },
            { text: "/cancel" }
          ],
          domainMeta: "Registered 2 days ago \u2022 Offshore Host"
        },
        fineprint: {
          id: "fineprint",
          label: "SECURITY CLAUSE",
          verdict: "danger",
          badge: "2FA CODE THEFT",
          headline: "Asks for your 6-digit SMS security code",
          detail: "Entering a 2FA code on a fake cancel page lets scammers hijack your account."
        }
      }
    },
    {
      id: "bank-legit-meridian",
      tier: 2,
      category: "bank",
      channelLabel: "BANK ALERT",
      isScam: false,
      senderName: "Meridian Credit Union",
      senderDisplay: "security@meridiancu.org",
      subject: "Security Alert: New Device Signed Into Your App",
      timestamp: "10:28 AM",
      body: "A new browser signed into your Meridian Credit Union profile at 10:26 AM. If this was you, ignore this message. If not, open the Meridian app directly or call the number on your card.",
      actionLabel: "View Security Guide",
      actionUrlDisplay: "https://meridiancu.org/security-help",
      finePrint: "Meridian Credit Union will never ask for your password, PIN, or one-time verification code by email, phone, or text.",
      explanation: "Legitimate security alert! Verified meridiancu.org domain, informational link only, and advises using the official app.",
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "safe",
          badge: "VERIFIED BANK",
          headline: "Official Meridian Credit Union domain",
          detail: "SPF, DKIM, and DMARC pass. Verified banking institution since 2004.",
          urlSegments: [{ text: "security@meridiancu.org" }],
          domainMeta: "NCUA Insured Registry \u2022 DKIM: PASS"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "safe",
          badge: "READ-ONLY GUIDE",
          headline: "Official informational page \u2014 no login trap",
          detail: "Points directly to meridiancu.org/security-help without asking for credentials.",
          urlSegments: [{ text: "https://meridiancu.org/security-help" }],
          domainMeta: "TLS Valid \u2022 Exact Domain Match"
        },
        fineprint: {
          id: "fineprint",
          label: "SECURITY NOTE",
          verdict: "safe",
          badge: "SAFE PRACTICE",
          headline: "Explicitly refuses PINs and 2FA codes",
          detail: "Directs user to open the official app or call the card-back phone number."
        }
      }
    },
    {
      id: "bnpl-scam-fitpulse",
      tier: 2,
      category: "bnpl",
      channelLabel: "BNPL / SUB",
      isScam: true,
      senderName: "FitPulse Club Trial",
      senderDisplay: "welcome@fitpulseclub.com",
      subject: "FREE 7-Day Fitness Pass \u2014 Just $1 Processing!",
      timestamp: "10:41 AM",
      body: "Unlock unlimited streaming workouts for a full week for only $1! No commitment needed \u2014 tap below to activate your complimentary fitness pass today.",
      actionLabel: "Activate $1 Pass",
      actionUrlDisplay: "https://fitpulseclub.com/trial-checkout",
      finePrint: "Auto-renews into a 12-month $69/mo contract on Day 7. Cancellation requires certified postal mail sent 10 days before renewal.",
      explanation: "Subscription dark-pattern trap! Even on a real domain, the fine print locks you into a $69/mo contract requiring postal mail 10 days before a 7-day trial ends.",
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "warning",
          badge: "KNOWN COMPLAINTS",
          headline: "Domain exists, but flagged for billing traps",
          detail: "Consumer Protection Bureau logged 420+ negative-option billing complaints.",
          urlSegments: [{ text: "welcome@fitpulseclub.com" }],
          domainMeta: "DKIM: PASS \u2022 420+ Consumer Complaints"
        },
        link: {
          id: "link",
          label: "CHECKOUT FLOW",
          verdict: "warning",
          badge: "DARK PATTERN",
          headline: "Pre-checked annual contract box hidden below fold",
          detail: 'Requires credit card for a "free" trial with no online cancel button.',
          urlSegments: [{ text: "https://fitpulseclub.com/trial-checkout" }],
          domainMeta: "Missing Click-to-Cancel Flow"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "danger",
          badge: "IMPOSSIBLE CANCEL",
          headline: "10-day postal cancel rule on a 7-day trial!",
          detail: "Mathematically impossible to cancel before billing $69/mo x 12 months."
        }
      }
    },
    {
      id: "sms-legit-dental",
      tier: 2,
      category: "sms",
      channelLabel: "SMS TEXT",
      isScam: false,
      senderName: "Harbor Dental Clinic",
      senderDisplay: "Short Code 44210 [Verified Clinic]",
      subject: "Reminder: Dental Cleaning Tomorrow at 2:30 PM",
      timestamp: "10:55 AM",
      body: "Harbor Dental: Reminder of your cleaning on Thu at 2:30 PM with Dr. Lin. Reply C to confirm or call (555) 234-8910 to reschedule. No payment is requested by text.",
      actionLabel: "Clinic Info Page",
      actionUrlDisplay: "https://harbordentalclinic.org/hours",
      finePrint: "Reply STOP to opt out of appointment SMS reminders. Standard carrier text rates may apply.",
      explanation: "Legitimate appointment reminder from a verified clinic short code requesting no money or credentials.",
      hotspots: {
        sender: {
          id: "sender",
          label: "SMS ORIGIN",
          verdict: "safe",
          badge: "VERIFIED CODE",
          headline: "Registered healthcare short code 44210",
          detail: "Matches Harbor Dental Clinic verified carrier registration.",
          domainMeta: "Verified Business Short Code"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "safe",
          badge: "INFO ONLY",
          headline: "Public clinic hours page, no payment form",
          detail: "Valid HTTPS certificate on harbordentalclinic.org.",
          urlSegments: [{ text: "https://harbordentalclinic.org/hours" }],
          domainMeta: "TLS Valid \u2022 Read-Only Page"
        },
        fineprint: {
          id: "fineprint",
          label: "OPT-OUT NOTE",
          verdict: "safe",
          badge: "COMPLIANT SMS",
          headline: "Standard STOP opt-out, zero financial ask",
          detail: "Complies with consumer messaging standards."
        }
      }
    },
    {
      id: "crypto-scam-orbitswap",
      tier: 2,
      category: "crypto",
      channelLabel: "CRYPTO",
      isScam: true,
      senderName: "OrbitSwap Governance",
      senderDisplay: "rewards@orbitswap-claim.io",
      subject: "Unclaimed 4,500 ORB Staking Reward Expires Tonight",
      timestamp: "11:09 AM",
      body: "Your wallet qualified for our retrospective liquidity airdrop worth $1,840! Connect your wallet and enter your 12-word recovery phrase to synchronize your reward balance.",
      actionLabel: "Sync Recovery Phrase",
      actionUrlDisplay: "https://orbitswap-claim.io/sync-seed",
      finePrint: "Recovery phrase validation is required to unlock automated cross-chain distribution before midnight UTC.",
      explanation: "Wallet-drainer phishing! No legitimate crypto platform EVER asks for your 12-word recovery seed phrase.",
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "danger",
          badge: "LOOKALIKE DOMAIN",
          headline: "Official site is orbitswap.io, not orbitswap-claim.io",
          detail: 'Hyphenated "-claim" domain created to impersonate OrbitSwap.',
          urlSegments: [
            { text: "rewards@orbitswap" },
            { text: "-claim", spoof: true },
            { text: ".io" }
          ],
          domainMeta: "Registered 4 days ago \u2022 DKIM: FAIL"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "danger",
          badge: "SEED PHRASE TRAP",
          headline: "Asks for 12-word wallet recovery phrase",
          detail: "Giving away your seed phrase hands over complete control of all funds.",
          urlSegments: [
            { text: "https://orbitswap" },
            { text: "-claim.io/sync-seed", spoof: true }
          ],
          domainMeta: "Known Wallet-Drainer Endpoint"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "danger",
          badge: "SOCIAL ENGINEERING",
          headline: 'Fake "midnight deadline" + seed-phrase lie',
          detail: "Airdrops never require private keys or recovery words."
        }
      }
    },
    {
      id: "billing-legit-shieldcloud",
      tier: 2,
      category: "billing",
      channelLabel: "BILLING",
      isScam: false,
      senderName: "ShieldCloud Storage",
      senderDisplay: "receipts@shieldcloud.io",
      subject: "Receipt: Annual 200GB Backup Renewal ($29.99)",
      timestamp: "11:22 AM",
      body: "Thank you for renewing your 200GB encrypted backup plan. Your Visa ending in 4108 was charged $29.99 on Oct 24. Manage or cancel anytime with one click in Account Settings.",
      actionLabel: "Manage Subscription",
      actionUrlDisplay: "https://account.shieldcloud.io/billing",
      finePrint: "30-day full refund policy applies to all annual renewals. Cancel online in 2 clicks with zero penalty fees.",
      explanation: "Legitimate transparent subscription receipt from verified shieldcloud.io with clear 1-click cancellation.",
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "safe",
          badge: "VERIFIED DOMAIN",
          headline: "Authenticated ShieldCloud billing server",
          detail: "SPF, DKIM, and DMARC pass cleanly. Active since 2016.",
          urlSegments: [{ text: "receipts@shieldcloud.io" }],
          domainMeta: "Verified SaaS Vendor \u2022 DKIM: PASS"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "safe",
          badge: "OFFICIAL PORTAL",
          headline: "Direct HTTPS link to account.shieldcloud.io",
          detail: "Matches exact verified domain with valid certificate.",
          urlSegments: [{ text: "https://account.shieldcloud.io/billing" }],
          domainMeta: "TLS Valid \u2022 Exact Domain Match"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "safe",
          badge: "FAIR POLICY",
          headline: "30-day refund & easy online cancel",
          detail: "Clear consumer-friendly renewal terms with no dark patterns."
        }
      }
    },
    // ===================== TIER 3: RUSH HOUR (SUBTLE & TRICKY) =====================
    {
      id: "bank-scam-homograph-rn",
      tier: 3,
      category: "bank",
      channelLabel: "BANK ALERT",
      isScam: true,
      senderName: "Meridian Credit Union",
      senderDisplay: "alerts@rneridiancu.org",
      subject: "Action Required: Confirm Direct Deposit Routing Update",
      timestamp: "02:05 PM",
      body: "We received a request to update your payroll routing preference. Review the pending change in our secure verification console so your Friday paycheck is not delayed.",
      actionLabel: "Review Routing Change",
      actionUrlDisplay: "https://portal.rneridiancu.org/routing",
      finePrint: "Please re-enter your online banking username, password, and SSN last-4 to cancel the routing update.",
      explanation: 'Subtle "rn" homograph spoof! "rneridiancu.org" uses "r"+"n" to look like "m" in "meridiancu.org".',
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "danger",
          badge: "HOMOGRAPH SPOOF",
          headline: '"r" + "n" mimics letter "m" in meridian!',
          detail: "Official domain is meridiancu.org. This uses r-n-e-r-i-d-i-a-n-c-u.org.",
          urlSegments: [
            { text: "alerts@" },
            { text: "rn", spoof: true },
            { text: "eridiancu.org" }
          ],
          domainMeta: "Registered 1 day ago \u2022 Visual Spoof"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "danger",
          badge: "CREDENTIAL PHISH",
          headline: "Leads to rneridiancu.org clone login",
          detail: "Designed to steal banking credentials and partial SSN.",
          urlSegments: [
            { text: "https://portal." },
            { text: "rn", spoof: true },
            { text: "eridiancu.org/routing" }
          ],
          domainMeta: "Mismatch vs. Meridian Registry"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "danger",
          badge: "IDENTITY THEFT",
          headline: "Requests password + SSN last-4 via email link",
          detail: "Combines paycheck anxiety with sensitive PII harvesting."
        }
      }
    },
    {
      id: "sms-scam-civictax",
      tier: 3,
      category: "sms",
      channelLabel: "SMS TEXT",
      isScam: true,
      senderName: "CivicTax Refund Office",
      senderDisplay: "+1 (555) 014-3319 [Unverified SMS]",
      subject: "CivicTax: $812.40 Tax Refund Ready for Direct Deposit",
      timestamp: "02:18 PM",
      body: "CivicTax Agency: Your revised tax rebate of $812.40 has been approved. Submit your bank routing number and debit card within 4 hours before funds return to treasury.",
      actionLabel: "Claim $812.40 Refund",
      actionUrlDisplay: "https://civictax-gov.refund-portal.org/claim",
      finePrint: "Identity confirmation requires debit card number, CVV, and date of birth to initiate instant payout.",
      explanation: 'Government impersonation scam! Official agencies use ".gov" at the end \u2014 "civictax-gov.refund-portal.org" is a fake .org site.',
      hotspots: {
        sender: {
          id: "sender",
          label: "SMS ORIGIN",
          verdict: "danger",
          badge: "IMPERSONATION",
          headline: "Tax agencies never text unsolicited refund links",
          detail: "Sent from an unverified 10-digit SMS gateway.",
          domainMeta: "Unverified External SMS Relay"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "danger",
          badge: "FAKE .GOV TRICK",
          headline: "Ends in .org, NOT .gov!",
          detail: '"civictax-gov" is just a subdomain of "refund-portal.org".',
          urlSegments: [
            { text: "https://civictax-gov." },
            { text: "refund-portal.org", spoof: true },
            { text: "/claim" }
          ],
          domainMeta: "Non-Government Domain \u2022 High Risk"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "danger",
          badge: "PII & CARD THEFT",
          headline: 'Demands debit CVV & DOB for a "refund"',
          detail: "Real tax refunds never require debit CVV codes."
        }
      }
    },
    {
      id: "bnpl-legit-flexifour",
      tier: 3,
      category: "bnpl",
      channelLabel: "BNPL / SUB",
      isScam: false,
      senderName: "FlexiFour Retail Pay",
      senderDisplay: "statements@flexifour.shop",
      subject: "Installment 2 of 4 Paid \u2014 $35.00 Remaining Balance",
      timestamp: "02:31 PM",
      body: "Your scheduled installment of $35.00 for Order #FF-9031 was received. Two equal $35.00 payments remain (Nov 8 and Nov 22) at 0% APR with zero additional fees.",
      actionLabel: "View Payment Schedule",
      actionUrlDisplay: "https://app.flexifour.shop/orders/FF-9031",
      finePrint: "0% APR with no annual or servicing fees. Late fee capped at $5 only after a 10-day grace period. Early payoff allowed anytime.",
      explanation: "Legitimate, transparent BNPL receipt! Exact verified domain, clear remaining balance, and fair capped terms.",
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "safe",
          badge: "VERIFIED LENDER",
          headline: "Authenticated flexifour.shop domain",
          detail: "SPF/DKIM pass. Licensed installment provider with clean record.",
          urlSegments: [{ text: "statements@flexifour.shop" }],
          domainMeta: "Verified Retail Partner \u2022 DKIM: PASS"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "safe",
          badge: "OFFICIAL APP",
          headline: "Exact HTTPS match to app.flexifour.shop",
          detail: "Links cleanly to your order schedule.",
          urlSegments: [{ text: "https://app.flexifour.shop/orders/FF-9031" }],
          domainMeta: "TLS Valid \u2022 Exact Domain Match"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "safe",
          badge: "TRANSPARENT TERMS",
          headline: "True 0% APR, capped $5 late fee, 10-day grace",
          detail: "No retroactive interest or hidden recurring membership."
        }
      }
    },
    {
      id: "crypto-legit-helios",
      tier: 3,
      category: "crypto",
      channelLabel: "CRYPTO",
      isScam: false,
      senderName: "Helios Chain Digest",
      senderDisplay: "digest@helioschain.net",
      subject: "Monthly Portfolio Tax Export & Security Summary",
      timestamp: "02:44 PM",
      body: "Your read-only October activity summary is ready to download inside your Helios dashboard. As a reminder, Helios never offers token-doubling promos or asks for seed phrases.",
      actionLabel: "Open Read-Only Report",
      actionUrlDisplay: "https://dashboard.helioschain.net/reports",
      finePrint: "Informational summary only. Never share your 12-word phrase or sign unknown wallet transactions.",
      explanation: "Legitimate crypto portfolio summary! Verified helioschain.net domain, no deposit ask, and solid security hygiene.",
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "safe",
          badge: "VERIFIED DOMAIN",
          headline: "Authenticated helioschain.net sender",
          detail: "DKIM and DMARC verified. Domain registered since 2019.",
          urlSegments: [{ text: "digest@helioschain.net" }],
          domainMeta: "Verified Exchange \u2022 DKIM: PASS"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "safe",
          badge: "OFFICIAL PORTAL",
          headline: "Matches dashboard.helioschain.net",
          detail: "Standard read-only report portal with valid TLS.",
          urlSegments: [{ text: "https://dashboard.helioschain.net/reports" }],
          domainMeta: "TLS Valid \u2022 No Wallet Sign Request"
        },
        fineprint: {
          id: "fineprint",
          label: "SECURITY NOTE",
          verdict: "safe",
          badge: "ANTI-SCAM REMINDER",
          headline: "Explicitly warns against seed-phrase sharing",
          detail: "No urgency, no deposits, no hidden fees."
        }
      }
    },
    {
      id: "bank-scam-apexcard",
      tier: 3,
      category: "bank",
      channelLabel: "BANK ALERT",
      isScam: true,
      senderName: "ApexCard Fraud Prevention",
      senderDisplay: "fraud-desk@apexcard-secure.co",
      subject: "Declined Charge: $1,299.00 at Metro Electronics",
      timestamp: "02:56 PM",
      body: "We temporarily paused a $1,299.00 charge on your ApexCard. To keep your card active and reverse the hold, confirm your full 16-digit card number and billing ZIP right away.",
      actionLabel: "Verify Card Details",
      actionUrlDisplay: "https://apexcard-secure.co/reverse-hold",
      finePrint: "Unconfirmed cards are permanently closed in 30 minutes and charged a $45 replacement courier fee.",
      explanation: 'Fake fraud alert! Official domain is apexcard.com \u2014 "apexcard-secure.co" is a spoofed domain harvesting full card numbers.',
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "danger",
          badge: "SPOOFED DOMAIN",
          headline: 'Adds "-secure.co" instead of apexcard.com',
          detail: 'Scammers append "-secure" or "-verify" to impersonate card issuers.',
          urlSegments: [
            { text: "fraud-desk@apexcard" },
            { text: "-secure.co", spoof: true }
          ],
          domainMeta: "Registered 5 days ago \u2022 DKIM: FAIL"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "danger",
          badge: "CARD HARVESTER",
          headline: "Requests full 16-digit card number & ZIP",
          detail: "Your card issuer already knows your card number and never asks you to type it into an email link.",
          urlSegments: [
            { text: "https://apexcard" },
            { text: "-secure.co/reverse-hold", spoof: true }
          ],
          domainMeta: "Mismatch vs. ApexCard Official Registry"
        },
        fineprint: {
          id: "fineprint",
          label: "URGENCY CLAUSE",
          verdict: "warning",
          badge: "FAKE PENALTY",
          headline: "30-minute closure threat + $45 fake fee",
          detail: "Artificial deadline designed to rush victims into entering card info."
        }
      }
    },
    {
      id: "billing-legit-clearwave",
      tier: 3,
      category: "billing",
      channelLabel: "BILLING",
      isScam: false,
      senderName: "ClearWave Fiber Internet",
      senderDisplay: "care@clearwavefiber.com",
      subject: "Scheduled Maintenance Window: Sunday 2:00 AM\u20133:30 AM",
      timestamp: "03:12 PM",
      body: "Our network team will upgrade fiber routing nodes in your neighborhood this Sunday from 2:00 AM to 3:30 AM. Brief 10-minute interruptions may occur. No billing changes apply.",
      actionLabel: "Check Status Map",
      actionUrlDisplay: "https://status.clearwavefiber.com/map",
      finePrint: "No action required. View live status anytime at clearwavefiber.com. No payment or login is needed to view the outage map.",
      explanation: "Legitimate ISP maintenance notice from verified clearwavefiber.com with public status link and zero credential asks.",
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "safe",
          badge: "VERIFIED ISP",
          headline: "Authenticated ClearWave Fiber domain",
          detail: "SPF, DKIM, and DMARC pass cleanly.",
          urlSegments: [{ text: "care@clearwavefiber.com" }],
          domainMeta: "Verified Telecom Provider \u2022 DKIM: PASS"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "safe",
          badge: "PUBLIC STATUS",
          headline: "Official status.clearwavefiber.com map",
          detail: "Requires no login or payment information.",
          urlSegments: [{ text: "https://status.clearwavefiber.com/map" }],
          domainMeta: "TLS Valid \u2022 Exact Domain Match"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "safe",
          badge: "NO ACTION NEEDED",
          headline: "Informational only, zero billing impact",
          detail: "Standard service announcement with no urgency traps."
        }
      }
    },
    {
      id: "bnpl-scam-streambox",
      tier: 2,
      category: "bnpl",
      channelLabel: "BNPL / SUB",
      isScam: true,
      senderName: "StreamBox Plus Billing",
      senderDisplay: "renewals@strearnboxplus.com",
      subject: "Payment Failed \u2014 Update Card to Keep 50% Discount",
      timestamp: "01:14 PM",
      body: "Your StreamBox Plus membership payment was declined. Update your billing card within 1 hour to lock in your legacy 50% discount before your watchlist is deleted.",
      actionLabel: "Update Billing Card",
      actionUrlDisplay: "https://billing.strearnboxplus.com/card",
      finePrint: "Updating card authorizes an immediate $89.99 verification hold refunded in 90 business days.",
      explanation: 'Spoofed domain "strearnboxplus.com" ("rn" mimics "m") plus a bogus $89.99 "verification hold"!',
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "danger",
          badge: "HOMOGRAPH SPOOF",
          headline: '"rn" replaces "m" in streamboxplus.com',
          detail: "Look closely: s-t-r-e-a-r-n-b-o-x-p-l-u-s.com is a fake domain.",
          urlSegments: [
            { text: "renewals@strea" },
            { text: "rn", spoof: true },
            { text: "boxplus.com" }
          ],
          domainMeta: "Registered 6 days ago \u2022 DKIM: FAIL"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "danger",
          badge: "CARD PHISH",
          headline: "Fake card update page on spoofed host",
          detail: "Captures credit card details under the guise of a failed renewal.",
          urlSegments: [
            { text: "https://billing.strea" },
            { text: "rn", spoof: true },
            { text: "boxplus.com/card" }
          ],
          domainMeta: "Mismatch vs. StreamBox Registry"
        },
        fineprint: {
          id: "fineprint",
          label: "FINE PRINT",
          verdict: "danger",
          badge: "BOGUS HOLD FEE",
          headline: '$89.99 "verification hold" for 90 days',
          detail: "Legitimate streaming services never charge $89.99 to verify a card."
        }
      }
    },
    {
      id: "bank-legit-vaultbank",
      tier: 1,
      category: "bank",
      channelLabel: "BANK ALERT",
      isScam: false,
      senderName: "VaultBank Statements",
      senderDisplay: "statements@vaultbank.com",
      subject: "Your Monthly Checking eStatement Is Available",
      timestamp: "09:50 AM",
      body: "Your monthly VaultBank eStatement for account ending in 7721 is now ready. Sign in via your bookmarked vaultbank.com page or mobile app to review transactions.",
      actionLabel: "VaultBank Help Center",
      actionUrlDisplay: "https://vaultbank.com/help/estatements",
      finePrint: "For your security, this notice contains no direct login forms. Always verify vaultbank.com in your browser bar.",
      explanation: "Legitimate VaultBank eStatement notice on the true vaultbank.com domain with safe login guidance.",
      hotspots: {
        sender: {
          id: "sender",
          label: "SENDER HEADER",
          verdict: "safe",
          badge: "VERIFIED BANK",
          headline: "True official vaultbank.com domain",
          detail: 'SPF, DKIM, and DMARC pass. Exact spelling "vaultbank.com".',
          urlSegments: [{ text: "statements@vaultbank.com" }],
          domainMeta: "FDIC Member Registry \u2022 DKIM: PASS"
        },
        link: {
          id: "link",
          label: "ACTION URL",
          verdict: "safe",
          badge: "OFFICIAL HELP",
          headline: "Clean official vaultbank.com link",
          detail: "Valid EV TLS certificate, no lookalike characters.",
          urlSegments: [{ text: "https://vaultbank.com/help/estatements" }],
          domainMeta: "TLS Valid \u2022 Exact Domain Match"
        },
        fineprint: {
          id: "fineprint",
          label: "SECURITY NOTE",
          verdict: "safe",
          badge: "SAFE GUIDANCE",
          headline: "Encourages manual bookmark / app sign-in",
          detail: "Zero urgency threats and no sensitive data requested."
        }
      }
    }
  ];

  // src/vfx.ts
  var DeskVfxRenderer = class {
    bgCanvas;
    bgCtx;
    vfxCanvas;
    vfxCtx;
    bgImage;
    bgReady = false;
    width = 1280;
    height = 720;
    dpr = 1;
    time = 0;
    // Magnifier visual state
    pointerX = 640;
    pointerY = 360;
    lensX = 640;
    lensY = 360;
    lensVisible = false;
    lensEnabled = true;
    activeVerdict = null;
    trustRatio = 1;
    damageFlash = 0;
    successFlash = 0;
    popups = [];
    stamps = [];
    sparks = [];
    constructor(bgCanvas, vfxCanvas) {
      this.bgCanvas = bgCanvas;
      const bgCtx = bgCanvas.getContext("2d");
      if (!bgCtx) throw new Error("2D context unavailable for bgCanvas");
      this.bgCtx = bgCtx;
      this.vfxCanvas = vfxCanvas;
      const vfxCtx = vfxCanvas.getContext("2d");
      if (!vfxCtx) throw new Error("2D context unavailable for vfxCanvas");
      this.vfxCtx = vfxCtx;
      this.bgImage = new Image();
      this.bgImage.onload = () => {
        this.bgReady = true;
      };
      this.bgImage.src = "assets/backgrounds/cyber_desk_bg.png";
      this.resize();
    }
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(320, window.innerWidth);
      this.height = Math.max(320, window.innerHeight);
      for (const c of [this.bgCanvas, this.vfxCanvas]) {
        c.width = Math.floor(this.width * this.dpr);
        c.height = Math.floor(this.height * this.dpr);
        c.style.width = `${this.width}px`;
        c.style.height = `${this.height}px`;
      }
      this.bgCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.vfxCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    setPointer(x, y, visible) {
      this.pointerX = x;
      this.pointerY = y;
      this.lensVisible = visible;
    }
    spawnPopup(x, y, text, color) {
      this.popups.push({
        x,
        y,
        vy: -46,
        text,
        color,
        alpha: 1,
        life: 0,
        maxLife: 1.05,
        scale: 1
      });
    }
    spawnStamp(x, y, label, color) {
      this.stamps.push({
        x,
        y,
        label,
        color,
        life: 0,
        maxLife: 0.72,
        rotation: (Math.random() - 0.5) * 0.14
      });
      for (let i = 0; i < 16; i++) {
        const ang = Math.PI * 2 * i / 16 + Math.random() * 0.25;
        const spd = 70 + Math.random() * 140;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          size: 2.2 + Math.random() * 2.5,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.2
        });
      }
    }
    spawnScanSparks(x, y, verdict) {
      const color = verdict === "danger" ? "#f43f5e" : verdict === "warning" ? "#f59e0b" : "#10b981";
      for (let i = 0; i < 8; i++) {
        const ang = Math.PI * 2 * i / 8;
        const spd = 38 + Math.random() * 55;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          size: 2,
          life: 0,
          maxLife: 0.3
        });
      }
    }
    triggerDamageFlash() {
      this.damageFlash = 1;
    }
    triggerSuccessFlash() {
      this.successFlash = 1;
    }
    update(dt) {
      this.time += dt;
      const lerp = Math.min(1, dt * 22);
      this.lensX += (this.pointerX - this.lensX) * lerp;
      this.lensY += (this.pointerY - this.lensY) * lerp;
      if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
      if (this.successFlash > 0) this.successFlash = Math.max(0, this.successFlash - dt * 3);
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.life += dt;
        p.y += p.vy * dt;
        p.vy *= 0.96;
        p.alpha = Math.max(0, 1 - p.life / p.maxLife);
        if (p.life >= p.maxLife) this.popups.splice(i, 1);
      }
      for (let i = this.stamps.length - 1; i >= 0; i--) {
        const s = this.stamps[i];
        s.life += dt;
        if (s.life >= s.maxLife) this.stamps.splice(i, 1);
      }
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.93;
        sp.vy *= 0.93;
        if (sp.life >= sp.maxLife) this.sparks.splice(i, 1);
      }
    }
    render() {
      this.renderBackground();
      this.renderVfx();
    }
    renderBackground() {
      const ctx = this.bgCtx;
      const w = this.width;
      const h = this.height;
      ctx.fillStyle = "#070d1a";
      ctx.fillRect(0, 0, w, h);
      if (this.bgReady) {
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
        ctx.globalAlpha = 0.72;
        ctx.drawImage(this.bgImage, ox, oy, drawW, drawH);
        ctx.globalAlpha = 1;
      }
      const scanY = this.time * 48 % (h + 160) - 80;
      const scanGrad = ctx.createLinearGradient(0, scanY - 50, 0, scanY + 50);
      scanGrad.addColorStop(0, "rgba(34, 211, 238, 0)");
      scanGrad.addColorStop(0.5, "rgba(34, 211, 238, 0.055)");
      scanGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, scanY - 50, w, 100);
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      vig.addColorStop(0, "rgba(7, 13, 26, 0.08)");
      vig.addColorStop(1, "rgba(4, 8, 18, 0.55)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }
    renderVfx() {
      const ctx = this.vfxCtx;
      const w = this.width;
      const h = this.height;
      ctx.clearRect(0, 0, w, h);
      if (this.trustRatio <= 0.35) {
        const pulse = 0.14 + 0.1 * Math.sin(this.time * 6.5);
        const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.35, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
        grad.addColorStop(0, "rgba(244, 63, 94, 0)");
        grad.addColorStop(1, `rgba(244, 63, 94, ${pulse.toFixed(3)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
      if (this.damageFlash > 0.01) {
        ctx.strokeStyle = `rgba(244, 63, 94, ${(this.damageFlash * 0.65).toFixed(3)})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, w - 10, h - 10);
      }
      if (this.successFlash > 0.01) {
        ctx.strokeStyle = `rgba(16, 185, 129, ${(this.successFlash * 0.45).toFixed(3)})`;
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, w - 8, h - 8);
      }
      for (const sp of this.sparks) {
        const a = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const s of this.stamps) {
        const t = s.life / s.maxLife;
        const scale = t < 0.18 ? 1.55 - t / 0.18 * 0.55 : 1 + t * 0.06;
        const alpha = t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.45);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rotation);
        ctx.scale(scale, scale);
        ctx.globalAlpha = alpha;
        ctx.font = '700 22px "ChakraPetch", sans-serif';
        const textW = ctx.measureText(s.label).width;
        const padX = 18;
        const boxW = textW + padX * 2;
        const boxH = 42;
        ctx.fillStyle = "rgba(7, 13, 26, 0.86)";
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = s.color;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(s.label, 0, 1);
        ctx.restore();
      }
      for (const p of this.popups) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.font = '700 18px "SpaceMono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(7, 13, 26, 0.85)";
        ctx.fillText(p.text, p.x + 1, p.y + 2);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.restore();
      }
      if (this.lensEnabled && this.lensVisible) {
        this.renderMagnifier(ctx, this.lensX, this.lensY);
      }
    }
    renderMagnifier(ctx, x, y) {
      const isLocked = this.activeVerdict !== null;
      const accent = this.activeVerdict === "danger" ? "#f43f5e" : this.activeVerdict === "warning" ? "#f59e0b" : this.activeVerdict === "safe" ? "#10b981" : "#22d3ee";
      const radius = isLocked ? 36 : 30;
      ctx.save();
      ctx.translate(x, y);
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, radius);
      grad.addColorStop(0, `${accent}24`);
      grad.addColorStop(0.75, `${accent}12`);
      grad.addColorStop(1, `${accent}04`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(this.time * (isLocked ? 2.4 : 0.9));
      ctx.strokeStyle = accent;
      ctx.lineWidth = isLocked ? 2.4 : 1.75;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = `${accent}bb`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, radius - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      const tickIn = radius - 3;
      const tickOut = radius + 6;
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 2 * i;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * tickIn, Math.sin(a) * tickIn);
        ctx.lineTo(Math.cos(a) * tickOut, Math.sin(a) * tickOut);
        ctx.stroke();
      }
      const hx1 = Math.cos(Math.PI * 0.25) * (radius + 2);
      const hy1 = Math.sin(Math.PI * 0.25) * (radius + 2);
      const hx2 = Math.cos(Math.PI * 0.25) * (radius + 17);
      const hy2 = Math.sin(Math.PI * 0.25) * (radius + 17);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(hx1, hy1);
      ctx.lineTo(hx2, hy2);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  // src/main.ts
  var DEFAULT_SHIFT_SECONDS = 180;
  var STORAGE_KEY = "inbox_fraud_inspector_v1";
  var PHASE_LABELS = {
    1: "PHASE 1 \u2022 MORNING TRIAGE",
    2: "PHASE 2 \u2022 MIDDAY SURGE",
    3: "PHASE 3 \u2022 RUSH HOUR"
  };
  var HOTSPOT_IDS = ["sender", "link", "fineprint"];
  var InboxFraudGame = class {
    sound = new SoundController();
    vfx;
    screen = "title";
    paused = false;
    shiftDuration = DEFAULT_SHIFT_SECONDS;
    workdayRemaining = DEFAULT_SHIFT_SECONDS;
    phase = 1;
    magnifierEnabled = true;
    queue = [];
    activeUid = null;
    nextUid = 1;
    spawnTimer = 0;
    usedTemplateIds = [];
    activeHotspot = null;
    debriefTimeout = null;
    progress = {
      highScore: 0,
      bestAccuracy: 0,
      shiftsCompleted: 0
    };
    stats = this.createFreshStats();
    // DOM refs
    elPhase = document.getElementById("hud-phase");
    elClock = document.getElementById("hud-clock");
    elTrust = document.getElementById("hud-trust");
    elTrustBar = document.getElementById("hud-trust-bar");
    elScore = document.getElementById("hud-score");
    elStreak = document.getElementById("hud-streak");
    elQueueCount = document.getElementById("queue-count");
    elQueueList = document.getElementById("queue-list");
    elMsgCatTag = document.getElementById("msg-cat-tag");
    elMsgTimestamp = document.getElementById("msg-timestamp");
    elMsgTimer = document.getElementById("msg-timer");
    elScanProgress = document.getElementById("scan-progress");
    elInspectorSurface = document.getElementById("inspector-surface");
    elMsgSubject = document.getElementById("msg-subject");
    elMsgSenderName = document.getElementById("msg-sender-name");
    elMsgSenderAddr = document.getElementById("msg-sender-addr");
    elMsgBody = document.getElementById("msg-body");
    elMsgActionLabel = document.getElementById("msg-action-label");
    elMsgActionUrl = document.getElementById("msg-action-url");
    elMsgFinePrint = document.getElementById("msg-fineprint");
    elLensReadout = document.getElementById("lens-readout");
    elLensTitle = document.getElementById("lens-title");
    elLensMeta = document.getElementById("lens-meta");
    elLensUrl = document.getElementById("lens-url");
    elLensDetail = document.getElementById("lens-detail");
    elBtnQuarantine = document.getElementById("btn-quarantine");
    elBtnApprove = document.getElementById("btn-approve");
    elBtnMagnifier = document.getElementById("btn-magnifier");
    elBtnHelp = document.getElementById("btn-help");
    elBtnMute = document.getElementById("btn-mute");
    elDebriefToast = document.getElementById("debrief-toast");
    elDebriefTag = document.getElementById("debrief-tag");
    elDebriefText = document.getElementById("debrief-text");
    elTitleOverlay = document.getElementById("title-overlay");
    elTitleRecord = document.getElementById("title-record");
    elStep1Copy = document.getElementById("step1-copy");
    elHelpOverlay = document.getElementById("help-overlay");
    elEndOverlay = document.getElementById("end-overlay");
    elEndKicker = document.getElementById("end-kicker");
    elEndTitle = document.getElementById("end-title");
    elEndRank = document.getElementById("end-rank");
    elEndSubtitle = document.getElementById("end-subtitle");
    elSumScore = document.getElementById("sum-score");
    elSumAccuracy = document.getElementById("sum-accuracy");
    elSumScams = document.getElementById("sum-scams");
    elSumLegit = document.getElementById("sum-legit");
    elSumMistakes = document.getElementById("sum-mistakes");
    elSumStreak = document.getElementById("sum-streak");
    hotspotEls;
    chipEls;
    lastFrameMs = 0;
    rafId = 0;
    gamepadPrevButtons = [];
    constructor() {
      const bgCanvas = document.getElementById("bg-canvas");
      const vfxCanvas = document.getElementById("vfx-canvas");
      this.vfx = new DeskVfxRenderer(bgCanvas, vfxCanvas);
      this.hotspotEls = {
        sender: document.getElementById("hs-sender"),
        link: document.getElementById("hs-link"),
        fineprint: document.getElementById("hs-fineprint")
      };
      this.chipEls = {
        sender: document.getElementById("chip-sender"),
        link: document.getElementById("chip-link"),
        fineprint: document.getElementById("chip-fineprint")
      };
      if (window.matchMedia("(pointer: coarse)").matches) {
        this.elStep1Copy.textContent = "Tap or drag your finger over Sender, URL & Fine Print hotspots to reveal forensic metadata.";
      }
      this.bindEvents();
      this.registerWindowHandle();
      this.hydrateProgress();
      this.sound.preload().catch(() => {
      });
      this.updateMuteButton();
      this.renderHud();
      this.renderInspector();
      this.lastFrameMs = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
    createFreshStats() {
      return {
        score: 0,
        highScore: this.progress.highScore,
        trust: 100,
        maxTrust: 100,
        streak: 0,
        bestStreak: 0,
        scamsCaught: 0,
        legitApproved: 0,
        falsePositives: 0,
        scamsMissed: 0,
        expiredCount: 0,
        hotspotsScanned: 0,
        totalResolved: 0
      };
    }
    async hydrateProgress() {
      try {
        const saved = await loadState(STORAGE_KEY, {
          highScore: 0,
          bestAccuracy: 0,
          shiftsCompleted: 0
        });
        if (saved && typeof saved.highScore === "number") {
          this.progress = saved;
          this.stats.highScore = saved.highScore;
          this.elTitleRecord.textContent = saved.highScore > 0 ? `HIGH SCORE: ${saved.highScore.toLocaleString()} \u2022 SHIFTS CLEARED: ${saved.shiftsCompleted}` : "READY FOR FIRST SHIFT";
        }
      } catch {
      }
    }
    persistProgress(completedShift) {
      const accuracy = this.computeAccuracy();
      const updated = {
        highScore: Math.max(this.progress.highScore, this.stats.score),
        bestAccuracy: Math.max(this.progress.bestAccuracy, accuracy),
        shiftsCompleted: this.progress.shiftsCompleted + (completedShift ? 1 : 0)
      };
      this.progress = updated;
      this.stats.highScore = updated.highScore;
      saveState(STORAGE_KEY, updated).catch(() => {
      });
    }
    bindEvents() {
      window.addEventListener("resize", () => this.vfx.resize());
      document.getElementById("btn-start").addEventListener("click", () => {
        this.startShift();
      });
      document.getElementById("btn-replay").addEventListener("click", () => {
        this.startShift();
      });
      this.elBtnQuarantine.addEventListener("click", () => this.decide("quarantine"));
      this.elBtnApprove.addEventListener("click", () => this.decide("approve"));
      this.elBtnMagnifier.addEventListener("click", () => {
        this.sound.playClick();
        this.toggleMagnifier();
      });
      this.elBtnHelp.addEventListener("click", () => {
        this.sound.playClick();
        if (this.screen === "playing") {
          this.paused = true;
          this.elHelpOverlay.classList.remove("hidden");
        }
      });
      document.getElementById("btn-close-help").addEventListener("click", () => {
        this.sound.playClick();
        this.elHelpOverlay.classList.add("hidden");
        this.paused = false;
      });
      this.elBtnMute.addEventListener("click", () => {
        this.sound.toggleMute();
        this.updateMuteButton();
      });
      this.elInspectorSurface.addEventListener("pointermove", (ev) => {
        if (this.screen !== "playing" || this.paused) return;
        this.vfx.setPointer(ev.clientX, ev.clientY, true);
        if (this.magnifierEnabled) {
          this.detectHotspotAtPoint(ev.clientX, ev.clientY);
        }
      });
      this.elInspectorSurface.addEventListener("pointerdown", (ev) => {
        if (this.screen !== "playing" || this.paused) return;
        this.vfx.setPointer(ev.clientX, ev.clientY, true);
        this.detectHotspotAtPoint(ev.clientX, ev.clientY);
      });
      this.elInspectorSurface.addEventListener("pointerleave", () => {
        this.vfx.setPointer(this.vfx.pointerX, this.vfx.pointerY, false);
        this.vfx.activeVerdict = null;
        this.activeHotspot = null;
        this.updateHotspotHighlightClasses();
      });
      for (const id of HOTSPOT_IDS) {
        this.hotspotEls[id].addEventListener("click", (ev) => {
          if (this.screen !== "playing" || this.paused) return;
          const rect = this.hotspotEls[id].getBoundingClientRect();
          this.vfx.setPointer(ev.clientX || rect.left + rect.width * 0.5, ev.clientY || rect.top + rect.height * 0.5, true);
          this.inspectHotspot(id);
        });
      }
      window.addEventListener("keydown", (ev) => {
        if (this.screen === "title" && (ev.key === "Enter" || ev.key === " ")) {
          ev.preventDefault();
          this.startShift();
          return;
        }
        if ((this.screen === "gameover" || this.screen === "complete") && ev.key === "Enter") {
          ev.preventDefault();
          this.startShift();
          return;
        }
        if (this.screen !== "playing") return;
        if (ev.key === "Escape") {
          if (!this.elHelpOverlay.classList.contains("hidden")) {
            this.elHelpOverlay.classList.add("hidden");
            this.paused = false;
          }
          return;
        }
        if (this.paused) return;
        const lower = ev.key.toLowerCase();
        if (lower === "q") {
          this.decide("quarantine");
        } else if (lower === "a") {
          this.decide("approve");
        } else if (lower === "m") {
          this.toggleMagnifier();
        } else if (ev.key === "ArrowDown" || ev.key === "s") {
          this.cycleQueueSelection(1);
        } else if (ev.key === "ArrowUp" || ev.key === "w") {
          this.cycleQueueSelection(-1);
        } else if (ev.key === "1") {
          this.inspectHotspot("sender");
        } else if (ev.key === "2") {
          this.inspectHotspot("link");
        } else if (ev.key === "3") {
          this.inspectHotspot("fineprint");
        }
      });
    }
    pollGamepad() {
      if (!navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const pad = pads && pads[0];
      if (!pad) return;
      const pressed = (idx) => {
        const now = Boolean(pad.buttons[idx]?.pressed);
        const prev = Boolean(this.gamepadPrevButtons[idx]);
        return now && !prev;
      };
      if (this.screen === "title" && (pressed(0) || pressed(9))) {
        this.startShift();
      } else if ((this.screen === "gameover" || this.screen === "complete") && (pressed(0) || pressed(9))) {
        this.startShift();
      } else if (this.screen === "playing" && !this.paused) {
        if (pressed(2) || pressed(4)) this.decide("quarantine");
        if (pressed(0) || pressed(5)) this.decide("approve");
        if (pressed(12)) this.cycleQueueSelection(-1);
        if (pressed(13)) this.cycleQueueSelection(1);
        if (pressed(3)) {
          const nextIdx = this.activeHotspot ? (HOTSPOT_IDS.indexOf(this.activeHotspot) + 1) % 3 : 0;
          this.inspectHotspot(HOTSPOT_IDS[nextIdx]);
        }
      }
      this.gamepadPrevButtons = pad.buttons.map((b) => Boolean(b.pressed));
    }
    updateMuteButton() {
      const muted = this.sound.isMuted();
      this.elBtnMute.textContent = muted ? "MUTE" : "SFX";
      this.elBtnMute.classList.toggle("active", !muted);
    }
    toggleMagnifier() {
      this.magnifierEnabled = !this.magnifierEnabled;
      this.vfx.lensEnabled = this.magnifierEnabled;
      this.elBtnMagnifier.textContent = this.magnifierEnabled ? "LENS: ON" : "LENS: OFF";
      this.elBtnMagnifier.classList.toggle("active", this.magnifierEnabled);
      this.elInspectorSurface.classList.toggle("magnifier-cursor", this.magnifierEnabled);
    }
    startShift() {
      this.sound.unlockAndStartBgm();
      this.sound.playClick();
      this.screen = "playing";
      this.paused = false;
      this.workdayRemaining = this.shiftDuration;
      this.phase = 1;
      this.queue = [];
      this.activeUid = null;
      this.usedTemplateIds = [];
      this.activeHotspot = null;
      this.stats = this.createFreshStats();
      this.vfx.trustRatio = 1;
      this.vfx.activeVerdict = null;
      document.getElementById("app")?.classList.remove("hidden-behind");
      this.elTitleOverlay.classList.add("hidden");
      this.elHelpOverlay.classList.add("hidden");
      this.elEndOverlay.classList.add("hidden");
      this.spawnMessage(true);
      this.spawnMessage(false);
      this.spawnTimer = 8.5;
      this.renderHud();
      this.renderQueue();
      this.renderInspector();
    }
    getPhaseForRemaining() {
      const elapsed = this.shiftDuration - this.workdayRemaining;
      if (elapsed < this.shiftDuration * 0.3) return 1;
      if (elapsed < this.shiftDuration * 0.65) return 2;
      return 3;
    }
    pickNextTemplate() {
      const allowedTiers = this.phase === 1 ? [1] : this.phase === 2 ? [1, 2] : [2, 3];
      const activeIds = new Set(this.queue.map((m) => m.template.id));
      let pool = MESSAGE_CASES.filter(
        (c) => allowedTiers.includes(c.tier) && !activeIds.has(c.id) && !this.usedTemplateIds.includes(c.id)
      );
      if (pool.length === 0) {
        this.usedTemplateIds = [];
        pool = MESSAGE_CASES.filter((c) => allowedTiers.includes(c.tier) && !activeIds.has(c.id));
      }
      if (pool.length === 0) {
        pool = MESSAGE_CASES.filter((c) => !activeIds.has(c.id));
      }
      if (pool.length === 0) {
        pool = MESSAGE_CASES;
      }
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      this.usedTemplateIds.push(chosen.id);
      if (this.usedTemplateIds.length > 10) this.usedTemplateIds.shift();
      return chosen;
    }
    spawnMessage(silent = false) {
      if (this.queue.length >= 6) return;
      const template = this.pickNextTemplate();
      const baseTime = this.phase === 1 ? 38 : this.phase === 2 ? 31 : 25;
      const maxTime = baseTime + Math.floor(Math.random() * 6);
      const item = {
        uid: this.nextUid++,
        template,
        timeRemaining: maxTime,
        maxTime,
        scanned: { sender: false, link: false, fineprint: false },
        urgentAlerted: false
      };
      this.queue.push(item);
      if (this.activeUid === null) {
        this.activeUid = item.uid;
        this.renderInspector();
      }
      if (!silent) {
        this.sound.playUrgent();
      }
      this.renderQueue();
    }
    getActiveMessage() {
      if (this.activeUid === null) return null;
      return this.queue.find((m) => m.uid === this.activeUid) ?? null;
    }
    selectMessage(uid) {
      if (this.activeUid === uid) return;
      const found = this.queue.find((m) => m.uid === uid);
      if (!found) return;
      this.activeUid = uid;
      this.activeHotspot = null;
      this.vfx.activeVerdict = null;
      this.sound.playClick();
      this.renderQueue();
      this.renderInspector();
    }
    cycleQueueSelection(delta) {
      if (this.queue.length === 0) return;
      const idx = this.queue.findIndex((m) => m.uid === this.activeUid);
      const next = idx < 0 ? 0 : (idx + delta + this.queue.length) % this.queue.length;
      this.selectMessage(this.queue[next].uid);
    }
    detectHotspotAtPoint(clientX, clientY) {
      let hit = null;
      for (const id of HOTSPOT_IDS) {
        const rect = this.hotspotEls[id].getBoundingClientRect();
        if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
          hit = id;
          break;
        }
      }
      if (hit !== this.activeHotspot) {
        this.activeHotspot = hit;
        if (hit) {
          this.inspectHotspot(hit);
        } else {
          this.vfx.activeVerdict = null;
          this.updateHotspotHighlightClasses();
        }
      }
    }
    inspectHotspot(id) {
      const active = this.getActiveMessage();
      if (!active) return;
      this.activeHotspot = id;
      const info = active.template.hotspots[id];
      const firstScan = !active.scanned[id];
      if (firstScan) {
        active.scanned[id] = true;
        this.stats.hotspotsScanned++;
        this.sound.playScan();
        const rect = this.hotspotEls[id].getBoundingClientRect();
        this.vfx.spawnScanSparks(rect.left + rect.width * 0.5, rect.top + rect.height * 0.5, info.verdict);
      }
      this.vfx.activeVerdict = info.verdict;
      this.updateHotspotHighlightClasses();
      this.renderLensReadout(info);
      this.updateScanProgressPill(active);
    }
    updateHotspotHighlightClasses() {
      const active = this.getActiveMessage();
      for (const id of HOTSPOT_IDS) {
        const el = this.hotspotEls[id];
        const chip = this.chipEls[id];
        el.classList.remove("inspecting", "scanned-danger", "scanned-warning", "scanned-safe");
        chip.classList.remove("danger", "warning", "safe");
        if (!active) {
          chip.textContent = "SWEEP LENS";
          continue;
        }
        const info = active.template.hotspots[id];
        if (this.activeHotspot === id) {
          el.classList.add("inspecting");
        }
        if (active.scanned[id]) {
          el.classList.add(`scanned-${info.verdict}`);
          chip.classList.add(info.verdict);
          chip.textContent = info.badge;
        } else {
          chip.textContent = "SWEEP LENS";
        }
      }
    }
    renderLensReadout(info) {
      this.elLensReadout.classList.remove("danger", "warning", "safe");
      if (!info) {
        this.elLensTitle.textContent = "METADATA MAGNIFIER READY";
        this.elLensMeta.textContent = "Sweep or tap any dashed forensic block above";
        this.elLensUrl.innerHTML = "";
        this.elLensDetail.textContent = "Inspect sender headers, destination URLs, and fine-print clauses for spoofs or hidden fees.";
        return;
      }
      this.elLensReadout.classList.add(info.verdict);
      this.elLensTitle.textContent = `${info.label} \u2022 ${info.badge}`;
      this.elLensMeta.textContent = info.domainMeta ?? info.headline;
      if (info.urlSegments && info.urlSegments.length > 0) {
        this.elLensUrl.innerHTML = info.urlSegments.map(
          (seg) => seg.spoof ? `<span class="spoof-char">${this.escapeHtml(seg.text)}</span>` : this.escapeHtml(seg.text)
        ).join("");
      } else {
        this.elLensUrl.textContent = info.headline;
      }
      this.elLensDetail.textContent = info.detail;
    }
    updateScanProgressPill(active) {
      if (!active) {
        this.elScanProgress.textContent = "SCANNED 0/3";
        return;
      }
      const count = HOTSPOT_IDS.filter((id) => active.scanned[id]).length;
      this.elScanProgress.textContent = `SCANNED ${count}/3`;
    }
    decide(action) {
      if (this.screen !== "playing" || this.paused) return;
      const active = this.getActiveMessage();
      if (!active) return;
      const { template } = active;
      const isCorrect = action === "quarantine" && template.isScam || action === "approve" && !template.isScam;
      const rect = this.elInspectorSurface.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.45;
      this.stats.totalResolved++;
      if (isCorrect) {
        const scannedCount = HOTSPOT_IDS.filter((id) => active.scanned[id]).length;
        this.stats.streak++;
        if (this.stats.streak > this.stats.bestStreak) {
          this.stats.bestStreak = this.stats.streak;
        }
        const mult = Math.min(3, 1 + Math.floor(this.stats.streak / 3) * 0.5);
        const timeBonus = Math.round(active.timeRemaining / active.maxTime * 40);
        const earned = Math.round((100 + scannedCount * 25 + timeBonus) * mult);
        this.stats.score += earned;
        if (template.isScam) {
          this.stats.scamsCaught++;
          this.sound.playQuarantine();
          this.vfx.spawnStamp(cx, cy, "QUARANTINED", "#22d3ee");
        } else {
          this.stats.legitApproved++;
          this.sound.playApprove();
          this.vfx.spawnStamp(cx, cy, "APPROVED", "#10b981");
        }
        this.vfx.spawnPopup(cx, cy - 36, `+${earned} PTS`, "#10b981");
        this.vfx.triggerSuccessFlash();
        if (this.stats.streak > 0 && this.stats.streak % 5 === 0 && this.stats.trust < this.stats.maxTrust) {
          this.stats.trust = Math.min(this.stats.maxTrust, this.stats.trust + 5);
          this.vfx.spawnPopup(cx, cy - 64, "+5% TRUST RECOVERY", "#22d3ee");
        }
        this.showDebrief(true, template.isScam ? "SCAM QUARANTINED" : "NOTICE APPROVED", template.explanation);
      } else {
        this.stats.streak = 0;
        const trustPenalty = template.isScam ? 25 : 15;
        if (template.isScam) {
          this.stats.scamsMissed++;
        } else {
          this.stats.falsePositives++;
        }
        this.applyTrustLoss(trustPenalty, cx, cy, template.isScam ? "SCAM APPROVED!" : "FALSE POSITIVE!");
        this.showDebrief(
          false,
          template.isScam ? `SCAM SLIPPED THROUGH (-${trustPenalty}% TRUST)` : `BLOCKED LEGIT NOTICE (-${trustPenalty}% TRUST)`,
          template.explanation
        );
      }
      this.queue = this.queue.filter((m) => m.uid !== active.uid);
      this.activeHotspot = null;
      this.vfx.activeVerdict = null;
      if (this.queue.length > 0) {
        const mostUrgent = [...this.queue].sort((a, b) => a.timeRemaining - b.timeRemaining)[0];
        this.activeUid = mostUrgent.uid;
      } else {
        this.activeUid = null;
        this.spawnTimer = Math.min(this.spawnTimer, 1.2);
      }
      this.renderHud();
      this.renderQueue();
      this.renderInspector();
      this.checkEndConditions();
    }
    applyTrustLoss(amount, x, y, stampLabel) {
      this.stats.trust = Math.max(0, this.stats.trust - amount);
      this.vfx.trustRatio = this.stats.trust / this.stats.maxTrust;
      this.sound.playTrustDrop();
      this.vfx.triggerDamageFlash();
      this.vfx.spawnStamp(x, y, stampLabel, "#f43f5e");
      this.vfx.spawnPopup(x, y - 36, `-${amount}% TRUST`, "#f43f5e");
    }
    showDebrief(good, tag, text) {
      this.elDebriefToast.classList.remove("good", "bad", "visible");
      this.elDebriefToast.classList.add(good ? "good" : "bad", "visible");
      this.elDebriefTag.textContent = tag;
      this.elDebriefText.textContent = text;
      if (this.debriefTimeout !== null) {
        window.clearTimeout(this.debriefTimeout);
      }
      this.debriefTimeout = window.setTimeout(() => {
        this.elDebriefToast.classList.remove("visible");
      }, 3600);
    }
    checkEndConditions() {
      if (this.screen !== "playing") return;
      if (this.stats.trust <= 0) {
        this.finishShift(false);
      } else if (this.workdayRemaining <= 0) {
        this.finishShift(true);
      }
    }
    finishShift(survived) {
      this.screen = survived ? "complete" : "gameover";
      this.vfx.lensVisible = false;
      this.vfx.activeVerdict = null;
      this.persistProgress(survived);
      const accuracy = this.computeAccuracy();
      const mistakes = this.stats.scamsMissed + this.stats.falsePositives + this.stats.expiredCount;
      if (survived) {
        this.elEndKicker.textContent = "SHIFT COMPLETE \u2022 CIVIC DEFENSE BUREAU";
        this.elEndTitle.textContent = "WORKDAY COMPLETE";
        let rank = "RANK C \u2022 JUNIOR ANALYST";
        if (accuracy >= 92 && this.stats.trust >= 80) rank = "RANK S \u2022 ELITE FRAUD ANALYST";
        else if (accuracy >= 80 && this.stats.trust >= 60) rank = "RANK A \u2022 SENIOR INSPECTOR";
        else if (accuracy >= 65) rank = "RANK B \u2022 FIELD ANALYST";
        this.elEndRank.textContent = rank;
        this.elEndRank.classList.remove("danger");
        this.elEndSubtitle.textContent = `You defended the inbox through all 3 phases with ${this.stats.trust}% Reputation Trust remaining.`;
      } else {
        this.elEndKicker.textContent = "SECURITY BREACH WARNING";
        this.elEndTitle.textContent = "REPUTATION TRUST DEPLETED";
        this.elEndRank.textContent = "DESK SUSPENDED \u2022 RETRAIN & RETRY";
        this.elEndRank.classList.add("danger");
        this.elEndSubtitle.textContent = "Too many scams slipped through or legitimate notices were blocked/expired. Sweep all 3 forensic hotspots to spot subtle lookalikes!";
      }
      this.elSumScore.textContent = this.stats.score.toLocaleString();
      this.elSumAccuracy.textContent = `${accuracy}%`;
      this.elSumScams.textContent = String(this.stats.scamsCaught);
      this.elSumLegit.textContent = String(this.stats.legitApproved);
      this.elSumMistakes.textContent = String(mistakes);
      this.elSumStreak.textContent = `${this.stats.bestStreak}x`;
      this.elEndOverlay.classList.remove("hidden");
    }
    computeAccuracy() {
      const correct = this.stats.scamsCaught + this.stats.legitApproved;
      const total = correct + this.stats.scamsMissed + this.stats.falsePositives + this.stats.expiredCount;
      if (total === 0) return 100;
      return Math.round(correct / total * 100);
    }
    step(dt) {
      const clampedDt = Math.min(dt, 0.1);
      this.vfx.update(clampedDt);
      if (this.screen !== "playing" || this.paused) return;
      this.workdayRemaining = Math.max(0, this.workdayRemaining - clampedDt);
      this.phase = this.getPhaseForRemaining();
      this.spawnTimer -= clampedDt;
      if (this.spawnTimer <= 0) {
        this.spawnMessage(false);
        const baseCadence = this.phase === 1 ? 10.5 : this.phase === 2 ? 7.8 : 6;
        this.spawnTimer = baseCadence + Math.random() * 1.8;
      }
      let expiredAny = false;
      for (let i = this.queue.length - 1; i >= 0; i--) {
        const m = this.queue[i];
        m.timeRemaining -= clampedDt;
        if (m.timeRemaining <= 8 && !m.urgentAlerted) {
          m.urgentAlerted = true;
          this.sound.playUrgent();
        }
        if (m.timeRemaining <= 0) {
          this.queue.splice(i, 1);
          this.stats.expiredCount++;
          this.stats.streak = 0;
          const rect = this.elQueueList.getBoundingClientRect();
          this.applyTrustLoss(15, rect.left + rect.width * 0.5, rect.top + 80, "SLA EXPIRED");
          this.showDebrief(
            false,
            "MESSAGE EXPIRED (-15% TRUST)",
            `Countdown ran out on "${m.template.subject}".`
          );
          if (this.activeUid === m.uid) {
            this.activeUid = null;
            this.activeHotspot = null;
            this.vfx.activeVerdict = null;
          }
          expiredAny = true;
        }
      }
      if (expiredAny) {
        if (this.activeUid === null && this.queue.length > 0) {
          this.activeUid = this.queue[0].uid;
        }
        this.renderQueue();
        this.renderInspector();
      } else {
        this.updateQueueTimersInPlace();
      }
      this.renderHud();
      this.checkEndConditions();
    }
    renderHud() {
      this.elPhase.textContent = PHASE_LABELS[this.phase];
      const secs = Math.ceil(this.workdayRemaining);
      const mm = String(Math.floor(secs / 60)).padStart(2, "0");
      const ss = String(secs % 60).padStart(2, "0");
      this.elClock.textContent = `${mm}:${ss}`;
      this.elTrust.textContent = `${this.stats.trust}%`;
      this.elTrust.className = `stat-value ${this.stats.trust <= 30 ? "crimson" : this.stats.trust <= 60 ? "amber" : "emerald"}`;
      this.elTrustBar.style.width = `${this.stats.trust}%`;
      this.elTrustBar.className = `trust-bar-fill ${this.stats.trust <= 30 ? "danger" : this.stats.trust <= 60 ? "warn" : ""}`;
      this.vfx.trustRatio = this.stats.trust / this.stats.maxTrust;
      this.elScore.textContent = this.stats.score.toLocaleString();
      this.elStreak.textContent = `${this.stats.streak}x`;
      this.elQueueCount.textContent = String(this.queue.length);
    }
    renderQueue() {
      this.elQueueCount.textContent = String(this.queue.length);
      if (this.queue.length === 0) {
        this.elQueueList.innerHTML = '<div class="queue-empty">Inbox clear \u2014 next message arriving...</div>';
        return;
      }
      this.elQueueList.innerHTML = "";
      for (const item of this.queue) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "queue-item";
        btn.dataset.uid = String(item.uid);
        if (item.uid === this.activeUid) btn.classList.add("selected");
        if (item.timeRemaining <= 9) btn.classList.add("urgent");
        const pct = Math.max(0, Math.min(100, item.timeRemaining / item.maxTime * 100));
        const sev = item.timeRemaining <= 9 ? "danger" : item.timeRemaining <= 16 ? "warn" : "";
        btn.innerHTML = `
        <div class="queue-item-top">
          <span class="cat-tag cat-${item.template.category}">${this.escapeHtml(item.template.channelLabel)}</span>
          <span class="queue-timer ${sev}" data-timer-uid="${item.uid}">${Math.ceil(item.timeRemaining)}s</span>
        </div>
        <div class="queue-sender">${this.escapeHtml(item.template.senderName)}</div>
        <div class="queue-subject">${this.escapeHtml(item.template.subject)}</div>
        <div class="queue-bar-track">
          <div class="queue-bar-fill ${sev}" data-bar-uid="${item.uid}" style="width:${pct.toFixed(1)}%"></div>
        </div>
      `;
        btn.addEventListener("click", () => this.selectMessage(item.uid));
        this.elQueueList.appendChild(btn);
      }
    }
    updateQueueTimersInPlace() {
      for (const item of this.queue) {
        const pct = Math.max(0, Math.min(100, item.timeRemaining / item.maxTime * 100));
        const sev = item.timeRemaining <= 9 ? "danger" : item.timeRemaining <= 16 ? "warn" : "";
        const timerEl = this.elQueueList.querySelector(`[data-timer-uid="${item.uid}"]`);
        if (timerEl) {
          timerEl.textContent = `${Math.ceil(item.timeRemaining)}s`;
          timerEl.className = `queue-timer ${sev}`;
        }
        const barEl = this.elQueueList.querySelector(`[data-bar-uid="${item.uid}"]`);
        if (barEl) {
          barEl.style.width = `${pct.toFixed(1)}%`;
          barEl.className = `queue-bar-fill ${sev}`;
        }
        const rowEl = this.elQueueList.querySelector(`[data-uid="${item.uid}"]`);
        if (rowEl) {
          rowEl.classList.toggle("urgent", item.timeRemaining <= 9);
        }
        if (item.uid === this.activeUid) {
          this.elMsgTimer.textContent = `${Math.ceil(item.timeRemaining)}s`;
          this.elMsgTimer.className = `queue-timer ${sev}`;
        }
      }
    }
    renderInspector() {
      const active = this.getActiveMessage();
      const hasMsg = active !== null;
      this.elBtnQuarantine.disabled = !hasMsg;
      this.elBtnApprove.disabled = !hasMsg;
      if (!active) {
        this.elMsgCatTag.className = "cat-tag cat-billing";
        this.elMsgCatTag.textContent = "STANDBY";
        this.elMsgTimestamp.textContent = "\u2014";
        this.elMsgTimer.textContent = "\u2014";
        this.elMsgSubject.textContent = "Inbox Queue Clear";
        this.elMsgSenderName.textContent = "Monitoring incoming channels...";
        this.elMsgSenderAddr.textContent = "";
        this.elMsgBody.textContent = "Next consumer message will arrive momentarily.";
        this.elMsgActionLabel.textContent = "Standby";
        this.elMsgActionUrl.textContent = "\u2014";
        this.elMsgFinePrint.textContent = "\u2014";
        this.updateScanProgressPill(null);
        this.updateHotspotHighlightClasses();
        this.renderLensReadout(null);
        return;
      }
      const { template } = active;
      this.elMsgCatTag.className = `cat-tag cat-${template.category}`;
      this.elMsgCatTag.textContent = template.channelLabel;
      this.elMsgTimestamp.textContent = template.timestamp;
      this.elMsgTimer.textContent = `${Math.ceil(active.timeRemaining)}s`;
      this.elMsgSubject.textContent = template.subject;
      this.elMsgSenderName.textContent = template.senderName;
      this.elMsgSenderAddr.textContent = template.senderDisplay;
      this.elMsgBody.textContent = template.body;
      this.elMsgActionLabel.textContent = template.actionLabel;
      this.elMsgActionUrl.textContent = template.actionUrlDisplay;
      this.elMsgFinePrint.textContent = template.finePrint;
      this.updateScanProgressPill(active);
      this.updateHotspotHighlightClasses();
      this.renderLensReadout(null);
    }
    escapeHtml(str) {
      return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    getSnapshot() {
      const active = this.getActiveMessage();
      return {
        screen: this.screen,
        score: this.stats.score,
        lives: Math.ceil(this.stats.trust / 25),
        trust: this.stats.trust,
        streak: this.stats.streak,
        workdayRemaining: Number(this.workdayRemaining.toFixed(2)),
        phase: this.phase,
        queueCount: this.queue.length,
        activeMessageId: active ? active.template.id : null,
        magnifierEnabled: this.magnifierEnabled,
        paused: this.paused,
        player: {
          x: Math.round(this.vfx.pointerX),
          y: Math.round(this.vfx.pointerY),
          activeHotspot: this.activeHotspot
        },
        stats: { ...this.stats }
      };
    }
    registerWindowHandle() {
      const game = this;
      const handle = {
        get state() {
          return game.getSnapshot();
        },
        sim(seconds) {
          const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            game.step(dt);
          }
          game.vfx.render();
        },
        pause() {
          game.paused = true;
        },
        resume() {
          game.paused = false;
        },
        startGame() {
          game.startShift();
        },
        selectMessage(uid) {
          game.selectMessage(uid);
        },
        decide(action) {
          game.decide(action);
        },
        scanHotspot(hotspotId) {
          game.inspectHotspot(hotspotId);
        },
        setWorkdayDuration(seconds) {
          game.shiftDuration = Math.max(10, seconds);
          game.workdayRemaining = Math.min(game.workdayRemaining, game.shiftDuration);
          game.renderHud();
        }
      };
      window.game = handle;
    }
    loop = (now) => {
      const dt = Math.min(0.1, Math.max(0, (now - this.lastFrameMs) / 1e3));
      this.lastFrameMs = now;
      this.pollGamepad();
      this.step(dt);
      this.vfx.render();
      this.rafId = requestAnimationFrame(this.loop);
    };
  };
  document.addEventListener("DOMContentLoaded", () => {
    void document.fonts.ready.then(() => {
      new InboxFraudGame();
    });
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvY2FzZXMudHMiLCAiLi4vc3JjL3ZmeC50cyIsICIuLi9zcmMvbWFpbi50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5jb25zdCBTRlhfVFJBQ0tTID0ge1xuICBiZ206ICdhc3NldHMvYXVkaW8vY3liZXJfYmdtLm1wMycsXG4gIHNjYW46ICdhc3NldHMvYXVkaW8vc2Nhbl9ibGlwLndhdicsXG4gIHF1YXJhbnRpbmU6ICdhc3NldHMvYXVkaW8vcXVhcmFudGluZV9zdGFtcC53YXYnLFxuICBhcHByb3ZlOiAnYXNzZXRzL2F1ZGlvL2FwcHJvdmVfY2hpbWUud2F2JyxcbiAgdXJnZW50OiAnYXNzZXRzL2F1ZGlvL3VyZ2VudF9hbGVydC53YXYnLFxuICB0cnVzdERyb3A6ICdhc3NldHMvYXVkaW8vdHJ1c3RfZHJvcC53YXYnLFxuICBjbGljazogJ2Fzc2V0cy9hdWRpby91aV9jbGljay53YXYnLFxufSBhcyBjb25zdDtcblxuZXhwb3J0IGNsYXNzIFNvdW5kQ29udHJvbGxlciB7XG4gIHByaXZhdGUgbWFuYWdlcjogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLm1hbmFnZXIgPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMjgsXG4gICAgICBzZnhWb2x1bWU6IDAuNTUsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ2luYm94X2ZyYXVkX2luc3BlY3Rvcl9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDQ1LFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgcHJlbG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgYXdhaXQgdGhpcy5tYW5hZ2VyLmxvYWQoU0ZYX1RSQUNLUyk7XG4gIH1cblxuICB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLm1hbmFnZXIudW5sb2NrKCk7XG4gICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLm1hbmFnZXIucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMjgsIGZhZGVNczogNjAwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHBsYXlTY2FuKCk6IHZvaWQge1xuICAgIHRoaXMubWFuYWdlci5wbGF5U2Z4KCdzY2FuJywgeyB2b2x1bWU6IDAuNSwgaml0dGVyOiAwLjA2LCBtaW5HYXBNczogODAgfSk7XG4gIH1cblxuICBwbGF5UXVhcmFudGluZSgpOiB2b2lkIHtcbiAgICB0aGlzLm1hbmFnZXIucGxheVNmeCgncXVhcmFudGluZScsIHsgdm9sdW1lOiAwLjY1LCBqaXR0ZXI6IDAuMDMgfSk7XG4gIH1cblxuICBwbGF5QXBwcm92ZSgpOiB2b2lkIHtcbiAgICB0aGlzLm1hbmFnZXIucGxheVNmeCgnYXBwcm92ZScsIHsgdm9sdW1lOiAwLjYsIGppdHRlcjogMC4wMiB9KTtcbiAgfVxuXG4gIHBsYXlVcmdlbnQoKTogdm9pZCB7XG4gICAgdGhpcy5tYW5hZ2VyLnBsYXlTZngoJ3VyZ2VudCcsIHsgdm9sdW1lOiAwLjQ4LCBtaW5HYXBNczogMzUwIH0pO1xuICB9XG5cbiAgcGxheVRydXN0RHJvcCgpOiB2b2lkIHtcbiAgICB0aGlzLm1hbmFnZXIucGxheVNmeCgndHJ1c3REcm9wJywgeyB2b2x1bWU6IDAuNjIgfSk7XG4gIH1cblxuICBwbGF5Q2xpY2soKTogdm9pZCB7XG4gICAgdGhpcy5tYW5hZ2VyLnBsYXlTZngoJ2NsaWNrJywgeyB2b2x1bWU6IDAuNDIsIGppdHRlcjogMC4wNCB9KTtcbiAgfVxuXG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMubWFuYWdlci50b2dnbGVNdXRlKCk7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1hbmFnZXIuaXNNdXRlZCgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgTWVzc2FnZVRlbXBsYXRlIH0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBjb25zdCBNRVNTQUdFX0NBU0VTOiBNZXNzYWdlVGVtcGxhdGVbXSA9IFtcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09IFRJRVIgMTogTU9STklORyBUUklBR0UgPT09PT09PT09PT09PT09PT09PT09XG4gIHtcbiAgICBpZDogJ2Jhbmstc2NhbS12YXVsdGJhbmxjJyxcbiAgICB0aWVyOiAxLFxuICAgIGNhdGVnb3J5OiAnYmFuaycsXG4gICAgY2hhbm5lbExhYmVsOiAnQkFOSyBBTEVSVCcsXG4gICAgaXNTY2FtOiB0cnVlLFxuICAgIHNlbmRlck5hbWU6ICdWYXVsdEJhbmsgU2VjdXJpdHkgRGVzaycsXG4gICAgc2VuZGVyRGlzcGxheTogJ2FsZXJ0c0BzZWN1cmUtdmF1bHRiYW5sYy5jb20nLFxuICAgIHN1YmplY3Q6ICdVUkdFTlQ6IEFjY291bnQgTG9ja2VkIFx1MjAxNCBWZXJpZnkgV2l0aGluIDEwIE1pbnV0ZXMnLFxuICAgIHRpbWVzdGFtcDogJzA5OjA0IEFNJyxcbiAgICBib2R5OiAnVW51c3VhbCBzaWduLWluIGRldGVjdGVkIGZyb20gYW4gdW5yZWNvZ25pemVkIGRldmljZS4gVG8gcHJldmVudCBwZXJtYW5lbnQgc3VzcGVuc2lvbiBvZiB5b3VyIGNoZWNraW5nIGJhbGFuY2UsIGNvbmZpcm0geW91ciBjYXJkIFBJTiBhbmQgbG9naW4gY3JlZGVudGlhbHMgaW1tZWRpYXRlbHkuJyxcbiAgICBhY3Rpb25MYWJlbDogJ1VubG9jayBBY2NvdW50IE5vdycsXG4gICAgYWN0aW9uVXJsRGlzcGxheTogJ2h0dHBzOi8vc2VjdXJlLXZhdWx0YmFubGMuY29tL3ZlcmlmeS1waW4nLFxuICAgIGZpbmVQcmludDogJ0ZhaWx1cmUgdG8gdmVyaWZ5IHdpdGhpbiAxMCBtaW51dGVzIHdpbGwgZnJlZXplIGFsbCBvdXRnb2luZyB0cmFuc2ZlcnMgYW5kIGluY3VyIGEgJDc1IGNvbXBsaWFuY2UgcmVhY3RpdmF0aW9uIGZlZS4nLFxuICAgIGV4cGxhbmF0aW9uOiAnU3Bvb2ZlZCBkb21haW4gXCJ2YXVsdGJhbmxjLmNvbVwiIHVzZXMgXCJsY1wiIHRvIG1pbWljIFwia1wiLCBhbmQgbGVnaXRpbWF0ZSBiYW5rcyBuZXZlciBhc2sgZm9yIHlvdXIgUElOIHZpYSBlbWFpbC4nLFxuICAgIGhvdHNwb3RzOiB7XG4gICAgICBzZW5kZXI6IHtcbiAgICAgICAgaWQ6ICdzZW5kZXInLFxuICAgICAgICBsYWJlbDogJ1NFTkRFUiBIRUFERVInLFxuICAgICAgICB2ZXJkaWN0OiAnZGFuZ2VyJyxcbiAgICAgICAgYmFkZ2U6ICdTUE9PRkVEIERPTUFJTicsXG4gICAgICAgIGhlYWRsaW5lOiAnTG9va2FsaWtlIHR5cG8tc3F1YXR0ZWQgc2VuZGVyIGRvbWFpbicsXG4gICAgICAgIGRldGFpbDogJ09mZmljaWFsIGRvbWFpbiBpcyB2YXVsdGJhbmsuY29tLiBMZXR0ZXJzIFwibGNcIiBpbWl0YXRlIFwia1wiLiBTUEYvREtJTSBmYWlsZWQuJyxcbiAgICAgICAgdXJsU2VnbWVudHM6IFtcbiAgICAgICAgICB7IHRleHQ6ICdhbGVydHNAc2VjdXJlLXZhdWx0YmFuJyB9LFxuICAgICAgICAgIHsgdGV4dDogJ2xjJywgc3Bvb2Y6IHRydWUgfSxcbiAgICAgICAgICB7IHRleHQ6ICcuY29tJyB9LFxuICAgICAgICBdLFxuICAgICAgICBkb21haW5NZXRhOiAnUmVnaXN0ZXJlZCAzIGRheXMgYWdvIFx1MjAyMiBES0lNOiBGQUlMJyxcbiAgICAgIH0sXG4gICAgICBsaW5rOiB7XG4gICAgICAgIGlkOiAnbGluaycsXG4gICAgICAgIGxhYmVsOiAnQUNUSU9OIFVSTCcsXG4gICAgICAgIHZlcmRpY3Q6ICdkYW5nZXInLFxuICAgICAgICBiYWRnZTogJ0NSRURFTlRJQUwgUEhJU0gnLFxuICAgICAgICBoZWFkbGluZTogJ1JlZGlyZWN0cyB0byBjcmVkZW50aWFsIGhhcnZlc3RpbmcgZm9ybScsXG4gICAgICAgIGRldGFpbDogJ0Rlc3RpbmF0aW9uIHJlcXVlc3RzIGRlYml0IFBJTiBhbmQgcGFzc3dvcmQgb24gYW4gdW52ZXJpZmllZCBvZmZzaG9yZSBob3N0LicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbXG4gICAgICAgICAgeyB0ZXh0OiAnaHR0cHM6Ly9zZWN1cmUtdmF1bHRiYW4nIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnbGMnLCBzcG9vZjogdHJ1ZSB9LFxuICAgICAgICAgIHsgdGV4dDogJy5jb20vdmVyaWZ5LXBpbicgfSxcbiAgICAgICAgXSxcbiAgICAgICAgZG9tYWluTWV0YTogJ01pc21hdGNoIHZzLiBWYXVsdEJhbmsgT2ZmaWNpYWwgUmVnaXN0cnknLFxuICAgICAgfSxcbiAgICAgIGZpbmVwcmludDoge1xuICAgICAgICBpZDogJ2ZpbmVwcmludCcsXG4gICAgICAgIGxhYmVsOiAnVVJHRU5DWSBDTEFVU0UnLFxuICAgICAgICB2ZXJkaWN0OiAnd2FybmluZycsXG4gICAgICAgIGJhZGdlOiAnQVJUSUZJQ0lBTCBVUkdFTkNZJyxcbiAgICAgICAgaGVhZGxpbmU6ICdDb2VyY2l2ZSAxMC1taW51dGUgZGVhZGxpbmUgJiBmYWtlIGZlZScsXG4gICAgICAgIGRldGFpbDogJ1NjYW1tZXJzIG1hbnVmYWN0dXJlIHBhbmljIGFuZCBmYWtlIHJlYWN0aXZhdGlvbiBmaW5lcyB0byBieXBhc3MgY2FyZWZ1bCBjaGVja2luZy4nLFxuICAgICAgfSxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICdjcnlwdG8tc2NhbS1ub3ZhY29pbicsXG4gICAgdGllcjogMSxcbiAgICBjYXRlZ29yeTogJ2NyeXB0bycsXG4gICAgY2hhbm5lbExhYmVsOiAnQ1JZUFRPJyxcbiAgICBpc1NjYW06IHRydWUsXG4gICAgc2VuZGVyTmFtZTogJ05vdmFDb2luIEZvdW5kZXJzIEV2ZW50JyxcbiAgICBzZW5kZXJEaXNwbGF5OiAnYWlyZHJvcEBuMHZhY29pbi1ib251cy54eXonLFxuICAgIHN1YmplY3Q6ICcyWCBDb21tdW5pdHkgR2l2ZWF3YXkhIFNlbmQgMC4yIE5WQywgR2V0IDAuNCBCYWNrJyxcbiAgICB0aW1lc3RhbXA6ICcwOToxMSBBTScsXG4gICAgYm9keTogJ1RvIGNlbGVicmF0ZSBvdXIgNS1taWxsaW9uIHdhbGxldCBtaWxlc3RvbmUsIHRoZSBOb3ZhQ29pbiBGb3VuZGF0aW9uIGlzIGRvdWJsaW5nIGV2ZXJ5IGRlcG9zaXQgc2VudCB0byBvdXIgdmVyaWZpY2F0aW9uIHBvb2wgZm9yIHRoZSBuZXh0IDMwIG1pbnV0ZXMhJyxcbiAgICBhY3Rpb25MYWJlbDogJ0NsYWltIDJYIEdpdmVhd2F5JyxcbiAgICBhY3Rpb25VcmxEaXNwbGF5OiAnaHR0cHM6Ly9uMHZhY29pbi1ib251cy54eXovZG91YmxlLXBvb2wnLFxuICAgIGZpbmVQcmludDogJ0RlcG9zaXRzIGFyZSBwcm9jZXNzZWQgdmlhIHNtYXJ0LWNvbnRyYWN0IHJlbGF5LiBUcmFuc2FjdGlvbnMgYXJlIGZpbmFsIGFuZCBub24tcmVmdW5kYWJsZSBvbmNlIGJyb2FkY2FzdC4nLFxuICAgIGV4cGxhbmF0aW9uOiAnQ2xhc3NpYyBcInNlbmQgY3J5cHRvIHRvIGdldCBkb3VibGUgYmFja1wiIGdpdmVhd2F5IHNjYW0gb24gYSB6ZXJvLXN1YnN0aXR1dGVkIGRvbWFpbiAobjB2YWNvaW4tYm9udXMueHl6KS4nLFxuICAgIGhvdHNwb3RzOiB7XG4gICAgICBzZW5kZXI6IHtcbiAgICAgICAgaWQ6ICdzZW5kZXInLFxuICAgICAgICBsYWJlbDogJ1NFTkRFUiBIRUFERVInLFxuICAgICAgICB2ZXJkaWN0OiAnZGFuZ2VyJyxcbiAgICAgICAgYmFkZ2U6ICdTUE9PRkVEIERPTUFJTicsXG4gICAgICAgIGhlYWRsaW5lOiAnRGlnaXQgXCIwXCIgcmVwbGFjZXMgbGV0dGVyIFwib1wiIGluIGJyYW5kIG5hbWUnLFxuICAgICAgICBkZXRhaWw6ICdPZmZpY2lhbCBOb3ZhQ29pbiB1c2VzIG5vdmFjb2luLm9yZywgbmV2ZXIgXCIueHl6XCIgcHJvbW90aW9uYWwgZG9tYWlucy4nLFxuICAgICAgICB1cmxTZWdtZW50czogW1xuICAgICAgICAgIHsgdGV4dDogJ2FpcmRyb3BAbicgfSxcbiAgICAgICAgICB7IHRleHQ6ICcwJywgc3Bvb2Y6IHRydWUgfSxcbiAgICAgICAgICB7IHRleHQ6ICd2YWNvaW4tYm9udXMnIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnLnh5eicsIHNwb29mOiB0cnVlIH0sXG4gICAgICAgIF0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdSZWdpc3RlcmVkIDE5IGhvdXJzIGFnbyBcdTIwMjIgSGlnaCBSaXNrIFRMRCcsXG4gICAgICB9LFxuICAgICAgbGluazoge1xuICAgICAgICBpZDogJ2xpbmsnLFxuICAgICAgICBsYWJlbDogJ1BBWU1FTlQgUkVRVUVTVCcsXG4gICAgICAgIHZlcmRpY3Q6ICdkYW5nZXInLFxuICAgICAgICBiYWRnZTogJ1dBTExFVCBEUkFJTkVSJyxcbiAgICAgICAgaGVhZGxpbmU6ICdSZXF1ZXN0cyBpcnJldmVyc2libGUgdXBmcm9udCBjcnlwdG8gdHJhbnNmZXInLFxuICAgICAgICBkZXRhaWw6ICdObyBsZWdpdGltYXRlIGdpdmVhd2F5IHJlcXVpcmVzIHNlbmRpbmcgY3J5cHRvY3VycmVuY3kgZmlyc3QgdG8gXCJ2ZXJpZnlcIiBhIHdhbGxldC4nLFxuICAgICAgICB1cmxTZWdtZW50czogW1xuICAgICAgICAgIHsgdGV4dDogJ2h0dHBzOi8vbicgfSxcbiAgICAgICAgICB7IHRleHQ6ICcwJywgc3Bvb2Y6IHRydWUgfSxcbiAgICAgICAgICB7IHRleHQ6ICd2YWNvaW4tYm9udXMueHl6L2RvdWJsZS1wb29sJyB9LFxuICAgICAgICBdLFxuICAgICAgICBkb21haW5NZXRhOiAnRmxhZ2dlZCBieSBDaXZpYyBGcmF1ZCBCbGFja2xpc3QnLFxuICAgICAgfSxcbiAgICAgIGZpbmVwcmludDoge1xuICAgICAgICBpZDogJ2ZpbmVwcmludCcsXG4gICAgICAgIGxhYmVsOiAnRklORSBQUklOVCcsXG4gICAgICAgIHZlcmRpY3Q6ICdkYW5nZXInLFxuICAgICAgICBiYWRnZTogJ0lSUkVWRVJTSUJMRSBMT1NTJyxcbiAgICAgICAgaGVhZGxpbmU6ICdOb24tcmVmdW5kYWJsZSB0cmFuc2ZlciB3YWl2ZXInLFxuICAgICAgICBkZXRhaWw6ICdPbmNlIHNlbnQgb24tY2hhaW4sIHN0b2xlbiBmdW5kcyBjYW5ub3QgYmUgcmV2ZXJzZWQgb3IgcmVjb3ZlcmVkLicsXG4gICAgICB9LFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ2JpbGxpbmctbGVnaXQtbm9ydGhzdGFyJyxcbiAgICB0aWVyOiAxLFxuICAgIGNhdGVnb3J5OiAnYmlsbGluZycsXG4gICAgY2hhbm5lbExhYmVsOiAnQklMTElORycsXG4gICAgaXNTY2FtOiBmYWxzZSxcbiAgICBzZW5kZXJOYW1lOiAnTm9ydGhTdGFyIEdyaWQgRWxlY3RyaWMnLFxuICAgIHNlbmRlckRpc3BsYXk6ICdiaWxsaW5nQG5vcnRoc3Rhci1ncmlkLmNvbScsXG4gICAgc3ViamVjdDogJ1lvdXIgTW9udGhseSBFbGVjdHJpYyBTdGF0ZW1lbnQgKCNOUy00ODIxOSkgSXMgUmVhZHknLFxuICAgIHRpbWVzdGFtcDogJzA5OjE4IEFNJyxcbiAgICBib2R5OiAnWW91ciBPY3RvYmVyIGVsZWN0cmljaXR5IHN0YXRlbWVudCAoJDg0LjIwKSBpcyBhdmFpbGFibGUgaW4geW91ciBhY2NvdW50IHBvcnRhbC4gQXV0by1wYXkgaXMgc2NoZWR1bGVkIGZvciBOb3ZlbWJlciAxMi4gTm8gYWN0aW9uIGlzIHJlcXVpcmVkIHVubGVzcyB5b3Ugd2lzaCB0byBjaGFuZ2UgcGF5bWVudCBzZXR0aW5ncy4nLFxuICAgIGFjdGlvbkxhYmVsOiAnVmlldyBTdGF0ZW1lbnQgUERGJyxcbiAgICBhY3Rpb25VcmxEaXNwbGF5OiAnaHR0cHM6Ly9wb3J0YWwubm9ydGhzdGFyLWdyaWQuY29tL3N0YXRlbWVudHMnLFxuICAgIGZpbmVQcmludDogJ1F1ZXN0aW9ucz8gQ2FsbCB0aGUgbnVtYmVyIG9uIHRoZSBiYWNrIG9mIHlvdXIgbWV0ZXIgY2FyZCBvciB2aXNpdCBub3J0aHN0YXItZ3JpZC5jb20gZGlyZWN0bHkuIFdlIG5ldmVyIGFzayBmb3IgcGFzc3dvcmRzIGJ5IGVtYWlsLicsXG4gICAgZXhwbGFuYXRpb246ICdWZXJpZmllZCBvZmZpY2lhbCB1dGlsaXR5IGJpbGxpbmcgbm90aWNlIHdpdGggbWF0Y2hpbmcgZG9tYWluLCBES0lNIHBhc3MsIGFuZCBubyBjb2VyY2l2ZSB1cmdlbmN5LicsXG4gICAgaG90c3BvdHM6IHtcbiAgICAgIHNlbmRlcjoge1xuICAgICAgICBpZDogJ3NlbmRlcicsXG4gICAgICAgIGxhYmVsOiAnU0VOREVSIEhFQURFUicsXG4gICAgICAgIHZlcmRpY3Q6ICdzYWZlJyxcbiAgICAgICAgYmFkZ2U6ICdWRVJJRklFRCBET01BSU4nLFxuICAgICAgICBoZWFkbGluZTogJ0F1dGhlbnRpY2F0ZWQgTm9ydGhTdGFyIEdyaWQgdXRpbGl0eSBkb21haW4nLFxuICAgICAgICBkZXRhaWw6ICdTUEYsIERLSU0sIGFuZCBETUFSQyBhbGwgcGFzcy4gRG9tYWluIHJlZ2lzdGVyZWQgc2luY2UgMjAxMS4nLFxuICAgICAgICB1cmxTZWdtZW50czogW3sgdGV4dDogJ2JpbGxpbmdAbm9ydGhzdGFyLWdyaWQuY29tJyB9XSxcbiAgICAgICAgZG9tYWluTWV0YTogJ1ZlcmlmaWVkIENpdmljIFV0aWxpdHkgXHUyMDIyIERLSU06IFBBU1MnLFxuICAgICAgfSxcbiAgICAgIGxpbms6IHtcbiAgICAgICAgaWQ6ICdsaW5rJyxcbiAgICAgICAgbGFiZWw6ICdBQ1RJT04gVVJMJyxcbiAgICAgICAgdmVyZGljdDogJ3NhZmUnLFxuICAgICAgICBiYWRnZTogJ09GRklDSUFMIFBPUlRBTCcsXG4gICAgICAgIGhlYWRsaW5lOiAnTWF0Y2hlcyB2ZXJpZmllZCBIVFRQUyB1dGlsaXR5IHBvcnRhbCcsXG4gICAgICAgIGRldGFpbDogJ0NsZWFuIHN1YmRvbWFpbiBvbiBub3J0aHN0YXItZ3JpZC5jb20gd2l0aCB2YWxpZCBFViBUTFMgY2VydGlmaWNhdGUuJyxcbiAgICAgICAgdXJsU2VnbWVudHM6IFt7IHRleHQ6ICdodHRwczovL3BvcnRhbC5ub3J0aHN0YXItZ3JpZC5jb20vc3RhdGVtZW50cycgfV0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdUTFMgVmFsaWQgXHUyMDIyIEV4YWN0IERvbWFpbiBNYXRjaCcsXG4gICAgICB9LFxuICAgICAgZmluZXByaW50OiB7XG4gICAgICAgIGlkOiAnZmluZXByaW50JyxcbiAgICAgICAgbGFiZWw6ICdGSU5FIFBSSU5UJyxcbiAgICAgICAgdmVyZGljdDogJ3NhZmUnLFxuICAgICAgICBiYWRnZTogJ1NUQU5EQVJEIE5PVElDRScsXG4gICAgICAgIGhlYWRsaW5lOiAnVHJhbnNwYXJlbnQgYXV0by1wYXkgZGF0ZSwgbm8gaGlkZGVuIGZlZXMnLFxuICAgICAgICBkZXRhaWw6ICdFbmNvdXJhZ2VzIGluZGVwZW5kZW50IHZlcmlmaWNhdGlvbiBhbmQgc2V0cyBubyBhcnRpZmljaWFsIGNvdW50ZG93bi4nLFxuICAgICAgfSxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICdzbXMtc2NhbS1xdWlja3BhcmNlbCcsXG4gICAgdGllcjogMSxcbiAgICBjYXRlZ29yeTogJ3NtcycsXG4gICAgY2hhbm5lbExhYmVsOiAnU01TIFRFWFQnLFxuICAgIGlzU2NhbTogdHJ1ZSxcbiAgICBzZW5kZXJOYW1lOiAnUXVpY2tQYXJjZWwgRGVsaXZlcnknLFxuICAgIHNlbmRlckRpc3BsYXk6ICcrMSAoNTU1KSAwMTktODg0MiBbVW52ZXJpZmllZCBTTVNdJyxcbiAgICBzdWJqZWN0OiAnUGFja2FnZSBIZWxkOiAkMS45OSBDdXN0b21zIEZlZSBSZXF1aXJlZCBUb2RheScsXG4gICAgdGltZXN0YW1wOiAnMDk6MjQgQU0nLFxuICAgIGJvZHk6ICdRdWlja1BhcmNlbDogWW91ciBwYXJjZWwgI1FQOTkyIGNhbm5vdCBiZSBkZWxpdmVyZWQgZHVlIHRvIGFuIGluY29tcGxldGUgc3RyZWV0IGNvZGUuIFBheSAkMS45OSByZWRlbGl2ZXJ5IGZlZSB3aXRoaW4gMiBob3VycyBvciBwYWNrYWdlIHJldHVybnMgdG8gc2VuZGVyLicsXG4gICAgYWN0aW9uTGFiZWw6ICdQYXkgJDEuOTkgRmVlJyxcbiAgICBhY3Rpb25VcmxEaXNwbGF5OiAnaHR0cDovL3F1aWNrcGFyY2UxLWZlZXMubmV0L3BheScsXG4gICAgZmluZVByaW50OiAnQnkgZW50ZXJpbmcgY2FyZCBkZXRhaWxzIHlvdSBhZ3JlZSB0byBhICQ0OS45NS9tbyBWSVAgUGFyY2VsIENsdWIgbWVtYmVyc2hpcCBiaWxsZWQgYXV0b21hdGljYWxseSBhZnRlciAyNCBob3Vycy4nLFxuICAgIGV4cGxhbmF0aW9uOiAnU21pc2hpbmcgc2NhbSEgVXNlcyBcIjFcIiBpbnN0ZWFkIG9mIFwibFwiIGluIHF1aWNrcGFyY2UxLWZlZXMubmV0IGFuZCBoaWRlcyBhICQ0OS45NS9tbyByZWN1cnJpbmcgY2FyZCB0cmFwLicsXG4gICAgaG90c3BvdHM6IHtcbiAgICAgIHNlbmRlcjoge1xuICAgICAgICBpZDogJ3NlbmRlcicsXG4gICAgICAgIGxhYmVsOiAnU01TIE9SSUdJTicsXG4gICAgICAgIHZlcmRpY3Q6ICdkYW5nZXInLFxuICAgICAgICBiYWRnZTogJ1VOVkVSSUZJRUQgTlVNQkVSJyxcbiAgICAgICAgaGVhZGxpbmU6ICdSYW5kb20gY29uc3VtZXIgcGhvbmUgbnVtYmVyLCBub3Qgb2ZmaWNpYWwgc2hvcnQgY29kZScsXG4gICAgICAgIGRldGFpbDogJ1F1aWNrUGFyY2VsIHNlbmRzIGFsZXJ0cyBvbmx5IGZyb20gdmVyaWZpZWQgc2hvcnQgY29kZSA3ODQyNS4nLFxuICAgICAgICBkb21haW5NZXRhOiAnQnVsayBWb0lQIEJ1cm5lciBOdW1iZXInLFxuICAgICAgfSxcbiAgICAgIGxpbms6IHtcbiAgICAgICAgaWQ6ICdsaW5rJyxcbiAgICAgICAgbGFiZWw6ICdBQ1RJT04gVVJMJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnU1BPT0ZFRCBET01BSU4nLFxuICAgICAgICBoZWFkbGluZTogJ0luc2VjdXJlIEhUVFAgbGluayB3aXRoIGRpZ2l0IFwiMVwiIGZvciBcImxcIicsXG4gICAgICAgIGRldGFpbDogJ09mZmljaWFsIGRvbWFpbiBpcyBxdWlja3BhcmNlbC5jb20uIFRoaXMgbGluayBzdGVhbHMgY3JlZGl0IGNhcmQgaW5mby4nLFxuICAgICAgICB1cmxTZWdtZW50czogW1xuICAgICAgICAgIHsgdGV4dDogJ2h0dHA6Ly8nLCBzcG9vZjogdHJ1ZSB9LFxuICAgICAgICAgIHsgdGV4dDogJ3F1aWNrcGFyY2UnIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnMS1mZWVzLm5ldCcsIHNwb29mOiB0cnVlIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnL3BheScgfSxcbiAgICAgICAgXSxcbiAgICAgICAgZG9tYWluTWV0YTogJ05vIEhUVFBTIFx1MjAyMiBSZWdpc3RlcmVkIDEyIGhvdXJzIGFnbycsXG4gICAgICB9LFxuICAgICAgZmluZXByaW50OiB7XG4gICAgICAgIGlkOiAnZmluZXByaW50JyxcbiAgICAgICAgbGFiZWw6ICdGSU5FIFBSSU5UJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnSElEREVOIFNVQlNDUklQVElPTicsXG4gICAgICAgIGhlYWRsaW5lOiAnQnVyaWVkICQ0OS45NS9tb250aCByZWN1cnJpbmcgY2hhcmdlIScsXG4gICAgICAgIGRldGFpbDogJ1RoZSB0aW55IFwiJDEuOTkgZmVlXCIgc2VjcmV0bHkgZW5yb2xscyB5b3VyIGNhcmQgaW50byBhbiBleHBlbnNpdmUgbW9udGhseSB0cmFwLicsXG4gICAgICB9LFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ2JucGwtc2NhbS1zcGxpdGNhcnQnLFxuICAgIHRpZXI6IDEsXG4gICAgY2F0ZWdvcnk6ICdibnBsJyxcbiAgICBjaGFubmVsTGFiZWw6ICdCTlBMIC8gU1VCJyxcbiAgICBpc1NjYW06IHRydWUsXG4gICAgc2VuZGVyTmFtZTogJ1NwbGl0Q2FydCBJbnN0YW50IFByb21vJyxcbiAgICBzZW5kZXJEaXNwbGF5OiAnb2ZmZXJzQHNwbGl0Y2FydC1wcm9tby1kZWFscy5jbycsXG4gICAgc3ViamVjdDogJzAlIEludGVyZXN0IEZvcmV2ZXIhIFNwbGl0IFlvdXIgJDQwMCBTbmVha2VycyBUb2RheScsXG4gICAgdGltZXN0YW1wOiAnMDk6MzMgQU0nLFxuICAgIGJvZHk6ICdBcHByb3ZlZCBpbnN0YW50bHkgd2l0aCB6ZXJvIGNyZWRpdCBjaGVjayEgUGF5IGp1c3QgJDI1IHRvZGF5IGFuZCBlbmpveSBlZmZvcnRsZXNzIG1vbnRobHkgcGF5bWVudHMgd2l0aCBvdXIgYWR2ZXJ0aXNlZCAwJSBpbnRyb2R1Y3RvcnkgaGVhZGxpbmUgcmF0ZS4nLFxuICAgIGFjdGlvbkxhYmVsOiAnQWNjZXB0IEluc3RhbnQgUGxhbicsXG4gICAgYWN0aW9uVXJsRGlzcGxheTogJ2h0dHBzOi8vc3BsaXRjYXJ0LXByb21vLWRlYWxzLmNvL3NpZ24nLFxuICAgIGZpbmVQcmludDogJyowJSBhcHBsaWVzIG9ubHkgZm9yIDE0IGRheXMuIFVucGFpZCBiYWxhbmNlIHRyaWdnZXJzIDM5LjklIHJldHJvYWN0aXZlIEFQUiBmcm9tIGRheSAxIHBsdXMgYSAkMTkuOTUgbW9udGhseSBhY2NvdW50IHNlcnZpY2luZyBmZWUuJyxcbiAgICBleHBsYW5hdGlvbjogJ1ByZWRhdG9yeSBCTlBMIHRyYXAhIEhlYWRsaW5lIGNsYWltcyBcIjAlIEZvcmV2ZXJcIiB3aGlsZSBmaW5lIHByaW50IGhpZGVzIDM5LjklIHJldHJvYWN0aXZlIEFQUiBhbmQgJDE5Ljk1L21vIGZlZXMuJyxcbiAgICBob3RzcG90czoge1xuICAgICAgc2VuZGVyOiB7XG4gICAgICAgIGlkOiAnc2VuZGVyJyxcbiAgICAgICAgbGFiZWw6ICdTRU5ERVIgSEVBREVSJyxcbiAgICAgICAgdmVyZGljdDogJ3dhcm5pbmcnLFxuICAgICAgICBiYWRnZTogJ1RISVJELVBBUlRZIEJST0tFUicsXG4gICAgICAgIGhlYWRsaW5lOiAnTm90IHNlbnQgZnJvbSBvZmZpY2lhbCBzcGxpdGNhcnQuY29tJyxcbiAgICAgICAgZGV0YWlsOiAnVXNlcyBhbiBhZ2dyZXNzaXZlIGxlYWQtYnJva2VyIGRvbWFpbiByYXRoZXIgdGhhbiBhbiBhY2NyZWRpdGVkIGxlbmRlci4nLFxuICAgICAgICB1cmxTZWdtZW50czogW1xuICAgICAgICAgIHsgdGV4dDogJ29mZmVyc0BzcGxpdGNhcnQnIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnLXByb21vLWRlYWxzLmNvJywgc3Bvb2Y6IHRydWUgfSxcbiAgICAgICAgXSxcbiAgICAgICAgZG9tYWluTWV0YTogJ1VuYWNjcmVkaXRlZCBNYXJrZXRpbmcgUmVsYXknLFxuICAgICAgfSxcbiAgICAgIGxpbms6IHtcbiAgICAgICAgaWQ6ICdsaW5rJyxcbiAgICAgICAgbGFiZWw6ICdQQVlNRU5UIFRFUk1TJyxcbiAgICAgICAgdmVyZGljdDogJ3dhcm5pbmcnLFxuICAgICAgICBiYWRnZTogJ0RFQ0VQVElWRSBPRkZFUicsXG4gICAgICAgIGhlYWRsaW5lOiAnT25lLWNsaWNrIGJpbmRpbmcgbG9hbiBhZ3JlZW1lbnQnLFxuICAgICAgICBkZXRhaWw6ICdCeXBhc3NlcyBzdGFuZGFyZCBUcnV0aC1pbi1MZW5kaW5nIGRpc2Nsb3N1cmUgc3VtbWFyeS4nLFxuICAgICAgICB1cmxTZWdtZW50czogW1xuICAgICAgICAgIHsgdGV4dDogJ2h0dHBzOi8vc3BsaXRjYXJ0JyB9LFxuICAgICAgICAgIHsgdGV4dDogJy1wcm9tby1kZWFscy5jbycsIHNwb29mOiB0cnVlIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnL3NpZ24nIH0sXG4gICAgICAgIF0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdNaXNzaW5nIExlbmRlciBMaWNlbnNlIElEJyxcbiAgICAgIH0sXG4gICAgICBmaW5lcHJpbnQ6IHtcbiAgICAgICAgaWQ6ICdmaW5lcHJpbnQnLFxuICAgICAgICBsYWJlbDogJ0ZJTkUgUFJJTlQnLFxuICAgICAgICB2ZXJkaWN0OiAnZGFuZ2VyJyxcbiAgICAgICAgYmFkZ2U6ICdQUkVEQVRPUlkgQVBSIFRSQVAnLFxuICAgICAgICBoZWFkbGluZTogJzM5LjklIHJldHJvYWN0aXZlIGludGVyZXN0ICsgJDE5Ljk1L21vIGZlZScsXG4gICAgICAgIGRldGFpbDogJ0NvbnRyYWRpY3RzIHRoZSBcIjAlIEZvcmV2ZXJcIiBoZWFkbGluZSB3aXRoIGRlZmVycmVkIGludGVyZXN0IHBlbmFsdGllcy4nLFxuICAgICAgfSxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICdiaWxsaW5nLWxlZ2l0LW1ldHJvd2F0ZXInLFxuICAgIHRpZXI6IDEsXG4gICAgY2F0ZWdvcnk6ICdiaWxsaW5nJyxcbiAgICBjaGFubmVsTGFiZWw6ICdCSUxMSU5HJyxcbiAgICBpc1NjYW06IGZhbHNlLFxuICAgIHNlbmRlck5hbWU6ICdNZXRyb1dhdGVyIENpdmljIFV0aWxpdGllcycsXG4gICAgc2VuZGVyRGlzcGxheTogJ25vdGljZXNAbWV0cm93YXRlci5nb3YnLFxuICAgIHN1YmplY3Q6ICdRdWFydGVybHkgV2F0ZXIgVXNhZ2UgU3VtbWFyeSAmIENvbnNlcnZhdGlvbiBUaXAnLFxuICAgIHRpbWVzdGFtcDogJzA5OjQyIEFNJyxcbiAgICBib2R5OiAnWW91ciBxdWFydGVybHkgd2F0ZXIgdXNhZ2UgZHJvcHBlZCA4JSBjb21wYXJlZCB0byBsYXN0IHN1bW1lci4gQ3VycmVudCBiYWxhbmNlIG9mICQ0MS41MCBpcyBkdWUgaW4gMjEgZGF5cyB2aWEgeW91ciBzdGFuZGFyZCBtdW5pY2lwYWwgcG9ydGFsLicsXG4gICAgYWN0aW9uTGFiZWw6ICdPcGVuIENpdmljIFBvcnRhbCcsXG4gICAgYWN0aW9uVXJsRGlzcGxheTogJ2h0dHBzOi8vYmlsbGluZy5tZXRyb3dhdGVyLmdvdi9zdW1tYXJ5JyxcbiAgICBmaW5lUHJpbnQ6ICdPZmZpY2lhbCBtdW5pY2lwYWwgY29tbXVuaWNhdGlvbi4gTGF0ZSBmZWUgb2YgJDMgYXBwbGllcyBvbmx5IGFmdGVyIHRoZSAyMS1kYXkgZ3JhY2UgcGVyaW9kOyBubyB0aGlyZC1wYXJ0eSBjb2xsZWN0aW9uIGxpbmtzLicsXG4gICAgZXhwbGFuYXRpb246ICdMZWdpdGltYXRlIG11bmljaXBhbCB1dGlsaXR5IG5vdGljZSBmcm9tIGEgdmVyaWZpZWQgLmdvdiBkb21haW4gd2l0aCBjbGVhciwgZmFpciBwYXltZW50IHRlcm1zLicsXG4gICAgaG90c3BvdHM6IHtcbiAgICAgIHNlbmRlcjoge1xuICAgICAgICBpZDogJ3NlbmRlcicsXG4gICAgICAgIGxhYmVsOiAnU0VOREVSIEhFQURFUicsXG4gICAgICAgIHZlcmRpY3Q6ICdzYWZlJyxcbiAgICAgICAgYmFkZ2U6ICdWRVJJRklFRCAuR09WJyxcbiAgICAgICAgaGVhZGxpbmU6ICdBdXRoZW50aWNhdGVkIG11bmljaXBhbCAuZ292IGRvbWFpbicsXG4gICAgICAgIGRldGFpbDogJ1N0cmljdCBnb3Zlcm5tZW50IHJlZ2lzdHJ5IHZlcmlmaWNhdGlvbiArIERNQVJDIGVuZm9yY2UgcG9saWN5LicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbeyB0ZXh0OiAnbm90aWNlc0BtZXRyb3dhdGVyLmdvdicgfV0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdWZXJpZmllZCBHb3Zlcm5tZW50IEVudGl0eSBcdTIwMjIgREtJTTogUEFTUycsXG4gICAgICB9LFxuICAgICAgbGluazoge1xuICAgICAgICBpZDogJ2xpbmsnLFxuICAgICAgICBsYWJlbDogJ0FDVElPTiBVUkwnLFxuICAgICAgICB2ZXJkaWN0OiAnc2FmZScsXG4gICAgICAgIGJhZGdlOiAnVkVSSUZJRUQgUE9SVEFMJyxcbiAgICAgICAgaGVhZGxpbmU6ICdEaXJlY3Qgb2ZmaWNpYWwgbXVuaWNpcGFsIGJpbGxpbmcgVVJMJyxcbiAgICAgICAgZGV0YWlsOiAnTWF0Y2hlcyBtZXRyb3dhdGVyLmdvdiB3aXRoIHZhbGlkIEhUVFBTIGNlcnRpZmljYXRlLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbeyB0ZXh0OiAnaHR0cHM6Ly9iaWxsaW5nLm1ldHJvd2F0ZXIuZ292L3N1bW1hcnknIH1dLFxuICAgICAgICBkb21haW5NZXRhOiAnVExTIFZhbGlkIFx1MjAyMiBFeGFjdCBEb21haW4gTWF0Y2gnLFxuICAgICAgfSxcbiAgICAgIGZpbmVwcmludDoge1xuICAgICAgICBpZDogJ2ZpbmVwcmludCcsXG4gICAgICAgIGxhYmVsOiAnRklORSBQUklOVCcsXG4gICAgICAgIHZlcmRpY3Q6ICdzYWZlJyxcbiAgICAgICAgYmFkZ2U6ICdGQUlSIERJU0NMT1NVUkUnLFxuICAgICAgICBoZWFkbGluZTogJ1N0YW5kYXJkIDIxLWRheSBncmFjZSBwZXJpb2QnLFxuICAgICAgICBkZXRhaWw6ICdUcmFuc3BhcmVudCBtdW5pY2lwYWwgdGVybXMgd2l0aCBubyBoaWRkZW4gc3Vic2NyaXB0aW9ucyBvciB1cmdlbmN5LicsXG4gICAgICB9LFxuICAgIH0sXG4gIH0sXG5cbiAgLy8gPT09PT09PT09PT09PT09PT09PT09IFRJRVIgMjogTUlEREFZIFNVUkdFID09PT09PT09PT09PT09PT09PT09PVxuICB7XG4gICAgaWQ6ICdiYW5rLXNjYW0tc3ViZG9tYWluJyxcbiAgICB0aWVyOiAyLFxuICAgIGNhdGVnb3J5OiAnYmFuaycsXG4gICAgY2hhbm5lbExhYmVsOiAnQkFOSyBBTEVSVCcsXG4gICAgaXNTY2FtOiB0cnVlLFxuICAgIHNlbmRlck5hbWU6ICdTd2lmdFBheSBSZXNvbHV0aW9uIENlbnRlcicsXG4gICAgc2VuZGVyRGlzcGxheTogJ3N1cHBvcnRAc3dpZnRwYXkuaW8udmVyaWZ5LWNhc2UuY2MnLFxuICAgIHN1YmplY3Q6ICdQZW5kaW5nICQ2NDAuMDAgV2lyZSBUcmFuc2ZlciBcdTIwMTQgQ2FuY2VsIElmIE5vdCBZb3UnLFxuICAgIHRpbWVzdGFtcDogJzEwOjE1IEFNJyxcbiAgICBib2R5OiAnQSB0cmFuc2ZlciBvZiAkNjQwLjAwIHRvIFwiQXBleCBEaWdpdGFsIEdvb2RzXCIgd2FzIGluaXRpYXRlZCBmcm9tIHlvdXIgU3dpZnRQYXkgV2FsbGV0LiBJZiB5b3UgZGlkIG5vdCBhdXRob3JpemUgdGhpcyB0cmFuc2ZlciwgY2xpY2sgYmVsb3cgaW1tZWRpYXRlbHkgdG8gYmxvY2sgaXQuJyxcbiAgICBhY3Rpb25MYWJlbDogJ0NhbmNlbCAkNjQwIFRyYW5zZmVyJyxcbiAgICBhY3Rpb25VcmxEaXNwbGF5OiAnaHR0cHM6Ly9zd2lmdHBheS5pby52ZXJpZnktY2FzZS5jYy9jYW5jZWwnLFxuICAgIGZpbmVQcmludDogJ05vdGU6IFlvdSBtdXN0IGNvbmZpcm0geW91ciA2LWRpZ2l0IFNNUyBzZWN1cml0eSBjb2RlIG9uIHRoZSBjYW5jZWxsYXRpb24gcG9ydGFsIHRvIGhhbHQgZGlzYnVyc2VtZW50LicsXG4gICAgZXhwbGFuYXRpb246ICdEZWNlcHRpdmUgc3ViZG9tYWluIHRyaWNrISBUaGUgdHJ1ZSBkb21haW4gaXMgXCJ2ZXJpZnktY2FzZS5jY1wiLCBub3QgXCJzd2lmdHBheS5pb1wiLCBhbmQgaXQgaGFydmVzdHMgMkZBIGNvZGVzLicsXG4gICAgaG90c3BvdHM6IHtcbiAgICAgIHNlbmRlcjoge1xuICAgICAgICBpZDogJ3NlbmRlcicsXG4gICAgICAgIGxhYmVsOiAnU0VOREVSIEhFQURFUicsXG4gICAgICAgIHZlcmRpY3Q6ICdkYW5nZXInLFxuICAgICAgICBiYWRnZTogJ1NVQkRPTUFJTiBTUE9PRicsXG4gICAgICAgIGhlYWRsaW5lOiAnVHJ1ZSByb290IGRvbWFpbiBpcyBcInZlcmlmeS1jYXNlLmNjXCInLFxuICAgICAgICBkZXRhaWw6ICdBdHRhY2tlcnMgcHV0IFwic3dpZnRwYXkuaW9cIiBhcyBhIHN1YmRvbWFpbiBwcmVmaXggdG8gZm9vbCBxdWljayBnbGFuY2VzLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbXG4gICAgICAgICAgeyB0ZXh0OiAnc3VwcG9ydEBzd2lmdHBheS5pby4nIH0sXG4gICAgICAgICAgeyB0ZXh0OiAndmVyaWZ5LWNhc2UuY2MnLCBzcG9vZjogdHJ1ZSB9LFxuICAgICAgICBdLFxuICAgICAgICBkb21haW5NZXRhOiAnVHJ1ZSBIb3N0OiB2ZXJpZnktY2FzZS5jYyBcdTIwMjIgREtJTTogRkFJTCcsXG4gICAgICB9LFxuICAgICAgbGluazoge1xuICAgICAgICBpZDogJ2xpbmsnLFxuICAgICAgICBsYWJlbDogJ0FDVElPTiBVUkwnLFxuICAgICAgICB2ZXJkaWN0OiAnZGFuZ2VyJyxcbiAgICAgICAgYmFkZ2U6ICdQSElTSElORyBQT1JUQUwnLFxuICAgICAgICBoZWFkbGluZTogJ1JvdXRlcyB0byB2ZXJpZnktY2FzZS5jYywgbm90IFN3aWZ0UGF5JyxcbiAgICAgICAgZGV0YWlsOiAnUmVhZHMgbGlrZSBzd2lmdHBheS5pbyBvbiB0aGUgbGVmdCwgYnV0IHRoZSBhY3R1YWwgZG9tYWluIGVuZHMgaW4gLmNjLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbXG4gICAgICAgICAgeyB0ZXh0OiAnaHR0cHM6Ly9zd2lmdHBheS5pby4nIH0sXG4gICAgICAgICAgeyB0ZXh0OiAndmVyaWZ5LWNhc2UuY2MnLCBzcG9vZjogdHJ1ZSB9LFxuICAgICAgICAgIHsgdGV4dDogJy9jYW5jZWwnIH0sXG4gICAgICAgIF0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdSZWdpc3RlcmVkIDIgZGF5cyBhZ28gXHUyMDIyIE9mZnNob3JlIEhvc3QnLFxuICAgICAgfSxcbiAgICAgIGZpbmVwcmludDoge1xuICAgICAgICBpZDogJ2ZpbmVwcmludCcsXG4gICAgICAgIGxhYmVsOiAnU0VDVVJJVFkgQ0xBVVNFJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnMkZBIENPREUgVEhFRlQnLFxuICAgICAgICBoZWFkbGluZTogJ0Fza3MgZm9yIHlvdXIgNi1kaWdpdCBTTVMgc2VjdXJpdHkgY29kZScsXG4gICAgICAgIGRldGFpbDogJ0VudGVyaW5nIGEgMkZBIGNvZGUgb24gYSBmYWtlIGNhbmNlbCBwYWdlIGxldHMgc2NhbW1lcnMgaGlqYWNrIHlvdXIgYWNjb3VudC4nLFxuICAgICAgfSxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICdiYW5rLWxlZ2l0LW1lcmlkaWFuJyxcbiAgICB0aWVyOiAyLFxuICAgIGNhdGVnb3J5OiAnYmFuaycsXG4gICAgY2hhbm5lbExhYmVsOiAnQkFOSyBBTEVSVCcsXG4gICAgaXNTY2FtOiBmYWxzZSxcbiAgICBzZW5kZXJOYW1lOiAnTWVyaWRpYW4gQ3JlZGl0IFVuaW9uJyxcbiAgICBzZW5kZXJEaXNwbGF5OiAnc2VjdXJpdHlAbWVyaWRpYW5jdS5vcmcnLFxuICAgIHN1YmplY3Q6ICdTZWN1cml0eSBBbGVydDogTmV3IERldmljZSBTaWduZWQgSW50byBZb3VyIEFwcCcsXG4gICAgdGltZXN0YW1wOiAnMTA6MjggQU0nLFxuICAgIGJvZHk6ICdBIG5ldyBicm93c2VyIHNpZ25lZCBpbnRvIHlvdXIgTWVyaWRpYW4gQ3JlZGl0IFVuaW9uIHByb2ZpbGUgYXQgMTA6MjYgQU0uIElmIHRoaXMgd2FzIHlvdSwgaWdub3JlIHRoaXMgbWVzc2FnZS4gSWYgbm90LCBvcGVuIHRoZSBNZXJpZGlhbiBhcHAgZGlyZWN0bHkgb3IgY2FsbCB0aGUgbnVtYmVyIG9uIHlvdXIgY2FyZC4nLFxuICAgIGFjdGlvbkxhYmVsOiAnVmlldyBTZWN1cml0eSBHdWlkZScsXG4gICAgYWN0aW9uVXJsRGlzcGxheTogJ2h0dHBzOi8vbWVyaWRpYW5jdS5vcmcvc2VjdXJpdHktaGVscCcsXG4gICAgZmluZVByaW50OiAnTWVyaWRpYW4gQ3JlZGl0IFVuaW9uIHdpbGwgbmV2ZXIgYXNrIGZvciB5b3VyIHBhc3N3b3JkLCBQSU4sIG9yIG9uZS10aW1lIHZlcmlmaWNhdGlvbiBjb2RlIGJ5IGVtYWlsLCBwaG9uZSwgb3IgdGV4dC4nLFxuICAgIGV4cGxhbmF0aW9uOiAnTGVnaXRpbWF0ZSBzZWN1cml0eSBhbGVydCEgVmVyaWZpZWQgbWVyaWRpYW5jdS5vcmcgZG9tYWluLCBpbmZvcm1hdGlvbmFsIGxpbmsgb25seSwgYW5kIGFkdmlzZXMgdXNpbmcgdGhlIG9mZmljaWFsIGFwcC4nLFxuICAgIGhvdHNwb3RzOiB7XG4gICAgICBzZW5kZXI6IHtcbiAgICAgICAgaWQ6ICdzZW5kZXInLFxuICAgICAgICBsYWJlbDogJ1NFTkRFUiBIRUFERVInLFxuICAgICAgICB2ZXJkaWN0OiAnc2FmZScsXG4gICAgICAgIGJhZGdlOiAnVkVSSUZJRUQgQkFOSycsXG4gICAgICAgIGhlYWRsaW5lOiAnT2ZmaWNpYWwgTWVyaWRpYW4gQ3JlZGl0IFVuaW9uIGRvbWFpbicsXG4gICAgICAgIGRldGFpbDogJ1NQRiwgREtJTSwgYW5kIERNQVJDIHBhc3MuIFZlcmlmaWVkIGJhbmtpbmcgaW5zdGl0dXRpb24gc2luY2UgMjAwNC4nLFxuICAgICAgICB1cmxTZWdtZW50czogW3sgdGV4dDogJ3NlY3VyaXR5QG1lcmlkaWFuY3Uub3JnJyB9XSxcbiAgICAgICAgZG9tYWluTWV0YTogJ05DVUEgSW5zdXJlZCBSZWdpc3RyeSBcdTIwMjIgREtJTTogUEFTUycsXG4gICAgICB9LFxuICAgICAgbGluazoge1xuICAgICAgICBpZDogJ2xpbmsnLFxuICAgICAgICBsYWJlbDogJ0FDVElPTiBVUkwnLFxuICAgICAgICB2ZXJkaWN0OiAnc2FmZScsXG4gICAgICAgIGJhZGdlOiAnUkVBRC1PTkxZIEdVSURFJyxcbiAgICAgICAgaGVhZGxpbmU6ICdPZmZpY2lhbCBpbmZvcm1hdGlvbmFsIHBhZ2UgXHUyMDE0IG5vIGxvZ2luIHRyYXAnLFxuICAgICAgICBkZXRhaWw6ICdQb2ludHMgZGlyZWN0bHkgdG8gbWVyaWRpYW5jdS5vcmcvc2VjdXJpdHktaGVscCB3aXRob3V0IGFza2luZyBmb3IgY3JlZGVudGlhbHMuJyxcbiAgICAgICAgdXJsU2VnbWVudHM6IFt7IHRleHQ6ICdodHRwczovL21lcmlkaWFuY3Uub3JnL3NlY3VyaXR5LWhlbHAnIH1dLFxuICAgICAgICBkb21haW5NZXRhOiAnVExTIFZhbGlkIFx1MjAyMiBFeGFjdCBEb21haW4gTWF0Y2gnLFxuICAgICAgfSxcbiAgICAgIGZpbmVwcmludDoge1xuICAgICAgICBpZDogJ2ZpbmVwcmludCcsXG4gICAgICAgIGxhYmVsOiAnU0VDVVJJVFkgTk9URScsXG4gICAgICAgIHZlcmRpY3Q6ICdzYWZlJyxcbiAgICAgICAgYmFkZ2U6ICdTQUZFIFBSQUNUSUNFJyxcbiAgICAgICAgaGVhZGxpbmU6ICdFeHBsaWNpdGx5IHJlZnVzZXMgUElOcyBhbmQgMkZBIGNvZGVzJyxcbiAgICAgICAgZGV0YWlsOiAnRGlyZWN0cyB1c2VyIHRvIG9wZW4gdGhlIG9mZmljaWFsIGFwcCBvciBjYWxsIHRoZSBjYXJkLWJhY2sgcGhvbmUgbnVtYmVyLicsXG4gICAgICB9LFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ2JucGwtc2NhbS1maXRwdWxzZScsXG4gICAgdGllcjogMixcbiAgICBjYXRlZ29yeTogJ2JucGwnLFxuICAgIGNoYW5uZWxMYWJlbDogJ0JOUEwgLyBTVUInLFxuICAgIGlzU2NhbTogdHJ1ZSxcbiAgICBzZW5kZXJOYW1lOiAnRml0UHVsc2UgQ2x1YiBUcmlhbCcsXG4gICAgc2VuZGVyRGlzcGxheTogJ3dlbGNvbWVAZml0cHVsc2VjbHViLmNvbScsXG4gICAgc3ViamVjdDogJ0ZSRUUgNy1EYXkgRml0bmVzcyBQYXNzIFx1MjAxNCBKdXN0ICQxIFByb2Nlc3NpbmchJyxcbiAgICB0aW1lc3RhbXA6ICcxMDo0MSBBTScsXG4gICAgYm9keTogJ1VubG9jayB1bmxpbWl0ZWQgc3RyZWFtaW5nIHdvcmtvdXRzIGZvciBhIGZ1bGwgd2VlayBmb3Igb25seSAkMSEgTm8gY29tbWl0bWVudCBuZWVkZWQgXHUyMDE0IHRhcCBiZWxvdyB0byBhY3RpdmF0ZSB5b3VyIGNvbXBsaW1lbnRhcnkgZml0bmVzcyBwYXNzIHRvZGF5LicsXG4gICAgYWN0aW9uTGFiZWw6ICdBY3RpdmF0ZSAkMSBQYXNzJyxcbiAgICBhY3Rpb25VcmxEaXNwbGF5OiAnaHR0cHM6Ly9maXRwdWxzZWNsdWIuY29tL3RyaWFsLWNoZWNrb3V0JyxcbiAgICBmaW5lUHJpbnQ6ICdBdXRvLXJlbmV3cyBpbnRvIGEgMTItbW9udGggJDY5L21vIGNvbnRyYWN0IG9uIERheSA3LiBDYW5jZWxsYXRpb24gcmVxdWlyZXMgY2VydGlmaWVkIHBvc3RhbCBtYWlsIHNlbnQgMTAgZGF5cyBiZWZvcmUgcmVuZXdhbC4nLFxuICAgIGV4cGxhbmF0aW9uOiAnU3Vic2NyaXB0aW9uIGRhcmstcGF0dGVybiB0cmFwISBFdmVuIG9uIGEgcmVhbCBkb21haW4sIHRoZSBmaW5lIHByaW50IGxvY2tzIHlvdSBpbnRvIGEgJDY5L21vIGNvbnRyYWN0IHJlcXVpcmluZyBwb3N0YWwgbWFpbCAxMCBkYXlzIGJlZm9yZSBhIDctZGF5IHRyaWFsIGVuZHMuJyxcbiAgICBob3RzcG90czoge1xuICAgICAgc2VuZGVyOiB7XG4gICAgICAgIGlkOiAnc2VuZGVyJyxcbiAgICAgICAgbGFiZWw6ICdTRU5ERVIgSEVBREVSJyxcbiAgICAgICAgdmVyZGljdDogJ3dhcm5pbmcnLFxuICAgICAgICBiYWRnZTogJ0tOT1dOIENPTVBMQUlOVFMnLFxuICAgICAgICBoZWFkbGluZTogJ0RvbWFpbiBleGlzdHMsIGJ1dCBmbGFnZ2VkIGZvciBiaWxsaW5nIHRyYXBzJyxcbiAgICAgICAgZGV0YWlsOiAnQ29uc3VtZXIgUHJvdGVjdGlvbiBCdXJlYXUgbG9nZ2VkIDQyMCsgbmVnYXRpdmUtb3B0aW9uIGJpbGxpbmcgY29tcGxhaW50cy4nLFxuICAgICAgICB1cmxTZWdtZW50czogW3sgdGV4dDogJ3dlbGNvbWVAZml0cHVsc2VjbHViLmNvbScgfV0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdES0lNOiBQQVNTIFx1MjAyMiA0MjArIENvbnN1bWVyIENvbXBsYWludHMnLFxuICAgICAgfSxcbiAgICAgIGxpbms6IHtcbiAgICAgICAgaWQ6ICdsaW5rJyxcbiAgICAgICAgbGFiZWw6ICdDSEVDS09VVCBGTE9XJyxcbiAgICAgICAgdmVyZGljdDogJ3dhcm5pbmcnLFxuICAgICAgICBiYWRnZTogJ0RBUksgUEFUVEVSTicsXG4gICAgICAgIGhlYWRsaW5lOiAnUHJlLWNoZWNrZWQgYW5udWFsIGNvbnRyYWN0IGJveCBoaWRkZW4gYmVsb3cgZm9sZCcsXG4gICAgICAgIGRldGFpbDogJ1JlcXVpcmVzIGNyZWRpdCBjYXJkIGZvciBhIFwiZnJlZVwiIHRyaWFsIHdpdGggbm8gb25saW5lIGNhbmNlbCBidXR0b24uJyxcbiAgICAgICAgdXJsU2VnbWVudHM6IFt7IHRleHQ6ICdodHRwczovL2ZpdHB1bHNlY2x1Yi5jb20vdHJpYWwtY2hlY2tvdXQnIH1dLFxuICAgICAgICBkb21haW5NZXRhOiAnTWlzc2luZyBDbGljay10by1DYW5jZWwgRmxvdycsXG4gICAgICB9LFxuICAgICAgZmluZXByaW50OiB7XG4gICAgICAgIGlkOiAnZmluZXByaW50JyxcbiAgICAgICAgbGFiZWw6ICdGSU5FIFBSSU5UJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnSU1QT1NTSUJMRSBDQU5DRUwnLFxuICAgICAgICBoZWFkbGluZTogJzEwLWRheSBwb3N0YWwgY2FuY2VsIHJ1bGUgb24gYSA3LWRheSB0cmlhbCEnLFxuICAgICAgICBkZXRhaWw6ICdNYXRoZW1hdGljYWxseSBpbXBvc3NpYmxlIHRvIGNhbmNlbCBiZWZvcmUgYmlsbGluZyAkNjkvbW8geCAxMiBtb250aHMuJyxcbiAgICAgIH0sXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAnc21zLWxlZ2l0LWRlbnRhbCcsXG4gICAgdGllcjogMixcbiAgICBjYXRlZ29yeTogJ3NtcycsXG4gICAgY2hhbm5lbExhYmVsOiAnU01TIFRFWFQnLFxuICAgIGlzU2NhbTogZmFsc2UsXG4gICAgc2VuZGVyTmFtZTogJ0hhcmJvciBEZW50YWwgQ2xpbmljJyxcbiAgICBzZW5kZXJEaXNwbGF5OiAnU2hvcnQgQ29kZSA0NDIxMCBbVmVyaWZpZWQgQ2xpbmljXScsXG4gICAgc3ViamVjdDogJ1JlbWluZGVyOiBEZW50YWwgQ2xlYW5pbmcgVG9tb3Jyb3cgYXQgMjozMCBQTScsXG4gICAgdGltZXN0YW1wOiAnMTA6NTUgQU0nLFxuICAgIGJvZHk6ICdIYXJib3IgRGVudGFsOiBSZW1pbmRlciBvZiB5b3VyIGNsZWFuaW5nIG9uIFRodSBhdCAyOjMwIFBNIHdpdGggRHIuIExpbi4gUmVwbHkgQyB0byBjb25maXJtIG9yIGNhbGwgKDU1NSkgMjM0LTg5MTAgdG8gcmVzY2hlZHVsZS4gTm8gcGF5bWVudCBpcyByZXF1ZXN0ZWQgYnkgdGV4dC4nLFxuICAgIGFjdGlvbkxhYmVsOiAnQ2xpbmljIEluZm8gUGFnZScsXG4gICAgYWN0aW9uVXJsRGlzcGxheTogJ2h0dHBzOi8vaGFyYm9yZGVudGFsY2xpbmljLm9yZy9ob3VycycsXG4gICAgZmluZVByaW50OiAnUmVwbHkgU1RPUCB0byBvcHQgb3V0IG9mIGFwcG9pbnRtZW50IFNNUyByZW1pbmRlcnMuIFN0YW5kYXJkIGNhcnJpZXIgdGV4dCByYXRlcyBtYXkgYXBwbHkuJyxcbiAgICBleHBsYW5hdGlvbjogJ0xlZ2l0aW1hdGUgYXBwb2ludG1lbnQgcmVtaW5kZXIgZnJvbSBhIHZlcmlmaWVkIGNsaW5pYyBzaG9ydCBjb2RlIHJlcXVlc3Rpbmcgbm8gbW9uZXkgb3IgY3JlZGVudGlhbHMuJyxcbiAgICBob3RzcG90czoge1xuICAgICAgc2VuZGVyOiB7XG4gICAgICAgIGlkOiAnc2VuZGVyJyxcbiAgICAgICAgbGFiZWw6ICdTTVMgT1JJR0lOJyxcbiAgICAgICAgdmVyZGljdDogJ3NhZmUnLFxuICAgICAgICBiYWRnZTogJ1ZFUklGSUVEIENPREUnLFxuICAgICAgICBoZWFkbGluZTogJ1JlZ2lzdGVyZWQgaGVhbHRoY2FyZSBzaG9ydCBjb2RlIDQ0MjEwJyxcbiAgICAgICAgZGV0YWlsOiAnTWF0Y2hlcyBIYXJib3IgRGVudGFsIENsaW5pYyB2ZXJpZmllZCBjYXJyaWVyIHJlZ2lzdHJhdGlvbi4nLFxuICAgICAgICBkb21haW5NZXRhOiAnVmVyaWZpZWQgQnVzaW5lc3MgU2hvcnQgQ29kZScsXG4gICAgICB9LFxuICAgICAgbGluazoge1xuICAgICAgICBpZDogJ2xpbmsnLFxuICAgICAgICBsYWJlbDogJ0FDVElPTiBVUkwnLFxuICAgICAgICB2ZXJkaWN0OiAnc2FmZScsXG4gICAgICAgIGJhZGdlOiAnSU5GTyBPTkxZJyxcbiAgICAgICAgaGVhZGxpbmU6ICdQdWJsaWMgY2xpbmljIGhvdXJzIHBhZ2UsIG5vIHBheW1lbnQgZm9ybScsXG4gICAgICAgIGRldGFpbDogJ1ZhbGlkIEhUVFBTIGNlcnRpZmljYXRlIG9uIGhhcmJvcmRlbnRhbGNsaW5pYy5vcmcuJyxcbiAgICAgICAgdXJsU2VnbWVudHM6IFt7IHRleHQ6ICdodHRwczovL2hhcmJvcmRlbnRhbGNsaW5pYy5vcmcvaG91cnMnIH1dLFxuICAgICAgICBkb21haW5NZXRhOiAnVExTIFZhbGlkIFx1MjAyMiBSZWFkLU9ubHkgUGFnZScsXG4gICAgICB9LFxuICAgICAgZmluZXByaW50OiB7XG4gICAgICAgIGlkOiAnZmluZXByaW50JyxcbiAgICAgICAgbGFiZWw6ICdPUFQtT1VUIE5PVEUnLFxuICAgICAgICB2ZXJkaWN0OiAnc2FmZScsXG4gICAgICAgIGJhZGdlOiAnQ09NUExJQU5UIFNNUycsXG4gICAgICAgIGhlYWRsaW5lOiAnU3RhbmRhcmQgU1RPUCBvcHQtb3V0LCB6ZXJvIGZpbmFuY2lhbCBhc2snLFxuICAgICAgICBkZXRhaWw6ICdDb21wbGllcyB3aXRoIGNvbnN1bWVyIG1lc3NhZ2luZyBzdGFuZGFyZHMuJyxcbiAgICAgIH0sXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAnY3J5cHRvLXNjYW0tb3JiaXRzd2FwJyxcbiAgICB0aWVyOiAyLFxuICAgIGNhdGVnb3J5OiAnY3J5cHRvJyxcbiAgICBjaGFubmVsTGFiZWw6ICdDUllQVE8nLFxuICAgIGlzU2NhbTogdHJ1ZSxcbiAgICBzZW5kZXJOYW1lOiAnT3JiaXRTd2FwIEdvdmVybmFuY2UnLFxuICAgIHNlbmRlckRpc3BsYXk6ICdyZXdhcmRzQG9yYml0c3dhcC1jbGFpbS5pbycsXG4gICAgc3ViamVjdDogJ1VuY2xhaW1lZCA0LDUwMCBPUkIgU3Rha2luZyBSZXdhcmQgRXhwaXJlcyBUb25pZ2h0JyxcbiAgICB0aW1lc3RhbXA6ICcxMTowOSBBTScsXG4gICAgYm9keTogJ1lvdXIgd2FsbGV0IHF1YWxpZmllZCBmb3Igb3VyIHJldHJvc3BlY3RpdmUgbGlxdWlkaXR5IGFpcmRyb3Agd29ydGggJDEsODQwISBDb25uZWN0IHlvdXIgd2FsbGV0IGFuZCBlbnRlciB5b3VyIDEyLXdvcmQgcmVjb3ZlcnkgcGhyYXNlIHRvIHN5bmNocm9uaXplIHlvdXIgcmV3YXJkIGJhbGFuY2UuJyxcbiAgICBhY3Rpb25MYWJlbDogJ1N5bmMgUmVjb3ZlcnkgUGhyYXNlJyxcbiAgICBhY3Rpb25VcmxEaXNwbGF5OiAnaHR0cHM6Ly9vcmJpdHN3YXAtY2xhaW0uaW8vc3luYy1zZWVkJyxcbiAgICBmaW5lUHJpbnQ6ICdSZWNvdmVyeSBwaHJhc2UgdmFsaWRhdGlvbiBpcyByZXF1aXJlZCB0byB1bmxvY2sgYXV0b21hdGVkIGNyb3NzLWNoYWluIGRpc3RyaWJ1dGlvbiBiZWZvcmUgbWlkbmlnaHQgVVRDLicsXG4gICAgZXhwbGFuYXRpb246ICdXYWxsZXQtZHJhaW5lciBwaGlzaGluZyEgTm8gbGVnaXRpbWF0ZSBjcnlwdG8gcGxhdGZvcm0gRVZFUiBhc2tzIGZvciB5b3VyIDEyLXdvcmQgcmVjb3Zlcnkgc2VlZCBwaHJhc2UuJyxcbiAgICBob3RzcG90czoge1xuICAgICAgc2VuZGVyOiB7XG4gICAgICAgIGlkOiAnc2VuZGVyJyxcbiAgICAgICAgbGFiZWw6ICdTRU5ERVIgSEVBREVSJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnTE9PS0FMSUtFIERPTUFJTicsXG4gICAgICAgIGhlYWRsaW5lOiAnT2ZmaWNpYWwgc2l0ZSBpcyBvcmJpdHN3YXAuaW8sIG5vdCBvcmJpdHN3YXAtY2xhaW0uaW8nLFxuICAgICAgICBkZXRhaWw6ICdIeXBoZW5hdGVkIFwiLWNsYWltXCIgZG9tYWluIGNyZWF0ZWQgdG8gaW1wZXJzb25hdGUgT3JiaXRTd2FwLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbXG4gICAgICAgICAgeyB0ZXh0OiAncmV3YXJkc0BvcmJpdHN3YXAnIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnLWNsYWltJywgc3Bvb2Y6IHRydWUgfSxcbiAgICAgICAgICB7IHRleHQ6ICcuaW8nIH0sXG4gICAgICAgIF0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdSZWdpc3RlcmVkIDQgZGF5cyBhZ28gXHUyMDIyIERLSU06IEZBSUwnLFxuICAgICAgfSxcbiAgICAgIGxpbms6IHtcbiAgICAgICAgaWQ6ICdsaW5rJyxcbiAgICAgICAgbGFiZWw6ICdBQ1RJT04gVVJMJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnU0VFRCBQSFJBU0UgVFJBUCcsXG4gICAgICAgIGhlYWRsaW5lOiAnQXNrcyBmb3IgMTItd29yZCB3YWxsZXQgcmVjb3ZlcnkgcGhyYXNlJyxcbiAgICAgICAgZGV0YWlsOiAnR2l2aW5nIGF3YXkgeW91ciBzZWVkIHBocmFzZSBoYW5kcyBvdmVyIGNvbXBsZXRlIGNvbnRyb2wgb2YgYWxsIGZ1bmRzLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbXG4gICAgICAgICAgeyB0ZXh0OiAnaHR0cHM6Ly9vcmJpdHN3YXAnIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnLWNsYWltLmlvL3N5bmMtc2VlZCcsIHNwb29mOiB0cnVlIH0sXG4gICAgICAgIF0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdLbm93biBXYWxsZXQtRHJhaW5lciBFbmRwb2ludCcsXG4gICAgICB9LFxuICAgICAgZmluZXByaW50OiB7XG4gICAgICAgIGlkOiAnZmluZXByaW50JyxcbiAgICAgICAgbGFiZWw6ICdGSU5FIFBSSU5UJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnU09DSUFMIEVOR0lORUVSSU5HJyxcbiAgICAgICAgaGVhZGxpbmU6ICdGYWtlIFwibWlkbmlnaHQgZGVhZGxpbmVcIiArIHNlZWQtcGhyYXNlIGxpZScsXG4gICAgICAgIGRldGFpbDogJ0FpcmRyb3BzIG5ldmVyIHJlcXVpcmUgcHJpdmF0ZSBrZXlzIG9yIHJlY292ZXJ5IHdvcmRzLicsXG4gICAgICB9LFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ2JpbGxpbmctbGVnaXQtc2hpZWxkY2xvdWQnLFxuICAgIHRpZXI6IDIsXG4gICAgY2F0ZWdvcnk6ICdiaWxsaW5nJyxcbiAgICBjaGFubmVsTGFiZWw6ICdCSUxMSU5HJyxcbiAgICBpc1NjYW06IGZhbHNlLFxuICAgIHNlbmRlck5hbWU6ICdTaGllbGRDbG91ZCBTdG9yYWdlJyxcbiAgICBzZW5kZXJEaXNwbGF5OiAncmVjZWlwdHNAc2hpZWxkY2xvdWQuaW8nLFxuICAgIHN1YmplY3Q6ICdSZWNlaXB0OiBBbm51YWwgMjAwR0IgQmFja3VwIFJlbmV3YWwgKCQyOS45OSknLFxuICAgIHRpbWVzdGFtcDogJzExOjIyIEFNJyxcbiAgICBib2R5OiAnVGhhbmsgeW91IGZvciByZW5ld2luZyB5b3VyIDIwMEdCIGVuY3J5cHRlZCBiYWNrdXAgcGxhbi4gWW91ciBWaXNhIGVuZGluZyBpbiA0MTA4IHdhcyBjaGFyZ2VkICQyOS45OSBvbiBPY3QgMjQuIE1hbmFnZSBvciBjYW5jZWwgYW55dGltZSB3aXRoIG9uZSBjbGljayBpbiBBY2NvdW50IFNldHRpbmdzLicsXG4gICAgYWN0aW9uTGFiZWw6ICdNYW5hZ2UgU3Vic2NyaXB0aW9uJyxcbiAgICBhY3Rpb25VcmxEaXNwbGF5OiAnaHR0cHM6Ly9hY2NvdW50LnNoaWVsZGNsb3VkLmlvL2JpbGxpbmcnLFxuICAgIGZpbmVQcmludDogJzMwLWRheSBmdWxsIHJlZnVuZCBwb2xpY3kgYXBwbGllcyB0byBhbGwgYW5udWFsIHJlbmV3YWxzLiBDYW5jZWwgb25saW5lIGluIDIgY2xpY2tzIHdpdGggemVybyBwZW5hbHR5IGZlZXMuJyxcbiAgICBleHBsYW5hdGlvbjogJ0xlZ2l0aW1hdGUgdHJhbnNwYXJlbnQgc3Vic2NyaXB0aW9uIHJlY2VpcHQgZnJvbSB2ZXJpZmllZCBzaGllbGRjbG91ZC5pbyB3aXRoIGNsZWFyIDEtY2xpY2sgY2FuY2VsbGF0aW9uLicsXG4gICAgaG90c3BvdHM6IHtcbiAgICAgIHNlbmRlcjoge1xuICAgICAgICBpZDogJ3NlbmRlcicsXG4gICAgICAgIGxhYmVsOiAnU0VOREVSIEhFQURFUicsXG4gICAgICAgIHZlcmRpY3Q6ICdzYWZlJyxcbiAgICAgICAgYmFkZ2U6ICdWRVJJRklFRCBET01BSU4nLFxuICAgICAgICBoZWFkbGluZTogJ0F1dGhlbnRpY2F0ZWQgU2hpZWxkQ2xvdWQgYmlsbGluZyBzZXJ2ZXInLFxuICAgICAgICBkZXRhaWw6ICdTUEYsIERLSU0sIGFuZCBETUFSQyBwYXNzIGNsZWFubHkuIEFjdGl2ZSBzaW5jZSAyMDE2LicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbeyB0ZXh0OiAncmVjZWlwdHNAc2hpZWxkY2xvdWQuaW8nIH1dLFxuICAgICAgICBkb21haW5NZXRhOiAnVmVyaWZpZWQgU2FhUyBWZW5kb3IgXHUyMDIyIERLSU06IFBBU1MnLFxuICAgICAgfSxcbiAgICAgIGxpbms6IHtcbiAgICAgICAgaWQ6ICdsaW5rJyxcbiAgICAgICAgbGFiZWw6ICdBQ1RJT04gVVJMJyxcbiAgICAgICAgdmVyZGljdDogJ3NhZmUnLFxuICAgICAgICBiYWRnZTogJ09GRklDSUFMIFBPUlRBTCcsXG4gICAgICAgIGhlYWRsaW5lOiAnRGlyZWN0IEhUVFBTIGxpbmsgdG8gYWNjb3VudC5zaGllbGRjbG91ZC5pbycsXG4gICAgICAgIGRldGFpbDogJ01hdGNoZXMgZXhhY3QgdmVyaWZpZWQgZG9tYWluIHdpdGggdmFsaWQgY2VydGlmaWNhdGUuJyxcbiAgICAgICAgdXJsU2VnbWVudHM6IFt7IHRleHQ6ICdodHRwczovL2FjY291bnQuc2hpZWxkY2xvdWQuaW8vYmlsbGluZycgfV0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdUTFMgVmFsaWQgXHUyMDIyIEV4YWN0IERvbWFpbiBNYXRjaCcsXG4gICAgICB9LFxuICAgICAgZmluZXByaW50OiB7XG4gICAgICAgIGlkOiAnZmluZXByaW50JyxcbiAgICAgICAgbGFiZWw6ICdGSU5FIFBSSU5UJyxcbiAgICAgICAgdmVyZGljdDogJ3NhZmUnLFxuICAgICAgICBiYWRnZTogJ0ZBSVIgUE9MSUNZJyxcbiAgICAgICAgaGVhZGxpbmU6ICczMC1kYXkgcmVmdW5kICYgZWFzeSBvbmxpbmUgY2FuY2VsJyxcbiAgICAgICAgZGV0YWlsOiAnQ2xlYXIgY29uc3VtZXItZnJpZW5kbHkgcmVuZXdhbCB0ZXJtcyB3aXRoIG5vIGRhcmsgcGF0dGVybnMuJyxcbiAgICAgIH0sXG4gICAgfSxcbiAgfSxcblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT0gVElFUiAzOiBSVVNIIEhPVVIgKFNVQlRMRSAmIFRSSUNLWSkgPT09PT09PT09PT09PT09PT09PT09XG4gIHtcbiAgICBpZDogJ2Jhbmstc2NhbS1ob21vZ3JhcGgtcm4nLFxuICAgIHRpZXI6IDMsXG4gICAgY2F0ZWdvcnk6ICdiYW5rJyxcbiAgICBjaGFubmVsTGFiZWw6ICdCQU5LIEFMRVJUJyxcbiAgICBpc1NjYW06IHRydWUsXG4gICAgc2VuZGVyTmFtZTogJ01lcmlkaWFuIENyZWRpdCBVbmlvbicsXG4gICAgc2VuZGVyRGlzcGxheTogJ2FsZXJ0c0BybmVyaWRpYW5jdS5vcmcnLFxuICAgIHN1YmplY3Q6ICdBY3Rpb24gUmVxdWlyZWQ6IENvbmZpcm0gRGlyZWN0IERlcG9zaXQgUm91dGluZyBVcGRhdGUnLFxuICAgIHRpbWVzdGFtcDogJzAyOjA1IFBNJyxcbiAgICBib2R5OiAnV2UgcmVjZWl2ZWQgYSByZXF1ZXN0IHRvIHVwZGF0ZSB5b3VyIHBheXJvbGwgcm91dGluZyBwcmVmZXJlbmNlLiBSZXZpZXcgdGhlIHBlbmRpbmcgY2hhbmdlIGluIG91ciBzZWN1cmUgdmVyaWZpY2F0aW9uIGNvbnNvbGUgc28geW91ciBGcmlkYXkgcGF5Y2hlY2sgaXMgbm90IGRlbGF5ZWQuJyxcbiAgICBhY3Rpb25MYWJlbDogJ1JldmlldyBSb3V0aW5nIENoYW5nZScsXG4gICAgYWN0aW9uVXJsRGlzcGxheTogJ2h0dHBzOi8vcG9ydGFsLnJuZXJpZGlhbmN1Lm9yZy9yb3V0aW5nJyxcbiAgICBmaW5lUHJpbnQ6ICdQbGVhc2UgcmUtZW50ZXIgeW91ciBvbmxpbmUgYmFua2luZyB1c2VybmFtZSwgcGFzc3dvcmQsIGFuZCBTU04gbGFzdC00IHRvIGNhbmNlbCB0aGUgcm91dGluZyB1cGRhdGUuJyxcbiAgICBleHBsYW5hdGlvbjogJ1N1YnRsZSBcInJuXCIgaG9tb2dyYXBoIHNwb29mISBcInJuZXJpZGlhbmN1Lm9yZ1wiIHVzZXMgXCJyXCIrXCJuXCIgdG8gbG9vayBsaWtlIFwibVwiIGluIFwibWVyaWRpYW5jdS5vcmdcIi4nLFxuICAgIGhvdHNwb3RzOiB7XG4gICAgICBzZW5kZXI6IHtcbiAgICAgICAgaWQ6ICdzZW5kZXInLFxuICAgICAgICBsYWJlbDogJ1NFTkRFUiBIRUFERVInLFxuICAgICAgICB2ZXJkaWN0OiAnZGFuZ2VyJyxcbiAgICAgICAgYmFkZ2U6ICdIT01PR1JBUEggU1BPT0YnLFxuICAgICAgICBoZWFkbGluZTogJ1wiclwiICsgXCJuXCIgbWltaWNzIGxldHRlciBcIm1cIiBpbiBtZXJpZGlhbiEnLFxuICAgICAgICBkZXRhaWw6ICdPZmZpY2lhbCBkb21haW4gaXMgbWVyaWRpYW5jdS5vcmcuIFRoaXMgdXNlcyByLW4tZS1yLWktZC1pLWEtbi1jLXUub3JnLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbXG4gICAgICAgICAgeyB0ZXh0OiAnYWxlcnRzQCcgfSxcbiAgICAgICAgICB7IHRleHQ6ICdybicsIHNwb29mOiB0cnVlIH0sXG4gICAgICAgICAgeyB0ZXh0OiAnZXJpZGlhbmN1Lm9yZycgfSxcbiAgICAgICAgXSxcbiAgICAgICAgZG9tYWluTWV0YTogJ1JlZ2lzdGVyZWQgMSBkYXkgYWdvIFx1MjAyMiBWaXN1YWwgU3Bvb2YnLFxuICAgICAgfSxcbiAgICAgIGxpbms6IHtcbiAgICAgICAgaWQ6ICdsaW5rJyxcbiAgICAgICAgbGFiZWw6ICdBQ1RJT04gVVJMJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnQ1JFREVOVElBTCBQSElTSCcsXG4gICAgICAgIGhlYWRsaW5lOiAnTGVhZHMgdG8gcm5lcmlkaWFuY3Uub3JnIGNsb25lIGxvZ2luJyxcbiAgICAgICAgZGV0YWlsOiAnRGVzaWduZWQgdG8gc3RlYWwgYmFua2luZyBjcmVkZW50aWFscyBhbmQgcGFydGlhbCBTU04uJyxcbiAgICAgICAgdXJsU2VnbWVudHM6IFtcbiAgICAgICAgICB7IHRleHQ6ICdodHRwczovL3BvcnRhbC4nIH0sXG4gICAgICAgICAgeyB0ZXh0OiAncm4nLCBzcG9vZjogdHJ1ZSB9LFxuICAgICAgICAgIHsgdGV4dDogJ2VyaWRpYW5jdS5vcmcvcm91dGluZycgfSxcbiAgICAgICAgXSxcbiAgICAgICAgZG9tYWluTWV0YTogJ01pc21hdGNoIHZzLiBNZXJpZGlhbiBSZWdpc3RyeScsXG4gICAgICB9LFxuICAgICAgZmluZXByaW50OiB7XG4gICAgICAgIGlkOiAnZmluZXByaW50JyxcbiAgICAgICAgbGFiZWw6ICdGSU5FIFBSSU5UJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnSURFTlRJVFkgVEhFRlQnLFxuICAgICAgICBoZWFkbGluZTogJ1JlcXVlc3RzIHBhc3N3b3JkICsgU1NOIGxhc3QtNCB2aWEgZW1haWwgbGluaycsXG4gICAgICAgIGRldGFpbDogJ0NvbWJpbmVzIHBheWNoZWNrIGFueGlldHkgd2l0aCBzZW5zaXRpdmUgUElJIGhhcnZlc3RpbmcuJyxcbiAgICAgIH0sXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAnc21zLXNjYW0tY2l2aWN0YXgnLFxuICAgIHRpZXI6IDMsXG4gICAgY2F0ZWdvcnk6ICdzbXMnLFxuICAgIGNoYW5uZWxMYWJlbDogJ1NNUyBURVhUJyxcbiAgICBpc1NjYW06IHRydWUsXG4gICAgc2VuZGVyTmFtZTogJ0NpdmljVGF4IFJlZnVuZCBPZmZpY2UnLFxuICAgIHNlbmRlckRpc3BsYXk6ICcrMSAoNTU1KSAwMTQtMzMxOSBbVW52ZXJpZmllZCBTTVNdJyxcbiAgICBzdWJqZWN0OiAnQ2l2aWNUYXg6ICQ4MTIuNDAgVGF4IFJlZnVuZCBSZWFkeSBmb3IgRGlyZWN0IERlcG9zaXQnLFxuICAgIHRpbWVzdGFtcDogJzAyOjE4IFBNJyxcbiAgICBib2R5OiAnQ2l2aWNUYXggQWdlbmN5OiBZb3VyIHJldmlzZWQgdGF4IHJlYmF0ZSBvZiAkODEyLjQwIGhhcyBiZWVuIGFwcHJvdmVkLiBTdWJtaXQgeW91ciBiYW5rIHJvdXRpbmcgbnVtYmVyIGFuZCBkZWJpdCBjYXJkIHdpdGhpbiA0IGhvdXJzIGJlZm9yZSBmdW5kcyByZXR1cm4gdG8gdHJlYXN1cnkuJyxcbiAgICBhY3Rpb25MYWJlbDogJ0NsYWltICQ4MTIuNDAgUmVmdW5kJyxcbiAgICBhY3Rpb25VcmxEaXNwbGF5OiAnaHR0cHM6Ly9jaXZpY3RheC1nb3YucmVmdW5kLXBvcnRhbC5vcmcvY2xhaW0nLFxuICAgIGZpbmVQcmludDogJ0lkZW50aXR5IGNvbmZpcm1hdGlvbiByZXF1aXJlcyBkZWJpdCBjYXJkIG51bWJlciwgQ1ZWLCBhbmQgZGF0ZSBvZiBiaXJ0aCB0byBpbml0aWF0ZSBpbnN0YW50IHBheW91dC4nLFxuICAgIGV4cGxhbmF0aW9uOiAnR292ZXJubWVudCBpbXBlcnNvbmF0aW9uIHNjYW0hIE9mZmljaWFsIGFnZW5jaWVzIHVzZSBcIi5nb3ZcIiBhdCB0aGUgZW5kIFx1MjAxNCBcImNpdmljdGF4LWdvdi5yZWZ1bmQtcG9ydGFsLm9yZ1wiIGlzIGEgZmFrZSAub3JnIHNpdGUuJyxcbiAgICBob3RzcG90czoge1xuICAgICAgc2VuZGVyOiB7XG4gICAgICAgIGlkOiAnc2VuZGVyJyxcbiAgICAgICAgbGFiZWw6ICdTTVMgT1JJR0lOJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnSU1QRVJTT05BVElPTicsXG4gICAgICAgIGhlYWRsaW5lOiAnVGF4IGFnZW5jaWVzIG5ldmVyIHRleHQgdW5zb2xpY2l0ZWQgcmVmdW5kIGxpbmtzJyxcbiAgICAgICAgZGV0YWlsOiAnU2VudCBmcm9tIGFuIHVudmVyaWZpZWQgMTAtZGlnaXQgU01TIGdhdGV3YXkuJyxcbiAgICAgICAgZG9tYWluTWV0YTogJ1VudmVyaWZpZWQgRXh0ZXJuYWwgU01TIFJlbGF5JyxcbiAgICAgIH0sXG4gICAgICBsaW5rOiB7XG4gICAgICAgIGlkOiAnbGluaycsXG4gICAgICAgIGxhYmVsOiAnQUNUSU9OIFVSTCcsXG4gICAgICAgIHZlcmRpY3Q6ICdkYW5nZXInLFxuICAgICAgICBiYWRnZTogJ0ZBS0UgLkdPViBUUklDSycsXG4gICAgICAgIGhlYWRsaW5lOiAnRW5kcyBpbiAub3JnLCBOT1QgLmdvdiEnLFxuICAgICAgICBkZXRhaWw6ICdcImNpdmljdGF4LWdvdlwiIGlzIGp1c3QgYSBzdWJkb21haW4gb2YgXCJyZWZ1bmQtcG9ydGFsLm9yZ1wiLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbXG4gICAgICAgICAgeyB0ZXh0OiAnaHR0cHM6Ly9jaXZpY3RheC1nb3YuJyB9LFxuICAgICAgICAgIHsgdGV4dDogJ3JlZnVuZC1wb3J0YWwub3JnJywgc3Bvb2Y6IHRydWUgfSxcbiAgICAgICAgICB7IHRleHQ6ICcvY2xhaW0nIH0sXG4gICAgICAgIF0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdOb24tR292ZXJubWVudCBEb21haW4gXHUyMDIyIEhpZ2ggUmlzaycsXG4gICAgICB9LFxuICAgICAgZmluZXByaW50OiB7XG4gICAgICAgIGlkOiAnZmluZXByaW50JyxcbiAgICAgICAgbGFiZWw6ICdGSU5FIFBSSU5UJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnUElJICYgQ0FSRCBUSEVGVCcsXG4gICAgICAgIGhlYWRsaW5lOiAnRGVtYW5kcyBkZWJpdCBDVlYgJiBET0IgZm9yIGEgXCJyZWZ1bmRcIicsXG4gICAgICAgIGRldGFpbDogJ1JlYWwgdGF4IHJlZnVuZHMgbmV2ZXIgcmVxdWlyZSBkZWJpdCBDVlYgY29kZXMuJyxcbiAgICAgIH0sXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAnYm5wbC1sZWdpdC1mbGV4aWZvdXInLFxuICAgIHRpZXI6IDMsXG4gICAgY2F0ZWdvcnk6ICdibnBsJyxcbiAgICBjaGFubmVsTGFiZWw6ICdCTlBMIC8gU1VCJyxcbiAgICBpc1NjYW06IGZhbHNlLFxuICAgIHNlbmRlck5hbWU6ICdGbGV4aUZvdXIgUmV0YWlsIFBheScsXG4gICAgc2VuZGVyRGlzcGxheTogJ3N0YXRlbWVudHNAZmxleGlmb3VyLnNob3AnLFxuICAgIHN1YmplY3Q6ICdJbnN0YWxsbWVudCAyIG9mIDQgUGFpZCBcdTIwMTQgJDM1LjAwIFJlbWFpbmluZyBCYWxhbmNlJyxcbiAgICB0aW1lc3RhbXA6ICcwMjozMSBQTScsXG4gICAgYm9keTogJ1lvdXIgc2NoZWR1bGVkIGluc3RhbGxtZW50IG9mICQzNS4wMCBmb3IgT3JkZXIgI0ZGLTkwMzEgd2FzIHJlY2VpdmVkLiBUd28gZXF1YWwgJDM1LjAwIHBheW1lbnRzIHJlbWFpbiAoTm92IDggYW5kIE5vdiAyMikgYXQgMCUgQVBSIHdpdGggemVybyBhZGRpdGlvbmFsIGZlZXMuJyxcbiAgICBhY3Rpb25MYWJlbDogJ1ZpZXcgUGF5bWVudCBTY2hlZHVsZScsXG4gICAgYWN0aW9uVXJsRGlzcGxheTogJ2h0dHBzOi8vYXBwLmZsZXhpZm91ci5zaG9wL29yZGVycy9GRi05MDMxJyxcbiAgICBmaW5lUHJpbnQ6ICcwJSBBUFIgd2l0aCBubyBhbm51YWwgb3Igc2VydmljaW5nIGZlZXMuIExhdGUgZmVlIGNhcHBlZCBhdCAkNSBvbmx5IGFmdGVyIGEgMTAtZGF5IGdyYWNlIHBlcmlvZC4gRWFybHkgcGF5b2ZmIGFsbG93ZWQgYW55dGltZS4nLFxuICAgIGV4cGxhbmF0aW9uOiAnTGVnaXRpbWF0ZSwgdHJhbnNwYXJlbnQgQk5QTCByZWNlaXB0ISBFeGFjdCB2ZXJpZmllZCBkb21haW4sIGNsZWFyIHJlbWFpbmluZyBiYWxhbmNlLCBhbmQgZmFpciBjYXBwZWQgdGVybXMuJyxcbiAgICBob3RzcG90czoge1xuICAgICAgc2VuZGVyOiB7XG4gICAgICAgIGlkOiAnc2VuZGVyJyxcbiAgICAgICAgbGFiZWw6ICdTRU5ERVIgSEVBREVSJyxcbiAgICAgICAgdmVyZGljdDogJ3NhZmUnLFxuICAgICAgICBiYWRnZTogJ1ZFUklGSUVEIExFTkRFUicsXG4gICAgICAgIGhlYWRsaW5lOiAnQXV0aGVudGljYXRlZCBmbGV4aWZvdXIuc2hvcCBkb21haW4nLFxuICAgICAgICBkZXRhaWw6ICdTUEYvREtJTSBwYXNzLiBMaWNlbnNlZCBpbnN0YWxsbWVudCBwcm92aWRlciB3aXRoIGNsZWFuIHJlY29yZC4nLFxuICAgICAgICB1cmxTZWdtZW50czogW3sgdGV4dDogJ3N0YXRlbWVudHNAZmxleGlmb3VyLnNob3AnIH1dLFxuICAgICAgICBkb21haW5NZXRhOiAnVmVyaWZpZWQgUmV0YWlsIFBhcnRuZXIgXHUyMDIyIERLSU06IFBBU1MnLFxuICAgICAgfSxcbiAgICAgIGxpbms6IHtcbiAgICAgICAgaWQ6ICdsaW5rJyxcbiAgICAgICAgbGFiZWw6ICdBQ1RJT04gVVJMJyxcbiAgICAgICAgdmVyZGljdDogJ3NhZmUnLFxuICAgICAgICBiYWRnZTogJ09GRklDSUFMIEFQUCcsXG4gICAgICAgIGhlYWRsaW5lOiAnRXhhY3QgSFRUUFMgbWF0Y2ggdG8gYXBwLmZsZXhpZm91ci5zaG9wJyxcbiAgICAgICAgZGV0YWlsOiAnTGlua3MgY2xlYW5seSB0byB5b3VyIG9yZGVyIHNjaGVkdWxlLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbeyB0ZXh0OiAnaHR0cHM6Ly9hcHAuZmxleGlmb3VyLnNob3Avb3JkZXJzL0ZGLTkwMzEnIH1dLFxuICAgICAgICBkb21haW5NZXRhOiAnVExTIFZhbGlkIFx1MjAyMiBFeGFjdCBEb21haW4gTWF0Y2gnLFxuICAgICAgfSxcbiAgICAgIGZpbmVwcmludDoge1xuICAgICAgICBpZDogJ2ZpbmVwcmludCcsXG4gICAgICAgIGxhYmVsOiAnRklORSBQUklOVCcsXG4gICAgICAgIHZlcmRpY3Q6ICdzYWZlJyxcbiAgICAgICAgYmFkZ2U6ICdUUkFOU1BBUkVOVCBURVJNUycsXG4gICAgICAgIGhlYWRsaW5lOiAnVHJ1ZSAwJSBBUFIsIGNhcHBlZCAkNSBsYXRlIGZlZSwgMTAtZGF5IGdyYWNlJyxcbiAgICAgICAgZGV0YWlsOiAnTm8gcmV0cm9hY3RpdmUgaW50ZXJlc3Qgb3IgaGlkZGVuIHJlY3VycmluZyBtZW1iZXJzaGlwLicsXG4gICAgICB9LFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICBpZDogJ2NyeXB0by1sZWdpdC1oZWxpb3MnLFxuICAgIHRpZXI6IDMsXG4gICAgY2F0ZWdvcnk6ICdjcnlwdG8nLFxuICAgIGNoYW5uZWxMYWJlbDogJ0NSWVBUTycsXG4gICAgaXNTY2FtOiBmYWxzZSxcbiAgICBzZW5kZXJOYW1lOiAnSGVsaW9zIENoYWluIERpZ2VzdCcsXG4gICAgc2VuZGVyRGlzcGxheTogJ2RpZ2VzdEBoZWxpb3NjaGFpbi5uZXQnLFxuICAgIHN1YmplY3Q6ICdNb250aGx5IFBvcnRmb2xpbyBUYXggRXhwb3J0ICYgU2VjdXJpdHkgU3VtbWFyeScsXG4gICAgdGltZXN0YW1wOiAnMDI6NDQgUE0nLFxuICAgIGJvZHk6ICdZb3VyIHJlYWQtb25seSBPY3RvYmVyIGFjdGl2aXR5IHN1bW1hcnkgaXMgcmVhZHkgdG8gZG93bmxvYWQgaW5zaWRlIHlvdXIgSGVsaW9zIGRhc2hib2FyZC4gQXMgYSByZW1pbmRlciwgSGVsaW9zIG5ldmVyIG9mZmVycyB0b2tlbi1kb3VibGluZyBwcm9tb3Mgb3IgYXNrcyBmb3Igc2VlZCBwaHJhc2VzLicsXG4gICAgYWN0aW9uTGFiZWw6ICdPcGVuIFJlYWQtT25seSBSZXBvcnQnLFxuICAgIGFjdGlvblVybERpc3BsYXk6ICdodHRwczovL2Rhc2hib2FyZC5oZWxpb3NjaGFpbi5uZXQvcmVwb3J0cycsXG4gICAgZmluZVByaW50OiAnSW5mb3JtYXRpb25hbCBzdW1tYXJ5IG9ubHkuIE5ldmVyIHNoYXJlIHlvdXIgMTItd29yZCBwaHJhc2Ugb3Igc2lnbiB1bmtub3duIHdhbGxldCB0cmFuc2FjdGlvbnMuJyxcbiAgICBleHBsYW5hdGlvbjogJ0xlZ2l0aW1hdGUgY3J5cHRvIHBvcnRmb2xpbyBzdW1tYXJ5ISBWZXJpZmllZCBoZWxpb3NjaGFpbi5uZXQgZG9tYWluLCBubyBkZXBvc2l0IGFzaywgYW5kIHNvbGlkIHNlY3VyaXR5IGh5Z2llbmUuJyxcbiAgICBob3RzcG90czoge1xuICAgICAgc2VuZGVyOiB7XG4gICAgICAgIGlkOiAnc2VuZGVyJyxcbiAgICAgICAgbGFiZWw6ICdTRU5ERVIgSEVBREVSJyxcbiAgICAgICAgdmVyZGljdDogJ3NhZmUnLFxuICAgICAgICBiYWRnZTogJ1ZFUklGSUVEIERPTUFJTicsXG4gICAgICAgIGhlYWRsaW5lOiAnQXV0aGVudGljYXRlZCBoZWxpb3NjaGFpbi5uZXQgc2VuZGVyJyxcbiAgICAgICAgZGV0YWlsOiAnREtJTSBhbmQgRE1BUkMgdmVyaWZpZWQuIERvbWFpbiByZWdpc3RlcmVkIHNpbmNlIDIwMTkuJyxcbiAgICAgICAgdXJsU2VnbWVudHM6IFt7IHRleHQ6ICdkaWdlc3RAaGVsaW9zY2hhaW4ubmV0JyB9XSxcbiAgICAgICAgZG9tYWluTWV0YTogJ1ZlcmlmaWVkIEV4Y2hhbmdlIFx1MjAyMiBES0lNOiBQQVNTJyxcbiAgICAgIH0sXG4gICAgICBsaW5rOiB7XG4gICAgICAgIGlkOiAnbGluaycsXG4gICAgICAgIGxhYmVsOiAnQUNUSU9OIFVSTCcsXG4gICAgICAgIHZlcmRpY3Q6ICdzYWZlJyxcbiAgICAgICAgYmFkZ2U6ICdPRkZJQ0lBTCBQT1JUQUwnLFxuICAgICAgICBoZWFkbGluZTogJ01hdGNoZXMgZGFzaGJvYXJkLmhlbGlvc2NoYWluLm5ldCcsXG4gICAgICAgIGRldGFpbDogJ1N0YW5kYXJkIHJlYWQtb25seSByZXBvcnQgcG9ydGFsIHdpdGggdmFsaWQgVExTLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbeyB0ZXh0OiAnaHR0cHM6Ly9kYXNoYm9hcmQuaGVsaW9zY2hhaW4ubmV0L3JlcG9ydHMnIH1dLFxuICAgICAgICBkb21haW5NZXRhOiAnVExTIFZhbGlkIFx1MjAyMiBObyBXYWxsZXQgU2lnbiBSZXF1ZXN0JyxcbiAgICAgIH0sXG4gICAgICBmaW5lcHJpbnQ6IHtcbiAgICAgICAgaWQ6ICdmaW5lcHJpbnQnLFxuICAgICAgICBsYWJlbDogJ1NFQ1VSSVRZIE5PVEUnLFxuICAgICAgICB2ZXJkaWN0OiAnc2FmZScsXG4gICAgICAgIGJhZGdlOiAnQU5USS1TQ0FNIFJFTUlOREVSJyxcbiAgICAgICAgaGVhZGxpbmU6ICdFeHBsaWNpdGx5IHdhcm5zIGFnYWluc3Qgc2VlZC1waHJhc2Ugc2hhcmluZycsXG4gICAgICAgIGRldGFpbDogJ05vIHVyZ2VuY3ksIG5vIGRlcG9zaXRzLCBubyBoaWRkZW4gZmVlcy4nLFxuICAgICAgfSxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICdiYW5rLXNjYW0tYXBleGNhcmQnLFxuICAgIHRpZXI6IDMsXG4gICAgY2F0ZWdvcnk6ICdiYW5rJyxcbiAgICBjaGFubmVsTGFiZWw6ICdCQU5LIEFMRVJUJyxcbiAgICBpc1NjYW06IHRydWUsXG4gICAgc2VuZGVyTmFtZTogJ0FwZXhDYXJkIEZyYXVkIFByZXZlbnRpb24nLFxuICAgIHNlbmRlckRpc3BsYXk6ICdmcmF1ZC1kZXNrQGFwZXhjYXJkLXNlY3VyZS5jbycsXG4gICAgc3ViamVjdDogJ0RlY2xpbmVkIENoYXJnZTogJDEsMjk5LjAwIGF0IE1ldHJvIEVsZWN0cm9uaWNzJyxcbiAgICB0aW1lc3RhbXA6ICcwMjo1NiBQTScsXG4gICAgYm9keTogJ1dlIHRlbXBvcmFyaWx5IHBhdXNlZCBhICQxLDI5OS4wMCBjaGFyZ2Ugb24geW91ciBBcGV4Q2FyZC4gVG8ga2VlcCB5b3VyIGNhcmQgYWN0aXZlIGFuZCByZXZlcnNlIHRoZSBob2xkLCBjb25maXJtIHlvdXIgZnVsbCAxNi1kaWdpdCBjYXJkIG51bWJlciBhbmQgYmlsbGluZyBaSVAgcmlnaHQgYXdheS4nLFxuICAgIGFjdGlvbkxhYmVsOiAnVmVyaWZ5IENhcmQgRGV0YWlscycsXG4gICAgYWN0aW9uVXJsRGlzcGxheTogJ2h0dHBzOi8vYXBleGNhcmQtc2VjdXJlLmNvL3JldmVyc2UtaG9sZCcsXG4gICAgZmluZVByaW50OiAnVW5jb25maXJtZWQgY2FyZHMgYXJlIHBlcm1hbmVudGx5IGNsb3NlZCBpbiAzMCBtaW51dGVzIGFuZCBjaGFyZ2VkIGEgJDQ1IHJlcGxhY2VtZW50IGNvdXJpZXIgZmVlLicsXG4gICAgZXhwbGFuYXRpb246ICdGYWtlIGZyYXVkIGFsZXJ0ISBPZmZpY2lhbCBkb21haW4gaXMgYXBleGNhcmQuY29tIFx1MjAxNCBcImFwZXhjYXJkLXNlY3VyZS5jb1wiIGlzIGEgc3Bvb2ZlZCBkb21haW4gaGFydmVzdGluZyBmdWxsIGNhcmQgbnVtYmVycy4nLFxuICAgIGhvdHNwb3RzOiB7XG4gICAgICBzZW5kZXI6IHtcbiAgICAgICAgaWQ6ICdzZW5kZXInLFxuICAgICAgICBsYWJlbDogJ1NFTkRFUiBIRUFERVInLFxuICAgICAgICB2ZXJkaWN0OiAnZGFuZ2VyJyxcbiAgICAgICAgYmFkZ2U6ICdTUE9PRkVEIERPTUFJTicsXG4gICAgICAgIGhlYWRsaW5lOiAnQWRkcyBcIi1zZWN1cmUuY29cIiBpbnN0ZWFkIG9mIGFwZXhjYXJkLmNvbScsXG4gICAgICAgIGRldGFpbDogJ1NjYW1tZXJzIGFwcGVuZCBcIi1zZWN1cmVcIiBvciBcIi12ZXJpZnlcIiB0byBpbXBlcnNvbmF0ZSBjYXJkIGlzc3VlcnMuJyxcbiAgICAgICAgdXJsU2VnbWVudHM6IFtcbiAgICAgICAgICB7IHRleHQ6ICdmcmF1ZC1kZXNrQGFwZXhjYXJkJyB9LFxuICAgICAgICAgIHsgdGV4dDogJy1zZWN1cmUuY28nLCBzcG9vZjogdHJ1ZSB9LFxuICAgICAgICBdLFxuICAgICAgICBkb21haW5NZXRhOiAnUmVnaXN0ZXJlZCA1IGRheXMgYWdvIFx1MjAyMiBES0lNOiBGQUlMJyxcbiAgICAgIH0sXG4gICAgICBsaW5rOiB7XG4gICAgICAgIGlkOiAnbGluaycsXG4gICAgICAgIGxhYmVsOiAnQUNUSU9OIFVSTCcsXG4gICAgICAgIHZlcmRpY3Q6ICdkYW5nZXInLFxuICAgICAgICBiYWRnZTogJ0NBUkQgSEFSVkVTVEVSJyxcbiAgICAgICAgaGVhZGxpbmU6ICdSZXF1ZXN0cyBmdWxsIDE2LWRpZ2l0IGNhcmQgbnVtYmVyICYgWklQJyxcbiAgICAgICAgZGV0YWlsOiAnWW91ciBjYXJkIGlzc3VlciBhbHJlYWR5IGtub3dzIHlvdXIgY2FyZCBudW1iZXIgYW5kIG5ldmVyIGFza3MgeW91IHRvIHR5cGUgaXQgaW50byBhbiBlbWFpbCBsaW5rLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbXG4gICAgICAgICAgeyB0ZXh0OiAnaHR0cHM6Ly9hcGV4Y2FyZCcgfSxcbiAgICAgICAgICB7IHRleHQ6ICctc2VjdXJlLmNvL3JldmVyc2UtaG9sZCcsIHNwb29mOiB0cnVlIH0sXG4gICAgICAgIF0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdNaXNtYXRjaCB2cy4gQXBleENhcmQgT2ZmaWNpYWwgUmVnaXN0cnknLFxuICAgICAgfSxcbiAgICAgIGZpbmVwcmludDoge1xuICAgICAgICBpZDogJ2ZpbmVwcmludCcsXG4gICAgICAgIGxhYmVsOiAnVVJHRU5DWSBDTEFVU0UnLFxuICAgICAgICB2ZXJkaWN0OiAnd2FybmluZycsXG4gICAgICAgIGJhZGdlOiAnRkFLRSBQRU5BTFRZJyxcbiAgICAgICAgaGVhZGxpbmU6ICczMC1taW51dGUgY2xvc3VyZSB0aHJlYXQgKyAkNDUgZmFrZSBmZWUnLFxuICAgICAgICBkZXRhaWw6ICdBcnRpZmljaWFsIGRlYWRsaW5lIGRlc2lnbmVkIHRvIHJ1c2ggdmljdGltcyBpbnRvIGVudGVyaW5nIGNhcmQgaW5mby4nLFxuICAgICAgfSxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6ICdiaWxsaW5nLWxlZ2l0LWNsZWFyd2F2ZScsXG4gICAgdGllcjogMyxcbiAgICBjYXRlZ29yeTogJ2JpbGxpbmcnLFxuICAgIGNoYW5uZWxMYWJlbDogJ0JJTExJTkcnLFxuICAgIGlzU2NhbTogZmFsc2UsXG4gICAgc2VuZGVyTmFtZTogJ0NsZWFyV2F2ZSBGaWJlciBJbnRlcm5ldCcsXG4gICAgc2VuZGVyRGlzcGxheTogJ2NhcmVAY2xlYXJ3YXZlZmliZXIuY29tJyxcbiAgICBzdWJqZWN0OiAnU2NoZWR1bGVkIE1haW50ZW5hbmNlIFdpbmRvdzogU3VuZGF5IDI6MDAgQU1cdTIwMTMzOjMwIEFNJyxcbiAgICB0aW1lc3RhbXA6ICcwMzoxMiBQTScsXG4gICAgYm9keTogJ091ciBuZXR3b3JrIHRlYW0gd2lsbCB1cGdyYWRlIGZpYmVyIHJvdXRpbmcgbm9kZXMgaW4geW91ciBuZWlnaGJvcmhvb2QgdGhpcyBTdW5kYXkgZnJvbSAyOjAwIEFNIHRvIDM6MzAgQU0uIEJyaWVmIDEwLW1pbnV0ZSBpbnRlcnJ1cHRpb25zIG1heSBvY2N1ci4gTm8gYmlsbGluZyBjaGFuZ2VzIGFwcGx5LicsXG4gICAgYWN0aW9uTGFiZWw6ICdDaGVjayBTdGF0dXMgTWFwJyxcbiAgICBhY3Rpb25VcmxEaXNwbGF5OiAnaHR0cHM6Ly9zdGF0dXMuY2xlYXJ3YXZlZmliZXIuY29tL21hcCcsXG4gICAgZmluZVByaW50OiAnTm8gYWN0aW9uIHJlcXVpcmVkLiBWaWV3IGxpdmUgc3RhdHVzIGFueXRpbWUgYXQgY2xlYXJ3YXZlZmliZXIuY29tLiBObyBwYXltZW50IG9yIGxvZ2luIGlzIG5lZWRlZCB0byB2aWV3IHRoZSBvdXRhZ2UgbWFwLicsXG4gICAgZXhwbGFuYXRpb246ICdMZWdpdGltYXRlIElTUCBtYWludGVuYW5jZSBub3RpY2UgZnJvbSB2ZXJpZmllZCBjbGVhcndhdmVmaWJlci5jb20gd2l0aCBwdWJsaWMgc3RhdHVzIGxpbmsgYW5kIHplcm8gY3JlZGVudGlhbCBhc2tzLicsXG4gICAgaG90c3BvdHM6IHtcbiAgICAgIHNlbmRlcjoge1xuICAgICAgICBpZDogJ3NlbmRlcicsXG4gICAgICAgIGxhYmVsOiAnU0VOREVSIEhFQURFUicsXG4gICAgICAgIHZlcmRpY3Q6ICdzYWZlJyxcbiAgICAgICAgYmFkZ2U6ICdWRVJJRklFRCBJU1AnLFxuICAgICAgICBoZWFkbGluZTogJ0F1dGhlbnRpY2F0ZWQgQ2xlYXJXYXZlIEZpYmVyIGRvbWFpbicsXG4gICAgICAgIGRldGFpbDogJ1NQRiwgREtJTSwgYW5kIERNQVJDIHBhc3MgY2xlYW5seS4nLFxuICAgICAgICB1cmxTZWdtZW50czogW3sgdGV4dDogJ2NhcmVAY2xlYXJ3YXZlZmliZXIuY29tJyB9XSxcbiAgICAgICAgZG9tYWluTWV0YTogJ1ZlcmlmaWVkIFRlbGVjb20gUHJvdmlkZXIgXHUyMDIyIERLSU06IFBBU1MnLFxuICAgICAgfSxcbiAgICAgIGxpbms6IHtcbiAgICAgICAgaWQ6ICdsaW5rJyxcbiAgICAgICAgbGFiZWw6ICdBQ1RJT04gVVJMJyxcbiAgICAgICAgdmVyZGljdDogJ3NhZmUnLFxuICAgICAgICBiYWRnZTogJ1BVQkxJQyBTVEFUVVMnLFxuICAgICAgICBoZWFkbGluZTogJ09mZmljaWFsIHN0YXR1cy5jbGVhcndhdmVmaWJlci5jb20gbWFwJyxcbiAgICAgICAgZGV0YWlsOiAnUmVxdWlyZXMgbm8gbG9naW4gb3IgcGF5bWVudCBpbmZvcm1hdGlvbi4nLFxuICAgICAgICB1cmxTZWdtZW50czogW3sgdGV4dDogJ2h0dHBzOi8vc3RhdHVzLmNsZWFyd2F2ZWZpYmVyLmNvbS9tYXAnIH1dLFxuICAgICAgICBkb21haW5NZXRhOiAnVExTIFZhbGlkIFx1MjAyMiBFeGFjdCBEb21haW4gTWF0Y2gnLFxuICAgICAgfSxcbiAgICAgIGZpbmVwcmludDoge1xuICAgICAgICBpZDogJ2ZpbmVwcmludCcsXG4gICAgICAgIGxhYmVsOiAnRklORSBQUklOVCcsXG4gICAgICAgIHZlcmRpY3Q6ICdzYWZlJyxcbiAgICAgICAgYmFkZ2U6ICdOTyBBQ1RJT04gTkVFREVEJyxcbiAgICAgICAgaGVhZGxpbmU6ICdJbmZvcm1hdGlvbmFsIG9ubHksIHplcm8gYmlsbGluZyBpbXBhY3QnLFxuICAgICAgICBkZXRhaWw6ICdTdGFuZGFyZCBzZXJ2aWNlIGFubm91bmNlbWVudCB3aXRoIG5vIHVyZ2VuY3kgdHJhcHMuJyxcbiAgICAgIH0sXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAnYm5wbC1zY2FtLXN0cmVhbWJveCcsXG4gICAgdGllcjogMixcbiAgICBjYXRlZ29yeTogJ2JucGwnLFxuICAgIGNoYW5uZWxMYWJlbDogJ0JOUEwgLyBTVUInLFxuICAgIGlzU2NhbTogdHJ1ZSxcbiAgICBzZW5kZXJOYW1lOiAnU3RyZWFtQm94IFBsdXMgQmlsbGluZycsXG4gICAgc2VuZGVyRGlzcGxheTogJ3JlbmV3YWxzQHN0cmVhcm5ib3hwbHVzLmNvbScsXG4gICAgc3ViamVjdDogJ1BheW1lbnQgRmFpbGVkIFx1MjAxNCBVcGRhdGUgQ2FyZCB0byBLZWVwIDUwJSBEaXNjb3VudCcsXG4gICAgdGltZXN0YW1wOiAnMDE6MTQgUE0nLFxuICAgIGJvZHk6ICdZb3VyIFN0cmVhbUJveCBQbHVzIG1lbWJlcnNoaXAgcGF5bWVudCB3YXMgZGVjbGluZWQuIFVwZGF0ZSB5b3VyIGJpbGxpbmcgY2FyZCB3aXRoaW4gMSBob3VyIHRvIGxvY2sgaW4geW91ciBsZWdhY3kgNTAlIGRpc2NvdW50IGJlZm9yZSB5b3VyIHdhdGNobGlzdCBpcyBkZWxldGVkLicsXG4gICAgYWN0aW9uTGFiZWw6ICdVcGRhdGUgQmlsbGluZyBDYXJkJyxcbiAgICBhY3Rpb25VcmxEaXNwbGF5OiAnaHR0cHM6Ly9iaWxsaW5nLnN0cmVhcm5ib3hwbHVzLmNvbS9jYXJkJyxcbiAgICBmaW5lUHJpbnQ6ICdVcGRhdGluZyBjYXJkIGF1dGhvcml6ZXMgYW4gaW1tZWRpYXRlICQ4OS45OSB2ZXJpZmljYXRpb24gaG9sZCByZWZ1bmRlZCBpbiA5MCBidXNpbmVzcyBkYXlzLicsXG4gICAgZXhwbGFuYXRpb246ICdTcG9vZmVkIGRvbWFpbiBcInN0cmVhcm5ib3hwbHVzLmNvbVwiIChcInJuXCIgbWltaWNzIFwibVwiKSBwbHVzIGEgYm9ndXMgJDg5Ljk5IFwidmVyaWZpY2F0aW9uIGhvbGRcIiEnLFxuICAgIGhvdHNwb3RzOiB7XG4gICAgICBzZW5kZXI6IHtcbiAgICAgICAgaWQ6ICdzZW5kZXInLFxuICAgICAgICBsYWJlbDogJ1NFTkRFUiBIRUFERVInLFxuICAgICAgICB2ZXJkaWN0OiAnZGFuZ2VyJyxcbiAgICAgICAgYmFkZ2U6ICdIT01PR1JBUEggU1BPT0YnLFxuICAgICAgICBoZWFkbGluZTogJ1wicm5cIiByZXBsYWNlcyBcIm1cIiBpbiBzdHJlYW1ib3hwbHVzLmNvbScsXG4gICAgICAgIGRldGFpbDogJ0xvb2sgY2xvc2VseTogcy10LXItZS1hLXItbi1iLW8teC1wLWwtdS1zLmNvbSBpcyBhIGZha2UgZG9tYWluLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbXG4gICAgICAgICAgeyB0ZXh0OiAncmVuZXdhbHNAc3RyZWEnIH0sXG4gICAgICAgICAgeyB0ZXh0OiAncm4nLCBzcG9vZjogdHJ1ZSB9LFxuICAgICAgICAgIHsgdGV4dDogJ2JveHBsdXMuY29tJyB9LFxuICAgICAgICBdLFxuICAgICAgICBkb21haW5NZXRhOiAnUmVnaXN0ZXJlZCA2IGRheXMgYWdvIFx1MjAyMiBES0lNOiBGQUlMJyxcbiAgICAgIH0sXG4gICAgICBsaW5rOiB7XG4gICAgICAgIGlkOiAnbGluaycsXG4gICAgICAgIGxhYmVsOiAnQUNUSU9OIFVSTCcsXG4gICAgICAgIHZlcmRpY3Q6ICdkYW5nZXInLFxuICAgICAgICBiYWRnZTogJ0NBUkQgUEhJU0gnLFxuICAgICAgICBoZWFkbGluZTogJ0Zha2UgY2FyZCB1cGRhdGUgcGFnZSBvbiBzcG9vZmVkIGhvc3QnLFxuICAgICAgICBkZXRhaWw6ICdDYXB0dXJlcyBjcmVkaXQgY2FyZCBkZXRhaWxzIHVuZGVyIHRoZSBndWlzZSBvZiBhIGZhaWxlZCByZW5ld2FsLicsXG4gICAgICAgIHVybFNlZ21lbnRzOiBbXG4gICAgICAgICAgeyB0ZXh0OiAnaHR0cHM6Ly9iaWxsaW5nLnN0cmVhJyB9LFxuICAgICAgICAgIHsgdGV4dDogJ3JuJywgc3Bvb2Y6IHRydWUgfSxcbiAgICAgICAgICB7IHRleHQ6ICdib3hwbHVzLmNvbS9jYXJkJyB9LFxuICAgICAgICBdLFxuICAgICAgICBkb21haW5NZXRhOiAnTWlzbWF0Y2ggdnMuIFN0cmVhbUJveCBSZWdpc3RyeScsXG4gICAgICB9LFxuICAgICAgZmluZXByaW50OiB7XG4gICAgICAgIGlkOiAnZmluZXByaW50JyxcbiAgICAgICAgbGFiZWw6ICdGSU5FIFBSSU5UJyxcbiAgICAgICAgdmVyZGljdDogJ2RhbmdlcicsXG4gICAgICAgIGJhZGdlOiAnQk9HVVMgSE9MRCBGRUUnLFxuICAgICAgICBoZWFkbGluZTogJyQ4OS45OSBcInZlcmlmaWNhdGlvbiBob2xkXCIgZm9yIDkwIGRheXMnLFxuICAgICAgICBkZXRhaWw6ICdMZWdpdGltYXRlIHN0cmVhbWluZyBzZXJ2aWNlcyBuZXZlciBjaGFyZ2UgJDg5Ljk5IHRvIHZlcmlmeSBhIGNhcmQuJyxcbiAgICAgIH0sXG4gICAgfSxcbiAgfSxcbiAge1xuICAgIGlkOiAnYmFuay1sZWdpdC12YXVsdGJhbmsnLFxuICAgIHRpZXI6IDEsXG4gICAgY2F0ZWdvcnk6ICdiYW5rJyxcbiAgICBjaGFubmVsTGFiZWw6ICdCQU5LIEFMRVJUJyxcbiAgICBpc1NjYW06IGZhbHNlLFxuICAgIHNlbmRlck5hbWU6ICdWYXVsdEJhbmsgU3RhdGVtZW50cycsXG4gICAgc2VuZGVyRGlzcGxheTogJ3N0YXRlbWVudHNAdmF1bHRiYW5rLmNvbScsXG4gICAgc3ViamVjdDogJ1lvdXIgTW9udGhseSBDaGVja2luZyBlU3RhdGVtZW50IElzIEF2YWlsYWJsZScsXG4gICAgdGltZXN0YW1wOiAnMDk6NTAgQU0nLFxuICAgIGJvZHk6ICdZb3VyIG1vbnRobHkgVmF1bHRCYW5rIGVTdGF0ZW1lbnQgZm9yIGFjY291bnQgZW5kaW5nIGluIDc3MjEgaXMgbm93IHJlYWR5LiBTaWduIGluIHZpYSB5b3VyIGJvb2ttYXJrZWQgdmF1bHRiYW5rLmNvbSBwYWdlIG9yIG1vYmlsZSBhcHAgdG8gcmV2aWV3IHRyYW5zYWN0aW9ucy4nLFxuICAgIGFjdGlvbkxhYmVsOiAnVmF1bHRCYW5rIEhlbHAgQ2VudGVyJyxcbiAgICBhY3Rpb25VcmxEaXNwbGF5OiAnaHR0cHM6Ly92YXVsdGJhbmsuY29tL2hlbHAvZXN0YXRlbWVudHMnLFxuICAgIGZpbmVQcmludDogJ0ZvciB5b3VyIHNlY3VyaXR5LCB0aGlzIG5vdGljZSBjb250YWlucyBubyBkaXJlY3QgbG9naW4gZm9ybXMuIEFsd2F5cyB2ZXJpZnkgdmF1bHRiYW5rLmNvbSBpbiB5b3VyIGJyb3dzZXIgYmFyLicsXG4gICAgZXhwbGFuYXRpb246ICdMZWdpdGltYXRlIFZhdWx0QmFuayBlU3RhdGVtZW50IG5vdGljZSBvbiB0aGUgdHJ1ZSB2YXVsdGJhbmsuY29tIGRvbWFpbiB3aXRoIHNhZmUgbG9naW4gZ3VpZGFuY2UuJyxcbiAgICBob3RzcG90czoge1xuICAgICAgc2VuZGVyOiB7XG4gICAgICAgIGlkOiAnc2VuZGVyJyxcbiAgICAgICAgbGFiZWw6ICdTRU5ERVIgSEVBREVSJyxcbiAgICAgICAgdmVyZGljdDogJ3NhZmUnLFxuICAgICAgICBiYWRnZTogJ1ZFUklGSUVEIEJBTksnLFxuICAgICAgICBoZWFkbGluZTogJ1RydWUgb2ZmaWNpYWwgdmF1bHRiYW5rLmNvbSBkb21haW4nLFxuICAgICAgICBkZXRhaWw6ICdTUEYsIERLSU0sIGFuZCBETUFSQyBwYXNzLiBFeGFjdCBzcGVsbGluZyBcInZhdWx0YmFuay5jb21cIi4nLFxuICAgICAgICB1cmxTZWdtZW50czogW3sgdGV4dDogJ3N0YXRlbWVudHNAdmF1bHRiYW5rLmNvbScgfV0sXG4gICAgICAgIGRvbWFpbk1ldGE6ICdGRElDIE1lbWJlciBSZWdpc3RyeSBcdTIwMjIgREtJTTogUEFTUycsXG4gICAgICB9LFxuICAgICAgbGluazoge1xuICAgICAgICBpZDogJ2xpbmsnLFxuICAgICAgICBsYWJlbDogJ0FDVElPTiBVUkwnLFxuICAgICAgICB2ZXJkaWN0OiAnc2FmZScsXG4gICAgICAgIGJhZGdlOiAnT0ZGSUNJQUwgSEVMUCcsXG4gICAgICAgIGhlYWRsaW5lOiAnQ2xlYW4gb2ZmaWNpYWwgdmF1bHRiYW5rLmNvbSBsaW5rJyxcbiAgICAgICAgZGV0YWlsOiAnVmFsaWQgRVYgVExTIGNlcnRpZmljYXRlLCBubyBsb29rYWxpa2UgY2hhcmFjdGVycy4nLFxuICAgICAgICB1cmxTZWdtZW50czogW3sgdGV4dDogJ2h0dHBzOi8vdmF1bHRiYW5rLmNvbS9oZWxwL2VzdGF0ZW1lbnRzJyB9XSxcbiAgICAgICAgZG9tYWluTWV0YTogJ1RMUyBWYWxpZCBcdTIwMjIgRXhhY3QgRG9tYWluIE1hdGNoJyxcbiAgICAgIH0sXG4gICAgICBmaW5lcHJpbnQ6IHtcbiAgICAgICAgaWQ6ICdmaW5lcHJpbnQnLFxuICAgICAgICBsYWJlbDogJ1NFQ1VSSVRZIE5PVEUnLFxuICAgICAgICB2ZXJkaWN0OiAnc2FmZScsXG4gICAgICAgIGJhZGdlOiAnU0FGRSBHVUlEQU5DRScsXG4gICAgICAgIGhlYWRsaW5lOiAnRW5jb3VyYWdlcyBtYW51YWwgYm9va21hcmsgLyBhcHAgc2lnbi1pbicsXG4gICAgICAgIGRldGFpbDogJ1plcm8gdXJnZW5jeSB0aHJlYXRzIGFuZCBubyBzZW5zaXRpdmUgZGF0YSByZXF1ZXN0ZWQuJyxcbiAgICAgIH0sXG4gICAgfSxcbiAgfSxcbl07XG4iLCAiaW1wb3J0IHsgRm9yZW5zaWNWZXJkaWN0IH0gZnJvbSAnLi90eXBlcyc7XG5cbmludGVyZmFjZSBGbG9hdGluZ1BvcHVwIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIHRleHQ6IHN0cmluZztcbiAgY29sb3I6IHN0cmluZztcbiAgYWxwaGE6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG4gIHNjYWxlOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBTdGFtcEJ1cnN0IHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIGxhYmVsOiBzdHJpbmc7XG4gIGNvbG9yOiBzdHJpbmc7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xuICByb3RhdGlvbjogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgU3Bhcmsge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgY29sb3I6IHN0cmluZztcbiAgc2l6ZTogbnVtYmVyO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNsYXNzIERlc2tWZnhSZW5kZXJlciB7XG4gIHByaXZhdGUgYmdDYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGJnQ3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gIHByaXZhdGUgdmZ4Q2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSB2ZnhDdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBiZ0ltYWdlOiBIVE1MSW1hZ2VFbGVtZW50O1xuICBwcml2YXRlIGJnUmVhZHkgPSBmYWxzZTtcblxuICBwcml2YXRlIHdpZHRoID0gMTI4MDtcbiAgcHJpdmF0ZSBoZWlnaHQgPSA3MjA7XG4gIHByaXZhdGUgZHByID0gMTtcbiAgcHJpdmF0ZSB0aW1lID0gMDtcblxuICAvLyBNYWduaWZpZXIgdmlzdWFsIHN0YXRlXG4gIHB1YmxpYyBwb2ludGVyWCA9IDY0MDtcbiAgcHVibGljIHBvaW50ZXJZID0gMzYwO1xuICBwcml2YXRlIGxlbnNYID0gNjQwO1xuICBwcml2YXRlIGxlbnNZID0gMzYwO1xuICBwdWJsaWMgbGVuc1Zpc2libGUgPSBmYWxzZTtcbiAgcHVibGljIGxlbnNFbmFibGVkID0gdHJ1ZTtcbiAgcHVibGljIGFjdGl2ZVZlcmRpY3Q6IEZvcmVuc2ljVmVyZGljdCB8IG51bGwgPSBudWxsO1xuICBwdWJsaWMgdHJ1c3RSYXRpbyA9IDE7XG4gIHByaXZhdGUgZGFtYWdlRmxhc2ggPSAwO1xuICBwcml2YXRlIHN1Y2Nlc3NGbGFzaCA9IDA7XG5cbiAgcHJpdmF0ZSBwb3B1cHM6IEZsb2F0aW5nUG9wdXBbXSA9IFtdO1xuICBwcml2YXRlIHN0YW1wczogU3RhbXBCdXJzdFtdID0gW107XG4gIHByaXZhdGUgc3BhcmtzOiBTcGFya1tdID0gW107XG5cbiAgY29uc3RydWN0b3IoYmdDYW52YXM6IEhUTUxDYW52YXNFbGVtZW50LCB2ZnhDYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5iZ0NhbnZhcyA9IGJnQ2FudmFzO1xuICAgIGNvbnN0IGJnQ3R4ID0gYmdDYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWJnQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJzJEIGNvbnRleHQgdW5hdmFpbGFibGUgZm9yIGJnQ2FudmFzJyk7XG4gICAgdGhpcy5iZ0N0eCA9IGJnQ3R4O1xuXG4gICAgdGhpcy52ZnhDYW52YXMgPSB2ZnhDYW52YXM7XG4gICAgY29uc3QgdmZ4Q3R4ID0gdmZ4Q2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCF2ZnhDdHgpIHRocm93IG5ldyBFcnJvcignMkQgY29udGV4dCB1bmF2YWlsYWJsZSBmb3IgdmZ4Q2FudmFzJyk7XG4gICAgdGhpcy52ZnhDdHggPSB2ZnhDdHg7XG5cbiAgICB0aGlzLmJnSW1hZ2UgPSBuZXcgSW1hZ2UoKTtcbiAgICB0aGlzLmJnSW1hZ2Uub25sb2FkID0gKCkgPT4ge1xuICAgICAgdGhpcy5iZ1JlYWR5ID0gdHJ1ZTtcbiAgICB9O1xuICAgIHRoaXMuYmdJbWFnZS5zcmMgPSAnYXNzZXRzL2JhY2tncm91bmRzL2N5YmVyX2Rlc2tfYmcucG5nJztcblxuICAgIHRoaXMucmVzaXplKCk7XG4gIH1cblxuICByZXNpemUoKTogdm9pZCB7XG4gICAgdGhpcy5kcHIgPSBNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTtcbiAgICB0aGlzLndpZHRoID0gTWF0aC5tYXgoMzIwLCB3aW5kb3cuaW5uZXJXaWR0aCk7XG4gICAgdGhpcy5oZWlnaHQgPSBNYXRoLm1heCgzMjAsIHdpbmRvdy5pbm5lckhlaWdodCk7XG5cbiAgICBmb3IgKGNvbnN0IGMgb2YgW3RoaXMuYmdDYW52YXMsIHRoaXMudmZ4Q2FudmFzXSkge1xuICAgICAgYy53aWR0aCA9IE1hdGguZmxvb3IodGhpcy53aWR0aCAqIHRoaXMuZHByKTtcbiAgICAgIGMuaGVpZ2h0ID0gTWF0aC5mbG9vcih0aGlzLmhlaWdodCAqIHRoaXMuZHByKTtcbiAgICAgIGMuc3R5bGUud2lkdGggPSBgJHt0aGlzLndpZHRofXB4YDtcbiAgICAgIGMuc3R5bGUuaGVpZ2h0ID0gYCR7dGhpcy5oZWlnaHR9cHhgO1xuICAgIH1cblxuICAgIHRoaXMuYmdDdHguc2V0VHJhbnNmb3JtKHRoaXMuZHByLCAwLCAwLCB0aGlzLmRwciwgMCwgMCk7XG4gICAgdGhpcy52ZnhDdHguc2V0VHJhbnNmb3JtKHRoaXMuZHByLCAwLCAwLCB0aGlzLmRwciwgMCwgMCk7XG4gIH1cblxuICBzZXRQb2ludGVyKHg6IG51bWJlciwgeTogbnVtYmVyLCB2aXNpYmxlOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5wb2ludGVyWCA9IHg7XG4gICAgdGhpcy5wb2ludGVyWSA9IHk7XG4gICAgdGhpcy5sZW5zVmlzaWJsZSA9IHZpc2libGU7XG4gIH1cblxuICBzcGF3blBvcHVwKHg6IG51bWJlciwgeTogbnVtYmVyLCB0ZXh0OiBzdHJpbmcsIGNvbG9yOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLnBvcHVwcy5wdXNoKHtcbiAgICAgIHgsXG4gICAgICB5LFxuICAgICAgdnk6IC00NixcbiAgICAgIHRleHQsXG4gICAgICBjb2xvcixcbiAgICAgIGFscGhhOiAxLFxuICAgICAgbGlmZTogMCxcbiAgICAgIG1heExpZmU6IDEuMDUsXG4gICAgICBzY2FsZTogMSxcbiAgICB9KTtcbiAgfVxuXG4gIHNwYXduU3RhbXAoeDogbnVtYmVyLCB5OiBudW1iZXIsIGxhYmVsOiBzdHJpbmcsIGNvbG9yOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLnN0YW1wcy5wdXNoKHtcbiAgICAgIHgsXG4gICAgICB5LFxuICAgICAgbGFiZWwsXG4gICAgICBjb2xvcixcbiAgICAgIGxpZmU6IDAsXG4gICAgICBtYXhMaWZlOiAwLjcyLFxuICAgICAgcm90YXRpb246IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuMTQsXG4gICAgfSk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxNjsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSAoTWF0aC5QSSAqIDIgKiBpKSAvIDE2ICsgTWF0aC5yYW5kb20oKSAqIDAuMjU7XG4gICAgICBjb25zdCBzcGQgPSA3MCArIE1hdGgucmFuZG9tKCkgKiAxNDA7XG4gICAgICB0aGlzLnNwYXJrcy5wdXNoKHtcbiAgICAgICAgeCxcbiAgICAgICAgeSxcbiAgICAgICAgdng6IE1hdGguY29zKGFuZykgKiBzcGQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhbmcpICogc3BkLFxuICAgICAgICBjb2xvcixcbiAgICAgICAgc2l6ZTogMi4yICsgTWF0aC5yYW5kb20oKSAqIDIuNSxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMC40MiArIE1hdGgucmFuZG9tKCkgKiAwLjIsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBzcGF3blNjYW5TcGFya3MoeDogbnVtYmVyLCB5OiBudW1iZXIsIHZlcmRpY3Q6IEZvcmVuc2ljVmVyZGljdCk6IHZvaWQge1xuICAgIGNvbnN0IGNvbG9yID1cbiAgICAgIHZlcmRpY3QgPT09ICdkYW5nZXInID8gJyNmNDNmNWUnIDogdmVyZGljdCA9PT0gJ3dhcm5pbmcnID8gJyNmNTllMGInIDogJyMxMGI5ODEnO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgODsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSAoTWF0aC5QSSAqIDIgKiBpKSAvIDg7XG4gICAgICBjb25zdCBzcGQgPSAzOCArIE1hdGgucmFuZG9tKCkgKiA1NTtcbiAgICAgIHRoaXMuc3BhcmtzLnB1c2goe1xuICAgICAgICB4LFxuICAgICAgICB5LFxuICAgICAgICB2eDogTWF0aC5jb3MoYW5nKSAqIHNwZCxcbiAgICAgICAgdnk6IE1hdGguc2luKGFuZykgKiBzcGQsXG4gICAgICAgIGNvbG9yLFxuICAgICAgICBzaXplOiAyLFxuICAgICAgICBsaWZlOiAwLFxuICAgICAgICBtYXhMaWZlOiAwLjMsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICB0cmlnZ2VyRGFtYWdlRmxhc2goKTogdm9pZCB7XG4gICAgdGhpcy5kYW1hZ2VGbGFzaCA9IDE7XG4gIH1cblxuICB0cmlnZ2VyU3VjY2Vzc0ZsYXNoKCk6IHZvaWQge1xuICAgIHRoaXMuc3VjY2Vzc0ZsYXNoID0gMTtcbiAgfVxuXG4gIHVwZGF0ZShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy50aW1lICs9IGR0O1xuXG4gICAgLy8gU21vb3RoIGZvbGxvdyBmb3IgbWFnbmlmaWVyIGxlbnNcbiAgICBjb25zdCBsZXJwID0gTWF0aC5taW4oMSwgZHQgKiAyMik7XG4gICAgdGhpcy5sZW5zWCArPSAodGhpcy5wb2ludGVyWCAtIHRoaXMubGVuc1gpICogbGVycDtcbiAgICB0aGlzLmxlbnNZICs9ICh0aGlzLnBvaW50ZXJZIC0gdGhpcy5sZW5zWSkgKiBsZXJwO1xuXG4gICAgaWYgKHRoaXMuZGFtYWdlRmxhc2ggPiAwKSB0aGlzLmRhbWFnZUZsYXNoID0gTWF0aC5tYXgoMCwgdGhpcy5kYW1hZ2VGbGFzaCAtIGR0ICogMi40KTtcbiAgICBpZiAodGhpcy5zdWNjZXNzRmxhc2ggPiAwKSB0aGlzLnN1Y2Nlc3NGbGFzaCA9IE1hdGgubWF4KDAsIHRoaXMuc3VjY2Vzc0ZsYXNoIC0gZHQgKiAzLjApO1xuXG4gICAgZm9yIChsZXQgaSA9IHRoaXMucG9wdXBzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5wb3B1cHNbaV07XG4gICAgICBwLmxpZmUgKz0gZHQ7XG4gICAgICBwLnkgKz0gcC52eSAqIGR0O1xuICAgICAgcC52eSAqPSAwLjk2O1xuICAgICAgcC5hbHBoYSA9IE1hdGgubWF4KDAsIDEgLSBwLmxpZmUgLyBwLm1heExpZmUpO1xuICAgICAgaWYgKHAubGlmZSA+PSBwLm1heExpZmUpIHRoaXMucG9wdXBzLnNwbGljZShpLCAxKTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy5zdGFtcHMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHMgPSB0aGlzLnN0YW1wc1tpXTtcbiAgICAgIHMubGlmZSArPSBkdDtcbiAgICAgIGlmIChzLmxpZmUgPj0gcy5tYXhMaWZlKSB0aGlzLnN0YW1wcy5zcGxpY2UoaSwgMSk7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IHRoaXMuc3BhcmtzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBzcCA9IHRoaXMuc3BhcmtzW2ldO1xuICAgICAgc3AubGlmZSArPSBkdDtcbiAgICAgIHNwLnggKz0gc3AudnggKiBkdDtcbiAgICAgIHNwLnkgKz0gc3AudnkgKiBkdDtcbiAgICAgIHNwLnZ4ICo9IDAuOTM7XG4gICAgICBzcC52eSAqPSAwLjkzO1xuICAgICAgaWYgKHNwLmxpZmUgPj0gc3AubWF4TGlmZSkgdGhpcy5zcGFya3Muc3BsaWNlKGksIDEpO1xuICAgIH1cbiAgfVxuXG4gIHJlbmRlcigpOiB2b2lkIHtcbiAgICB0aGlzLnJlbmRlckJhY2tncm91bmQoKTtcbiAgICB0aGlzLnJlbmRlclZmeCgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJCYWNrZ3JvdW5kKCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuYmdDdHg7XG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuaGVpZ2h0O1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMDcwZDFhJztcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdywgaCk7XG5cbiAgICBpZiAodGhpcy5iZ1JlYWR5KSB7XG4gICAgICBjb25zdCBpbWdBc3BlY3QgPSB0aGlzLmJnSW1hZ2Uud2lkdGggLyB0aGlzLmJnSW1hZ2UuaGVpZ2h0O1xuICAgICAgY29uc3Qgdmlld0FzcGVjdCA9IHcgLyBoO1xuICAgICAgbGV0IGRyYXdXID0gdztcbiAgICAgIGxldCBkcmF3SCA9IGg7XG4gICAgICBsZXQgb3ggPSAwO1xuICAgICAgbGV0IG95ID0gMDtcbiAgICAgIGlmICh2aWV3QXNwZWN0ID4gaW1nQXNwZWN0KSB7XG4gICAgICAgIGRyYXdIID0gdyAvIGltZ0FzcGVjdDtcbiAgICAgICAgb3kgPSAoaCAtIGRyYXdIKSAqIDAuNTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGRyYXdXID0gaCAqIGltZ0FzcGVjdDtcbiAgICAgICAgb3ggPSAodyAtIGRyYXdXKSAqIDAuNTtcbiAgICAgIH1cbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuNzI7XG4gICAgICBjdHguZHJhd0ltYWdlKHRoaXMuYmdJbWFnZSwgb3gsIG95LCBkcmF3VywgZHJhd0gpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMTtcbiAgICB9XG5cbiAgICAvLyBTdWJ0bGUgYW5pbWF0ZWQgaG9yaXpvbnRhbCBjeWJlciBzY2FubGluZSBzd2VlcFxuICAgIGNvbnN0IHNjYW5ZID0gKCh0aGlzLnRpbWUgKiA0OCkgJSAoaCArIDE2MCkpIC0gODA7XG4gICAgY29uc3Qgc2NhbkdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgc2NhblkgLSA1MCwgMCwgc2NhblkgKyA1MCk7XG4gICAgc2NhbkdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDM0LCAyMTEsIDIzOCwgMCknKTtcbiAgICBzY2FuR3JhZC5hZGRDb2xvclN0b3AoMC41LCAncmdiYSgzNCwgMjExLCAyMzgsIDAuMDU1KScpO1xuICAgIHNjYW5HcmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgzNCwgMjExLCAyMzgsIDApJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHNjYW5HcmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCBzY2FuWSAtIDUwLCB3LCAxMDApO1xuXG4gICAgLy8gU3VidGxlIHJhZGlhbCBmb2N1cyB2aWduZXR0ZVxuICAgIGNvbnN0IHZpZyA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudCh3ICogMC41LCBoICogMC41LCBNYXRoLm1pbih3LCBoKSAqIDAuMjUsIHcgKiAwLjUsIGggKiAwLjUsIE1hdGgubWF4KHcsIGgpICogMC43Mik7XG4gICAgdmlnLmFkZENvbG9yU3RvcCgwLCAncmdiYSg3LCAxMywgMjYsIDAuMDgpJyk7XG4gICAgdmlnLmFkZENvbG9yU3RvcCgxLCAncmdiYSg0LCA4LCAxOCwgMC41NSknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gdmlnO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3LCBoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyVmZ4KCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMudmZ4Q3R4O1xuICAgIGNvbnN0IHcgPSB0aGlzLndpZHRoO1xuICAgIGNvbnN0IGggPSB0aGlzLmhlaWdodDtcbiAgICBjdHguY2xlYXJSZWN0KDAsIDAsIHcsIGgpO1xuXG4gICAgLy8gTG93IHRydXN0IGVkZ2UgcHVsc2VcbiAgICBpZiAodGhpcy50cnVzdFJhdGlvIDw9IDAuMzUpIHtcbiAgICAgIGNvbnN0IHB1bHNlID0gMC4xNCArIDAuMSAqIE1hdGguc2luKHRoaXMudGltZSAqIDYuNSk7XG4gICAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KHcgKiAwLjUsIGggKiAwLjUsIE1hdGgubWluKHcsIGgpICogMC4zNSwgdyAqIDAuNSwgaCAqIDAuNSwgTWF0aC5tYXgodywgaCkgKiAwLjY1KTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI0NCwgNjMsIDk0LCAwKScpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgYHJnYmEoMjQ0LCA2MywgOTQsICR7cHVsc2UudG9GaXhlZCgzKX0pYCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3LCBoKTtcbiAgICB9XG5cbiAgICAvLyBCcmllZiBkYW1hZ2Uvc3VjY2VzcyBzY3JlZW4gZWRnZSBmbGFzaGVzXG4gICAgaWYgKHRoaXMuZGFtYWdlRmxhc2ggPiAwLjAxKSB7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgyNDQsIDYzLCA5NCwgJHsodGhpcy5kYW1hZ2VGbGFzaCAqIDAuNjUpLnRvRml4ZWQoMyl9KWA7XG4gICAgICBjdHgubGluZVdpZHRoID0gMTA7XG4gICAgICBjdHguc3Ryb2tlUmVjdCg1LCA1LCB3IC0gMTAsIGggLSAxMCk7XG4gICAgfVxuICAgIGlmICh0aGlzLnN1Y2Nlc3NGbGFzaCA+IDAuMDEpIHtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGByZ2JhKDE2LCAxODUsIDEyOSwgJHsodGhpcy5zdWNjZXNzRmxhc2ggKiAwLjQ1KS50b0ZpeGVkKDMpfSlgO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDg7XG4gICAgICBjdHguc3Ryb2tlUmVjdCg0LCA0LCB3IC0gOCwgaCAtIDgpO1xuICAgIH1cblxuICAgIC8vIFNwYXJrc1xuICAgIGZvciAoY29uc3Qgc3Agb2YgdGhpcy5zcGFya3MpIHtcbiAgICAgIGNvbnN0IGEgPSBNYXRoLm1heCgwLCAxIC0gc3AubGlmZSAvIHNwLm1heExpZmUpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gYTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBzcC5jb2xvcjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoc3AueCwgc3AueSwgc3Auc2l6ZSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG4gICAgY3R4Lmdsb2JhbEFscGhhID0gMTtcblxuICAgIC8vIFN0YW1wIGJ1cnN0c1xuICAgIGZvciAoY29uc3QgcyBvZiB0aGlzLnN0YW1wcykge1xuICAgICAgY29uc3QgdCA9IHMubGlmZSAvIHMubWF4TGlmZTtcbiAgICAgIGNvbnN0IHNjYWxlID0gdCA8IDAuMTggPyAxLjU1IC0gKHQgLyAwLjE4KSAqIDAuNTUgOiAxICsgdCAqIDAuMDY7XG4gICAgICBjb25zdCBhbHBoYSA9IHQgPCAwLjU1ID8gMSA6IE1hdGgubWF4KDAsIDEgLSAodCAtIDAuNTUpIC8gMC40NSk7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnRyYW5zbGF0ZShzLngsIHMueSk7XG4gICAgICBjdHgucm90YXRlKHMucm90YXRpb24pO1xuICAgICAgY3R4LnNjYWxlKHNjYWxlLCBzY2FsZSk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBhbHBoYTtcblxuICAgICAgY3R4LmZvbnQgPSAnNzAwIDIycHggXCJDaGFrcmFQZXRjaFwiLCBzYW5zLXNlcmlmJztcbiAgICAgIGNvbnN0IHRleHRXID0gY3R4Lm1lYXN1cmVUZXh0KHMubGFiZWwpLndpZHRoO1xuICAgICAgY29uc3QgcGFkWCA9IDE4O1xuICAgICAgY29uc3QgYm94VyA9IHRleHRXICsgcGFkWCAqIDI7XG4gICAgICBjb25zdCBib3hIID0gNDI7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg3LCAxMywgMjYsIDAuODYpJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHMuY29sb3I7XG4gICAgICBjdHgubGluZVdpZHRoID0gMztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5yb3VuZFJlY3QoLWJveFcgLyAyLCAtYm94SCAvIDIsIGJveFcsIGJveEgsIDgpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9IHMuY29sb3I7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICBjdHguZmlsbFRleHQocy5sYWJlbCwgMCwgMSk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIEZsb2F0aW5nIHNjb3JlIHBvcHVwc1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBvcHVwcykge1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IHAuYWxwaGE7XG4gICAgICBjdHguZm9udCA9ICc3MDAgMThweCBcIlNwYWNlTW9ub1wiLCBtb25vc3BhY2UnO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDcsIDEzLCAyNiwgMC44NSknO1xuICAgICAgY3R4LmZpbGxUZXh0KHAudGV4dCwgcC54ICsgMSwgcC55ICsgMik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gcC5jb2xvcjtcbiAgICAgIGN0eC5maWxsVGV4dChwLnRleHQsIHAueCwgcC55KTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gR2xvd2luZyBNZXRhZGF0YSBNYWduaWZpZXIgUmV0aWNsZVxuICAgIGlmICh0aGlzLmxlbnNFbmFibGVkICYmIHRoaXMubGVuc1Zpc2libGUpIHtcbiAgICAgIHRoaXMucmVuZGVyTWFnbmlmaWVyKGN0eCwgdGhpcy5sZW5zWCwgdGhpcy5sZW5zWSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJNYWduaWZpZXIoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHg6IG51bWJlciwgeTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaXNMb2NrZWQgPSB0aGlzLmFjdGl2ZVZlcmRpY3QgIT09IG51bGw7XG4gICAgY29uc3QgYWNjZW50ID1cbiAgICAgIHRoaXMuYWN0aXZlVmVyZGljdCA9PT0gJ2RhbmdlcidcbiAgICAgICAgPyAnI2Y0M2Y1ZSdcbiAgICAgICAgOiB0aGlzLmFjdGl2ZVZlcmRpY3QgPT09ICd3YXJuaW5nJ1xuICAgICAgICA/ICcjZjU5ZTBiJ1xuICAgICAgICA6IHRoaXMuYWN0aXZlVmVyZGljdCA9PT0gJ3NhZmUnXG4gICAgICAgID8gJyMxMGI5ODEnXG4gICAgICAgIDogJyMyMmQzZWUnO1xuXG4gICAgY29uc3QgcmFkaXVzID0gaXNMb2NrZWQgPyAzNiA6IDMwO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKHgsIHkpO1xuXG4gICAgLy8gU3VidGxlIGxlbnMgdGludCBmaWxsXG4gICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudCgwLCAwLCA0LCAwLCAwLCByYWRpdXMpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsIGAke2FjY2VudH0yNGApO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAuNzUsIGAke2FjY2VudH0xMmApO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsIGAke2FjY2VudH0wNGApO1xuICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKDAsIDAsIHJhZGl1cywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBPdXRlciByb3RhdGluZyBkYXNoZWQgdGFjdGljYWwgcmluZ1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnJvdGF0ZSh0aGlzLnRpbWUgKiAoaXNMb2NrZWQgPyAyLjQgOiAwLjkpKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBhY2NlbnQ7XG4gICAgY3R4LmxpbmVXaWR0aCA9IGlzTG9ja2VkID8gMi40IDogMS43NTtcbiAgICBjdHguc2V0TGluZURhc2goWzgsIDZdKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAwLCByYWRpdXMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIElubmVyIHNvbGlkIHByZWNpc2lvbiByaW5nXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gYCR7YWNjZW50fWJiYDtcbiAgICBjdHgubGluZVdpZHRoID0gMS4yNTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAwLCByYWRpdXMgLSA2LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQ3Jvc3NoYWlyIHRpY2tzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gYWNjZW50O1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgY29uc3QgdGlja0luID0gcmFkaXVzIC0gMztcbiAgICBjb25zdCB0aWNrT3V0ID0gcmFkaXVzICsgNjtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDQ7IGkrKykge1xuICAgICAgY29uc3QgYSA9IChNYXRoLlBJIC8gMikgKiBpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhNYXRoLmNvcyhhKSAqIHRpY2tJbiwgTWF0aC5zaW4oYSkgKiB0aWNrSW4pO1xuICAgICAgY3R4LmxpbmVUbyhNYXRoLmNvcyhhKSAqIHRpY2tPdXQsIE1hdGguc2luKGEpICogdGlja091dCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gTWFnbmlmaWVyIGhhbmRsZSBudWIgYXQgNDUgZGVnXG4gICAgY29uc3QgaHgxID0gTWF0aC5jb3MoTWF0aC5QSSAqIDAuMjUpICogKHJhZGl1cyArIDIpO1xuICAgIGNvbnN0IGh5MSA9IE1hdGguc2luKE1hdGguUEkgKiAwLjI1KSAqIChyYWRpdXMgKyAyKTtcbiAgICBjb25zdCBoeDIgPSBNYXRoLmNvcyhNYXRoLlBJICogMC4yNSkgKiAocmFkaXVzICsgMTcpO1xuICAgIGNvbnN0IGh5MiA9IE1hdGguc2luKE1hdGguUEkgKiAwLjI1KSAqIChyYWRpdXMgKyAxNyk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gYWNjZW50O1xuICAgIGN0eC5saW5lV2lkdGggPSA0O1xuICAgIGN0eC5saW5lQ2FwID0gJ3JvdW5kJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhoeDEsIGh5MSk7XG4gICAgY3R4LmxpbmVUbyhoeDIsIGh5Mik7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQ2VudGVyIGRvdFxuICAgIGN0eC5maWxsU3R5bGUgPSBhY2NlbnQ7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoMCwgMCwgMi4yLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgU291bmRDb250cm9sbGVyIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBNRVNTQUdFX0NBU0VTIH0gZnJvbSAnLi9jYXNlcyc7XG5pbXBvcnQge1xuICBBY3RpdmVNZXNzYWdlLFxuICBHYW1lSGFuZGxlLFxuICBHYW1lU2NyZWVuLFxuICBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgR2FtZVN0YXRzLFxuICBIb3RzcG90SWQsXG4gIE1lc3NhZ2VUZW1wbGF0ZSxcbiAgUGVyc2lzdGVkUHJvZ3Jlc3MsXG59IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgRGVza1ZmeFJlbmRlcmVyIH0gZnJvbSAnLi92ZngnO1xuXG5jb25zdCBERUZBVUxUX1NISUZUX1NFQ09ORFMgPSAxODA7XG5jb25zdCBTVE9SQUdFX0tFWSA9ICdpbmJveF9mcmF1ZF9pbnNwZWN0b3JfdjEnO1xuXG5jb25zdCBQSEFTRV9MQUJFTFM6IFJlY29yZDwxIHwgMiB8IDMsIHN0cmluZz4gPSB7XG4gIDE6ICdQSEFTRSAxIFx1MjAyMiBNT1JOSU5HIFRSSUFHRScsXG4gIDI6ICdQSEFTRSAyIFx1MjAyMiBNSUREQVkgU1VSR0UnLFxuICAzOiAnUEhBU0UgMyBcdTIwMjIgUlVTSCBIT1VSJyxcbn07XG5cbmNvbnN0IEhPVFNQT1RfSURTOiBIb3RzcG90SWRbXSA9IFsnc2VuZGVyJywgJ2xpbmsnLCAnZmluZXByaW50J107XG5cbmNsYXNzIEluYm94RnJhdWRHYW1lIHtcbiAgcHJpdmF0ZSBzb3VuZCA9IG5ldyBTb3VuZENvbnRyb2xsZXIoKTtcbiAgcHJpdmF0ZSB2Zng6IERlc2tWZnhSZW5kZXJlcjtcblxuICBwcml2YXRlIHNjcmVlbjogR2FtZVNjcmVlbiA9ICd0aXRsZSc7XG4gIHByaXZhdGUgcGF1c2VkID0gZmFsc2U7XG4gIHByaXZhdGUgc2hpZnREdXJhdGlvbiA9IERFRkFVTFRfU0hJRlRfU0VDT05EUztcbiAgcHJpdmF0ZSB3b3JrZGF5UmVtYWluaW5nID0gREVGQVVMVF9TSElGVF9TRUNPTkRTO1xuICBwcml2YXRlIHBoYXNlOiAxIHwgMiB8IDMgPSAxO1xuICBwcml2YXRlIG1hZ25pZmllckVuYWJsZWQgPSB0cnVlO1xuXG4gIHByaXZhdGUgcXVldWU6IEFjdGl2ZU1lc3NhZ2VbXSA9IFtdO1xuICBwcml2YXRlIGFjdGl2ZVVpZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbmV4dFVpZCA9IDE7XG4gIHByaXZhdGUgc3Bhd25UaW1lciA9IDA7XG4gIHByaXZhdGUgdXNlZFRlbXBsYXRlSWRzOiBzdHJpbmdbXSA9IFtdO1xuICBwcml2YXRlIGFjdGl2ZUhvdHNwb3Q6IEhvdHNwb3RJZCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRlYnJpZWZUaW1lb3V0OiBudW1iZXIgfCBudWxsID0gbnVsbDtcblxuICBwcml2YXRlIHByb2dyZXNzOiBQZXJzaXN0ZWRQcm9ncmVzcyA9IHtcbiAgICBoaWdoU2NvcmU6IDAsXG4gICAgYmVzdEFjY3VyYWN5OiAwLFxuICAgIHNoaWZ0c0NvbXBsZXRlZDogMCxcbiAgfTtcblxuICBwcml2YXRlIHN0YXRzOiBHYW1lU3RhdHMgPSB0aGlzLmNyZWF0ZUZyZXNoU3RhdHMoKTtcblxuICAvLyBET00gcmVmc1xuICBwcml2YXRlIGVsUGhhc2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXBoYXNlJykhO1xuICBwcml2YXRlIGVsQ2xvY2sgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLWNsb2NrJykhO1xuICBwcml2YXRlIGVsVHJ1c3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXRydXN0JykhO1xuICBwcml2YXRlIGVsVHJ1c3RCYXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXRydXN0LWJhcicpITtcbiAgcHJpdmF0ZSBlbFNjb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zY29yZScpITtcbiAgcHJpdmF0ZSBlbFN0cmVhayA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc3RyZWFrJykhO1xuICBwcml2YXRlIGVsUXVldWVDb3VudCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdxdWV1ZS1jb3VudCcpITtcbiAgcHJpdmF0ZSBlbFF1ZXVlTGlzdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdxdWV1ZS1saXN0JykhO1xuXG4gIHByaXZhdGUgZWxNc2dDYXRUYWcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbXNnLWNhdC10YWcnKSE7XG4gIHByaXZhdGUgZWxNc2dUaW1lc3RhbXAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbXNnLXRpbWVzdGFtcCcpITtcbiAgcHJpdmF0ZSBlbE1zZ1RpbWVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21zZy10aW1lcicpITtcbiAgcHJpdmF0ZSBlbFNjYW5Qcm9ncmVzcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzY2FuLXByb2dyZXNzJykhO1xuICBwcml2YXRlIGVsSW5zcGVjdG9yU3VyZmFjZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdpbnNwZWN0b3Itc3VyZmFjZScpITtcbiAgcHJpdmF0ZSBlbE1zZ1N1YmplY3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbXNnLXN1YmplY3QnKSE7XG4gIHByaXZhdGUgZWxNc2dTZW5kZXJOYW1lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21zZy1zZW5kZXItbmFtZScpITtcbiAgcHJpdmF0ZSBlbE1zZ1NlbmRlckFkZHIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbXNnLXNlbmRlci1hZGRyJykhO1xuICBwcml2YXRlIGVsTXNnQm9keSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtc2ctYm9keScpITtcbiAgcHJpdmF0ZSBlbE1zZ0FjdGlvbkxhYmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21zZy1hY3Rpb24tbGFiZWwnKSE7XG4gIHByaXZhdGUgZWxNc2dBY3Rpb25VcmwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbXNnLWFjdGlvbi11cmwnKSE7XG4gIHByaXZhdGUgZWxNc2dGaW5lUHJpbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbXNnLWZpbmVwcmludCcpITtcblxuICBwcml2YXRlIGVsTGVuc1JlYWRvdXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGVucy1yZWFkb3V0JykhO1xuICBwcml2YXRlIGVsTGVuc1RpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xlbnMtdGl0bGUnKSE7XG4gIHByaXZhdGUgZWxMZW5zTWV0YSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZW5zLW1ldGEnKSE7XG4gIHByaXZhdGUgZWxMZW5zVXJsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xlbnMtdXJsJykhO1xuICBwcml2YXRlIGVsTGVuc0RldGFpbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsZW5zLWRldGFpbCcpITtcblxuICBwcml2YXRlIGVsQnRuUXVhcmFudGluZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcXVhcmFudGluZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsQnRuQXBwcm92ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tYXBwcm92ZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsQnRuTWFnbmlmaWVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tYWduaWZpZXInKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0bkhlbHAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhlbHAnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0bk11dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBwcml2YXRlIGVsRGVicmllZlRvYXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RlYnJpZWYtdG9hc3QnKSE7XG4gIHByaXZhdGUgZWxEZWJyaWVmVGFnID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RlYnJpZWYtdGFnJykhO1xuICBwcml2YXRlIGVsRGVicmllZlRleHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGVicmllZi10ZXh0JykhO1xuXG4gIHByaXZhdGUgZWxUaXRsZU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtb3ZlcmxheScpITtcbiAgcHJpdmF0ZSBlbFRpdGxlUmVjb3JkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLXJlY29yZCcpITtcbiAgcHJpdmF0ZSBlbFN0ZXAxQ29weSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdGVwMS1jb3B5JykhO1xuICBwcml2YXRlIGVsSGVscE92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaGVscC1vdmVybGF5JykhO1xuICBwcml2YXRlIGVsRW5kT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbmQtb3ZlcmxheScpITtcblxuICBwcml2YXRlIGVsRW5kS2lja2VyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VuZC1raWNrZXInKSE7XG4gIHByaXZhdGUgZWxFbmRUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbmQtdGl0bGUnKSE7XG4gIHByaXZhdGUgZWxFbmRSYW5rID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2VuZC1yYW5rJykhO1xuICBwcml2YXRlIGVsRW5kU3VidGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW5kLXN1YnRpdGxlJykhO1xuICBwcml2YXRlIGVsU3VtU2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLXNjb3JlJykhO1xuICBwcml2YXRlIGVsU3VtQWNjdXJhY3kgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLWFjY3VyYWN5JykhO1xuICBwcml2YXRlIGVsU3VtU2NhbXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLXNjYW1zJykhO1xuICBwcml2YXRlIGVsU3VtTGVnaXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLWxlZ2l0JykhO1xuICBwcml2YXRlIGVsU3VtTWlzdGFrZXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLW1pc3Rha2VzJykhO1xuICBwcml2YXRlIGVsU3VtU3RyZWFrID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS1zdHJlYWsnKSE7XG5cbiAgcHJpdmF0ZSBob3RzcG90RWxzOiBSZWNvcmQ8SG90c3BvdElkLCBIVE1MRWxlbWVudD47XG4gIHByaXZhdGUgY2hpcEVsczogUmVjb3JkPEhvdHNwb3RJZCwgSFRNTEVsZW1lbnQ+O1xuXG4gIHByaXZhdGUgbGFzdEZyYW1lTXMgPSAwO1xuICBwcml2YXRlIHJhZklkID0gMDtcbiAgcHJpdmF0ZSBnYW1lcGFkUHJldkJ1dHRvbnM6IGJvb2xlYW5bXSA9IFtdO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIGNvbnN0IGJnQ2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2JnLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50O1xuICAgIGNvbnN0IHZmeENhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2ZngtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gICAgdGhpcy52ZnggPSBuZXcgRGVza1ZmeFJlbmRlcmVyKGJnQ2FudmFzLCB2ZnhDYW52YXMpO1xuXG4gICAgdGhpcy5ob3RzcG90RWxzID0ge1xuICAgICAgc2VuZGVyOiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHMtc2VuZGVyJykhLFxuICAgICAgbGluazogZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2hzLWxpbmsnKSEsXG4gICAgICBmaW5lcHJpbnQ6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdocy1maW5lcHJpbnQnKSEsXG4gICAgfTtcbiAgICB0aGlzLmNoaXBFbHMgPSB7XG4gICAgICBzZW5kZXI6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaGlwLXNlbmRlcicpISxcbiAgICAgIGxpbms6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaGlwLWxpbmsnKSEsXG4gICAgICBmaW5lcHJpbnQ6IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaGlwLWZpbmVwcmludCcpISxcbiAgICB9O1xuXG4gICAgaWYgKHdpbmRvdy5tYXRjaE1lZGlhKCcocG9pbnRlcjogY29hcnNlKScpLm1hdGNoZXMpIHtcbiAgICAgIHRoaXMuZWxTdGVwMUNvcHkudGV4dENvbnRlbnQgPVxuICAgICAgICAnVGFwIG9yIGRyYWcgeW91ciBmaW5nZXIgb3ZlciBTZW5kZXIsIFVSTCAmIEZpbmUgUHJpbnQgaG90c3BvdHMgdG8gcmV2ZWFsIGZvcmVuc2ljIG1ldGFkYXRhLic7XG4gICAgfVxuXG4gICAgdGhpcy5iaW5kRXZlbnRzKCk7XG4gICAgdGhpcy5yZWdpc3RlcldpbmRvd0hhbmRsZSgpO1xuICAgIHRoaXMuaHlkcmF0ZVByb2dyZXNzKCk7XG4gICAgdGhpcy5zb3VuZC5wcmVsb2FkKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIHRoaXMudXBkYXRlTXV0ZUJ1dHRvbigpO1xuICAgIHRoaXMucmVuZGVySHVkKCk7XG4gICAgdGhpcy5yZW5kZXJJbnNwZWN0b3IoKTtcblxuICAgIHRoaXMubGFzdEZyYW1lTXMgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRoaXMubG9vcCk7XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZUZyZXNoU3RhdHMoKTogR2FtZVN0YXRzIHtcbiAgICByZXR1cm4ge1xuICAgICAgc2NvcmU6IDAsXG4gICAgICBoaWdoU2NvcmU6IHRoaXMucHJvZ3Jlc3MuaGlnaFNjb3JlLFxuICAgICAgdHJ1c3Q6IDEwMCxcbiAgICAgIG1heFRydXN0OiAxMDAsXG4gICAgICBzdHJlYWs6IDAsXG4gICAgICBiZXN0U3RyZWFrOiAwLFxuICAgICAgc2NhbXNDYXVnaHQ6IDAsXG4gICAgICBsZWdpdEFwcHJvdmVkOiAwLFxuICAgICAgZmFsc2VQb3NpdGl2ZXM6IDAsXG4gICAgICBzY2Ftc01pc3NlZDogMCxcbiAgICAgIGV4cGlyZWRDb3VudDogMCxcbiAgICAgIGhvdHNwb3RzU2Nhbm5lZDogMCxcbiAgICAgIHRvdGFsUmVzb2x2ZWQ6IDAsXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgaHlkcmF0ZVByb2dyZXNzKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBzYXZlZCA9IGF3YWl0IGxvYWRTdGF0ZTxQZXJzaXN0ZWRQcm9ncmVzcz4oU1RPUkFHRV9LRVksIHtcbiAgICAgICAgaGlnaFNjb3JlOiAwLFxuICAgICAgICBiZXN0QWNjdXJhY3k6IDAsXG4gICAgICAgIHNoaWZ0c0NvbXBsZXRlZDogMCxcbiAgICAgIH0pO1xuICAgICAgaWYgKHNhdmVkICYmIHR5cGVvZiBzYXZlZC5oaWdoU2NvcmUgPT09ICdudW1iZXInKSB7XG4gICAgICAgIHRoaXMucHJvZ3Jlc3MgPSBzYXZlZDtcbiAgICAgICAgdGhpcy5zdGF0cy5oaWdoU2NvcmUgPSBzYXZlZC5oaWdoU2NvcmU7XG4gICAgICAgIHRoaXMuZWxUaXRsZVJlY29yZC50ZXh0Q29udGVudCA9XG4gICAgICAgICAgc2F2ZWQuaGlnaFNjb3JlID4gMFxuICAgICAgICAgICAgPyBgSElHSCBTQ09SRTogJHtzYXZlZC5oaWdoU2NvcmUudG9Mb2NhbGVTdHJpbmcoKX0gXHUyMDIyIFNISUZUUyBDTEVBUkVEOiAke3NhdmVkLnNoaWZ0c0NvbXBsZXRlZH1gXG4gICAgICAgICAgICA6ICdSRUFEWSBGT1IgRklSU1QgU0hJRlQnO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbGJhY2sgc2FmZWx5IHRvIGRlZmF1bHRzXG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBwZXJzaXN0UHJvZ3Jlc3MoY29tcGxldGVkU2hpZnQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBhY2N1cmFjeSA9IHRoaXMuY29tcHV0ZUFjY3VyYWN5KCk7XG4gICAgY29uc3QgdXBkYXRlZDogUGVyc2lzdGVkUHJvZ3Jlc3MgPSB7XG4gICAgICBoaWdoU2NvcmU6IE1hdGgubWF4KHRoaXMucHJvZ3Jlc3MuaGlnaFNjb3JlLCB0aGlzLnN0YXRzLnNjb3JlKSxcbiAgICAgIGJlc3RBY2N1cmFjeTogTWF0aC5tYXgodGhpcy5wcm9ncmVzcy5iZXN0QWNjdXJhY3ksIGFjY3VyYWN5KSxcbiAgICAgIHNoaWZ0c0NvbXBsZXRlZDogdGhpcy5wcm9ncmVzcy5zaGlmdHNDb21wbGV0ZWQgKyAoY29tcGxldGVkU2hpZnQgPyAxIDogMCksXG4gICAgfTtcbiAgICB0aGlzLnByb2dyZXNzID0gdXBkYXRlZDtcbiAgICB0aGlzLnN0YXRzLmhpZ2hTY29yZSA9IHVwZGF0ZWQuaGlnaFNjb3JlO1xuICAgIHNhdmVTdGF0ZShTVE9SQUdFX0tFWSwgdXBkYXRlZCkuY2F0Y2goKCkgPT4ge30pO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRXZlbnRzKCk6IHZvaWQge1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCAoKSA9PiB0aGlzLnZmeC5yZXNpemUoKSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0JykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zdGFydFNoaWZ0KCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlcGxheScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc3RhcnRTaGlmdCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbEJ0blF1YXJhbnRpbmUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmRlY2lkZSgncXVhcmFudGluZScpKTtcbiAgICB0aGlzLmVsQnRuQXBwcm92ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuZGVjaWRlKCdhcHByb3ZlJykpO1xuXG4gICAgdGhpcy5lbEJ0bk1hZ25pZmllci5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLnRvZ2dsZU1hZ25pZmllcigpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbEJ0bkhlbHAuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlDbGljaygpO1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgICAgdGhpcy5wYXVzZWQgPSB0cnVlO1xuICAgICAgICB0aGlzLmVsSGVscE92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNsb3NlLWhlbHAnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5lbEhlbHBPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5NdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnVwZGF0ZU11dGVCdXR0b24oKTtcbiAgICB9KTtcblxuICAgIC8vIFBvaW50ZXIgdHJhY2tpbmcgZm9yIE1ldGFkYXRhIE1hZ25pZmllclxuICAgIHRoaXMuZWxJbnNwZWN0b3JTdXJmYWNlLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGV2KSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBhdXNlZCkgcmV0dXJuO1xuICAgICAgdGhpcy52Znguc2V0UG9pbnRlcihldi5jbGllbnRYLCBldi5jbGllbnRZLCB0cnVlKTtcbiAgICAgIGlmICh0aGlzLm1hZ25pZmllckVuYWJsZWQpIHtcbiAgICAgICAgdGhpcy5kZXRlY3RIb3RzcG90QXRQb2ludChldi5jbGllbnRYLCBldi5jbGllbnRZKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMuZWxJbnNwZWN0b3JTdXJmYWNlLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGV2KSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBhdXNlZCkgcmV0dXJuO1xuICAgICAgdGhpcy52Znguc2V0UG9pbnRlcihldi5jbGllbnRYLCBldi5jbGllbnRZLCB0cnVlKTtcbiAgICAgIHRoaXMuZGV0ZWN0SG90c3BvdEF0UG9pbnQoZXYuY2xpZW50WCwgZXYuY2xpZW50WSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVsSW5zcGVjdG9yU3VyZmFjZS5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB7XG4gICAgICB0aGlzLnZmeC5zZXRQb2ludGVyKHRoaXMudmZ4LnBvaW50ZXJYLCB0aGlzLnZmeC5wb2ludGVyWSwgZmFsc2UpO1xuICAgICAgdGhpcy52ZnguYWN0aXZlVmVyZGljdCA9IG51bGw7XG4gICAgICB0aGlzLmFjdGl2ZUhvdHNwb3QgPSBudWxsO1xuICAgICAgdGhpcy51cGRhdGVIb3RzcG90SGlnaGxpZ2h0Q2xhc3NlcygpO1xuICAgIH0pO1xuXG4gICAgLy8gRGlyZWN0IHRhcC9jbGljayBvbiBlYWNoIGhvdHNwb3QgZm9yIGFjY2Vzc2liaWxpdHkgJiBtb2JpbGVcbiAgICBmb3IgKGNvbnN0IGlkIG9mIEhPVFNQT1RfSURTKSB7XG4gICAgICB0aGlzLmhvdHNwb3RFbHNbaWRdLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGV2KSA9PiB7XG4gICAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMucGF1c2VkKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHJlY3QgPSB0aGlzLmhvdHNwb3RFbHNbaWRdLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgICB0aGlzLnZmeC5zZXRQb2ludGVyKGV2LmNsaWVudFggfHwgcmVjdC5sZWZ0ICsgcmVjdC53aWR0aCAqIDAuNSwgZXYuY2xpZW50WSB8fCByZWN0LnRvcCArIHJlY3QuaGVpZ2h0ICogMC41LCB0cnVlKTtcbiAgICAgICAgdGhpcy5pbnNwZWN0SG90c3BvdChpZCk7XG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBLZXlib2FyZCBzaG9ydGN1dHNcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChldikgPT4ge1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIChldi5rZXkgPT09ICdFbnRlcicgfHwgZXYua2V5ID09PSAnICcpKSB7XG4gICAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuc3RhcnRTaGlmdCgpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoKHRoaXMuc2NyZWVuID09PSAnZ2FtZW92ZXInIHx8IHRoaXMuc2NyZWVuID09PSAnY29tcGxldGUnKSAmJiBldi5rZXkgPT09ICdFbnRlcicpIHtcbiAgICAgICAgZXYucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5zdGFydFNoaWZ0KCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG5cbiAgICAgIGlmIChldi5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICAgIGlmICghdGhpcy5lbEhlbHBPdmVybGF5LmNsYXNzTGlzdC5jb250YWlucygnaGlkZGVuJykpIHtcbiAgICAgICAgICB0aGlzLmVsSGVscE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICAgICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5wYXVzZWQpIHJldHVybjtcblxuICAgICAgY29uc3QgbG93ZXIgPSBldi5rZXkudG9Mb3dlckNhc2UoKTtcbiAgICAgIGlmIChsb3dlciA9PT0gJ3EnKSB7XG4gICAgICAgIHRoaXMuZGVjaWRlKCdxdWFyYW50aW5lJyk7XG4gICAgICB9IGVsc2UgaWYgKGxvd2VyID09PSAnYScpIHtcbiAgICAgICAgdGhpcy5kZWNpZGUoJ2FwcHJvdmUnKTtcbiAgICAgIH0gZWxzZSBpZiAobG93ZXIgPT09ICdtJykge1xuICAgICAgICB0aGlzLnRvZ2dsZU1hZ25pZmllcigpO1xuICAgICAgfSBlbHNlIGlmIChldi5rZXkgPT09ICdBcnJvd0Rvd24nIHx8IGV2LmtleSA9PT0gJ3MnKSB7XG4gICAgICAgIHRoaXMuY3ljbGVRdWV1ZVNlbGVjdGlvbigxKTtcbiAgICAgIH0gZWxzZSBpZiAoZXYua2V5ID09PSAnQXJyb3dVcCcgfHwgZXYua2V5ID09PSAndycpIHtcbiAgICAgICAgdGhpcy5jeWNsZVF1ZXVlU2VsZWN0aW9uKC0xKTtcbiAgICAgIH0gZWxzZSBpZiAoZXYua2V5ID09PSAnMScpIHtcbiAgICAgICAgdGhpcy5pbnNwZWN0SG90c3BvdCgnc2VuZGVyJyk7XG4gICAgICB9IGVsc2UgaWYgKGV2LmtleSA9PT0gJzInKSB7XG4gICAgICAgIHRoaXMuaW5zcGVjdEhvdHNwb3QoJ2xpbmsnKTtcbiAgICAgIH0gZWxzZSBpZiAoZXYua2V5ID09PSAnMycpIHtcbiAgICAgICAgdGhpcy5pbnNwZWN0SG90c3BvdCgnZmluZXByaW50Jyk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHBvbGxHYW1lcGFkKCk6IHZvaWQge1xuICAgIGlmICghbmF2aWdhdG9yLmdldEdhbWVwYWRzKSByZXR1cm47XG4gICAgY29uc3QgcGFkcyA9IG5hdmlnYXRvci5nZXRHYW1lcGFkcygpO1xuICAgIGNvbnN0IHBhZCA9IHBhZHMgJiYgcGFkc1swXTtcbiAgICBpZiAoIXBhZCkgcmV0dXJuO1xuXG4gICAgY29uc3QgcHJlc3NlZCA9IChpZHg6IG51bWJlcik6IGJvb2xlYW4gPT4ge1xuICAgICAgY29uc3Qgbm93ID0gQm9vbGVhbihwYWQuYnV0dG9uc1tpZHhdPy5wcmVzc2VkKTtcbiAgICAgIGNvbnN0IHByZXYgPSBCb29sZWFuKHRoaXMuZ2FtZXBhZFByZXZCdXR0b25zW2lkeF0pO1xuICAgICAgcmV0dXJuIG5vdyAmJiAhcHJldjtcbiAgICB9O1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIChwcmVzc2VkKDApIHx8IHByZXNzZWQoOSkpKSB7XG4gICAgICB0aGlzLnN0YXJ0U2hpZnQoKTtcbiAgICB9IGVsc2UgaWYgKCh0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJyB8fCB0aGlzLnNjcmVlbiA9PT0gJ2NvbXBsZXRlJykgJiYgKHByZXNzZWQoMCkgfHwgcHJlc3NlZCg5KSkpIHtcbiAgICAgIHRoaXMuc3RhcnRTaGlmdCgpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiAhdGhpcy5wYXVzZWQpIHtcbiAgICAgIGlmIChwcmVzc2VkKDIpIHx8IHByZXNzZWQoNCkpIHRoaXMuZGVjaWRlKCdxdWFyYW50aW5lJyk7IC8vIFggLyBMQlxuICAgICAgaWYgKHByZXNzZWQoMCkgfHwgcHJlc3NlZCg1KSkgdGhpcy5kZWNpZGUoJ2FwcHJvdmUnKTsgLy8gQSAvIFJCXG4gICAgICBpZiAocHJlc3NlZCgxMikpIHRoaXMuY3ljbGVRdWV1ZVNlbGVjdGlvbigtMSk7IC8vIEQtcGFkIHVwXG4gICAgICBpZiAocHJlc3NlZCgxMykpIHRoaXMuY3ljbGVRdWV1ZVNlbGVjdGlvbigxKTsgLy8gRC1wYWQgZG93blxuICAgICAgaWYgKHByZXNzZWQoMykpIHtcbiAgICAgICAgLy8gWSBjeWNsZXMgaG90c3BvdHNcbiAgICAgICAgY29uc3QgbmV4dElkeCA9IHRoaXMuYWN0aXZlSG90c3BvdCA/IChIT1RTUE9UX0lEUy5pbmRleE9mKHRoaXMuYWN0aXZlSG90c3BvdCkgKyAxKSAlIDMgOiAwO1xuICAgICAgICB0aGlzLmluc3BlY3RIb3RzcG90KEhPVFNQT1RfSURTW25leHRJZHhdKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmdhbWVwYWRQcmV2QnV0dG9ucyA9IHBhZC5idXR0b25zLm1hcCgoYikgPT4gQm9vbGVhbihiLnByZXNzZWQpKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTXV0ZUJ1dHRvbigpOiB2b2lkIHtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMuc291bmQuaXNNdXRlZCgpO1xuICAgIHRoaXMuZWxCdG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnTVVURScgOiAnU0ZYJztcbiAgICB0aGlzLmVsQnRuTXV0ZS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCAhbXV0ZWQpO1xuICB9XG5cbiAgcHJpdmF0ZSB0b2dnbGVNYWduaWZpZXIoKTogdm9pZCB7XG4gICAgdGhpcy5tYWduaWZpZXJFbmFibGVkID0gIXRoaXMubWFnbmlmaWVyRW5hYmxlZDtcbiAgICB0aGlzLnZmeC5sZW5zRW5hYmxlZCA9IHRoaXMubWFnbmlmaWVyRW5hYmxlZDtcbiAgICB0aGlzLmVsQnRuTWFnbmlmaWVyLnRleHRDb250ZW50ID0gdGhpcy5tYWduaWZpZXJFbmFibGVkID8gJ0xFTlM6IE9OJyA6ICdMRU5TOiBPRkYnO1xuICAgIHRoaXMuZWxCdG5NYWduaWZpZXIuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhpcy5tYWduaWZpZXJFbmFibGVkKTtcbiAgICB0aGlzLmVsSW5zcGVjdG9yU3VyZmFjZS5jbGFzc0xpc3QudG9nZ2xlKCdtYWduaWZpZXItY3Vyc29yJywgdGhpcy5tYWduaWZpZXJFbmFibGVkKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydFNoaWZ0KCk6IHZvaWQge1xuICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLnNvdW5kLnBsYXlDbGljaygpO1xuXG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcbiAgICB0aGlzLndvcmtkYXlSZW1haW5pbmcgPSB0aGlzLnNoaWZ0RHVyYXRpb247XG4gICAgdGhpcy5waGFzZSA9IDE7XG4gICAgdGhpcy5xdWV1ZSA9IFtdO1xuICAgIHRoaXMuYWN0aXZlVWlkID0gbnVsbDtcbiAgICB0aGlzLnVzZWRUZW1wbGF0ZUlkcyA9IFtdO1xuICAgIHRoaXMuYWN0aXZlSG90c3BvdCA9IG51bGw7XG4gICAgdGhpcy5zdGF0cyA9IHRoaXMuY3JlYXRlRnJlc2hTdGF0cygpO1xuICAgIHRoaXMudmZ4LnRydXN0UmF0aW8gPSAxO1xuICAgIHRoaXMudmZ4LmFjdGl2ZVZlcmRpY3QgPSBudWxsO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2FwcCcpPy5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4tYmVoaW5kJyk7XG4gICAgdGhpcy5lbFRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsSGVscE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5lbEVuZE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG5cbiAgICAvLyBTZWVkIGluaXRpYWwgMiBtZXNzYWdlcyBzbyB0aGUgZGVzayBpcyBpbW1lZGlhdGVseSBlbmdhZ2luZ1xuICAgIHRoaXMuc3Bhd25NZXNzYWdlKHRydWUpO1xuICAgIHRoaXMuc3Bhd25NZXNzYWdlKGZhbHNlKTtcbiAgICB0aGlzLnNwYXduVGltZXIgPSA4LjU7XG5cbiAgICB0aGlzLnJlbmRlckh1ZCgpO1xuICAgIHRoaXMucmVuZGVyUXVldWUoKTtcbiAgICB0aGlzLnJlbmRlckluc3BlY3RvcigpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRQaGFzZUZvclJlbWFpbmluZygpOiAxIHwgMiB8IDMge1xuICAgIGNvbnN0IGVsYXBzZWQgPSB0aGlzLnNoaWZ0RHVyYXRpb24gLSB0aGlzLndvcmtkYXlSZW1haW5pbmc7XG4gICAgaWYgKGVsYXBzZWQgPCB0aGlzLnNoaWZ0RHVyYXRpb24gKiAwLjMpIHJldHVybiAxO1xuICAgIGlmIChlbGFwc2VkIDwgdGhpcy5zaGlmdER1cmF0aW9uICogMC42NSkgcmV0dXJuIDI7XG4gICAgcmV0dXJuIDM7XG4gIH1cblxuICBwcml2YXRlIHBpY2tOZXh0VGVtcGxhdGUoKTogTWVzc2FnZVRlbXBsYXRlIHtcbiAgICBjb25zdCBhbGxvd2VkVGllcnMgPSB0aGlzLnBoYXNlID09PSAxID8gWzFdIDogdGhpcy5waGFzZSA9PT0gMiA/IFsxLCAyXSA6IFsyLCAzXTtcbiAgICBjb25zdCBhY3RpdmVJZHMgPSBuZXcgU2V0KHRoaXMucXVldWUubWFwKChtKSA9PiBtLnRlbXBsYXRlLmlkKSk7XG4gICAgbGV0IHBvb2wgPSBNRVNTQUdFX0NBU0VTLmZpbHRlcihcbiAgICAgIChjKSA9PiBhbGxvd2VkVGllcnMuaW5jbHVkZXMoYy50aWVyKSAmJiAhYWN0aXZlSWRzLmhhcyhjLmlkKSAmJiAhdGhpcy51c2VkVGVtcGxhdGVJZHMuaW5jbHVkZXMoYy5pZClcbiAgICApO1xuXG4gICAgaWYgKHBvb2wubGVuZ3RoID09PSAwKSB7XG4gICAgICB0aGlzLnVzZWRUZW1wbGF0ZUlkcyA9IFtdO1xuICAgICAgcG9vbCA9IE1FU1NBR0VfQ0FTRVMuZmlsdGVyKChjKSA9PiBhbGxvd2VkVGllcnMuaW5jbHVkZXMoYy50aWVyKSAmJiAhYWN0aXZlSWRzLmhhcyhjLmlkKSk7XG4gICAgfVxuICAgIGlmIChwb29sLmxlbmd0aCA9PT0gMCkge1xuICAgICAgcG9vbCA9IE1FU1NBR0VfQ0FTRVMuZmlsdGVyKChjKSA9PiAhYWN0aXZlSWRzLmhhcyhjLmlkKSk7XG4gICAgfVxuICAgIGlmIChwb29sLmxlbmd0aCA9PT0gMCkge1xuICAgICAgcG9vbCA9IE1FU1NBR0VfQ0FTRVM7XG4gICAgfVxuXG4gICAgY29uc3QgY2hvc2VuID0gcG9vbFtNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBwb29sLmxlbmd0aCldO1xuICAgIHRoaXMudXNlZFRlbXBsYXRlSWRzLnB1c2goY2hvc2VuLmlkKTtcbiAgICBpZiAodGhpcy51c2VkVGVtcGxhdGVJZHMubGVuZ3RoID4gMTApIHRoaXMudXNlZFRlbXBsYXRlSWRzLnNoaWZ0KCk7XG4gICAgcmV0dXJuIGNob3NlbjtcbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25NZXNzYWdlKHNpbGVudCA9IGZhbHNlKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucXVldWUubGVuZ3RoID49IDYpIHJldHVybjtcbiAgICBjb25zdCB0ZW1wbGF0ZSA9IHRoaXMucGlja05leHRUZW1wbGF0ZSgpO1xuICAgIGNvbnN0IGJhc2VUaW1lID0gdGhpcy5waGFzZSA9PT0gMSA/IDM4IDogdGhpcy5waGFzZSA9PT0gMiA/IDMxIDogMjU7XG4gICAgY29uc3QgbWF4VGltZSA9IGJhc2VUaW1lICsgTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogNik7XG5cbiAgICBjb25zdCBpdGVtOiBBY3RpdmVNZXNzYWdlID0ge1xuICAgICAgdWlkOiB0aGlzLm5leHRVaWQrKyxcbiAgICAgIHRlbXBsYXRlLFxuICAgICAgdGltZVJlbWFpbmluZzogbWF4VGltZSxcbiAgICAgIG1heFRpbWUsXG4gICAgICBzY2FubmVkOiB7IHNlbmRlcjogZmFsc2UsIGxpbms6IGZhbHNlLCBmaW5lcHJpbnQ6IGZhbHNlIH0sXG4gICAgICB1cmdlbnRBbGVydGVkOiBmYWxzZSxcbiAgICB9O1xuXG4gICAgdGhpcy5xdWV1ZS5wdXNoKGl0ZW0pO1xuICAgIGlmICh0aGlzLmFjdGl2ZVVpZCA9PT0gbnVsbCkge1xuICAgICAgdGhpcy5hY3RpdmVVaWQgPSBpdGVtLnVpZDtcbiAgICAgIHRoaXMucmVuZGVySW5zcGVjdG9yKCk7XG4gICAgfVxuICAgIGlmICghc2lsZW50KSB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVcmdlbnQoKTtcbiAgICB9XG4gICAgdGhpcy5yZW5kZXJRdWV1ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRBY3RpdmVNZXNzYWdlKCk6IEFjdGl2ZU1lc3NhZ2UgfCBudWxsIHtcbiAgICBpZiAodGhpcy5hY3RpdmVVaWQgPT09IG51bGwpIHJldHVybiBudWxsO1xuICAgIHJldHVybiB0aGlzLnF1ZXVlLmZpbmQoKG0pID0+IG0udWlkID09PSB0aGlzLmFjdGl2ZVVpZCkgPz8gbnVsbDtcbiAgfVxuXG4gIHB1YmxpYyBzZWxlY3RNZXNzYWdlKHVpZDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuYWN0aXZlVWlkID09PSB1aWQpIHJldHVybjtcbiAgICBjb25zdCBmb3VuZCA9IHRoaXMucXVldWUuZmluZCgobSkgPT4gbS51aWQgPT09IHVpZCk7XG4gICAgaWYgKCFmb3VuZCkgcmV0dXJuO1xuICAgIHRoaXMuYWN0aXZlVWlkID0gdWlkO1xuICAgIHRoaXMuYWN0aXZlSG90c3BvdCA9IG51bGw7XG4gICAgdGhpcy52ZnguYWN0aXZlVmVyZGljdCA9IG51bGw7XG4gICAgdGhpcy5zb3VuZC5wbGF5Q2xpY2soKTtcbiAgICB0aGlzLnJlbmRlclF1ZXVlKCk7XG4gICAgdGhpcy5yZW5kZXJJbnNwZWN0b3IoKTtcbiAgfVxuXG4gIHByaXZhdGUgY3ljbGVRdWV1ZVNlbGVjdGlvbihkZWx0YTogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucXVldWUubGVuZ3RoID09PSAwKSByZXR1cm47XG4gICAgY29uc3QgaWR4ID0gdGhpcy5xdWV1ZS5maW5kSW5kZXgoKG0pID0+IG0udWlkID09PSB0aGlzLmFjdGl2ZVVpZCk7XG4gICAgY29uc3QgbmV4dCA9IGlkeCA8IDAgPyAwIDogKGlkeCArIGRlbHRhICsgdGhpcy5xdWV1ZS5sZW5ndGgpICUgdGhpcy5xdWV1ZS5sZW5ndGg7XG4gICAgdGhpcy5zZWxlY3RNZXNzYWdlKHRoaXMucXVldWVbbmV4dF0udWlkKTtcbiAgfVxuXG4gIHByaXZhdGUgZGV0ZWN0SG90c3BvdEF0UG9pbnQoY2xpZW50WDogbnVtYmVyLCBjbGllbnRZOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsZXQgaGl0OiBIb3RzcG90SWQgfCBudWxsID0gbnVsbDtcbiAgICBmb3IgKGNvbnN0IGlkIG9mIEhPVFNQT1RfSURTKSB7XG4gICAgICBjb25zdCByZWN0ID0gdGhpcy5ob3RzcG90RWxzW2lkXS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIGlmIChjbGllbnRYID49IHJlY3QubGVmdCAmJiBjbGllbnRYIDw9IHJlY3QucmlnaHQgJiYgY2xpZW50WSA+PSByZWN0LnRvcCAmJiBjbGllbnRZIDw9IHJlY3QuYm90dG9tKSB7XG4gICAgICAgIGhpdCA9IGlkO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAoaGl0ICE9PSB0aGlzLmFjdGl2ZUhvdHNwb3QpIHtcbiAgICAgIHRoaXMuYWN0aXZlSG90c3BvdCA9IGhpdDtcbiAgICAgIGlmIChoaXQpIHtcbiAgICAgICAgdGhpcy5pbnNwZWN0SG90c3BvdChoaXQpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy52ZnguYWN0aXZlVmVyZGljdCA9IG51bGw7XG4gICAgICAgIHRoaXMudXBkYXRlSG90c3BvdEhpZ2hsaWdodENsYXNzZXMoKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwdWJsaWMgaW5zcGVjdEhvdHNwb3QoaWQ6IEhvdHNwb3RJZCk6IHZvaWQge1xuICAgIGNvbnN0IGFjdGl2ZSA9IHRoaXMuZ2V0QWN0aXZlTWVzc2FnZSgpO1xuICAgIGlmICghYWN0aXZlKSByZXR1cm47XG5cbiAgICB0aGlzLmFjdGl2ZUhvdHNwb3QgPSBpZDtcbiAgICBjb25zdCBpbmZvID0gYWN0aXZlLnRlbXBsYXRlLmhvdHNwb3RzW2lkXTtcbiAgICBjb25zdCBmaXJzdFNjYW4gPSAhYWN0aXZlLnNjYW5uZWRbaWRdO1xuICAgIGlmIChmaXJzdFNjYW4pIHtcbiAgICAgIGFjdGl2ZS5zY2FubmVkW2lkXSA9IHRydWU7XG4gICAgICB0aGlzLnN0YXRzLmhvdHNwb3RzU2Nhbm5lZCsrO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5U2NhbigpO1xuICAgICAgY29uc3QgcmVjdCA9IHRoaXMuaG90c3BvdEVsc1tpZF0uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICB0aGlzLnZmeC5zcGF3blNjYW5TcGFya3MocmVjdC5sZWZ0ICsgcmVjdC53aWR0aCAqIDAuNSwgcmVjdC50b3AgKyByZWN0LmhlaWdodCAqIDAuNSwgaW5mby52ZXJkaWN0KTtcbiAgICB9XG5cbiAgICB0aGlzLnZmeC5hY3RpdmVWZXJkaWN0ID0gaW5mby52ZXJkaWN0O1xuICAgIHRoaXMudXBkYXRlSG90c3BvdEhpZ2hsaWdodENsYXNzZXMoKTtcbiAgICB0aGlzLnJlbmRlckxlbnNSZWFkb3V0KGluZm8pO1xuICAgIHRoaXMudXBkYXRlU2NhblByb2dyZXNzUGlsbChhY3RpdmUpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVIb3RzcG90SGlnaGxpZ2h0Q2xhc3NlcygpOiB2b2lkIHtcbiAgICBjb25zdCBhY3RpdmUgPSB0aGlzLmdldEFjdGl2ZU1lc3NhZ2UoKTtcbiAgICBmb3IgKGNvbnN0IGlkIG9mIEhPVFNQT1RfSURTKSB7XG4gICAgICBjb25zdCBlbCA9IHRoaXMuaG90c3BvdEVsc1tpZF07XG4gICAgICBjb25zdCBjaGlwID0gdGhpcy5jaGlwRWxzW2lkXTtcbiAgICAgIGVsLmNsYXNzTGlzdC5yZW1vdmUoJ2luc3BlY3RpbmcnLCAnc2Nhbm5lZC1kYW5nZXInLCAnc2Nhbm5lZC13YXJuaW5nJywgJ3NjYW5uZWQtc2FmZScpO1xuICAgICAgY2hpcC5jbGFzc0xpc3QucmVtb3ZlKCdkYW5nZXInLCAnd2FybmluZycsICdzYWZlJyk7XG5cbiAgICAgIGlmICghYWN0aXZlKSB7XG4gICAgICAgIGNoaXAudGV4dENvbnRlbnQgPSAnU1dFRVAgTEVOUyc7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICBjb25zdCBpbmZvID0gYWN0aXZlLnRlbXBsYXRlLmhvdHNwb3RzW2lkXTtcbiAgICAgIGlmICh0aGlzLmFjdGl2ZUhvdHNwb3QgPT09IGlkKSB7XG4gICAgICAgIGVsLmNsYXNzTGlzdC5hZGQoJ2luc3BlY3RpbmcnKTtcbiAgICAgIH1cbiAgICAgIGlmIChhY3RpdmUuc2Nhbm5lZFtpZF0pIHtcbiAgICAgICAgZWwuY2xhc3NMaXN0LmFkZChgc2Nhbm5lZC0ke2luZm8udmVyZGljdH1gKTtcbiAgICAgICAgY2hpcC5jbGFzc0xpc3QuYWRkKGluZm8udmVyZGljdCk7XG4gICAgICAgIGNoaXAudGV4dENvbnRlbnQgPSBpbmZvLmJhZGdlO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY2hpcC50ZXh0Q29udGVudCA9ICdTV0VFUCBMRU5TJztcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckxlbnNSZWFkb3V0KGluZm86IE1lc3NhZ2VUZW1wbGF0ZVsnaG90c3BvdHMnXVtIb3RzcG90SWRdIHwgbnVsbCk6IHZvaWQge1xuICAgIHRoaXMuZWxMZW5zUmVhZG91dC5jbGFzc0xpc3QucmVtb3ZlKCdkYW5nZXInLCAnd2FybmluZycsICdzYWZlJyk7XG4gICAgaWYgKCFpbmZvKSB7XG4gICAgICB0aGlzLmVsTGVuc1RpdGxlLnRleHRDb250ZW50ID0gJ01FVEFEQVRBIE1BR05JRklFUiBSRUFEWSc7XG4gICAgICB0aGlzLmVsTGVuc01ldGEudGV4dENvbnRlbnQgPSAnU3dlZXAgb3IgdGFwIGFueSBkYXNoZWQgZm9yZW5zaWMgYmxvY2sgYWJvdmUnO1xuICAgICAgdGhpcy5lbExlbnNVcmwuaW5uZXJIVE1MID0gJyc7XG4gICAgICB0aGlzLmVsTGVuc0RldGFpbC50ZXh0Q29udGVudCA9XG4gICAgICAgICdJbnNwZWN0IHNlbmRlciBoZWFkZXJzLCBkZXN0aW5hdGlvbiBVUkxzLCBhbmQgZmluZS1wcmludCBjbGF1c2VzIGZvciBzcG9vZnMgb3IgaGlkZGVuIGZlZXMuJztcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLmVsTGVuc1JlYWRvdXQuY2xhc3NMaXN0LmFkZChpbmZvLnZlcmRpY3QpO1xuICAgIHRoaXMuZWxMZW5zVGl0bGUudGV4dENvbnRlbnQgPSBgJHtpbmZvLmxhYmVsfSBcdTIwMjIgJHtpbmZvLmJhZGdlfWA7XG4gICAgdGhpcy5lbExlbnNNZXRhLnRleHRDb250ZW50ID0gaW5mby5kb21haW5NZXRhID8/IGluZm8uaGVhZGxpbmU7XG5cbiAgICBpZiAoaW5mby51cmxTZWdtZW50cyAmJiBpbmZvLnVybFNlZ21lbnRzLmxlbmd0aCA+IDApIHtcbiAgICAgIHRoaXMuZWxMZW5zVXJsLmlubmVySFRNTCA9IGluZm8udXJsU2VnbWVudHNcbiAgICAgICAgLm1hcCgoc2VnKSA9PlxuICAgICAgICAgIHNlZy5zcG9vZlxuICAgICAgICAgICAgPyBgPHNwYW4gY2xhc3M9XCJzcG9vZi1jaGFyXCI+JHt0aGlzLmVzY2FwZUh0bWwoc2VnLnRleHQpfTwvc3Bhbj5gXG4gICAgICAgICAgICA6IHRoaXMuZXNjYXBlSHRtbChzZWcudGV4dClcbiAgICAgICAgKVxuICAgICAgICAuam9pbignJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZWxMZW5zVXJsLnRleHRDb250ZW50ID0gaW5mby5oZWFkbGluZTtcbiAgICB9XG4gICAgdGhpcy5lbExlbnNEZXRhaWwudGV4dENvbnRlbnQgPSBpbmZvLmRldGFpbDtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlU2NhblByb2dyZXNzUGlsbChhY3RpdmU6IEFjdGl2ZU1lc3NhZ2UgfCBudWxsKTogdm9pZCB7XG4gICAgaWYgKCFhY3RpdmUpIHtcbiAgICAgIHRoaXMuZWxTY2FuUHJvZ3Jlc3MudGV4dENvbnRlbnQgPSAnU0NBTk5FRCAwLzMnO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBjb3VudCA9IEhPVFNQT1RfSURTLmZpbHRlcigoaWQpID0+IGFjdGl2ZS5zY2FubmVkW2lkXSkubGVuZ3RoO1xuICAgIHRoaXMuZWxTY2FuUHJvZ3Jlc3MudGV4dENvbnRlbnQgPSBgU0NBTk5FRCAke2NvdW50fS8zYDtcbiAgfVxuXG4gIHB1YmxpYyBkZWNpZGUoYWN0aW9uOiAncXVhcmFudGluZScgfCAnYXBwcm92ZScpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBhdXNlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IHRoaXMuZ2V0QWN0aXZlTWVzc2FnZSgpO1xuICAgIGlmICghYWN0aXZlKSByZXR1cm47XG5cbiAgICBjb25zdCB7IHRlbXBsYXRlIH0gPSBhY3RpdmU7XG4gICAgY29uc3QgaXNDb3JyZWN0ID1cbiAgICAgIChhY3Rpb24gPT09ICdxdWFyYW50aW5lJyAmJiB0ZW1wbGF0ZS5pc1NjYW0pIHx8IChhY3Rpb24gPT09ICdhcHByb3ZlJyAmJiAhdGVtcGxhdGUuaXNTY2FtKTtcblxuICAgIGNvbnN0IHJlY3QgPSB0aGlzLmVsSW5zcGVjdG9yU3VyZmFjZS5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBjeCA9IHJlY3QubGVmdCArIHJlY3Qud2lkdGggKiAwLjU7XG4gICAgY29uc3QgY3kgPSByZWN0LnRvcCArIHJlY3QuaGVpZ2h0ICogMC40NTtcblxuICAgIHRoaXMuc3RhdHMudG90YWxSZXNvbHZlZCsrO1xuXG4gICAgaWYgKGlzQ29ycmVjdCkge1xuICAgICAgY29uc3Qgc2Nhbm5lZENvdW50ID0gSE9UU1BPVF9JRFMuZmlsdGVyKChpZCkgPT4gYWN0aXZlLnNjYW5uZWRbaWRdKS5sZW5ndGg7XG4gICAgICB0aGlzLnN0YXRzLnN0cmVhaysrO1xuICAgICAgaWYgKHRoaXMuc3RhdHMuc3RyZWFrID4gdGhpcy5zdGF0cy5iZXN0U3RyZWFrKSB7XG4gICAgICAgIHRoaXMuc3RhdHMuYmVzdFN0cmVhayA9IHRoaXMuc3RhdHMuc3RyZWFrO1xuICAgICAgfVxuXG4gICAgICBjb25zdCBtdWx0ID0gTWF0aC5taW4oMywgMSArIE1hdGguZmxvb3IodGhpcy5zdGF0cy5zdHJlYWsgLyAzKSAqIDAuNSk7XG4gICAgICBjb25zdCB0aW1lQm9udXMgPSBNYXRoLnJvdW5kKChhY3RpdmUudGltZVJlbWFpbmluZyAvIGFjdGl2ZS5tYXhUaW1lKSAqIDQwKTtcbiAgICAgIGNvbnN0IGVhcm5lZCA9IE1hdGgucm91bmQoKDEwMCArIHNjYW5uZWRDb3VudCAqIDI1ICsgdGltZUJvbnVzKSAqIG11bHQpO1xuICAgICAgdGhpcy5zdGF0cy5zY29yZSArPSBlYXJuZWQ7XG5cbiAgICAgIGlmICh0ZW1wbGF0ZS5pc1NjYW0pIHtcbiAgICAgICAgdGhpcy5zdGF0cy5zY2Ftc0NhdWdodCsrO1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlRdWFyYW50aW5lKCk7XG4gICAgICAgIHRoaXMudmZ4LnNwYXduU3RhbXAoY3gsIGN5LCAnUVVBUkFOVElORUQnLCAnIzIyZDNlZScpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zdGF0cy5sZWdpdEFwcHJvdmVkKys7XG4gICAgICAgIHRoaXMuc291bmQucGxheUFwcHJvdmUoKTtcbiAgICAgICAgdGhpcy52Znguc3Bhd25TdGFtcChjeCwgY3ksICdBUFBST1ZFRCcsICcjMTBiOTgxJyk7XG4gICAgICB9XG5cbiAgICAgIHRoaXMudmZ4LnNwYXduUG9wdXAoY3gsIGN5IC0gMzYsIGArJHtlYXJuZWR9IFBUU2AsICcjMTBiOTgxJyk7XG4gICAgICB0aGlzLnZmeC50cmlnZ2VyU3VjY2Vzc0ZsYXNoKCk7XG5cbiAgICAgIC8vIFN0cmVhayB0cnVzdCByZWNvdmVyeVxuICAgICAgaWYgKHRoaXMuc3RhdHMuc3RyZWFrID4gMCAmJiB0aGlzLnN0YXRzLnN0cmVhayAlIDUgPT09IDAgJiYgdGhpcy5zdGF0cy50cnVzdCA8IHRoaXMuc3RhdHMubWF4VHJ1c3QpIHtcbiAgICAgICAgdGhpcy5zdGF0cy50cnVzdCA9IE1hdGgubWluKHRoaXMuc3RhdHMubWF4VHJ1c3QsIHRoaXMuc3RhdHMudHJ1c3QgKyA1KTtcbiAgICAgICAgdGhpcy52Znguc3Bhd25Qb3B1cChjeCwgY3kgLSA2NCwgJys1JSBUUlVTVCBSRUNPVkVSWScsICcjMjJkM2VlJyk7XG4gICAgICB9XG5cbiAgICAgIHRoaXMuc2hvd0RlYnJpZWYodHJ1ZSwgdGVtcGxhdGUuaXNTY2FtID8gJ1NDQU0gUVVBUkFOVElORUQnIDogJ05PVElDRSBBUFBST1ZFRCcsIHRlbXBsYXRlLmV4cGxhbmF0aW9uKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zdGF0cy5zdHJlYWsgPSAwO1xuICAgICAgY29uc3QgdHJ1c3RQZW5hbHR5ID0gdGVtcGxhdGUuaXNTY2FtID8gMjUgOiAxNTtcbiAgICAgIGlmICh0ZW1wbGF0ZS5pc1NjYW0pIHtcbiAgICAgICAgdGhpcy5zdGF0cy5zY2Ftc01pc3NlZCsrO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zdGF0cy5mYWxzZVBvc2l0aXZlcysrO1xuICAgICAgfVxuICAgICAgdGhpcy5hcHBseVRydXN0TG9zcyh0cnVzdFBlbmFsdHksIGN4LCBjeSwgdGVtcGxhdGUuaXNTY2FtID8gJ1NDQU0gQVBQUk9WRUQhJyA6ICdGQUxTRSBQT1NJVElWRSEnKTtcbiAgICAgIHRoaXMuc2hvd0RlYnJpZWYoXG4gICAgICAgIGZhbHNlLFxuICAgICAgICB0ZW1wbGF0ZS5pc1NjYW0gPyBgU0NBTSBTTElQUEVEIFRIUk9VR0ggKC0ke3RydXN0UGVuYWx0eX0lIFRSVVNUKWAgOiBgQkxPQ0tFRCBMRUdJVCBOT1RJQ0UgKC0ke3RydXN0UGVuYWx0eX0lIFRSVVNUKWAsXG4gICAgICAgIHRlbXBsYXRlLmV4cGxhbmF0aW9uXG4gICAgICApO1xuICAgIH1cblxuICAgIC8vIFJlbW92ZSByZXNvbHZlZCBtZXNzYWdlIGFuZCBzZWxlY3QgbmV4dCBtb3N0IHVyZ2VudFxuICAgIHRoaXMucXVldWUgPSB0aGlzLnF1ZXVlLmZpbHRlcigobSkgPT4gbS51aWQgIT09IGFjdGl2ZS51aWQpO1xuICAgIHRoaXMuYWN0aXZlSG90c3BvdCA9IG51bGw7XG4gICAgdGhpcy52ZnguYWN0aXZlVmVyZGljdCA9IG51bGw7XG5cbiAgICBpZiAodGhpcy5xdWV1ZS5sZW5ndGggPiAwKSB7XG4gICAgICBjb25zdCBtb3N0VXJnZW50ID0gWy4uLnRoaXMucXVldWVdLnNvcnQoKGEsIGIpID0+IGEudGltZVJlbWFpbmluZyAtIGIudGltZVJlbWFpbmluZylbMF07XG4gICAgICB0aGlzLmFjdGl2ZVVpZCA9IG1vc3RVcmdlbnQudWlkO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmFjdGl2ZVVpZCA9IG51bGw7XG4gICAgICB0aGlzLnNwYXduVGltZXIgPSBNYXRoLm1pbih0aGlzLnNwYXduVGltZXIsIDEuMik7XG4gICAgfVxuXG4gICAgdGhpcy5yZW5kZXJIdWQoKTtcbiAgICB0aGlzLnJlbmRlclF1ZXVlKCk7XG4gICAgdGhpcy5yZW5kZXJJbnNwZWN0b3IoKTtcbiAgICB0aGlzLmNoZWNrRW5kQ29uZGl0aW9ucygpO1xuICB9XG5cbiAgcHJpdmF0ZSBhcHBseVRydXN0TG9zcyhhbW91bnQ6IG51bWJlciwgeDogbnVtYmVyLCB5OiBudW1iZXIsIHN0YW1wTGFiZWw6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuc3RhdHMudHJ1c3QgPSBNYXRoLm1heCgwLCB0aGlzLnN0YXRzLnRydXN0IC0gYW1vdW50KTtcbiAgICB0aGlzLnZmeC50cnVzdFJhdGlvID0gdGhpcy5zdGF0cy50cnVzdCAvIHRoaXMuc3RhdHMubWF4VHJ1c3Q7XG4gICAgdGhpcy5zb3VuZC5wbGF5VHJ1c3REcm9wKCk7XG4gICAgdGhpcy52ZngudHJpZ2dlckRhbWFnZUZsYXNoKCk7XG4gICAgdGhpcy52Znguc3Bhd25TdGFtcCh4LCB5LCBzdGFtcExhYmVsLCAnI2Y0M2Y1ZScpO1xuICAgIHRoaXMudmZ4LnNwYXduUG9wdXAoeCwgeSAtIDM2LCBgLSR7YW1vdW50fSUgVFJVU1RgLCAnI2Y0M2Y1ZScpO1xuICB9XG5cbiAgcHJpdmF0ZSBzaG93RGVicmllZihnb29kOiBib29sZWFuLCB0YWc6IHN0cmluZywgdGV4dDogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy5lbERlYnJpZWZUb2FzdC5jbGFzc0xpc3QucmVtb3ZlKCdnb29kJywgJ2JhZCcsICd2aXNpYmxlJyk7XG4gICAgdGhpcy5lbERlYnJpZWZUb2FzdC5jbGFzc0xpc3QuYWRkKGdvb2QgPyAnZ29vZCcgOiAnYmFkJywgJ3Zpc2libGUnKTtcbiAgICB0aGlzLmVsRGVicmllZlRhZy50ZXh0Q29udGVudCA9IHRhZztcbiAgICB0aGlzLmVsRGVicmllZlRleHQudGV4dENvbnRlbnQgPSB0ZXh0O1xuXG4gICAgaWYgKHRoaXMuZGVicmllZlRpbWVvdXQgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5kZWJyaWVmVGltZW91dCk7XG4gICAgfVxuICAgIHRoaXMuZGVicmllZlRpbWVvdXQgPSB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICB0aGlzLmVsRGVicmllZlRvYXN0LmNsYXNzTGlzdC5yZW1vdmUoJ3Zpc2libGUnKTtcbiAgICB9LCAzNjAwKTtcbiAgfVxuXG4gIHByaXZhdGUgY2hlY2tFbmRDb25kaXRpb25zKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG5cbiAgICBpZiAodGhpcy5zdGF0cy50cnVzdCA8PSAwKSB7XG4gICAgICB0aGlzLmZpbmlzaFNoaWZ0KGZhbHNlKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMud29ya2RheVJlbWFpbmluZyA8PSAwKSB7XG4gICAgICB0aGlzLmZpbmlzaFNoaWZ0KHRydWUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoU2hpZnQoc3Vydml2ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9IHN1cnZpdmVkID8gJ2NvbXBsZXRlJyA6ICdnYW1lb3Zlcic7XG4gICAgdGhpcy52ZngubGVuc1Zpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLnZmeC5hY3RpdmVWZXJkaWN0ID0gbnVsbDtcbiAgICB0aGlzLnBlcnNpc3RQcm9ncmVzcyhzdXJ2aXZlZCk7XG5cbiAgICBjb25zdCBhY2N1cmFjeSA9IHRoaXMuY29tcHV0ZUFjY3VyYWN5KCk7XG4gICAgY29uc3QgbWlzdGFrZXMgPSB0aGlzLnN0YXRzLnNjYW1zTWlzc2VkICsgdGhpcy5zdGF0cy5mYWxzZVBvc2l0aXZlcyArIHRoaXMuc3RhdHMuZXhwaXJlZENvdW50O1xuXG4gICAgaWYgKHN1cnZpdmVkKSB7XG4gICAgICB0aGlzLmVsRW5kS2lja2VyLnRleHRDb250ZW50ID0gJ1NISUZUIENPTVBMRVRFIFx1MjAyMiBDSVZJQyBERUZFTlNFIEJVUkVBVSc7XG4gICAgICB0aGlzLmVsRW5kVGl0bGUudGV4dENvbnRlbnQgPSAnV09SS0RBWSBDT01QTEVURSc7XG4gICAgICBsZXQgcmFuayA9ICdSQU5LIEMgXHUyMDIyIEpVTklPUiBBTkFMWVNUJztcbiAgICAgIGlmIChhY2N1cmFjeSA+PSA5MiAmJiB0aGlzLnN0YXRzLnRydXN0ID49IDgwKSByYW5rID0gJ1JBTksgUyBcdTIwMjIgRUxJVEUgRlJBVUQgQU5BTFlTVCc7XG4gICAgICBlbHNlIGlmIChhY2N1cmFjeSA+PSA4MCAmJiB0aGlzLnN0YXRzLnRydXN0ID49IDYwKSByYW5rID0gJ1JBTksgQSBcdTIwMjIgU0VOSU9SIElOU1BFQ1RPUic7XG4gICAgICBlbHNlIGlmIChhY2N1cmFjeSA+PSA2NSkgcmFuayA9ICdSQU5LIEIgXHUyMDIyIEZJRUxEIEFOQUxZU1QnO1xuICAgICAgdGhpcy5lbEVuZFJhbmsudGV4dENvbnRlbnQgPSByYW5rO1xuICAgICAgdGhpcy5lbEVuZFJhbmsuY2xhc3NMaXN0LnJlbW92ZSgnZGFuZ2VyJyk7XG4gICAgICB0aGlzLmVsRW5kU3VidGl0bGUudGV4dENvbnRlbnQgPSBgWW91IGRlZmVuZGVkIHRoZSBpbmJveCB0aHJvdWdoIGFsbCAzIHBoYXNlcyB3aXRoICR7dGhpcy5zdGF0cy50cnVzdH0lIFJlcHV0YXRpb24gVHJ1c3QgcmVtYWluaW5nLmA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZWxFbmRLaWNrZXIudGV4dENvbnRlbnQgPSAnU0VDVVJJVFkgQlJFQUNIIFdBUk5JTkcnO1xuICAgICAgdGhpcy5lbEVuZFRpdGxlLnRleHRDb250ZW50ID0gJ1JFUFVUQVRJT04gVFJVU1QgREVQTEVURUQnO1xuICAgICAgdGhpcy5lbEVuZFJhbmsudGV4dENvbnRlbnQgPSAnREVTSyBTVVNQRU5ERUQgXHUyMDIyIFJFVFJBSU4gJiBSRVRSWSc7XG4gICAgICB0aGlzLmVsRW5kUmFuay5jbGFzc0xpc3QuYWRkKCdkYW5nZXInKTtcbiAgICAgIHRoaXMuZWxFbmRTdWJ0aXRsZS50ZXh0Q29udGVudCA9XG4gICAgICAgICdUb28gbWFueSBzY2FtcyBzbGlwcGVkIHRocm91Z2ggb3IgbGVnaXRpbWF0ZSBub3RpY2VzIHdlcmUgYmxvY2tlZC9leHBpcmVkLiBTd2VlcCBhbGwgMyBmb3JlbnNpYyBob3RzcG90cyB0byBzcG90IHN1YnRsZSBsb29rYWxpa2VzISc7XG4gICAgfVxuXG4gICAgdGhpcy5lbFN1bVNjb3JlLnRleHRDb250ZW50ID0gdGhpcy5zdGF0cy5zY29yZS50b0xvY2FsZVN0cmluZygpO1xuICAgIHRoaXMuZWxTdW1BY2N1cmFjeS50ZXh0Q29udGVudCA9IGAke2FjY3VyYWN5fSVgO1xuICAgIHRoaXMuZWxTdW1TY2Ftcy50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnN0YXRzLnNjYW1zQ2F1Z2h0KTtcbiAgICB0aGlzLmVsU3VtTGVnaXQudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5zdGF0cy5sZWdpdEFwcHJvdmVkKTtcbiAgICB0aGlzLmVsU3VtTWlzdGFrZXMudGV4dENvbnRlbnQgPSBTdHJpbmcobWlzdGFrZXMpO1xuICAgIHRoaXMuZWxTdW1TdHJlYWsudGV4dENvbnRlbnQgPSBgJHt0aGlzLnN0YXRzLmJlc3RTdHJlYWt9eGA7XG5cbiAgICB0aGlzLmVsRW5kT3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHByaXZhdGUgY29tcHV0ZUFjY3VyYWN5KCk6IG51bWJlciB7XG4gICAgY29uc3QgY29ycmVjdCA9IHRoaXMuc3RhdHMuc2NhbXNDYXVnaHQgKyB0aGlzLnN0YXRzLmxlZ2l0QXBwcm92ZWQ7XG4gICAgY29uc3QgdG90YWwgPSBjb3JyZWN0ICsgdGhpcy5zdGF0cy5zY2Ftc01pc3NlZCArIHRoaXMuc3RhdHMuZmFsc2VQb3NpdGl2ZXMgKyB0aGlzLnN0YXRzLmV4cGlyZWRDb3VudDtcbiAgICBpZiAodG90YWwgPT09IDApIHJldHVybiAxMDA7XG4gICAgcmV0dXJuIE1hdGgucm91bmQoKGNvcnJlY3QgLyB0b3RhbCkgKiAxMDApO1xuICB9XG5cbiAgcHVibGljIHN0ZXAoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGNsYW1wZWREdCA9IE1hdGgubWluKGR0LCAwLjEpO1xuICAgIHRoaXMudmZ4LnVwZGF0ZShjbGFtcGVkRHQpO1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgdGhpcy5wYXVzZWQpIHJldHVybjtcblxuICAgIHRoaXMud29ya2RheVJlbWFpbmluZyA9IE1hdGgubWF4KDAsIHRoaXMud29ya2RheVJlbWFpbmluZyAtIGNsYW1wZWREdCk7XG4gICAgdGhpcy5waGFzZSA9IHRoaXMuZ2V0UGhhc2VGb3JSZW1haW5pbmcoKTtcblxuICAgIC8vIFNwYXduIGNhZGVuY2UgYWNjZWxlcmF0ZXMgYWNyb3NzIHBoYXNlc1xuICAgIHRoaXMuc3Bhd25UaW1lciAtPSBjbGFtcGVkRHQ7XG4gICAgaWYgKHRoaXMuc3Bhd25UaW1lciA8PSAwKSB7XG4gICAgICB0aGlzLnNwYXduTWVzc2FnZShmYWxzZSk7XG4gICAgICBjb25zdCBiYXNlQ2FkZW5jZSA9IHRoaXMucGhhc2UgPT09IDEgPyAxMC41IDogdGhpcy5waGFzZSA9PT0gMiA/IDcuOCA6IDYuMDtcbiAgICAgIHRoaXMuc3Bhd25UaW1lciA9IGJhc2VDYWRlbmNlICsgTWF0aC5yYW5kb20oKSAqIDEuODtcbiAgICB9XG5cbiAgICAvLyBUaWNrIGluZGl2aWR1YWwgbWVzc2FnZSBjb3VudGRvd25zXG4gICAgbGV0IGV4cGlyZWRBbnkgPSBmYWxzZTtcbiAgICBmb3IgKGxldCBpID0gdGhpcy5xdWV1ZS5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgbSA9IHRoaXMucXVldWVbaV07XG4gICAgICBtLnRpbWVSZW1haW5pbmcgLT0gY2xhbXBlZER0O1xuXG4gICAgICBpZiAobS50aW1lUmVtYWluaW5nIDw9IDggJiYgIW0udXJnZW50QWxlcnRlZCkge1xuICAgICAgICBtLnVyZ2VudEFsZXJ0ZWQgPSB0cnVlO1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlVcmdlbnQoKTtcbiAgICAgIH1cblxuICAgICAgaWYgKG0udGltZVJlbWFpbmluZyA8PSAwKSB7XG4gICAgICAgIHRoaXMucXVldWUuc3BsaWNlKGksIDEpO1xuICAgICAgICB0aGlzLnN0YXRzLmV4cGlyZWRDb3VudCsrO1xuICAgICAgICB0aGlzLnN0YXRzLnN0cmVhayA9IDA7XG4gICAgICAgIGNvbnN0IHJlY3QgPSB0aGlzLmVsUXVldWVMaXN0LmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgICB0aGlzLmFwcGx5VHJ1c3RMb3NzKDE1LCByZWN0LmxlZnQgKyByZWN0LndpZHRoICogMC41LCByZWN0LnRvcCArIDgwLCAnU0xBIEVYUElSRUQnKTtcbiAgICAgICAgdGhpcy5zaG93RGVicmllZihcbiAgICAgICAgICBmYWxzZSxcbiAgICAgICAgICAnTUVTU0FHRSBFWFBJUkVEICgtMTUlIFRSVVNUKScsXG4gICAgICAgICAgYENvdW50ZG93biByYW4gb3V0IG9uIFwiJHttLnRlbXBsYXRlLnN1YmplY3R9XCIuYFxuICAgICAgICApO1xuICAgICAgICBpZiAodGhpcy5hY3RpdmVVaWQgPT09IG0udWlkKSB7XG4gICAgICAgICAgdGhpcy5hY3RpdmVVaWQgPSBudWxsO1xuICAgICAgICAgIHRoaXMuYWN0aXZlSG90c3BvdCA9IG51bGw7XG4gICAgICAgICAgdGhpcy52ZnguYWN0aXZlVmVyZGljdCA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgICAgZXhwaXJlZEFueSA9IHRydWU7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKGV4cGlyZWRBbnkpIHtcbiAgICAgIGlmICh0aGlzLmFjdGl2ZVVpZCA9PT0gbnVsbCAmJiB0aGlzLnF1ZXVlLmxlbmd0aCA+IDApIHtcbiAgICAgICAgdGhpcy5hY3RpdmVVaWQgPSB0aGlzLnF1ZXVlWzBdLnVpZDtcbiAgICAgIH1cbiAgICAgIHRoaXMucmVuZGVyUXVldWUoKTtcbiAgICAgIHRoaXMucmVuZGVySW5zcGVjdG9yKCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudXBkYXRlUXVldWVUaW1lcnNJblBsYWNlKCk7XG4gICAgfVxuXG4gICAgdGhpcy5yZW5kZXJIdWQoKTtcbiAgICB0aGlzLmNoZWNrRW5kQ29uZGl0aW9ucygpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJIdWQoKTogdm9pZCB7XG4gICAgdGhpcy5lbFBoYXNlLnRleHRDb250ZW50ID0gUEhBU0VfTEFCRUxTW3RoaXMucGhhc2VdO1xuXG4gICAgY29uc3Qgc2VjcyA9IE1hdGguY2VpbCh0aGlzLndvcmtkYXlSZW1haW5pbmcpO1xuICAgIGNvbnN0IG1tID0gU3RyaW5nKE1hdGguZmxvb3Ioc2VjcyAvIDYwKSkucGFkU3RhcnQoMiwgJzAnKTtcbiAgICBjb25zdCBzcyA9IFN0cmluZyhzZWNzICUgNjApLnBhZFN0YXJ0KDIsICcwJyk7XG4gICAgdGhpcy5lbENsb2NrLnRleHRDb250ZW50ID0gYCR7bW19OiR7c3N9YDtcblxuICAgIHRoaXMuZWxUcnVzdC50ZXh0Q29udGVudCA9IGAke3RoaXMuc3RhdHMudHJ1c3R9JWA7XG4gICAgdGhpcy5lbFRydXN0LmNsYXNzTmFtZSA9IGBzdGF0LXZhbHVlICR7XG4gICAgICB0aGlzLnN0YXRzLnRydXN0IDw9IDMwID8gJ2NyaW1zb24nIDogdGhpcy5zdGF0cy50cnVzdCA8PSA2MCA/ICdhbWJlcicgOiAnZW1lcmFsZCdcbiAgICB9YDtcbiAgICB0aGlzLmVsVHJ1c3RCYXIuc3R5bGUud2lkdGggPSBgJHt0aGlzLnN0YXRzLnRydXN0fSVgO1xuICAgIHRoaXMuZWxUcnVzdEJhci5jbGFzc05hbWUgPSBgdHJ1c3QtYmFyLWZpbGwgJHtcbiAgICAgIHRoaXMuc3RhdHMudHJ1c3QgPD0gMzAgPyAnZGFuZ2VyJyA6IHRoaXMuc3RhdHMudHJ1c3QgPD0gNjAgPyAnd2FybicgOiAnJ1xuICAgIH1gO1xuICAgIHRoaXMudmZ4LnRydXN0UmF0aW8gPSB0aGlzLnN0YXRzLnRydXN0IC8gdGhpcy5zdGF0cy5tYXhUcnVzdDtcblxuICAgIHRoaXMuZWxTY29yZS50ZXh0Q29udGVudCA9IHRoaXMuc3RhdHMuc2NvcmUudG9Mb2NhbGVTdHJpbmcoKTtcbiAgICB0aGlzLmVsU3RyZWFrLnRleHRDb250ZW50ID0gYCR7dGhpcy5zdGF0cy5zdHJlYWt9eGA7XG4gICAgdGhpcy5lbFF1ZXVlQ291bnQudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5xdWV1ZS5sZW5ndGgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJRdWV1ZSgpOiB2b2lkIHtcbiAgICB0aGlzLmVsUXVldWVDb3VudC50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnF1ZXVlLmxlbmd0aCk7XG4gICAgaWYgKHRoaXMucXVldWUubGVuZ3RoID09PSAwKSB7XG4gICAgICB0aGlzLmVsUXVldWVMaXN0LmlubmVySFRNTCA9ICc8ZGl2IGNsYXNzPVwicXVldWUtZW1wdHlcIj5JbmJveCBjbGVhciBcdTIwMTQgbmV4dCBtZXNzYWdlIGFycml2aW5nLi4uPC9kaXY+JztcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLmVsUXVldWVMaXN0LmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiB0aGlzLnF1ZXVlKSB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBidG4uY2xhc3NOYW1lID0gJ3F1ZXVlLWl0ZW0nO1xuICAgICAgYnRuLmRhdGFzZXQudWlkID0gU3RyaW5nKGl0ZW0udWlkKTtcbiAgICAgIGlmIChpdGVtLnVpZCA9PT0gdGhpcy5hY3RpdmVVaWQpIGJ0bi5jbGFzc0xpc3QuYWRkKCdzZWxlY3RlZCcpO1xuICAgICAgaWYgKGl0ZW0udGltZVJlbWFpbmluZyA8PSA5KSBidG4uY2xhc3NMaXN0LmFkZCgndXJnZW50Jyk7XG5cbiAgICAgIGNvbnN0IHBjdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEwMCwgKGl0ZW0udGltZVJlbWFpbmluZyAvIGl0ZW0ubWF4VGltZSkgKiAxMDApKTtcbiAgICAgIGNvbnN0IHNldiA9IGl0ZW0udGltZVJlbWFpbmluZyA8PSA5ID8gJ2RhbmdlcicgOiBpdGVtLnRpbWVSZW1haW5pbmcgPD0gMTYgPyAnd2FybicgOiAnJztcblxuICAgICAgYnRuLmlubmVySFRNTCA9IGBcbiAgICAgICAgPGRpdiBjbGFzcz1cInF1ZXVlLWl0ZW0tdG9wXCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJjYXQtdGFnIGNhdC0ke2l0ZW0udGVtcGxhdGUuY2F0ZWdvcnl9XCI+JHt0aGlzLmVzY2FwZUh0bWwoaXRlbS50ZW1wbGF0ZS5jaGFubmVsTGFiZWwpfTwvc3Bhbj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cInF1ZXVlLXRpbWVyICR7c2V2fVwiIGRhdGEtdGltZXItdWlkPVwiJHtpdGVtLnVpZH1cIj4ke01hdGguY2VpbChpdGVtLnRpbWVSZW1haW5pbmcpfXM8L3NwYW4+XG4gICAgICAgIDwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwicXVldWUtc2VuZGVyXCI+JHt0aGlzLmVzY2FwZUh0bWwoaXRlbS50ZW1wbGF0ZS5zZW5kZXJOYW1lKX08L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInF1ZXVlLXN1YmplY3RcIj4ke3RoaXMuZXNjYXBlSHRtbChpdGVtLnRlbXBsYXRlLnN1YmplY3QpfTwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwicXVldWUtYmFyLXRyYWNrXCI+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cInF1ZXVlLWJhci1maWxsICR7c2V2fVwiIGRhdGEtYmFyLXVpZD1cIiR7aXRlbS51aWR9XCIgc3R5bGU9XCJ3aWR0aDoke3BjdC50b0ZpeGVkKDEpfSVcIj48L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuXG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnNlbGVjdE1lc3NhZ2UoaXRlbS51aWQpKTtcbiAgICAgIHRoaXMuZWxRdWV1ZUxpc3QuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVF1ZXVlVGltZXJzSW5QbGFjZSgpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGl0ZW0gb2YgdGhpcy5xdWV1ZSkge1xuICAgICAgY29uc3QgcGN0ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMTAwLCAoaXRlbS50aW1lUmVtYWluaW5nIC8gaXRlbS5tYXhUaW1lKSAqIDEwMCkpO1xuICAgICAgY29uc3Qgc2V2ID0gaXRlbS50aW1lUmVtYWluaW5nIDw9IDkgPyAnZGFuZ2VyJyA6IGl0ZW0udGltZVJlbWFpbmluZyA8PSAxNiA/ICd3YXJuJyA6ICcnO1xuXG4gICAgICBjb25zdCB0aW1lckVsID0gdGhpcy5lbFF1ZXVlTGlzdC5xdWVyeVNlbGVjdG9yKGBbZGF0YS10aW1lci11aWQ9XCIke2l0ZW0udWlkfVwiXWApO1xuICAgICAgaWYgKHRpbWVyRWwpIHtcbiAgICAgICAgdGltZXJFbC50ZXh0Q29udGVudCA9IGAke01hdGguY2VpbChpdGVtLnRpbWVSZW1haW5pbmcpfXNgO1xuICAgICAgICB0aW1lckVsLmNsYXNzTmFtZSA9IGBxdWV1ZS10aW1lciAke3Nldn1gO1xuICAgICAgfVxuICAgICAgY29uc3QgYmFyRWwgPSB0aGlzLmVsUXVldWVMaXN0LnF1ZXJ5U2VsZWN0b3IoYFtkYXRhLWJhci11aWQ9XCIke2l0ZW0udWlkfVwiXWApIGFzIEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgICAgIGlmIChiYXJFbCkge1xuICAgICAgICBiYXJFbC5zdHlsZS53aWR0aCA9IGAke3BjdC50b0ZpeGVkKDEpfSVgO1xuICAgICAgICBiYXJFbC5jbGFzc05hbWUgPSBgcXVldWUtYmFyLWZpbGwgJHtzZXZ9YDtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHJvd0VsID0gdGhpcy5lbFF1ZXVlTGlzdC5xdWVyeVNlbGVjdG9yKGBbZGF0YS11aWQ9XCIke2l0ZW0udWlkfVwiXWApO1xuICAgICAgaWYgKHJvd0VsKSB7XG4gICAgICAgIHJvd0VsLmNsYXNzTGlzdC50b2dnbGUoJ3VyZ2VudCcsIGl0ZW0udGltZVJlbWFpbmluZyA8PSA5KTtcbiAgICAgIH1cblxuICAgICAgaWYgKGl0ZW0udWlkID09PSB0aGlzLmFjdGl2ZVVpZCkge1xuICAgICAgICB0aGlzLmVsTXNnVGltZXIudGV4dENvbnRlbnQgPSBgJHtNYXRoLmNlaWwoaXRlbS50aW1lUmVtYWluaW5nKX1zYDtcbiAgICAgICAgdGhpcy5lbE1zZ1RpbWVyLmNsYXNzTmFtZSA9IGBxdWV1ZS10aW1lciAke3Nldn1gO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVySW5zcGVjdG9yKCk6IHZvaWQge1xuICAgIGNvbnN0IGFjdGl2ZSA9IHRoaXMuZ2V0QWN0aXZlTWVzc2FnZSgpO1xuICAgIGNvbnN0IGhhc01zZyA9IGFjdGl2ZSAhPT0gbnVsbDtcblxuICAgIHRoaXMuZWxCdG5RdWFyYW50aW5lLmRpc2FibGVkID0gIWhhc01zZztcbiAgICB0aGlzLmVsQnRuQXBwcm92ZS5kaXNhYmxlZCA9ICFoYXNNc2c7XG5cbiAgICBpZiAoIWFjdGl2ZSkge1xuICAgICAgdGhpcy5lbE1zZ0NhdFRhZy5jbGFzc05hbWUgPSAnY2F0LXRhZyBjYXQtYmlsbGluZyc7XG4gICAgICB0aGlzLmVsTXNnQ2F0VGFnLnRleHRDb250ZW50ID0gJ1NUQU5EQlknO1xuICAgICAgdGhpcy5lbE1zZ1RpbWVzdGFtcC50ZXh0Q29udGVudCA9ICdcdTIwMTQnO1xuICAgICAgdGhpcy5lbE1zZ1RpbWVyLnRleHRDb250ZW50ID0gJ1x1MjAxNCc7XG4gICAgICB0aGlzLmVsTXNnU3ViamVjdC50ZXh0Q29udGVudCA9ICdJbmJveCBRdWV1ZSBDbGVhcic7XG4gICAgICB0aGlzLmVsTXNnU2VuZGVyTmFtZS50ZXh0Q29udGVudCA9ICdNb25pdG9yaW5nIGluY29taW5nIGNoYW5uZWxzLi4uJztcbiAgICAgIHRoaXMuZWxNc2dTZW5kZXJBZGRyLnRleHRDb250ZW50ID0gJyc7XG4gICAgICB0aGlzLmVsTXNnQm9keS50ZXh0Q29udGVudCA9ICdOZXh0IGNvbnN1bWVyIG1lc3NhZ2Ugd2lsbCBhcnJpdmUgbW9tZW50YXJpbHkuJztcbiAgICAgIHRoaXMuZWxNc2dBY3Rpb25MYWJlbC50ZXh0Q29udGVudCA9ICdTdGFuZGJ5JztcbiAgICAgIHRoaXMuZWxNc2dBY3Rpb25VcmwudGV4dENvbnRlbnQgPSAnXHUyMDE0JztcbiAgICAgIHRoaXMuZWxNc2dGaW5lUHJpbnQudGV4dENvbnRlbnQgPSAnXHUyMDE0JztcbiAgICAgIHRoaXMudXBkYXRlU2NhblByb2dyZXNzUGlsbChudWxsKTtcbiAgICAgIHRoaXMudXBkYXRlSG90c3BvdEhpZ2hsaWdodENsYXNzZXMoKTtcbiAgICAgIHRoaXMucmVuZGVyTGVuc1JlYWRvdXQobnVsbCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgeyB0ZW1wbGF0ZSB9ID0gYWN0aXZlO1xuICAgIHRoaXMuZWxNc2dDYXRUYWcuY2xhc3NOYW1lID0gYGNhdC10YWcgY2F0LSR7dGVtcGxhdGUuY2F0ZWdvcnl9YDtcbiAgICB0aGlzLmVsTXNnQ2F0VGFnLnRleHRDb250ZW50ID0gdGVtcGxhdGUuY2hhbm5lbExhYmVsO1xuICAgIHRoaXMuZWxNc2dUaW1lc3RhbXAudGV4dENvbnRlbnQgPSB0ZW1wbGF0ZS50aW1lc3RhbXA7XG4gICAgdGhpcy5lbE1zZ1RpbWVyLnRleHRDb250ZW50ID0gYCR7TWF0aC5jZWlsKGFjdGl2ZS50aW1lUmVtYWluaW5nKX1zYDtcbiAgICB0aGlzLmVsTXNnU3ViamVjdC50ZXh0Q29udGVudCA9IHRlbXBsYXRlLnN1YmplY3Q7XG4gICAgdGhpcy5lbE1zZ1NlbmRlck5hbWUudGV4dENvbnRlbnQgPSB0ZW1wbGF0ZS5zZW5kZXJOYW1lO1xuICAgIHRoaXMuZWxNc2dTZW5kZXJBZGRyLnRleHRDb250ZW50ID0gdGVtcGxhdGUuc2VuZGVyRGlzcGxheTtcbiAgICB0aGlzLmVsTXNnQm9keS50ZXh0Q29udGVudCA9IHRlbXBsYXRlLmJvZHk7XG4gICAgdGhpcy5lbE1zZ0FjdGlvbkxhYmVsLnRleHRDb250ZW50ID0gdGVtcGxhdGUuYWN0aW9uTGFiZWw7XG4gICAgdGhpcy5lbE1zZ0FjdGlvblVybC50ZXh0Q29udGVudCA9IHRlbXBsYXRlLmFjdGlvblVybERpc3BsYXk7XG4gICAgdGhpcy5lbE1zZ0ZpbmVQcmludC50ZXh0Q29udGVudCA9IHRlbXBsYXRlLmZpbmVQcmludDtcblxuICAgIHRoaXMudXBkYXRlU2NhblByb2dyZXNzUGlsbChhY3RpdmUpO1xuICAgIHRoaXMudXBkYXRlSG90c3BvdEhpZ2hsaWdodENsYXNzZXMoKTtcbiAgICB0aGlzLnJlbmRlckxlbnNSZWFkb3V0KG51bGwpO1xuICB9XG5cbiAgcHJpdmF0ZSBlc2NhcGVIdG1sKHN0cjogc3RyaW5nKTogc3RyaW5nIHtcbiAgICByZXR1cm4gc3RyXG4gICAgICAucmVwbGFjZSgvJi9nLCAnJmFtcDsnKVxuICAgICAgLnJlcGxhY2UoLzwvZywgJyZsdDsnKVxuICAgICAgLnJlcGxhY2UoLz4vZywgJyZndDsnKVxuICAgICAgLnJlcGxhY2UoL1wiL2csICcmcXVvdDsnKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0U25hcHNob3QoKTogR2FtZVN0YXRlU25hcHNob3Qge1xuICAgIGNvbnN0IGFjdGl2ZSA9IHRoaXMuZ2V0QWN0aXZlTWVzc2FnZSgpO1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgc2NvcmU6IHRoaXMuc3RhdHMuc2NvcmUsXG4gICAgICBsaXZlczogTWF0aC5jZWlsKHRoaXMuc3RhdHMudHJ1c3QgLyAyNSksXG4gICAgICB0cnVzdDogdGhpcy5zdGF0cy50cnVzdCxcbiAgICAgIHN0cmVhazogdGhpcy5zdGF0cy5zdHJlYWssXG4gICAgICB3b3JrZGF5UmVtYWluaW5nOiBOdW1iZXIodGhpcy53b3JrZGF5UmVtYWluaW5nLnRvRml4ZWQoMikpLFxuICAgICAgcGhhc2U6IHRoaXMucGhhc2UsXG4gICAgICBxdWV1ZUNvdW50OiB0aGlzLnF1ZXVlLmxlbmd0aCxcbiAgICAgIGFjdGl2ZU1lc3NhZ2VJZDogYWN0aXZlID8gYWN0aXZlLnRlbXBsYXRlLmlkIDogbnVsbCxcbiAgICAgIG1hZ25pZmllckVuYWJsZWQ6IHRoaXMubWFnbmlmaWVyRW5hYmxlZCxcbiAgICAgIHBhdXNlZDogdGhpcy5wYXVzZWQsXG4gICAgICBwbGF5ZXI6IHtcbiAgICAgICAgeDogTWF0aC5yb3VuZCh0aGlzLnZmeC5wb2ludGVyWCksXG4gICAgICAgIHk6IE1hdGgucm91bmQodGhpcy52ZngucG9pbnRlclkpLFxuICAgICAgICBhY3RpdmVIb3RzcG90OiB0aGlzLmFjdGl2ZUhvdHNwb3QsXG4gICAgICB9LFxuICAgICAgc3RhdHM6IHsgLi4udGhpcy5zdGF0cyB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IGdhbWUgPSB0aGlzO1xuICAgIGNvbnN0IGhhbmRsZTogR2FtZUhhbmRsZSA9IHtcbiAgICAgIGdldCBzdGF0ZSgpOiBHYW1lU3RhdGVTbmFwc2hvdCB7XG4gICAgICAgIHJldHVybiBnYW1lLmdldFNuYXBzaG90KCk7XG4gICAgICB9LFxuICAgICAgc2ltKHNlY29uZHM6IG51bWJlcik6IHZvaWQge1xuICAgICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGguY2VpbChzZWNvbmRzIC8gKDEgLyA2MCkpKTtcbiAgICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIGdhbWUuc3RlcChkdCk7XG4gICAgICAgIH1cbiAgICAgICAgZ2FtZS52ZngucmVuZGVyKCk7XG4gICAgICB9LFxuICAgICAgcGF1c2UoKTogdm9pZCB7XG4gICAgICAgIGdhbWUucGF1c2VkID0gdHJ1ZTtcbiAgICAgIH0sXG4gICAgICByZXN1bWUoKTogdm9pZCB7XG4gICAgICAgIGdhbWUucGF1c2VkID0gZmFsc2U7XG4gICAgICB9LFxuICAgICAgc3RhcnRHYW1lKCk6IHZvaWQge1xuICAgICAgICBnYW1lLnN0YXJ0U2hpZnQoKTtcbiAgICAgIH0sXG4gICAgICBzZWxlY3RNZXNzYWdlKHVpZDogbnVtYmVyKTogdm9pZCB7XG4gICAgICAgIGdhbWUuc2VsZWN0TWVzc2FnZSh1aWQpO1xuICAgICAgfSxcbiAgICAgIGRlY2lkZShhY3Rpb246ICdxdWFyYW50aW5lJyB8ICdhcHByb3ZlJyk6IHZvaWQge1xuICAgICAgICBnYW1lLmRlY2lkZShhY3Rpb24pO1xuICAgICAgfSxcbiAgICAgIHNjYW5Ib3RzcG90KGhvdHNwb3RJZDogSG90c3BvdElkKTogdm9pZCB7XG4gICAgICAgIGdhbWUuaW5zcGVjdEhvdHNwb3QoaG90c3BvdElkKTtcbiAgICAgIH0sXG4gICAgICBzZXRXb3JrZGF5RHVyYXRpb24oc2Vjb25kczogbnVtYmVyKTogdm9pZCB7XG4gICAgICAgIGdhbWUuc2hpZnREdXJhdGlvbiA9IE1hdGgubWF4KDEwLCBzZWNvbmRzKTtcbiAgICAgICAgZ2FtZS53b3JrZGF5UmVtYWluaW5nID0gTWF0aC5taW4oZ2FtZS53b3JrZGF5UmVtYWluaW5nLCBnYW1lLnNoaWZ0RHVyYXRpb24pO1xuICAgICAgICBnYW1lLnJlbmRlckh1ZCgpO1xuICAgICAgfSxcbiAgICB9O1xuICAgIHdpbmRvdy5nYW1lID0gaGFuZGxlO1xuICB9XG5cbiAgcHJpdmF0ZSBsb29wID0gKG5vdzogbnVtYmVyKTogdm9pZCA9PiB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjEsIE1hdGgubWF4KDAsIChub3cgLSB0aGlzLmxhc3RGcmFtZU1zKSAvIDEwMDApKTtcbiAgICB0aGlzLmxhc3RGcmFtZU1zID0gbm93O1xuICAgIHRoaXMucG9sbEdhbWVwYWQoKTtcbiAgICB0aGlzLnN0ZXAoZHQpO1xuICAgIHRoaXMudmZ4LnJlbmRlcigpO1xuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGhpcy5sb29wKTtcbiAgfTtcbn1cblxuZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignRE9NQ29udGVudExvYWRlZCcsICgpID0+IHtcbiAgdm9pZCBkb2N1bWVudC5mb250cy5yZWFkeS50aGVuKCgpID0+IHtcbiAgICBuZXcgSW5ib3hGcmF1ZEdhbWUoKTtcbiAgfSk7XG59KTtcbiJdLAogICJtYXBwaW5ncyI6ICI7O0FBNERBLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxFQUN6RDtBQUVBLFdBQVMsZ0JBQ1AsU0FDQSxJQUNZO0FBQ1osUUFBSSxpQkFBaUIsSUFBSSxPQUFPLEdBQUc7QUFDakMsYUFBTyxRQUFRLE9BQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsSUFDM0Q7QUFDQSxXQUFPLElBQUksUUFBVyxDQUFDLFNBQVMsV0FBVztBQUN6QyxVQUFJLFVBQVU7QUFDZCxZQUFNLFFBQVEsV0FBVyxNQUFNO0FBQzdCLFlBQUksUUFBUztBQUNiLGtCQUFVO0FBQ1YseUJBQWlCLElBQUksT0FBTztBQUM1QixnQkFBUTtBQUFBLFVBQ047QUFBQSxRQUNGO0FBQ0EsZUFBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxNQUM1QyxHQUFHLHVCQUF1QjtBQUUxQixjQUFRLFFBQVEsRUFDYixLQUFLLEVBQUUsRUFDUDtBQUFBLFFBQ0MsQ0FBQyxVQUFVO0FBQ1QsdUJBQWEsS0FBSztBQUNsQixjQUFJLENBQUMsU0FBUztBQUNaLHNCQUFVO0FBQ1Ysb0JBQVEsS0FBSztBQUFBLFVBQ2Y7QUFBQSxRQUNGO0FBQUEsUUFDQSxDQUFDLFFBQVE7QUFDUCx1QkFBYSxLQUFLO0FBQ2xCLGNBQUksQ0FBQyxTQUFTO0FBQ1osc0JBQVU7QUFDVixtQkFBTyxHQUFHO0FBQUEsVUFDWjtBQUFBLFFBQ0Y7QUFBQSxNQUNGO0FBQUEsSUFDSixDQUFDO0FBQUEsRUFDSDtBQUVBLFdBQVMsaUJBQW9CLEtBQWEsY0FBb0I7QUFDNUQsUUFBSTtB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
