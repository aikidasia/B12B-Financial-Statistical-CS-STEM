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

  // src/simulation/venues.ts
  var PANEL_SPECS = {
    fabric: {
      type: "fabric",
      name: "Fabric Panel",
      shortName: "Fabric",
      alpha: 0.9,
      lowAlpha: 0.28,
      scatterCount: 1,
      lengthM: 3.9,
      thicknessM: 0.34,
      surfaceSnap: true,
      rotatable: false,
      color: "#0EA5E9",
      accentColor: "#7DD3FC",
      badge: "\u03B1.90",
      summary: "High absorption. Kills slap-back echoes & lowers RT60."
    },
    diffuser: {
      type: "diffuser",
      name: "Wood Diffuser",
      shortName: "Diffuser",
      alpha: 0.24,
      lowAlpha: 0.15,
      scatterCount: 3,
      lengthM: 4.1,
      thicknessM: 0.38,
      surfaceSnap: true,
      rotatable: false,
      color: "#F59E0B",
      accentColor: "#FDE68A",
      badge: "3\xD7SCAT",
      summary: "Scatters specular rays into warm, even orchestra resonance."
    },
    baffle: {
      type: "baffle",
      name: "Ceiling Baffle",
      shortName: "Baffle",
      alpha: 0.08,
      lowAlpha: 0.05,
      scatterCount: 1,
      lengthM: 3.8,
      thicknessM: 0.24,
      surfaceSnap: false,
      rotatable: true,
      color: "#34D399",
      accentColor: "#A7F3D0",
      badge: "ANGLE",
      summary: "Suspended reflector. Angle to redirect rays into dead spots."
    },
    basstrap: {
      type: "basstrap",
      name: "Bass Trap",
      shortName: "Bass Trap",
      alpha: 0.55,
      lowAlpha: 0.9,
      scatterCount: 1,
      lengthM: 3.2,
      thicknessM: 0.52,
      surfaceSnap: true,
      rotatable: false,
      color: "#FB7185",
      accentColor: "#FDA4AF",
      badge: "LOW-Hz",
      summary: "Place on vibrating bleed walls to absorb low-end rumble."
    }
  };
  var PANEL_ORDER = ["fabric", "diffuser", "baffle", "basstrap"];
  var VENUES = [
    // =========================================================================
    // VENUE 1: Community Auditorium — Speech Clarity
    // =========================================================================
    {
      id: "community-auditorium",
      index: 0,
      code: "HALL 01",
      name: "Community Auditorium",
      bookingTitle: "Civic Keynote & Lecture Series",
      goalSummary: "Speech Clarity \u2022 Tame concrete slap-back & HVAC rumble",
      description: "Raw poured-concrete walls cause muddy reverberation and a harsh rear slap-back echo. Absorb late reflections and block backstage HVAC rumble for crisp speech intelligibility.",
      widthM: 24,
      heightM: 11,
      depthExtrusionM: 14,
      polygon: [
        { x: 0, y: 1.2 },
        { x: 24, y: 1.2 },
        { x: 24, y: 7.4 },
        { x: 6.2, y: 9.8 },
        { x: 6.2, y: 8.6 },
        { x: 0, y: 8.6 }
      ],
      walls: [
        { id: "v1-ceil", a: { x: 0, y: 1.2 }, b: { x: 24, y: 1.2 }, alpha: 0.05, material: "concrete", mountable: true },
        { id: "v1-rear", a: { x: 24, y: 1.2 }, b: { x: 24, y: 7.4 }, alpha: 0.05, material: "concrete", mountable: true },
        { id: "v1-seat", a: { x: 24, y: 7.4 }, b: { x: 6.2, y: 9.8 }, alpha: 0.48, material: "seating", mountable: false },
        { id: "v1-riser", a: { x: 6.2, y: 9.8 }, b: { x: 6.2, y: 8.6 }, alpha: 0.15, material: "stage", mountable: false },
        { id: "v1-stage", a: { x: 6.2, y: 8.6 }, b: { x: 0, y: 8.6 }, alpha: 0.16, material: "stage", mountable: false },
        { id: "v1-left", a: { x: 0, y: 8.6 }, b: { x: 0, y: 1.2 }, alpha: 0.06, material: "bleed", mountable: true }
      ],
      stageSource: { x: 3.1, y: 7 },
      emitAngleMinDeg: -56,
      emitAngleMaxDeg: 18,
      listeners: [
        { id: "z1", name: "Front Row", pos: { x: 9.8, y: 8.2 }, radiusM: 1.25, minDb: 66 },
        { id: "z2", name: "Mid Hall", pos: { x: 15.2, y: 7.4 }, radiusM: 1.25, minDb: 65 },
        { id: "z3", name: "Rear Tier", pos: { x: 20.6, y: 6.5 }, radiusM: 1.25, minDb: 64 }
      ],
      rumbleSources: [
        {
          id: "r1",
          wallId: "v1-left",
          pos: { x: 0, y: 5 },
          normal: { x: 1, y: 0 },
          strengthDb: 50,
          label: "HVAC ROOM",
          roomRect: { x: -3.4, y: 1.2, w: 3.4, h: 7.4 }
        }
      ],
      budgetPanels: 9,
      parPanels: 5,
      targets: {
        rt60Min: 0.55,
        rt60Max: 1.15,
        clarityMin: 75,
        maxRumbleDb: 35,
        maxSlapBack: 0,
        maxDeadSpots: 0
      },
      seatingTiers: [
        { x1: 7.5, y1: 9.6, x2: 11.5, y2: 9.05 },
        { x1: 12.2, y1: 8.95, x2: 16.5, y2: 8.4 },
        { x1: 17.2, y1: 8.3, x2: 22.8, y2: 7.55 }
      ]
    },
    // =========================================================================
    // VENUE 2: Chamber Orchestra Hall — Warm Resonance
    // =========================================================================
    {
      id: "chamber-hall",
      index: 1,
      code: "HALL 02",
      name: "Chamber Orchestra Hall",
      bookingTitle: "String Quartet & Chamber Residency",
      goalSummary: "Warm Resonance \u2022 Aim baffles to balcony & diffuse walls",
      description: "A tall vaulted hall built for strings. Over-absorbing with fabric kills musical warmth\u2014use Wood Diffusers to maintain rich RT60 and angle Ceiling Baffles to illuminate the upper balcony.",
      widthM: 26,
      heightM: 12.5,
      depthExtrusionM: 16,
      polygon: [
        { x: 0, y: 1 },
        { x: 26, y: 1 },
        { x: 26, y: 8.4 },
        { x: 6.5, y: 11.1 },
        { x: 6.5, y: 9.8 },
        { x: 0, y: 9.8 }
      ],
      walls: [
        { id: "v2-ceil", a: { x: 0, y: 1 }, b: { x: 26, y: 1 }, alpha: 0.05, material: "concrete", mountable: true },
        { id: "v2-rear-up", a: { x: 26, y: 1 }, b: { x: 26, y: 5.7 }, alpha: 0.05, material: "concrete", mountable: true },
        { id: "v2-balc-top", a: { x: 26, y: 5.7 }, b: { x: 19.2, y: 6.2 }, alpha: 0.42, material: "balcony", mountable: false },
        { id: "v2-balc-front", a: { x: 19.2, y: 6.2 }, b: { x: 19.2, y: 6.7 }, alpha: 0.08, material: "balcony", mountable: false },
        { id: "v2-balc-under", a: { x: 19.2, y: 6.7 }, b: { x: 26, y: 6.5 }, alpha: 0.08, material: "balcony", mountable: true },
        { id: "v2-rear-lo", a: { x: 26, y: 6.5 }, b: { x: 26, y: 8.4 }, alpha: 0.05, material: "concrete", mountable: true },
        { id: "v2-seat", a: { x: 26, y: 8.4 }, b: { x: 6.5, y: 11.1 }, alpha: 0.45, material: "seating", mountable: false },
        { id: "v2-riser", a: { x: 6.5, y: 11.1 }, b: { x: 6.5, y: 9.8 }, alpha: 0.14, material: "stage", mountable: false },
        { id: "v2-stage", a: { x: 6.5, y: 9.8 }, b: { x: 0, y: 9.8 }, alpha: 0.16, material: "stage", mountable: false },
        { id: "v2-left", a: { x: 0, y: 9.8 }, b: { x: 0, y: 1 }, alpha: 0.06, material: "bleed", mountable: true }
      ],
      stageSource: { x: 3.3, y: 8.2 },
      emitAngleMinDeg: -62,
      emitAngleMaxDeg: 14,
      listeners: [
        { id: "z1", name: "Stalls Front", pos: { x: 10.6, y: 9.4 }, radiusM: 1.3, minDb: 66 },
        { id: "z2", name: "Stalls Rear", pos: { x: 16.5, y: 8.6 }, radiusM: 1.3, minDb: 65 },
        { id: "z3", name: "Upper Balcony", pos: { x: 22.6, y: 4.8 }, radiusM: 1.35, minDb: 64 }
      ],
      rumbleSources: [
        {
          id: "r1",
          wallId: "v2-left",
          pos: { x: 0, y: 5.5 },
          normal: { x: 1, y: 0 },
          strengthDb: 46,
          label: "REHEARSAL ROOM",
          roomRect: { x: -3.5, y: 1, w: 3.5, h: 8.8 }
        }
      ],
      budgetPanels: 10,
      parPanels: 6,
      targets: {
        rt60Min: 1.2,
        rt60Max: 1.95,
        clarityMin: 70,
        maxRumbleDb: 36,
        maxSlapBack: 0,
        maxDeadSpots: 0
      },
      seatingTiers: [
        { x1: 8, y1: 10.85, x2: 13.5, y2: 10.1 },
        { x1: 14.5, y1: 9.95, x2: 24.5, y2: 8.6 }
      ],
      balconySlab: [
        { x: 19.2, y: 6.2 },
        { x: 26, y: 5.7 },
        { x: 26, y: 6.5 },
        { x: 19.2, y: 6.7 }
      ]
    },
    // =========================================================================
    // VENUE 3: Underground Jazz Club — Rumble Isolation & Balanced Mix
    // =========================================================================
    {
      id: "jazz-club",
      index: 2,
      code: "HALL 03",
      name: "Underground Jazz Club",
      bookingTitle: "Midnight Quintet Live Recording",
      goalSummary: "Subway Rumble Isolation \u2022 Tight intimate decay & clarity",
      description: "A subterranean concrete club sandwiched beside a rumbling subway line. Deploy Bass Traps on both vibrating walls while crafting an intimate, punchy acoustic mix.",
      widthM: 20,
      heightM: 9.5,
      depthExtrusionM: 12,
      polygon: [
        { x: 0, y: 1.5 },
        { x: 20, y: 1.5 },
        { x: 20, y: 7.4 },
        { x: 5.2, y: 8.4 },
        { x: 5.2, y: 7.4 },
        { x: 0, y: 7.4 }
      ],
      walls: [
        { id: "v3-ceil", a: { x: 0, y: 1.5 }, b: { x: 20, y: 1.5 }, alpha: 0.06, material: "concrete", mountable: true },
        { id: "v3-rear", a: { x: 20, y: 1.5 }, b: { x: 20, y: 7.4 }, alpha: 0.05, material: "bleed", mountable: true },
        { id: "v3-seat", a: { x: 20, y: 7.4 }, b: { x: 5.2, y: 8.4 }, alpha: 0.5, material: "seating", mountable: false },
        { id: "v3-riser", a: { x: 5.2, y: 8.4 }, b: { x: 5.2, y: 7.4 }, alpha: 0.16, material: "stage", mountable: false },
        { id: "v3-stage", a: { x: 5.2, y: 7.4 }, b: { x: 0, y: 7.4 }, alpha: 0.18, material: "stage", mountable: false },
        { id: "v3-left", a: { x: 0, y: 7.4 }, b: { x: 0, y: 1.5 }, alpha: 0.06, material: "bleed", mountable: true }
      ],
      stageSource: { x: 2.6, y: 5.9 },
      emitAngleMinDeg: -50,
      emitAngleMaxDeg: 20,
      listeners: [
        { id: "z1", name: "Stage Tables", pos: { x: 8.2, y: 6.9 }, radiusM: 1.2, minDb: 67 },
        { id: "z2", name: "Center Booths", pos: { x: 13, y: 6.6 }, radiusM: 1.2, minDb: 66 },
        { id: "z3", name: "Sound Booth", pos: { x: 17.5, y: 6.2 }, radiusM: 1.2, minDb: 65 }
      ],
      rumbleSources: [
        {
          id: "r1",
          wallId: "v3-left",
          pos: { x: 0, y: 4.4 },
          normal: { x: 1, y: 0 },
          strengthDb: 54,
          label: "SUBWAY LINE A",
          roomRect: { x: -3.2, y: 1.5, w: 3.2, h: 5.9 }
        },
        {
          id: "r2",
          wallId: "v3-rear",
          pos: { x: 20, y: 4.4 },
          normal: { x: -1, y: 0 },
          strengthDb: 50,
          label: "TRANSIT SHAFT",
          roomRect: { x: 20, y: 1.5, w: 3.2, h: 5.9 }
        }
      ],
      budgetPanels: 10,
      parPanels: 6,
      targets: {
        rt60Min: 0.55,
        rt60Max: 1.15,
        clarityMin: 78,
        maxRumbleDb: 34,
        maxSlapBack: 0,
        maxDeadSpots: 0
      },
      seatingTiers: [
        { x1: 6.5, y1: 8.3, x2: 11.2, y2: 8 },
        { x1: 12.2, y1: 7.9, x2: 18.8, y2: 7.5 }
      ]
    },
    // =========================================================================
    // VENUE 4: Grand Philharmonic Hall — Full Acoustic Mastery
    // =========================================================================
    {
      id: "grand-philharmonic",
      index: 3,
      code: "HALL 04",
      name: "Grand Philharmonic Hall",
      bookingTitle: "International Symphony Gala",
      goalSummary: "Full Mastery \u2022 Illuminate under-balcony & grand tier",
      description: "The flagship symphony commission. A deep balcony overhang creates an acoustic shadow underneath while high concrete vaults produce strong late echoes. Master every acoustic tool.",
      widthM: 28,
      heightM: 13.5,
      depthExtrusionM: 18,
      polygon: [
        { x: 0, y: 1 },
        { x: 28, y: 1 },
        { x: 28, y: 9.8 },
        { x: 6.8, y: 12 },
        { x: 6.8, y: 10.6 },
        { x: 0, y: 10.6 }
      ],
      walls: [
        { id: "v4-ceil", a: { x: 0, y: 1 }, b: { x: 28, y: 1 }, alpha: 0.05, material: "concrete", mountable: true },
        { id: "v4-rear-up", a: { x: 28, y: 1 }, b: { x: 28, y: 6.4 }, alpha: 0.05, material: "concrete", mountable: true },
        { id: "v4-balc-top", a: { x: 28, y: 6.4 }, b: { x: 19.6, y: 7 }, alpha: 0.42, material: "balcony", mountable: false },
        { id: "v4-balc-front", a: { x: 19.6, y: 7 }, b: { x: 19.6, y: 7.6 }, alpha: 0.08, material: "balcony", mountable: false },
        { id: "v4-balc-under", a: { x: 19.6, y: 7.6 }, b: { x: 28, y: 7.2 }, alpha: 0.08, material: "balcony", mountable: true },
        { id: "v4-rear-lo", a: { x: 28, y: 7.2 }, b: { x: 28, y: 9.8 }, alpha: 0.05, material: "concrete", mountable: true },
        { id: "v4-seat", a: { x: 28, y: 9.8 }, b: { x: 6.8, y: 12 }, alpha: 0.44, material: "seating", mountable: false },
        { id: "v4-riser", a: { x: 6.8, y: 12 }, b: { x: 6.8, y: 10.6 }, alpha: 0.14, material: "stage", mountable: false },
        { id: "v4-stage", a: { x: 6.8, y: 10.6 }, b: { x: 0, y: 10.6 }, alpha: 0.16, material: "stage", mountable: false },
        { id: "v4-left", a: { x: 0, y: 10.6 }, b: { x: 0, y: 1 }, alpha: 0.05, material: "bleed", mountable: true }
      ],
      stageSource: { x: 3.5, y: 9 },
      emitAngleMinDeg: -65,
      emitAngleMaxDeg: 14,
      listeners: [
        { id: "z1", name: "Orchestra", pos: { x: 11.4, y: 10.2 }, radiusM: 1.35, minDb: 66 },
        { id: "z2", name: "Under Balcony", pos: { x: 23.2, y: 9.1 }, radiusM: 1.35, minDb: 63 },
        { id: "z3", name: "Grand Tier", pos: { x: 23.6, y: 5.4 }, radiusM: 1.35, minDb: 64 }
      ],
      rumbleSources: [
        {
          id: "r1",
          wallId: "v4-left",
          pos: { x: 0, y: 5.8 },
          normal: { x: 1, y: 0 },
          strengthDb: 54,
          label: "PERCUSSION STUDIO",
          roomRect: { x: -3.6, y: 1, w: 3.6, h: 9.6 }
        }
      ],
      budgetPanels: 12,
      parPanels: 7,
      targets: {
        rt60Min: 1.25,
        rt60Max: 2.05,
        clarityMin: 72,
        maxRumbleDb: 35,
        maxSlapBack: 0,
        maxDeadSpots: 0
      },
      seatingTiers: [
        { x1: 8.5, y1: 11.8, x2: 17.5, y2: 10.85 },
        { x1: 19.8, y1: 10.6, x2: 26.8, y2: 9.9 }
      ],
      balconySlab: [
        { x: 19.6, y: 7 },
        { x: 28, y: 6.4 },
        { x: 28, y: 7.2 },
        { x: 19.6, y: 7.6 }
      ]
    }
  ];

  // src/simulation/acoustics.ts
  var SPEED_OF_SOUND = 343;
  var MAX_BOUNCES = 4;
  var MIN_ENERGY = 0.045;
  var NUM_PRIMARY_RAYS = 46;
  var SLAP_BACK_DELAY_MS = 50;
  var SLAP_BACK_ENERGY_THRESHOLD = 0.24;
  function dist(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
  }
  function panelEndpoints(panel) {
    const half = panel.lengthM * 0.5;
    const dx = Math.cos(panel.angleRad) * half;
    const dy = Math.sin(panel.angleRad) * half;
    return {
      a: { x: panel.x - dx, y: panel.y - dy },
      b: { x: panel.x + dx, y: panel.y + dy }
    };
  }
  function pointToSegment(p, a, b) {
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-8) return { dist: dist(p, a), closest: { ...a }, t: 0 };
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.y - a.y) * aby) / lenSq));
    const cx = a.x + abx * t;
    const cy = a.y + aby * t;
    return { dist: Math.hypot(p.x - cx, p.y - cy), closest: { x: cx, y: cy }, t };
  }
  function pointInPolygon(p, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      const intersect = yi > p.y !== yj > p.y && p.x < (xj - xi) * (p.y - yi) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }
  function polygonArea(poly) {
    let area = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      area += poly[j].x * poly[i].y - poly[i].x * poly[j].y;
    }
    return Math.abs(area) * 0.5;
  }
  function snapPanelToWall(venue, pos, lengthM, maxSnapDistM = 3.2) {
    let bestWall = null;
    let bestDist = maxSnapDistM;
    let bestClosest = null;
    for (const w of venue.walls) {
      if (!w.mountable) continue;
      const res = pointToSegment(pos, w.a, w.b);
      if (res.dist < bestDist) {
        bestDist = res.dist;
        bestWall = w;
        bestClosest = res.closest;
      }
    }
    if (!bestWall || !bestClosest) return null;
    const wx = bestWall.b.x - bestWall.a.x;
    const wy = bestWall.b.y - bestWall.a.y;
    const wallLen = Math.hypot(wx, wy);
    const ux = wx / wallLen;
    const uy = wy / wallLen;
    const halfLen = Math.min(lengthM * 0.5, wallLen * 0.48);
    const proj = (bestClosest.x - bestWall.a.x) * ux + (bestClosest.y - bestWall.a.y) * uy;
    const clamped = Math.max(halfLen, Math.min(wallLen - halfLen, proj));
    let nx = -uy;
    let ny = ux;
    const cx = venue.widthM * 0.5;
    const cy = venue.heightM * 0.5;
    const px = bestWall.a.x + ux * clamped;
    const py = bestWall.a.y + uy * clamped;
    if (nx * (cx - px) + ny * (cy - py) < 0) {
      nx = -nx;
      ny = -ny;
    }
    return {
      x: px + nx * 0.14,
      y: py + ny * 0.14,
      angleRad: Math.atan2(uy, ux),
      wallId: bestWall.id
    };
  }
  function intersectRaySegment(origin, dir, a, b) {
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const denom = dir.x * vy - dir.y * vx;
    if (Math.abs(denom) < 1e-8) return null;
    const qpx = a.x - origin.x;
    const qpy = a.y - origin.y;
    const t = (qpx * vy - qpy * vx) / denom;
    const u = (qpx * dir.y - qpy * dir.x) / denom;
    if (t > 0.03 && u >= 0 && u <= 1) {
      const segLen = Math.hypot(vx, vy);
      let nx = -vy / segLen;
      let ny = vx / segLen;
      if (nx * dir.x + ny * dir.y > 0) {
        nx = -nx;
        ny = -ny;
      }
      return {
        t,
        point: { x: origin.x + dir.x * t, y: origin.y + dir.y * t },
        normal: { x: nx, y: ny }
      };
    }
    return null;
  }
  function buildSurfaces(venue, panels) {
    const surfaces = [];
    for (const w of venue.walls) {
      surfaces.push({
        a: w.a,
        b: w.b,
        alpha: w.alpha,
        scatterCount: 1,
        kind: "wall",
        wallId: w.id
      });
    }
    for (const p of panels) {
      const spec = PANEL_SPECS[p.type];
      const { a, b } = panelEndpoints(p);
      surfaces.push({
        a,
        b,
        alpha: spec.alpha,
        scatterCount: spec.scatterCount,
        kind: p.type,
        panelId: p.id
      });
    }
    return surfaces;
  }
  function computeSabineRT60(venue, panels) {
    const area2D = polygonArea(venue.polygon);
    const volume = area2D * venue.depthExtrusionM;
    let totalAbsorption = 0;
    for (const w of venue.walls) {
      const len = dist(w.a, w.b);
      totalAbsorption += len * venue.depthExtrusionM * w.alpha;
    }
    totalAbsorption += 2 * area2D * 0.085;
    for (const p of panels) {
      const spec = PANEL_SPECS[p.type];
      const effectiveArea = p.lengthM * (venue.depthExtrusionM * 0.96);
      const deltaAlpha = spec.surfaceSnap ? Math.max(0.05, spec.alpha - 0.05) : spec.alpha * 1.25;
      totalAbsorption += effectiveArea * deltaAlpha;
    }
    const rt60 = 0.161 * volume / Math.max(12, totalAbsorption);
    return Math.max(0.32, Math.min(3.4, rt60));
  }
  function computeRumbleDb(venue, panels) {
    if (venue.rumbleSources.length === 0) return 22;
    let totalPower = 0;
    for (const src of venue.rumbleSources) {
      let attenuationDb = 0;
      for (const p of panels) {
        const spec = PANEL_SPECS[p.type];
        const d = dist(p, src.pos);
        const onWall = p.wallId === src.wallId;
        if (onWall || d < 3.5) {
          const proximity = onWall ? 1 : Math.max(0.2, 1 - d / 3.5);
          attenuationDb += spec.lowAlpha * 17.5 * proximity;
        }
      }
      const effectiveDb = Math.max(20, src.strengthDb - attenuationDb);
      totalPower += Math.pow(10, effectiveDb / 10);
    }
    return Math.round(10 * Math.log10(Math.max(1, totalPower)));
  }
  function analyzeAcoustics(venue, panels) {
    const surfaces = buildSurfaces(venue, panels);
    const rays = [];
    const minRad = venue.emitAngleMinDeg * Math.PI / 180;
    const maxRad = venue.emitAngleMaxDeg * Math.PI / 180;
    const queue = [];
    for (let i = 0; i < NUM_PRIMARY_RAYS; i++) {
      const frac = i / (NUM_PRIMARY_RAYS - 1);
      const angle = minRad + (maxRad - minRad) * frac;
      queue.push({
        origin: { ...venue.stageSource },
        dir: { x: Math.cos(angle), y: Math.sin(angle) },
        startDistM: 0,
        energy: 1,
        bounce: 0,
        diffused: false
      });
    }
    while (queue.length > 0) {
      const job = queue.shift();
      if (job.bounce > MAX_BOUNCES || job.energy < MIN_ENERGY) continue;
      let closestT = Infinity;
      let hitPoint = null;
      let hitNormal = null;
      let hitSurface = null;
      for (const s of surfaces) {
        const hit = intersectRaySegment(job.origin, job.dir, s.a, s.b);
        if (hit && hit.t < closestT) {
          closestT = hit.t;
          hitPoint = hit.point;
          hitNormal = hit.normal;
          hitSurface = s;
        }
      }
      if (!hitPoint || !hitNormal || !hitSurface) continue;
      const endDistM = job.startDistM + closestT;
      rays.push({
        a: job.origin,
        b: hitPoint,
        startDistM: job.startDistM,
        endDistM,
        energy: job.energy,
        bounce: job.bounce,
        diffused: job.diffused,
        hitType: hitSurface.kind,
        slapBackFlag: false
      });
      if (job.bounce >= MAX_BOUNCES) continue;
      const reflectedEnergy = job.energy * (1 - hitSurface.alpha);
      if (reflectedEnergy < MIN_ENERGY) continue;
      const dot = job.dir.x * hitNormal.x + job.dir.y * hitNormal.y;
      const rx = job.dir.x - 2 * dot * hitNormal.x;
      const ry = job.dir.y - 2 * dot * hitNormal.y;
      const baseAngle = Math.atan2(ry, rx);
      if (hitSurface.scatterCount > 1 && !job.diffused) {
        const offsets = [-0.42, 0, 0.42];
        const childEnergy = reflectedEnergy / offsets.length * 1.15;
        for (const off of offsets) {
          const ang = baseAngle + off;
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);
          if (dx * hitNormal.x + dy * hitNormal.y > 0.08) {
            queue.push({
              origin: {
                x: hitPoint.x + hitNormal.x * 0.04,
                y: hitPoint.y + hitNormal.y * 0.04
              },
              dir: { x: dx, y: dy },
              startDistM: endDistM,
              energy: childEnergy,
              bounce: job.bounce + 1,
              diffused: true
            });
          }
        }
      } else {
        queue.push({
          origin: {
            x: hitPoint.x + hitNormal.x * 0.04,
            y: hitPoint.y + hitNormal.y * 0.04
          },
          dir: { x: rx, y: ry },
          startDistM: endDistM,
          energy: reflectedEnergy,
          bounce: job.bounce + 1,
          diffused: job.diffused
        });
      }
    }
    const rt60 = computeSabineRT60(venue, panels);
    const rumbleDb = computeRumbleDb(venue, panels);
    const rumbleNoisePenalty = Math.max(0, (rumbleDb - 32) * 0.045);
    const impulses = [];
    const zones = [];
    for (const listener of venue.listeners) {
      const directDistM = dist(venue.stageSource, listener.pos);
      const directTimeMs = directDistM / SPEED_OF_SOUND * 1e3;
      let earlyEnergy = 0;
      let lateEnergy = 0;
      let slapBackCount = 0;
      let maxSlapDelayMs = 0;
      for (const ray of rays) {
        const segHit = pointToSegment(listener.pos, ray.a, ray.b);
        if (segHit.dist <= listener.radiusM) {
          const hitDistM = ray.startDistM + dist(ray.a, segHit.closest);
          const arrivalMs = hitDistM / SPEED_OF_SOUND * 1e3;
          const delayMs = Math.max(0, arrivalMs - directTimeMs);
          const distAtten = 1 / (1 + hitDistM * 0.045);
          const effectiveEnergy = ray.energy * distAtten;
          const isDirect = ray.bounce === 0 && delayMs < 6;
          const isSlapBack = !isDirect && !ray.diffused && delayMs > SLAP_BACK_DELAY_MS && effectiveEnergy >= SLAP_BACK_ENERGY_THRESHOLD;
          if (isSlapBack) {
            slapBackCount++;
            maxSlapDelayMs = Math.max(maxSlapDelayMs, delayMs);
            ray.slapBackFlag = true;
            ray.arrivalDelayMs = Math.round(delayMs);
          }
          if (delayMs <= SLAP_BACK_DELAY_MS) {
            earlyEnergy += effectiveEnergy;
          } else {
            lateEnergy += effectiveEnergy * (isSlapBack ? 1.5 : 0.85);
          }
          impulses.push({
            delayMs,
            energy: Math.min(1, effectiveEnergy * 1.45),
            isDirect,
            isSlapBack,
            diffused: ray.diffused,
            zoneId: listener.id
          });
        }
      }
      const tailLate = Math.max(0.05, (rt60 - 0.45) * 0.32) + rumbleNoisePenalty;
      const totalEnergy = earlyEnergy + lateEnergy;
      const db = totalEnergy > 0.01 ? Math.min(92, Math.max(46, 62 + 12.5 * Math.log10(totalEnergy * 3.8 + 0.1))) : 48;
      const c50Db = 10 * Math.log10((earlyEnergy + 0.08) / (lateEnergy + tailLate + 0.08));
      const clarityPct = Math.round(
        Math.max(18, Math.min(99, 54 + c50Db * 4.6 - slapBackCount * 5.5))
      );
      const isDeadSpot = db < listener.minDb || earlyEnergy < 0.22;
      const status = slapBackCount > 0 ? "slapback" : isDeadSpot ? "dead" : "optimal";
      zones.push({
        zoneId: listener.id,
        name: listener.name,
        directDistM,
        directTimeMs,
        db: Math.round(db),
        earlyEnergy,
        lateEnergy,
        c50Db: Number(c50Db.toFixed(1)),
        clarityPct,
        slapBackCount,
        maxSlapDelayMs: Math.round(maxSlapDelayMs),
        isDeadSpot,
        status
      });
    }
    const avgClarityPct = Math.round(
      zones.reduce((acc, z) => acc + z.clarityPct, 0) / Math.max(1, zones.length)
    );
    const avgC50Db = Number(
      (zones.reduce((acc, z) => acc + z.c50Db, 0) / Math.max(1, zones.length)).toFixed(1)
    );
    const avgDb = Math.round(
      zones.reduce((acc, z) => acc + z.db, 0) / Math.max(1, zones.length)
    );
    const slapBackZones = zones.filter((z) => z.slapBackCount > 0).length;
    const deadSpotZones = zones.filter((z) => z.isDeadSpot).length;
    const t = venue.targets;
    const rt60Ok = rt60 >= t.rt60Min && rt60 <= t.rt60Max;
    const clarityOk = avgClarityPct >= t.clarityMin;
    const zonesOk = slapBackZones <= t.maxSlapBack && deadSpotZones <= t.maxDeadSpots;
    const rumbleOk = rumbleDb <= t.maxRumbleDb;
    const allTargetsMet = rt60Ok && clarityOk && zonesOk && rumbleOk;
    const rt60Mid = (t.rt60Min + t.rt60Max) * 0.5;
    const rt60Span = Math.max(0.2, (t.rt60Max - t.rt60Min) * 0.5);
    const rt60Score = Math.max(0, 1 - Math.abs(rt60 - rt60Mid) / (rt60Span * 2.4)) * 28;
    const clarityScore = Math.min(1, avgClarityPct / Math.max(60, t.clarityMin + 10)) * 32;
    const zoneScore = Math.max(0, 1 - (slapBackZones * 0.45 + deadSpotZones * 0.45)) * 25;
    const rumbleScore = rumbleDb <= t.maxRumbleDb ? 15 : Math.max(0, 15 - (rumbleDb - t.maxRumbleDb) * 0.9);
    const overallScore = Math.round(
      Math.min(100, rt60Score + clarityScore + zoneScore + rumbleScore)
    );
    let starsEarned = 0;
    if (allTargetsMet) {
      starsEarned = 1;
      if (overallScore >= 82 || avgClarityPct >= t.clarityMin + 5) starsEarned = 2;
      if (overallScore >= 88 && panels.length <= venue.parPanels + 1 || overallScore >= 92 && panels.length <= venue.budgetPanels) {
        starsEarned = 3;
      }
    }
    const heatMap = computeHeatMapGrid(venue, rays);
    return {
      rays,
      zones,
      impulses,
      rt60: Number(rt60.toFixed(2)),
      avgClarityPct,
      avgC50Db,
      avgDb,
      rumbleDb,
      slapBackZones,
      deadSpotZones,
      rt60Ok,
      clarityOk,
      zonesOk,
      rumbleOk,
      allTargetsMet,
      overallScore,
      starsEarned,
      heatMap
    };
  }
  function computeHeatMapGrid(venue, rays) {
    const cols = 42;
    const rows = 22;
    const total = cols * rows;
    const db = new Float32Array(total);
    const lateRatio = new Float32Array(total);
    const inside = new Uint8Array(total);
    const cellW = venue.widthM / cols;
    const cellH = venue.heightM / rows;
    const sampleRadius = Math.max(cellW, cellH) * 1.45;
    for (let r = 0; r < rows; r++) {
      const py = (r + 0.5) * cellH;
      for (let c = 0; c < cols; c++) {
        const px = (c + 0.5) * cellW;
        const idx = r * cols + c;
        const p = { x: px, y: py };
        const inPoly = pointInPolygon(p, venue.polygon);
        if (!inPoly) {
          inside[idx] = 0;
          continue;
        }
        if (venue.balconySlab && pointInPolygon(p, venue.balconySlab)) {
          inside[idx] = 0;
          continue;
        }
        inside[idx] = 1;
        const directDist = dist(venue.stageSource, p);
        const directMs = directDist / SPEED_OF_SOUND * 1e3;
        let earlyE = 0;
        let lateE = 0;
        let slapBoost = 0;
        for (let i = 0; i < rays.length; i++) {
          const ray = rays[i];
          const minX = Math.min(ray.a.x, ray.b.x) - sampleRadius;
          const maxX = Math.max(ray.a.x, ray.b.x) + sampleRadius;
          if (px < minX || px > maxX) continue;
          const minY = Math.min(ray.a.y, ray.b.y) - sampleRadius;
          const maxY = Math.max(ray.a.y, ray.b.y) + sampleRadius;
          if (py < minY || py > maxY) continue;
          const seg = pointToSegment(p, ray.a, ray.b);
          if (seg.dist <= sampleRadius) {
            const w = 1 - seg.dist / sampleRadius;
            const hitDist = ray.startDistM + dist(ray.a, seg.closest);
            const delayMs = Math.max(0, hitDist / SPEED_OF_SOUND * 1e3 - directMs);
            const e = ray.energy * w * (1 / (1 + hitDist * 0.045));
            if (delayMs <= SLAP_BACK_DELAY_MS) {
              earlyE += e;
            } else {
              lateE += e;
              if (!ray.diffused && ray.energy > 0.35) {
                slapBoost += e * 1.3;
              }
            }
          }
        }
        const tot = earlyE + lateE;
        db[idx] = tot > 0.01 ? Math.min(90, Math.max(48, 60 + 13 * Math.log10(tot * 3.2 + 0.1))) : 50;
        lateRatio[idx] = tot > 0.02 ? Math.min(1, (lateE + slapBoost) / (tot + 0.15)) : 0;
      }
    }
    return { cols, rows, widthM: venue.widthM, heightM: venue.heightM, db, lateRatio, inside };
  }

  // src/rendering/blueprintRenderer.ts
  var BlueprintRenderer = class {
    heatCanvas;
    heatCtx;
    lastHeatRef = null;
    constructor() {
      this.heatCanvas = document.createElement("canvas");
      this.heatCanvas.width = 42;
      this.heatCanvas.height = 22;
      const ctx = this.heatCanvas.getContext("2d");
      if (!ctx) throw new Error("Failed to create offscreen heatmap context");
      this.heatCtx = ctx;
    }
    computeTransform(canvasW, canvasH, venue, isTitleMode) {
      const hasLeftRoom = venue.rumbleSources.some((r) => r.roomRect.x < 0);
      const hasRightRoom = venue.rumbleSources.some((r) => r.roomRect.x >= venue.widthM);
      const extraLeftM = hasLeftRoom ? 4 : 1;
      const extraRightM = hasRightRoom ? 3.8 : 1.2;
      const totalW = venue.widthM + extraLeftM + extraRightM;
      const totalH = venue.heightM + 1.4;
      const topPad = isTitleMode ? 48 : canvasH < 460 ? 68 : 116;
      const bottomPad = isTitleMode ? 48 : canvasH < 460 ? 74 : 100;
      const sidePad = canvasW < 700 ? 16 : 36;
      const availW = Math.max(200, canvasW - sidePad * 2);
      const availH = Math.max(160, canvasH - topPad - bottomPad);
      const scale = Math.min(availW / totalW, availH / totalH);
      const drawnW = totalW * scale;
      const drawnH = totalH * scale;
      const offsetX = (canvasW - drawnW) * 0.5 + extraLeftM * scale;
      const offsetY = topPad + (availH - drawnH) * 0.5 + 0.6 * scale;
      return { scale, offsetX, offsetY, width: canvasW, height: canvasH };
    }
    worldToScreen(p, tf) {
      return {
        x: tf.offsetX + p.x * tf.scale,
        y: tf.offsetY + p.y * tf.scale
      };
    }
    screenToWorld(sx, sy, tf) {
      return {
        x: (sx - tf.offsetX) / tf.scale,
        y: (sy - tf.offsetY) / tf.scale
      };
    }
    updateHeatTexture(analysis) {
      const hm = analysis.heatMap;
      if (this.lastHeatRef === hm.db) return;
      this.lastHeatRef = hm.db;
      if (this.heatCanvas.width !== hm.cols || this.heatCanvas.height !== hm.rows) {
        this.heatCanvas.width = hm.cols;
        this.heatCanvas.height = hm.rows;
      }
      const img = this.heatCtx.createImageData(hm.cols, hm.rows);
      const data = img.data;
      for (let i = 0; i < hm.cols * hm.rows; i++) {
        const o = i * 4;
        if (!hm.inside[i]) {
          data[o + 3] = 0;
          continue;
        }
        const dbVal = hm.db[i];
        const late = hm.lateRatio[i];
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 150;
        if (late > 0.42 && dbVal > 64) {
          const t = Math.min(1, (late - 0.42) / 0.42);
          r = Math.round(235 + 20 * t);
          g = Math.round(72 - 22 * t);
          b = Math.round(130 + 100 * t);
          a = Math.round(125 + 65 * t);
        } else if (dbVal < 63.5) {
          const t = Math.max(0, Math.min(1, (dbVal - 50) / 13.5));
          r = Math.round(18 + 24 * t);
          g = Math.round(48 + 75 * t);
          b = Math.round(150 + 85 * t);
          a = Math.round(155 - 30 * t);
        } else if (dbVal <= 79) {
          const t = (dbVal - 63.5) / 15.5;
          r = Math.round(32 + 195 * t);
          g = Math.round(205 - 20 * t);
          b = Math.round(165 - 125 * t);
          a = 128;
        } else {
          const t = Math.min(1, (dbVal - 79) / 10);
          r = Math.round(240 + 15 * t);
          g = Math.round(175 - 85 * t);
          b = Math.round(52 + 40 * t);
          a = 140;
        }
        data[o] = r;
        data[o + 1] = g;
        data[o + 2] = b;
        data[o + 3] = a;
      }
      this.heatCtx.putImageData(img, 0, 0);
    }
    render(ctx, tf, opts) {
      const { venue, panels, analysis, pulse, timeSec, heatMapVisible, selectedPanelId, hoverGhost, isTitleMode } = opts;
      ctx.fillStyle = "#0D131F";
      ctx.fillRect(0, 0, tf.width, tf.height);
      const bgGrad = ctx.createRadialGradient(
        tf.width * 0.45,
        tf.height * 0.5,
        40,
        tf.width * 0.5,
        tf.height * 0.5,
        Math.max(tf.width, tf.height) * 0.72
      );
      bgGrad.addColorStop(0, "rgba(24, 46, 78, 0.34)");
      bgGrad.addColorStop(1, "rgba(6, 10, 18, 0.45)");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, tf.width, tf.height);
      this.drawBlueprintGrid(ctx, tf, venue);
      this.drawRumbleRooms(ctx, tf, venue, analysis, timeSec);
      ctx.save();
      this.traceVenuePolygon(ctx, tf, venue.polygon);
      ctx.fillStyle = "rgba(15, 25, 42, 0.88)";
      ctx.fill();
      ctx.clip();
      if (heatMapVisible) {
        this.updateHeatTexture(analysis);
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.globalAlpha = 0.62;
        ctx.drawImage(
          this.heatCanvas,
          tf.offsetX,
          tf.offsetY,
          venue.widthM * tf.scale,
          venue.heightM * tf.scale
        );
        ctx.restore();
      }
      this.drawInteriorGrid(ctx, tf, venue);
      this.drawArchitectureInterior(ctx, tf, venue);
      this.drawAcousticRaysAndPulse(ctx, tf, venue, analysis, pulse, timeSec);
      ctx.restore();
      if (venue.balconySlab) {
        this.drawBalconySlab(ctx, tf, venue.balconySlab);
      }
      this.drawVenueWalls(ctx, tf, venue, analysis, timeSec);
      this.drawStageSource(ctx, tf, venue, pulse, timeSec);
      for (const p of panels) {
        this.drawPanel(ctx, tf, venue, p, p.id === selectedPanelId, false);
      }
      if (hoverGhost && !isTitleMode) {
        const ghostPanel = {
          id: "__ghost__",
          type: hoverGhost.type,
          x: hoverGhost.x,
          y: hoverGhost.y,
          angleRad: hoverGhost.angleRad,
          lengthM: PANEL_SPECS[hoverGhost.type].lengthM
        };
        ctx.save();
        ctx.globalAlpha = hoverGhost.valid ? 0.68 : 0.28;
        this.drawPanel(ctx, tf, venue, ghostPanel, false, true);
        ctx.restore();
      }
      this.drawListeners(ctx, tf, venue, analysis, pulse, timeSec);
      if (!isTitleMode) {
        this.drawImpulseOscilloscope(ctx, tf, analysis);
        if (heatMapVisible) {
          this.drawHeatMapLegend(ctx, tf);
        }
      }
    }
    traceVenuePolygon(ctx, tf, poly) {
      ctx.beginPath();
      poly.forEach((pt, idx) => {
        const s = this.worldToScreen(pt, tf);
        if (idx === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.closePath();
    }
    drawBlueprintGrid(ctx, tf, venue) {
      const step1m = tf.scale;
      const startX = tf.offsetX % step1m;
      const startY = tf.offsetY % step1m;
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.055)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = startX; x < tf.width; x += step1m) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, tf.height);
      }
      for (let y = startY; y < tf.height; y += step1m) {
        ctx.moveTo(0, y);
        ctx.lineTo(tf.width, y);
      }
      ctx.stroke();
      const step5m = tf.scale * 5;
      const startX5 = tf.offsetX % step5m;
      const startY5 = tf.offsetY % step5m;
      ctx.strokeStyle = "rgba(56, 189, 248, 0.12)";
      ctx.beginPath();
      for (let x = startX5; x < tf.width; x += step5m) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, tf.height);
      }
      for (let y = startY5; y < tf.height; y += step5m) {
        ctx.moveTo(0, y);
        ctx.lineTo(tf.width, y);
      }
      ctx.stroke();
      const dimY = tf.offsetY + 0.45 * tf.scale;
      const leftX = tf.offsetX;
      const rightX = tf.offsetX + venue.widthM * tf.scale;
      ctx.strokeStyle = "rgba(125, 211, 252, 0.38)";
      ctx.fillStyle = "rgba(148, 197, 242, 0.72)";
      ctx.font = "600 10px SpaceMono, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.beginPath();
      ctx.moveTo(leftX, dimY);
      ctx.lineTo(rightX, dimY);
      for (let m = 0; m <= venue.widthM; m += 4) {
        const tx = tf.offsetX + m * tf.scale;
        ctx.moveTo(tx, dimY - 4);
        ctx.lineTo(tx, dimY + 4);
        ctx.fillText(`${m}m`, tx, dimY - 6);
      }
      ctx.stroke();
      ctx.restore();
    }
    drawInteriorGrid(ctx, tf, venue) {
      ctx.save();
      ctx.strokeStyle = "rgba(125, 211, 252, 0.06)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let m = 2; m < venue.widthM; m += 2) {
        const x = tf.offsetX + m * tf.scale;
        ctx.moveTo(x, tf.offsetY);
        ctx.lineTo(x, tf.offsetY + venue.heightM * tf.scale);
      }
      for (let m = 2; m < venue.heightM; m += 2) {
        const y = tf.offsetY + m * tf.scale;
        ctx.moveTo(tf.offsetX, y);
        ctx.lineTo(tf.offsetX + venue.widthM * tf.scale, y);
      }
      ctx.stroke();
      ctx.restore();
    }
    drawRumbleRooms(ctx, tf, venue, analysis, timeSec) {
      const intensity = Math.max(0, Math.min(1, (analysis.rumbleDb - 28) / 26));
      for (const src of venue.rumbleSources) {
        const rx = tf.offsetX + src.roomRect.x * tf.scale;
        const ry = tf.offsetY + src.roomRect.y * tf.scale;
        const rw = src.roomRect.w * tf.scale;
        const rh = src.roomRect.h * tf.scale;
        ctx.save();
        ctx.fillStyle = intensity > 0.25 ? `rgba(190, 24, 65, ${0.12 + intensity * 0.14})` : "rgba(20, 32, 52, 0.55)";
        ctx.strokeStyle = intensity > 0.25 ? `rgba(251, 113, 133, ${0.35 + intensity * 0.45})` : "rgba(125, 211, 252, 0.28)";
        ctx.lineWidth = 1.5;
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();
        ctx.strokeStyle = intensity > 0.25 ? "rgba(251, 113, 133, 0.14)" : "rgba(125, 211, 252, 0.08)";
        ctx.lineWidth = 1;
        for (let d = -rh; d < rw + rh; d += 12) {
          ctx.moveTo(rx + d, ry);
          ctx.lineTo(rx + d - rh, ry + rh);
        }
        ctx.stroke();
        ctx.fillStyle = intensity > 0.25 ? "#FDA4AF" : "#8CA5C4";
        ctx.font = "700 10px SpaceMono, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(src.label, rx + rw * 0.5, ry + rh * 0.44);
        ctx.font = "600 9px SpaceMono, monospace";
        ctx.fillText(
          intensity > 0.25 ? "LOW-Hz BLEED" : "ISOLATED",
          rx + rw * 0.5,
          ry + rh * 0.55
        );
        ctx.restore();
        if (intensity > 0.12) {
          const origin = this.worldToScreen(src.pos, tf);
          const dirAngle = Math.atan2(src.normal.y, src.normal.x);
          ctx.save();
          for (let k = 0; k < 3; k++) {
            const phase = (timeSec * 0.85 + k * 0.33) % 1;
            const radiusPx = (0.6 + phase * 4.2) * tf.scale;
            const alpha = (1 - phase) * (0.25 + intensity * 0.55);
            ctx.strokeStyle = `rgba(251, 113, 133, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(origin.x, origin.y, radiusPx, dirAngle - 0.72, dirAngle + 0.72);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    }
    drawArchitectureInterior(ctx, tf, venue) {
      const stageWall = venue.walls.find((w) => w.material === "stage" && Math.abs(w.a.y - w.b.y) < 0.05);
      if (stageWall) {
        const a = this.worldToScreen(stageWall.a, tf);
        const b = this.worldToScreen(stageWall.b, tf);
        const x0 = Math.min(a.x, b.x);
        const w = Math.abs(b.x - a.x);
        ctx.save();
        ctx.fillStyle = "rgba(56, 189, 248, 0.10)";
        ctx.fillRect(x0, a.y, w, tf.scale * 1.4);
        ctx.fillStyle = "rgba(125, 211, 252, 0.65)";
        ctx.font = "700 10px SpaceMono, monospace";
        ctx.textAlign = "center";
        ctx.fillText("STAGE", x0 + w * 0.5, a.y - 6);
        ctx.restore();
      }
      ctx.save();
      ctx.strokeStyle = "rgba(148, 197, 242, 0.36)";
      ctx.fillStyle = "rgba(56, 189, 248, 0.12)";
      ctx.lineWidth = 1.4;
      for (const tier of venue.seatingTiers) {
        const count = Math.max(3, Math.floor(Math.hypot(tier.x2 - tier.x1, tier.y2 - tier.y1) / 1.15));
        for (let i = 0; i < count; i++) {
          const t = (i + 0.5) / count;
          const wx = tier.x1 + (tier.x2 - tier.x1) * t;
          const wy = tier.y1 + (tier.y2 - tier.y1) * t;
          const s = this.worldToScreen({ x: wx, y: wy }, tf);
          const seatW = Math.max(5, tf.scale * 0.42);
          const seatH = Math.max(7, tf.scale * 0.58);
          ctx.beginPath();
          ctx.moveTo(s.x - seatW * 0.5, s.y);
          ctx.lineTo(s.x - seatW * 0.5, s.y - seatH * 0.45);
          ctx.lineTo(s.x + seatW * 0.45, s.y - seatH * 0.45);
          ctx.lineTo(s.x + seatW * 0.45, s.y - seatH);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    drawBalconySlab(ctx, tf, slab) {
      ctx.save();
      this.traceVenuePolygon(ctx, tf, slab);
      ctx.fillStyle = "#182438";
      ctx.fill();
      ctx.strokeStyle = "#60A5FA";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    drawVenueWalls(ctx, tf, venue, analysis, timeSec) {
      const rumbleHigh = analysis.rumbleDb > venue.targets.maxRumbleDb;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const w of venue.walls) {
        const a = this.worldToScreen(w.a, tf);
        const b = this.worldToScreen(w.b, tf);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        if (w.material === "bleed" && rumbleHigh) {
          const pulseGlow = 0.65 + 0.35 * Math.sin(timeSec * 6.5);
          ctx.strokeStyle = `rgba(251, 113, 133, ${pulseGlow.toFixed(2)})`;
          ctx.lineWidth = 4;
        } else if (w.material === "seating") {
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 3;
        } else if (w.material === "stage") {
          ctx.strokeStyle = "#38BDF8";
          ctx.lineWidth = 3;
        } else {
          ctx.strokeStyle = "#7DD3FC";
          ctx.lineWidth = 3;
        }
        ctx.stroke();
        if (w.mountable) {
          ctx.strokeStyle = "rgba(125, 211, 252, 0.22)";
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 6]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }
    drawAcousticRaysAndPulse(ctx, tf, venue, analysis, pulse, timeSec) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const ray of analysis.rays) {
        const a = this.worldToScreen(ray.a, tf);
        const b = this.worldToScreen(ray.b, tf);
        let stroke;
        let width = 1.1;
        if (ray.slapBackFlag) {
          const blink = 0.45 + 0.35 * Math.sin(timeSec * 5.2);
          stroke = `rgba(251, 113, 133, ${blink.toFixed(2)})`;
          width = 1.9;
        } else if (ray.bounce === 0) {
          stroke = `rgba(56, 189, 248, ${(0.12 + ray.energy * 0.14).toFixed(2)})`;
        } else if (ray.diffused) {
          stroke = `rgba(251, 191, 36, ${(0.14 + ray.energy * 0.28).toFixed(2)})`;
          width = 1.25;
        } else {
          stroke = `rgba(52, 211, 153, ${(0.1 + ray.energy * 0.22).toFixed(2)})`;
        }
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      if (pulse.active) {
        const src = this.worldToScreen(venue.stageSource, tf);
        const minRad = venue.emitAngleMinDeg * Math.PI / 180;
        const maxRad = venue.emitAngleMaxDeg * Math.PI / 180;
        for (let ring = 0; ring < 3; ring++) {
          const ringDist = pulse.waveDistM - ring * 1.4;
          if (ringDist <= 0.1 || ringDist > venue.widthM * 1.15) continue;
          const fade = Math.max(0, 1 - ringDist / (venue.widthM * 1.15));
          ctx.strokeStyle = `rgba(56, 189, 248, ${(fade * (0.62 - ring * 0.16)).toFixed(3)})`;
          ctx.lineWidth = 2.6 - ring * 0.6;
          ctx.beginPath();
          ctx.arc(src.x, src.y, ringDist * tf.scale, minRad, maxRad);
          ctx.stroke();
        }
        const tailM = 3.2;
        for (const ray of analysis.rays) {
          if (pulse.waveDistM < ray.startDistM) continue;
          if (pulse.waveDistM - tailM > ray.endDistM) continue;
          const segLen = Math.max(1e-3, ray.endDistM - ray.startDistM);
          const tHead = Math.min(1, (pulse.waveDistM - ray.startDistM) / segLen);
          const tTail = Math.max(0, (pulse.waveDistM - tailM - ray.startDistM) / segLen);
          const hx = ray.a.x + (ray.b.x - ray.a.x) * tHead;
          const hy = ray.a.y + (ray.b.y - ray.a.y) * tHead;
          const tx = ray.a.x + (ray.b.x - ray.a.x) * tTail;
          const ty = ray.a.y + (ray.b.y - ray.a.y) * tTail;
          const sh = this.worldToScreen({ x: hx, y: hy }, tf);
          const st = this.worldToScreen({ x: tx, y: ty }, tf);
          const alpha = Math.min(1, ray.energy * 1.15);
          let colorCore;
          if (ray.slapBackFlag) {
            colorCore = `rgba(255, 92, 148, ${alpha.toFixed(2)})`;
          } else if (ray.diffused) {
            colorCore = `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
          } else if (ray.bounce === 0) {
            colorCore = `rgba(125, 211, 252, ${alpha.toFixed(2)})`;
          } else {
            colorCore = `rgba(52, 211, 153, ${alpha.toFixed(2)})`;
          }
          const grad = ctx.createLinearGradient(st.x, st.y, sh.x, sh.y);
          grad.addColorStop(0, "rgba(56, 189, 248, 0)");
          grad.addColorStop(1, colorCore);
          ctx.strokeStyle = grad;
          ctx.lineWidth = ray.slapBackFlag ? 3.2 : 2.3;
          ctx.beginPath();
          ctx.moveTo(st.x, st.y);
          ctx.lineTo(sh.x, sh.y);
          ctx.stroke();
          if (Math.abs(pulse.waveDistM - ray.endDistM) < 0.7 && ray.energy > 0.16) {
            const hitS = this.worldToScreen(ray.b, tf);
            ctx.fillStyle = colorCore;
            ctx.beginPath();
            ctx.arc(hitS.x, hitS.y, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }
    drawStageSource(ctx, tf, venue, pulse, timeSec) {
      const s = this.worldToScreen(venue.stageSource, tf);
      const pulseScale = pulse.active && pulse.waveDistM < 4 ? 1 + (1 - pulse.waveDistM / 4) * 0.45 : 1 + Math.sin(timeSec * 3.2) * 0.06;
      ctx.save();
      const grad = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, 24 * pulseScale);
      grad.addColorStop(0, "rgba(56, 189, 248, 0.75)");
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 24 * pulseScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0D131F";
      ctx.strokeStyle = "#38BDF8";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#E0F2FE";
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#7DD3FC";
      ctx.font = "700 10px SpaceMono, monospace";
      ctx.textAlign = "center";
      ctx.fillText("SOURCE", s.x, s.y - 14);
      ctx.restore();
    }
    drawPanel(ctx, tf, venue, panel, selected, isGhost) {
      const spec = PANEL_SPECS[panel.type];
      const center = this.worldToScreen({ x: panel.x, y: panel.y }, tf);
      const lenPx = panel.lengthM * tf.scale;
      const thickPx = Math.max(8, spec.thicknessM * tf.scale);
      if (panel.type === "baffle") {
        const { a, b } = panelEndpoints(panel);
        const sa = this.worldToScreen(a, tf);
        const sb = this.worldToScreen(b, tf);
        const ceilY = tf.offsetY + venue.walls[0].a.y * tf.scale;
        ctx.save();
        ctx.strokeStyle = "rgba(167, 243, 208, 0.35)";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(sa.x, sa.y);
        ctx.lineTo(sa.x, Math.min(sa.y, ceilY));
        ctx.moveTo(sb.x, sb.y);
        ctx.lineTo(sb.x, Math.min(sb.y, ceilY));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(panel.angleRad);
      if (selected) {
        ctx.shadowColor = spec.color;
        ctx.shadowBlur = 16;
      }
      if (panel.type === "fabric") {
        ctx.fillStyle = "#0C3559";
        ctx.strokeStyle = spec.accentColor;
        ctx.lineWidth = selected ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.roundRect(-lenPx * 0.5, -thickPx * 0.5, lenPx, thickPx, 4);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = spec.color;
        ctx.lineWidth = 1.2;
        const ribs = Math.max(4, Math.floor(lenPx / 10));
        for (let i = 1; i < ribs; i++) {
          const rx = -lenPx * 0.5 + lenPx * i / ribs;
          ctx.beginPath();
          ctx.moveTo(rx, -thickPx * 0.42);
          ctx.lineTo(rx, thickPx * 0.42);
          ctx.stroke();
        }
      } else if (panel.type === "diffuser") {
        ctx.fillStyle = "#452A0E";
        ctx.strokeStyle = spec.accentColor;
        ctx.lineWidth = selected ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.roundRect(-lenPx * 0.5, -thickPx * 0.5, lenPx, thickPx, 3);
        ctx.fill();
        ctx.stroke();
        const wells = 7;
        const wellW = lenPx / wells;
        const depths = [0.45, 0.85, 0.35, 0.95, 0.5, 0.8, 0.4];
        ctx.fillStyle = spec.color;
        for (let i = 0; i < wells; i++) {
          const wx = -lenPx * 0.5 + i * wellW + 1.5;
          const h = thickPx * depths[i] * 0.72;
          ctx.fillRect(wx, -h * 0.5, wellW - 3, h);
        }
      } else if (panel.type === "baffle") {
        ctx.fillStyle = "#0E3B2E";
        ctx.strokeStyle = spec.accentColor;
        ctx.lineWidth = selected ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.moveTo(-lenPx * 0.5, 0);
        ctx.lineTo(-lenPx * 0.42, -thickPx * 0.5);
        ctx.lineTo(lenPx * 0.42, -thickPx * 0.5);
        ctx.lineTo(lenPx * 0.5, 0);
        ctx.lineTo(lenPx * 0.42, thickPx * 0.5);
        ctx.lineTo(-lenPx * 0.42, thickPx * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "#34D399";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-lenPx * 0.36, 0);
        ctx.lineTo(lenPx * 0.36, 0);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#4C1324";
        ctx.strokeStyle = spec.accentColor;
        ctx.lineWidth = selected ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.roundRect(-lenPx * 0.5, -thickPx * 0.5, lenPx, thickPx, 4);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = spec.color;
        ctx.lineWidth = 1.4;
        for (let x = -lenPx * 0.4; x <= lenPx * 0.4; x += 12) {
          ctx.beginPath();
          ctx.moveTo(x - 4, -thickPx * 0.36);
          ctx.lineTo(x + 4, thickPx * 0.36);
          ctx.stroke();
        }
      }
      if (selected && !isGhost) {
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#38BDF8";
        ctx.lineWidth = 1.3;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(-lenPx * 0.5 - 6, -thickPx * 0.5 - 6, lenPx + 12, thickPx + 12);
        ctx.setLineDash([]);
        if (spec.rotatable) {
          const handleX = lenPx * 0.5 + 22;
          ctx.strokeStyle = "#38BDF8";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(lenPx * 0.5 + 6, 0);
          ctx.lineTo(handleX - 8, 0);
          ctx.stroke();
          ctx.fillStyle = "#0D131F";
          ctx.strokeStyle = "#34D399";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(handleX, 0, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#34D399";
          ctx.beginPath();
          ctx.arc(handleX, 0, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      if (selected && !isGhost && spec.rotatable) {
        const deg = Math.round(panel.angleRad * 180 / Math.PI);
        ctx.save();
        ctx.fillStyle = "rgba(13, 21, 35, 0.9)";
        ctx.strokeStyle = "rgba(52, 211, 153, 0.65)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(center.x - 22, center.y - 34, 44, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#A7F3D0";
        ctx.font = "700 10px SpaceMono, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`${deg}\xB0`, center.x, center.y - 25);
        ctx.restore();
      }
    }
    drawListeners(ctx, tf, venue, analysis, pulse, timeSec) {
      for (let i = 0; i < venue.listeners.length; i++) {
        const l = venue.listeners[i];
        const z = analysis.zones[i];
        const s = this.worldToScreen(l.pos, tf);
        const isOptimal = z.status === "optimal";
        const isSlap = z.status === "slapback";
        const ringColor = isOptimal ? "#34D399" : isSlap ? "#FB7185" : "#60A5FA";
        const pulseHit = pulse.active && Math.abs(pulse.waveDistM - z.directDistM) < 2.2;
        ctx.save();
        ctx.strokeStyle = isOptimal ? "rgba(52, 211, 153, 0.25)" : isSlap ? "rgba(251, 113, 133, 0.35)" : "rgba(96, 165, 250, 0.35)";
        ctx.lineWidth = pulseHit ? 2.5 : 1.2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, l.radiusM * tf.scale * 0.65, 0, Math.PI * 2);
        ctx.stroke();
        if (!isOptimal) {
          const beat = 0.35 + 0.35 * Math.sin(timeSec * 4.5 + i);
          ctx.fillStyle = isSlap ? `rgba(251, 113, 133, ${(beat * 0.28).toFixed(2)})` : `rgba(96, 165, 250, ${(beat * 0.28).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 18, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#0D131F";
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = ringColor;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        const statusText = isSlap ? `+${z.maxSlapDelayMs}ms ECHO` : z.isDeadSpot ? "DEAD SPOT" : "CLEAR";
        const labelLine1 = `${l.name} \xB7 ${z.db} dB`;
        ctx.font = "700 10px SpaceMono, monospace";
        const w1 = ctx.measureText(labelLine1).width;
        const w2 = ctx.measureText(statusText).width;
        const boxW = Math.max(w1, w2) + 14;
        const boxH = 30;
        const bx = Math.max(10, Math.min(tf.width - boxW - 10, s.x - boxW * 0.5));
        const by = s.y - 46;
        ctx.fillStyle = "rgba(11, 18, 30, 0.90)";
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(bx, by, boxW, boxH, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#EBF4FF";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(labelLine1, bx + boxW * 0.5, by + 4);
        ctx.fillStyle = ringColor;
        ctx.font = "700 9px SpaceMono, monospace";
        ctx.fillText(statusText, bx + boxW * 0.5, by + 17);
        ctx.restore();
      }
    }
    drawImpulseOscilloscope(ctx, tf, analysis) {
      if (tf.width < 520 || tf.height < 340) return;
      const w = tf.width < 880 ? 172 : 210;
      const h = tf.height < 460 ? 64 : 80;
      const x = tf.width - w - 16;
      const y = tf.height < 460 ? 58 : 78;
      ctx.save();
      ctx.fillStyle = "rgba(10, 17, 29, 0.88)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#8CA5C4";
      ctx.font = "700 9px SpaceMono, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("IMPULSE RESPONSE (ms)", x + 8, y + 6);
      const plotX = x + 8;
      const plotY = y + 20;
      const plotW = w - 16;
      const plotH = h - 36;
      const baseY = plotY + plotH;
      ctx.strokeStyle = "rgba(140, 165, 196, 0.3)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotX, baseY);
      ctx.lineTo(plotX + plotW, baseY);
      ctx.stroke();
      const maxMs = 140;
      const x50 = plotX + 50 / maxMs * plotW;
      ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x50, plotY);
      ctx.lineTo(x50, baseY);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const sp of analysis.impulses) {
        if (sp.delayMs > maxMs) continue;
        const sx = plotX + sp.delayMs / maxMs * plotW;
        const sh = Math.max(3, Math.min(plotH, sp.energy * plotH));
        ctx.strokeStyle = sp.isSlapBack ? "#FB7185" : sp.isDirect ? "#38BDF8" : sp.diffused ? "#FBBF24" : "#34D399";
        ctx.lineWidth = sp.isDirect || sp.isSlapBack ? 2 : 1.3;
        ctx.beginPath();
        ctx.moveTo(sx, baseY);
        ctx.lineTo(sx, baseY - sh);
        ctx.stroke();
      }
      ctx.fillStyle = "#8CA5C4";
      ctx.font = "600 8px SpaceMono, monospace";
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillText("0ms", plotX, baseY + 2);
      ctx.textAlign = "center";
      ctx.fillStyle = "#FBBF24";
      ctx.fillText("50ms", x50, baseY + 2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#8CA5C4";
      ctx.fillText("140ms", plotX + plotW, baseY + 2);
      ctx.restore();
    }
    drawHeatMapLegend(ctx, tf) {
      if (tf.height < 360) return;
      const w = 160;
      const h = 28;
      const x = 16;
      const y = tf.height < 460 ? 58 : 78;
      ctx.save();
      ctx.fillStyle = "rgba(10, 17, 29, 0.84)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 7);
      ctx.fill();
      ctx.stroke();
      const grad = ctx.createLinearGradient(x + 8, 0, x + w - 8, 0);
      grad.addColorStop(0, "#1D4ED8");
      grad.addColorStop(0.45, "#34D399");
      grad.addColorStop(0.75, "#FBBF24");
      grad.addColorStop(1, "#EC4899");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 8, y + 6, w - 16, 6, 3);
      ctx.fill();
      ctx.fillStyle = "#94A3B8";
      ctx.font = "700 8px SpaceMono, monospace";
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillText("DEAD", x + 8, y + 15);
      ctx.textAlign = "center";
      ctx.fillStyle = "#34D399";
      ctx.fillText("CLEAR", x + w * 0.5, y + 15);
      ctx.textAlign = "right";
      ctx.fillStyle = "#FB7185";
      ctx.fillText("ECHO", x + w - 8, y + 15);
      ctx.restore();
    }
  };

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
    bgm: "assets/audio/bgm_studio.mp3",
    pulse: "assets/audio/sfx_pulse.wav",
    place: "assets/audio/sfx_place.wav",
    rotate: "assets/audio/sfx_rotate.wav",
    remove: "assets/audio/sfx_remove.wav",
    click: "assets/audio/sfx_click.wav",
    clear: "assets/audio/sfx_clear.wav",
    echoWarn: "assets/audio/sfx_echo_warn.wav"
  };
  var SoundController = class {
    audio;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.62,
        muteStorageKey: "echo_architect_muted",
        defaultSfxMinGapMs: 45
      });
    }
    async preload() {
      if (this.loaded) return;
      this.loaded = true;
      await this.audio.load(TRACKS);
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
      }
    }
    playPulse() {
      this.audio.playSfx("pulse", { volume: 0.65, jitter: 0.04, minGapMs: 120 });
    }
    playPlace() {
      this.audio.playSfx("place", { volume: 0.72, jitter: 0.06, minGapMs: 40 });
    }
    playRotate() {
      this.audio.playSfx("rotate", { volume: 0.45, jitter: 0.05, minGapMs: 35 });
    }
    playRemove() {
      this.audio.playSfx("remove", { volume: 0.58, jitter: 0.05, minGapMs: 40 });
    }
    playClick() {
      this.audio.playSfx("click", { volume: 0.48, jitter: 0.03, minGapMs: 30 });
    }
    playClear() {
      this.audio.playSfx("clear", { volume: 0.75, minGapMs: 250 });
    }
    playEchoWarn() {
      this.audio.playSfx("echoWarn", { volume: 0.45, minGapMs: 450 });
    }
    toggleMute() {
      return this.audio.toggleMute();
    }
    isMuted() {
      return this.audio.isMuted();
    }
  };
  var sound = new SoundController();

  // src/main.ts
  var SAVE_KEY = "echo_architect_save_v1";
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    unlockedVenues: 1,
    venueStars: {},
    bestScores: {},
    lastVenueId: VENUES[0].id
  };
  var PULSE_VISUAL_SPEED_MPS = 18.5;
  var EchoArchitectApp = class {
    canvas;
    ctx;
    renderer = new BlueprintRenderer();
    tf;
    screen = "title";
    paused = false;
    timeSec = 0;
    lastRafMs = 0;
    titleAutoPulseTimer = 0;
    saveData = structuredClone(DEFAULT_SAVE);
    venueIndex = 0;
    venue = VENUES[0];
    panels = [];
    nextPanelId = 1;
    analysis;
    selectedTool = "fabric";
    selectedPanelId = null;
    heatMapVisible = true;
    pulse = {
      id: 0,
      elapsedSec: 0,
      waveDistM: 0,
      maxDistM: 54,
      active: false
    };
    // Pointer interaction state
    dragMode = "none";
    dragPanelId = null;
    hoverWorld = null;
    // DOM elements
    hudLayer = document.getElementById("hud-layer");
    titleOverlay = document.getElementById("title-overlay");
    venuesModal = document.getElementById("venues-modal");
    helpModal = document.getElementById("help-modal");
    victoryModal = document.getElementById("victory-modal");
    selectionBar = document.getElementById("selection-bar");
    toolPalette = document.getElementById("tool-palette");
    constructor() {
      const canvas = document.getElementById("blueprint-canvas");
      if (!canvas) throw new Error("Missing #blueprint-canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Missing 2D canvas context");
      this.canvas = canvas;
      this.ctx = ctx;
      this.tf = this.renderer.computeTransform(window.innerWidth, window.innerHeight, this.venue, true);
      this.analysis = analyzeAcoustics(this.venue, this.panels);
      this.buildToolPalette();
      this.bindUIEvents();
      this.bindCanvasEvents();
      this.bindKeyboardEvents();
      this.handleResize();
      window.addEventListener("resize", () => this.handleResize());
      this.exposeWindowGame();
      void this.initAsync();
      this.firePulse(true);
      this.lastRafMs = performance.now();
      requestAnimationFrame((ts) => this.loop(ts));
    }
    async initAsync() {
      await sound.preload();
      const raw = await loadState(SAVE_KEY, DEFAULT_SAVE);
      if (raw && typeof raw === "object") {
        this.saveData = {
          ...structuredClone(DEFAULT_SAVE),
          ...raw,
          unlockedVenues: Number.isFinite(raw.unlockedVenues) ? Math.max(1, Math.min(VENUES.length, Number(raw.unlockedVenues))) : 1,
          venueStars: raw.venueStars && typeof raw.venueStars === "object" ? { ...raw.venueStars } : {},
          bestScores: raw.bestScores && typeof raw.bestScores === "object" ? { ...raw.bestScores } : {}
        };
      }
      registerAutoSave(() => ({ [SAVE_KEY]: this.saveData }), { intervalMs: 12e3, key: SAVE_KEY });
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      this.updateMuteButton();
      this.updateHUD();
    }
    handleResize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = Math.max(1, Math.floor(w * dpr));
      this.canvas.height = Math.max(1, Math.floor(h * dpr));
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.tf = this.renderer.computeTransform(w, h, this.venue, this.screen === "title");
    }
    buildToolPalette() {
      this.toolPalette.innerHTML = "";
      for (let i = 0; i < PANEL_ORDER.length; i++) {
        const type = PANEL_ORDER[i];
        const spec = PANEL_SPECS[type];
        const btn = document.createElement("button");
        btn.className = `tool-card${type === this.selectedTool ? " selected" : ""}`;
        btn.dataset.tool = type;
        btn.title = `${spec.name} (${i + 1}): ${spec.summary}`;
        btn.innerHTML = `
        <span class="tool-swatch" style="background:${spec.color}28; border-color:${spec.color}; color:${spec.accentColor};">${i + 1}</span>
        <span class="tool-info">
          <span class="tool-name">${spec.shortName}</span>
          <span class="tool-meta">${spec.badge}</span>
        </span>
      `;
        btn.addEventListener("click", () => {
          sound.unlockAndStartBgm();
          sound.playClick();
          this.selectTool(type);
        });
        this.toolPalette.appendChild(btn);
      }
    }
    selectTool(type) {
      this.selectedTool = type;
      this.selectedPanelId = null;
      this.toolPalette.querySelectorAll(".tool-card").forEach((el) => {
        el.classList.toggle("selected", el.dataset.tool === type);
      });
      this.updateSelectionBar();
    }
    bindUIEvents() {
      document.getElementById("btn-start").addEventListener("click", () => {
        sound.unlockAndStartBgm();
        sound.playClick();
        this.startPlaying(this.venueIndex);
      });
      document.getElementById("btn-title-venues").addEventListener("click", () => {
        sound.unlockAndStartBgm();
        sound.playClick();
        this.openVenuesModal();
      });
      document.getElementById("btn-heatmap").addEventListener("click", () => {
        sound.unlockAndStartBgm();
        sound.playClick();
        this.heatMapVisible = !this.heatMapVisible;
        document.getElementById("btn-heatmap").classList.toggle("active", this.heatMapVisible);
        this.syncWindowState();
      });
      document.getElementById("btn-venues").addEventListener("click", () => {
        sound.unlockAndStartBgm();
        sound.playClick();
        this.openVenuesModal();
      });
      document.getElementById("btn-close-venues").addEventListener("click", () => {
        sound.playClick();
        this.venuesModal.classList.add("hidden");
      });
      document.getElementById("btn-help").addEventListener("click", () => {
        sound.unlockAndStartBgm();
        sound.playClick();
        this.helpModal.classList.remove("hidden");
      });
      const closeHelp = () => {
        sound.playClick();
        this.helpModal.classList.add("hidden");
      };
      document.getElementById("btn-close-help").addEventListener("click", closeHelp);
      document.getElementById("btn-help-ok").addEventListener("click", closeHelp);
      document.getElementById("btn-mute").addEventListener("click", () => {
        sound.unlockAndStartBgm();
        sound.toggleMute();
        this.updateMuteButton();
      });
      document.getElementById("btn-clear").addEventListener("click", () => {
        sound.unlockAndStartBgm();
        sound.playRemove();
        this.clearPanels();
      });
      document.getElementById("btn-fire-pulse").addEventListener("click", () => {
        sound.unlockAndStartBgm();
        this.firePulse(false);
      });
      document.getElementById("btn-certify").addEventListener("click", () => {
        sound.unlockAndStartBgm();
        this.certifyVenue();
      });
      document.getElementById("sel-rot-ccw").addEventListener("click", () => {
        this.rotateSelectedPanel(-10);
      });
      document.getElementById("sel-rot-cw").addEventListener("click", () => {
        this.rotateSelectedPanel(10);
      });
      document.getElementById("sel-delete").addEventListener("click", () => {
        this.deleteSelectedPanel();
      });
      document.getElementById("btn-vic-replay").addEventListener("click", () => {
        sound.playClick();
        this.victoryModal.classList.add("hidden");
        this.screen = "playing";
        this.syncWindowState();
      });
      document.getElementById("btn-vic-next").addEventListener("click", () => {
        sound.playClick();
        this.victoryModal.classList.add("hidden");
        const nextIdx = (this.venueIndex + 1) % VENUES.length;
        this.startPlaying(nextIdx);
      });
    }
    bindKeyboardEvents() {
      window.addEventListener("keydown", (e) => {
        if (this.screen === "title") {
          if (e.code === "Space" || e.code === "Enter") {
            e.preventDefault();
            sound.unlockAndStartBgm();
            this.startPlaying(this.venueIndex);
          }
          return;
        }
        if (e.code === "Space") {
          e.preventDefault();
          sound.unlockAndStartBgm();
          this.firePulse(false);
        } else if (e.key === "h" || e.key === "H") {
          this.heatMapVisible = !this.heatMapVisible;
          document.getElementById("btn-heatmap").classList.toggle("active", this.heatMapVisible);
          sound.playClick();
          this.syncWindowState();
        } else if (e.key === "1") {
          this.selectTool("fabric");
          sound.playClick();
        } else if (e.key === "2") {
          this.selectTool("diffuser");
          sound.playClick();
        } else if (e.key === "3") {
          this.selectTool("baffle");
          sound.playClick();
        } else if (e.key === "4") {
          this.selectTool("basstrap");
          sound.playClick();
        } else if (e.key === "q" || e.key === "Q") {
          this.rotateSelectedPanel(-8);
        } else if (e.key === "e" || e.key === "E") {
          this.rotateSelectedPanel(8);
        } else if (e.code === "Delete" || e.code === "Backspace") {
          if (this.selectedPanelId) {
            e.preventDefault();
            this.deleteSelectedPanel();
          }
        } else if (e.code === "Escape") {
          this.selectedPanelId = null;
          this.updateSelectionBar();
          this.helpModal.classList.add("hidden");
          this.venuesModal.classList.add("hidden");
        }
      });
    }
    bindCanvasEvents() {
      const getCanvasPos = (ev) => {
        const rect = this.canvas.getBoundingClientRect();
        const sx = ev.clientX - rect.left;
        const sy = ev.clientY - rect.top;
        return { sx, sy, world: this.renderer.screenToWorld(sx, sy, this.tf) };
      };
      this.canvas.addEventListener("pointerdown", (ev) => {
        if (this.screen !== "playing") return;
        sound.unlockAndStartBgm();
        const { sx, sy, world } = getCanvasPos(ev);
        if (this.selectedPanelId) {
          const sel = this.panels.find((p) => p.id === this.selectedPanelId);
          if (sel && PANEL_SPECS[sel.type].rotatable) {
            const center = this.renderer.worldToScreen(sel, this.tf);
            const handleDistPx = sel.lengthM * this.tf.scale * 0.5 + 22;
            const hx = center.x + Math.cos(sel.angleRad) * handleDistPx;
            const hy = center.y + Math.sin(sel.angleRad) * handleDistPx;
            if (Math.hypot(sx - hx, sy - hy) <= 20) {
              this.dragMode = "rotate-panel";
              this.dragPanelId = sel.id;
              this.canvas.setPointerCapture(ev.pointerId);
              return;
            }
          }
        }
        const hitPanel = this.findPanelAtWorld(world);
        if (hitPanel) {
          this.selectedPanelId = hitPanel.id;
          this.dragMode = "move-panel";
          this.dragPanelId = hitPanel.id;
          this.canvas.setPointerCapture(ev.pointerId);
          sound.playClick();
          this.updateSelectionBar();
          return;
        }
        const placed = this.placePanelAt(this.selectedTool, world.x, world.y);
        if (placed) {
          this.selectedPanelId = placed.id;
          this.dragMode = "move-panel";
          this.dragPanelId = placed.id;
          this.canvas.setPointerCapture(ev.pointerId);
          this.updateSelectionBar();
        } else {
          this.selectedPanelId = null;
          this.updateSelectionBar();
        }
      });
      this.canvas.addEventListener("pointermove", (ev) => {
        if (this.screen !== "playing") return;
        const { world } = getCanvasPos(ev);
        this.hoverWorld = world;
        if (this.dragMode === "rotate-panel" && this.dragPanelId) {
          const p = this.panels.find((item) => item.id === this.dragPanelId);
          if (p) {
            const ang = Math.atan2(world.y - p.y, world.x - p.x);
            const deg = Math.max(-75, Math.min(75, ang * 180 / Math.PI));
            p.angleRad = deg * Math.PI / 180;
            this.recomputeAcoustics();
          }
          return;
        }
        if (this.dragMode === "move-panel" && this.dragPanelId) {
          const p = this.panels.find((item) => item.id === this.dragPanelId);
          if (p) {
            this.movePanelTo(p, world);
            this.recomputeAcoustics();
          }
        }
      });
      const endDrag = (ev) => {
        if (this.dragMode !== "none") {
          if (this.canvas.hasPointerCapture(ev.pointerId)) {
            this.canvas.releasePointerCapture(ev.pointerId);
          }
          this.dragMode = "none";
          this.dragPanelId = null;
          this.firePulse(true);
        }
      };
      this.canvas.addEventListener("pointerup", endDrag);
      this.canvas.addEventListener("pointercancel", endDrag);
      this.canvas.addEventListener("pointerleave", () => {
        this.hoverWorld = null;
      });
      this.canvas.addEventListener(
        "wheel",
        (ev) => {
          if (this.screen !== "playing" || !this.selectedPanelId) return;
          const p = this.panels.find((item) => item.id === this.selectedPanelId);
          if (p && PANEL_SPECS[p.type].rotatable) {
            ev.preventDefault();
            this.rotateSelectedPanel(ev.deltaY > 0 ? 6 : -6);
          }
        },
        { passive: false }
      );
    }
    findPanelAtWorld(world) {
      let best = null;
      let bestDist = 0.95;
      for (const p of this.panels) {
        const { a, b } = panelEndpoints(p);
        const d = pointToSegment(world, a, b).dist;
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      return best;
    }
    movePanelTo(p, world) {
      const spec = PANEL_SPECS[p.type];
      if (spec.surfaceSnap) {
        const snapped = snapPanelToWall(this.venue, world, p.lengthM, 6);
        if (snapped) {
          p.x = snapped.x;
          p.y = snapped.y;
          p.angleRad = snapped.angleRad;
          p.wallId = snapped.wallId;
        }
      } else {
        const cx = Math.max(2.2, Math.min(this.venue.widthM - 2.2, world.x));
        const cy = Math.max(1.8, Math.min(this.venue.heightM - 3, world.y));
        if (pointInPolygon({ x: cx, y: cy }, this.venue.polygon)) {
          p.x = cx;
          p.y = cy;
        }
      }
    }
    placePanelAt(type, xM, yM, angleDeg) {
      if (this.panels.length >= this.venue.budgetPanels) return null;
      const spec = PANEL_SPECS[type];
      let x = xM;
      let y = yM;
      let angleRad = (angleDeg ?? (type === "baffle" ? 14 : 0)) * Math.PI / 180;
      let wallId;
      if (spec.surfaceSnap) {
        const snapped = snapPanelToWall(this.venue, { x: xM, y: yM }, spec.lengthM, 4.2);
        if (!snapped) return null;
        x = snapped.x;
        y = snapped.y;
        angleRad = snapped.angleRad;
        wallId = snapped.wallId;
      } else {
        x = Math.max(2.2, Math.min(this.venue.widthM - 2.2, xM));
        y = Math.max(1.8, Math.min(this.venue.heightM - 3, yM));
        if (!pointInPolygon({ x, y }, this.venue.polygon)) return null;
      }
      const panel = {
        id: `p_${this.nextPanelId++}`,
        type,
        x,
        y,
        angleRad,
        lengthM: spec.lengthM,
        wallId
      };
      this.panels.push(panel);
      sound.playPlace();
      this.recomputeAcoustics();
      return panel;
    }
    rotateSelectedPanel(deltaDeg) {
      if (!this.selectedPanelId) return;
      const p = this.panels.find((item) => item.id === this.selectedPanelId);
      if (!p || !PANEL_SPECS[p.type].rotatable) return;
      const curDeg = p.angleRad * 180 / Math.PI;
      const nextDeg = Math.max(-75, Math.min(75, curDeg + deltaDeg));
      p.angleRad = nextDeg * Math.PI / 180;
      sound.playRotate();
      this.recomputeAcoustics();
    }
    deleteSelectedPanel() {
      if (!this.selectedPanelId) return;
      this.panels = this.panels.filter((p) => p.id !== this.selectedPanelId);
      this.selectedPanelId = null;
      sound.playRemove();
      this.updateSelectionBar();
      this.recomputeAcoustics();
    }
    clearPanels() {
      this.panels = [];
      this.selectedPanelId = null;
      this.updateSelectionBar();
      this.recomputeAcoustics();
    }
    recomputeAcoustics() {
      this.analysis = analyzeAcoustics(this.venue, this.panels);
      this.updateHUD();
      this.syncWindowState();
    }
    startPlaying(index) {
      const safeIndex = Math.max(0, Math.min(VENUES.length - 1, index));
      this.venueIndex = safeIndex;
      this.venue = VENUES[safeIndex];
      this.panels = [];
      this.selectedPanelId = null;
      this.screen = "playing";
      this.titleOverlay.classList.add("hidden");
      this.venuesModal.classList.add("hidden");
      this.victoryModal.classList.add("hidden");
      this.hudLayer.classList.remove("hidden");
      this.tf = this.renderer.computeTransform(
        window.innerWidth,
        window.innerHeight,
        this.venue,
        false
      );
      this.updateSelectionBar();
      this.recomputeAcoustics();
      this.firePulse(false);
    }
    firePulse(silent = false) {
      this.pulse = {
        id: this.pulse.id + 1,
        elapsedSec: 0,
        waveDistM: 0,
        maxDistM: this.venue.widthM * 2.5,
        active: true
      };
      if (!silent) {
        sound.playPulse();
        if (this.analysis.slapBackZones > 0) {
          setTimeout(() => sound.playEchoWarn(), 320);
        } else if (this.analysis.allTargetsMet) {
          setTimeout(() => sound.playClear(), 260);
        }
      }
      this.syncWindowState();
    }
    certifyVenue() {
      if (!this.analysis.allTargetsMet) {
        sound.playEchoWarn();
        return false;
      }
      sound.playClear();
      const stars = Math.max(1, this.analysis.starsEarned);
      const prevStars = this.saveData.venueStars[this.venue.id] ?? 0;
      const prevScore = this.saveData.bestScores[this.venue.id] ?? 0;
      this.saveData.venueStars[this.venue.id] = Math.max(prevStars, stars);
      this.saveData.bestScores[this.venue.id] = Math.max(prevScore, this.analysis.overallScore);
      if (this.venueIndex + 1 >= this.saveData.unlockedVenues && this.venueIndex + 1 < VENUES.length) {
        this.saveData.unlockedVenues = this.venueIndex + 2;
      }
      this.saveData.lastVenueId = this.venue.id;
      void saveState(SAVE_KEY, this.saveData);
      document.getElementById("vic-title").textContent = `${this.venue.name} Certified!`;
      document.getElementById("vic-stars").textContent = "\u2605".repeat(stars) + "\u2606".repeat(3 - stars);
      document.getElementById("vic-summary").textContent = `Booked for: ${this.venue.bookingTitle} \u2022 Acoustic Score ${this.analysis.overallScore}/100`;
      const statsEl = document.getElementById("vic-stats");
      statsEl.innerHTML = `
      <div class="v-stat"><div class="v-stat-k">Reverb Time (RT60)</div><div class="v-stat-v">${this.analysis.rt60.toFixed(2)}s</div></div>
      <div class="v-stat"><div class="v-stat-k">Speech Clarity (C50)</div><div class="v-stat-v">${this.analysis.avgClarityPct}% (${this.analysis.avgC50Db >= 0 ? "+" : ""}${this.analysis.avgC50Db} dB)</div></div>
      <div class="v-stat"><div class="v-stat-k">Rumble Isolation</div><div class="v-stat-v">${this.analysis.rumbleDb} dB</div></div>
      <div class="v-stat"><div class="v-stat-k">Panels Installed</div><div class="v-stat-v">${this.panels.length} / ${this.venue.budgetPanels} (Par ${this.venue.parPanels})</div></div>
    `;
      const nextBtn = document.getElementById("btn-vic-next");
      nextBtn.textContent = this.venueIndex + 1 < VENUES.length ? "NEXT COMMISSION \u2192" : "PLAY AGAIN (HALL 01)";
      this.victoryModal.classList.remove("hidden");
      this.syncWindowState();
      return true;
    }
    openVenuesModal() {
      const list = document.getElementById("venue-list");
      list.innerHTML = "";
      for (const v of VENUES) {
        const unlocked = v.index < this.saveData.unlockedVenues;
        const stars = this.saveData.venueStars[v.id] ?? 0;
        const card = document.createElement("button");
        card.className = `venue-card${v.index === this.venueIndex ? " current" : ""}${unlocked ? "" : " locked"}`;
        card.disabled = !unlocked;
        card.innerHTML = `
        <div class="vc-top">
          <span class="venue-badge">${v.code}</span>
          <span class="vc-stars">${unlocked ? "\u2605".repeat(stars) + "\u2606".repeat(3 - stars) : "LOCKED"}</span>
        </div>
        <div class="vc-name">${v.name}</div>
        <div class="vc-desc">${v.description}</div>
        <div class="vc-targets">RT60 ${v.targets.rt60Min}\u2013${v.targets.rt60Max}s \xB7 Clarity \u2265${v.targets.clarityMin}% \xB7 Rumble \u2264${v.targets.maxRumbleDb} dB</div>
      `;
        if (unlocked) {
          card.addEventListener("click", () => {
            sound.playClick();
            this.startPlaying(v.index);
          });
        }
        list.appendChild(card);
      }
      this.venuesModal.classList.remove("hidden");
    }
    updateSelectionBar() {
      const sel = this.selectedPanelId ? this.panels.find((p) => p.id === this.selectedPanelId) : null;
      if (!sel) {
        this.selectionBar.classList.remove("visible");
        return;
      }
      const spec = PANEL_SPECS[sel.type];
      document.getElementById("sel-name").textContent = spec.name;
      document.getElementById("sel-rot-ccw").style.display = spec.rotatable ? "inline-block" : "none";
      document.getElementById("sel-rot-cw").style.display = spec.rotatable ? "inline-block" : "none";
      this.selectionBar.classList.add("visible");
    }
    updateMuteButton() {
      const btn = document.getElementById("btn-mute");
      btn.textContent = sound.isMuted() ? "Muted" : "SFX On";
      btn.classList.toggle("active", !sound.isMuted());
    }
    updateHUD() {
      const a = this.analysis;
      const t = this.venue.targets;
      document.getElementById("hud-venue-badge").textContent = this.venue.code;
      document.getElementById("hud-venue-name").textContent = this.venue.name;
      document.getElementById("hud-venue-goal").textContent = this.venue.goalSummary;
      const rtBox = document.getElementById("metric-rt60");
      rtBox.className = `metric-box ${a.rt60Ok ? "ok" : "warn"}`;
      document.getElementById("val-rt60").textContent = `${a.rt60.toFixed(2)}s`;
      document.getElementById("tgt-rt60").textContent = `${t.rt60Min.toFixed(1)}\u2013${t.rt60Max.toFixed(1)}s`;
      const clBox = document.getElementById("metric-clarity");
      clBox.className = `metric-box ${a.clarityOk ? "ok" : "warn"}`;
      document.getElementById("val-clarity").textContent = `${a.avgClarityPct}%`;
      document.getElementById("tgt-clarity").textContent = `\u2265 ${t.clarityMin}%`;
      const issueCount = a.slapBackZones + a.deadSpotZones;
      const znBox = document.getElementById("metric-issues");
      znBox.className = `metric-box ${a.zonesOk ? "ok" : "warn"}`;
      document.getElementById("val-issues").textContent = issueCount === 0 ? "Optimal" : `${a.slapBackZones > 0 ? `${a.slapBackZones} Echo` : ""}${a.slapBackZones > 0 && a.deadSpotZones > 0 ? " \xB7 " : ""}${a.deadSpotZones > 0 ? `${a.deadSpotZones} Dead` : ""}`;
      document.getElementById("tgt-issues").textContent = "0 Echo/Dead";
      const rmBox = document.getElementById("metric-rumble");
      rmBox.className = `metric-box ${a.rumbleOk ? "ok" : "warn"}`;
      document.getElementById("val-rumble").textContent = `${a.rumbleDb} dB`;
      document.getElementById("tgt-rumble").textContent = `\u2264 ${t.maxRumbleDb} dB`;
      document.getElementById("val-budget").textContent = `${this.panels.length} / ${this.venue.budgetPanels}`;
      const certBtn = document.getElementById("btn-certify");
      certBtn.classList.toggle("locked", !a.allTargetsMet);
      certBtn.textContent = a.allTargetsMet ? "\u2605 CERTIFY HALL" : "\u2605 CERTIFY";
    }
    getHoverGhost() {
      if (!this.hoverWorld || this.dragMode !== "none" || this.screen !== "playing") return null;
      if (this.panels.length >= this.venue.budgetPanels) return null;
      if (this.findPanelAtWorld(this.hoverWorld)) return null;
      const spec = PANEL_SPECS[this.selectedTool];
      if (spec.surfaceSnap) {
        const snapped = snapPanelToWall(this.venue, this.hoverWorld, spec.lengthM, 4);
        if (!snapped) return null;
        return {
          type: this.selectedTool,
          x: snapped.x,
          y: snapped.y,
          angleRad: snapped.angleRad,
          valid: true
        };
      } else {
        const inside = pointInPolygon(this.hoverWorld, this.venue.polygon);
        if (!inside) return null;
        return {
          type: this.selectedTool,
          x: this.hoverWorld.x,
          y: this.hoverWorld.y,
          angleRad: 14 * Math.PI / 180,
          valid: true
        };
      }
    }
    step(dt) {
      const clampedDt = Math.min(0.1, Math.max(0, dt));
      this.timeSec += clampedDt;
      if (this.pulse.active) {
        this.pulse.elapsedSec += clampedDt;
        this.pulse.waveDistM = this.pulse.elapsedSec * PULSE_VISUAL_SPEED_MPS;
        if (this.pulse.waveDistM > this.pulse.maxDistM) {
          this.pulse.active = false;
        }
      }
      if (this.screen === "title") {
        this.titleAutoPulseTimer += clampedDt;
        if (this.titleAutoPulseTimer >= 3.2) {
          this.titleAutoPulseTimer = 0;
          this.firePulse(true);
        }
      }
    }
    renderFrame() {
      this.renderer.render(this.ctx, this.tf, {
        venue: this.venue,
        panels: this.panels,
        analysis: this.analysis,
        pulse: this.pulse,
        timeSec: this.timeSec,
        heatMapVisible: this.heatMapVisible,
        selectedPanelId: this.selectedPanelId,
        hoverGhost: this.getHoverGhost(),
        isTitleMode: this.screen === "title"
      });
    }
    loop(nowMs) {
      const dt = (nowMs - this.lastRafMs) / 1e3;
      this.lastRafMs = nowMs;
      if (!this.paused) {
        this.step(dt);
      }
      this.renderFrame();
      requestAnimationFrame((ts) => this.loop(ts));
    }
    syncWindowState() {
      if (!window.game) return;
      window.game.state.screen = this.screen;
      window.game.state.score = this.analysis.overallScore;
      window.game.state.venueId = this.venue.id;
      window.game.state.venueIndex = this.venueIndex;
      window.game.state.panelCount = this.panels.length;
      window.game.state.rt60 = this.analysis.rt60;
      window.game.state.clarityPct = this.analysis.avgClarityPct;
      window.game.state.rumbleDb = this.analysis.rumbleDb;
      window.game.state.slapBackZones = this.analysis.slapBackZones;
      window.game.state.deadSpotZones = this.analysis.deadSpotZones;
      window.game.state.allTargetsMet = this.analysis.allTargetsMet;
      window.game.state.heatMapVisible = this.heatMapVisible;
      window.game.state.pulseActive = this.pulse.active;
      window.game.state.player = {
        x: this.venue.stageSource.x,
        y: this.venue.stageSource.y
      };
    }
    exposeWindowGame() {
      window.game = {
        state: {
          screen: this.screen,
          score: this.analysis.overallScore,
          lives: 3,
          venueId: this.venue.id,
          venueIndex: this.venueIndex,
          panelCount: this.panels.length,
          rt60: this.analysis.rt60,
          clarityPct: this.analysis.avgClarityPct,
          rumbleDb: this.analysis.rumbleDb,
          slapBackZones: this.analysis.slapBackZones,
          deadSpotZones: this.analysis.deadSpotZones,
          allTargetsMet: this.analysis.allTargetsMet,
          heatMapVisible: this.heatMapVisible,
          pulseActive: this.pulse.active,
          player: { x: this.venue.stageSource.x, y: this.venue.stageSource.y }
        },
        sim: (seconds) => {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            this.step(dt);
          }
          this.renderFrame();
          this.syncWindowState();
        },
        pause: () => {
          this.paused = true;
        },
        resume: () => {
          this.paused = false;
        },
        firePulse: () => {
          this.firePulse(true);
        },
        loadVenue: (index) => {
          this.startPlaying(index);
        },
        placePanel: (type, xM, yM, angleDeg) => {
          return this.placePanelAt(type, xM, yM, angleDeg) !== null;
        },
        clearPanels: () => {
          this.clearPanels();
        },
        certify: () => {
          return this.certifyVenue();
        }
      };
    }
  };
  new EchoArchitectApp();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi9zcmMvc2ltdWxhdGlvbi92ZW51ZXMudHMiLCAiLi4vc3JjL3NpbXVsYXRpb24vYWNvdXN0aWNzLnRzIiwgIi4uL3NyYy9yZW5kZXJpbmcvYmx1ZXByaW50UmVuZGVyZXIudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8udHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgUGFuZWxTcGVjLCBQYW5lbFR5cGUsIFZlbnVlQ29uZmlnIH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgUEFORUxfU1BFQ1M6IFJlY29yZDxQYW5lbFR5cGUsIFBhbmVsU3BlYz4gPSB7XG4gIGZhYnJpYzoge1xuICAgIHR5cGU6ICdmYWJyaWMnLFxuICAgIG5hbWU6ICdGYWJyaWMgUGFuZWwnLFxuICAgIHNob3J0TmFtZTogJ0ZhYnJpYycsXG4gICAgYWxwaGE6IDAuOTAsXG4gICAgbG93QWxwaGE6IDAuMjgsXG4gICAgc2NhdHRlckNvdW50OiAxLFxuICAgIGxlbmd0aE06IDMuOSxcbiAgICB0aGlja25lc3NNOiAwLjM0LFxuICAgIHN1cmZhY2VTbmFwOiB0cnVlLFxuICAgIHJvdGF0YWJsZTogZmFsc2UsXG4gICAgY29sb3I6ICcjMEVBNUU5JyxcbiAgICBhY2NlbnRDb2xvcjogJyM3REQzRkMnLFxuICAgIGJhZGdlOiAnXHUwM0IxLjkwJyxcbiAgICBzdW1tYXJ5OiAnSGlnaCBhYnNvcnB0aW9uLiBLaWxscyBzbGFwLWJhY2sgZWNob2VzICYgbG93ZXJzIFJUNjAuJyxcbiAgfSxcbiAgZGlmZnVzZXI6IHtcbiAgICB0eXBlOiAnZGlmZnVzZXInLFxuICAgIG5hbWU6ICdXb29kIERpZmZ1c2VyJyxcbiAgICBzaG9ydE5hbWU6ICdEaWZmdXNlcicsXG4gICAgYWxwaGE6IDAuMjQsXG4gICAgbG93QWxwaGE6IDAuMTUsXG4gICAgc2NhdHRlckNvdW50OiAzLFxuICAgIGxlbmd0aE06IDQuMSxcbiAgICB0aGlja25lc3NNOiAwLjM4LFxuICAgIHN1cmZhY2VTbmFwOiB0cnVlLFxuICAgIHJvdGF0YWJsZTogZmFsc2UsXG4gICAgY29sb3I6ICcjRjU5RTBCJyxcbiAgICBhY2NlbnRDb2xvcjogJyNGREU2OEEnLFxuICAgIGJhZGdlOiAnM1x1MDBEN1NDQVQnLFxuICAgIHN1bW1hcnk6ICdTY2F0dGVycyBzcGVjdWxhciByYXlzIGludG8gd2FybSwgZXZlbiBvcmNoZXN0cmEgcmVzb25hbmNlLicsXG4gIH0sXG4gIGJhZmZsZToge1xuICAgIHR5cGU6ICdiYWZmbGUnLFxuICAgIG5hbWU6ICdDZWlsaW5nIEJhZmZsZScsXG4gICAgc2hvcnROYW1lOiAnQmFmZmxlJyxcbiAgICBhbHBoYTogMC4wOCxcbiAgICBsb3dBbHBoYTogMC4wNSxcbiAgICBzY2F0dGVyQ291bnQ6IDEsXG4gICAgbGVuZ3RoTTogMy44LFxuICAgIHRoaWNrbmVzc006IDAuMjQsXG4gICAgc3VyZmFjZVNuYXA6IGZhbHNlLFxuICAgIHJvdGF0YWJsZTogdHJ1ZSxcbiAgICBjb2xvcjogJyMzNEQzOTknLFxuICAgIGFjY2VudENvbG9yOiAnI0E3RjNEMCcsXG4gICAgYmFkZ2U6ICdBTkdMRScsXG4gICAgc3VtbWFyeTogJ1N1c3BlbmRlZCByZWZsZWN0b3IuIEFuZ2xlIHRvIHJlZGlyZWN0IHJheXMgaW50byBkZWFkIHNwb3RzLicsXG4gIH0sXG4gIGJhc3N0cmFwOiB7XG4gICAgdHlwZTogJ2Jhc3N0cmFwJyxcbiAgICBuYW1lOiAnQmFzcyBUcmFwJyxcbiAgICBzaG9ydE5hbWU6ICdCYXNzIFRyYXAnLFxuICAgIGFscGhhOiAwLjU1LFxuICAgIGxvd0FscGhhOiAwLjkwLFxuICAgIHNjYXR0ZXJDb3VudDogMSxcbiAgICBsZW5ndGhNOiAzLjIsXG4gICAgdGhpY2tuZXNzTTogMC41MixcbiAgICBzdXJmYWNlU25hcDogdHJ1ZSxcbiAgICByb3RhdGFibGU6IGZhbHNlLFxuICAgIGNvbG9yOiAnI0ZCNzE4NScsXG4gICAgYWNjZW50Q29sb3I6ICcjRkRBNEFGJyxcbiAgICBiYWRnZTogJ0xPVy1IeicsXG4gICAgc3VtbWFyeTogJ1BsYWNlIG9uIHZpYnJhdGluZyBibGVlZCB3YWxscyB0byBhYnNvcmIgbG93LWVuZCBydW1ibGUuJyxcbiAgfSxcbn07XG5cbmV4cG9ydCBjb25zdCBQQU5FTF9PUkRFUjogUGFuZWxUeXBlW10gPSBbJ2ZhYnJpYycsICdkaWZmdXNlcicsICdiYWZmbGUnLCAnYmFzc3RyYXAnXTtcblxuZXhwb3J0IGNvbnN0IFZFTlVFUzogVmVudWVDb25maWdbXSA9IFtcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyBWRU5VRSAxOiBDb21tdW5pdHkgQXVkaXRvcml1bSBcdTIwMTQgU3BlZWNoIENsYXJpdHlcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICB7XG4gICAgaWQ6ICdjb21tdW5pdHktYXVkaXRvcml1bScsXG4gICAgaW5kZXg6IDAsXG4gICAgY29kZTogJ0hBTEwgMDEnLFxuICAgIG5hbWU6ICdDb21tdW5pdHkgQXVkaXRvcml1bScsXG4gICAgYm9va2luZ1RpdGxlOiAnQ2l2aWMgS2V5bm90ZSAmIExlY3R1cmUgU2VyaWVzJyxcbiAgICBnb2FsU3VtbWFyeTogJ1NwZWVjaCBDbGFyaXR5IFx1MjAyMiBUYW1lIGNvbmNyZXRlIHNsYXAtYmFjayAmIEhWQUMgcnVtYmxlJyxcbiAgICBkZXNjcmlwdGlvbjpcbiAgICAgICdSYXcgcG91cmVkLWNvbmNyZXRlIHdhbGxzIGNhdXNlIG11ZGR5IHJldmVyYmVyYXRpb24gYW5kIGEgaGFyc2ggcmVhciBzbGFwLWJhY2sgZWNoby4gQWJzb3JiIGxhdGUgcmVmbGVjdGlvbnMgYW5kIGJsb2NrIGJhY2tzdGFnZSBIVkFDIHJ1bWJsZSBmb3IgY3Jpc3Agc3BlZWNoIGludGVsbGlnaWJpbGl0eS4nLFxuICAgIHdpZHRoTTogMjQsXG4gICAgaGVpZ2h0TTogMTEsXG4gICAgZGVwdGhFeHRydXNpb25NOiAxNCxcbiAgICBwb2x5Z29uOiBbXG4gICAgICB7IHg6IDAsIHk6IDEuMiB9LFxuICAgICAgeyB4OiAyNCwgeTogMS4yIH0sXG4gICAgICB7IHg6IDI0LCB5OiA3LjQgfSxcbiAgICAgIHsgeDogNi4yLCB5OiA5LjggfSxcbiAgICAgIHsgeDogNi4yLCB5OiA4LjYgfSxcbiAgICAgIHsgeDogMCwgeTogOC42IH0sXG4gICAgXSxcbiAgICB3YWxsczogW1xuICAgICAgeyBpZDogJ3YxLWNlaWwnLCBhOiB7IHg6IDAsIHk6IDEuMiB9LCBiOiB7IHg6IDI0LCB5OiAxLjIgfSwgYWxwaGE6IDAuMDUsIG1hdGVyaWFsOiAnY29uY3JldGUnLCBtb3VudGFibGU6IHRydWUgfSxcbiAgICAgIHsgaWQ6ICd2MS1yZWFyJywgYTogeyB4OiAyNCwgeTogMS4yIH0sIGI6IHsgeDogMjQsIHk6IDcuNCB9LCBhbHBoYTogMC4wNSwgbWF0ZXJpYWw6ICdjb25jcmV0ZScsIG1vdW50YWJsZTogdHJ1ZSB9LFxuICAgICAgeyBpZDogJ3YxLXNlYXQnLCBhOiB7IHg6IDI0LCB5OiA3LjQgfSwgYjogeyB4OiA2LjIsIHk6IDkuOCB9LCBhbHBoYTogMC40OCwgbWF0ZXJpYWw6ICdzZWF0aW5nJywgbW91bnRhYmxlOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ3YxLXJpc2VyJywgYTogeyB4OiA2LjIsIHk6IDkuOCB9LCBiOiB7IHg6IDYuMiwgeTogOC42IH0sIGFscGhhOiAwLjE1LCBtYXRlcmlhbDogJ3N0YWdlJywgbW91bnRhYmxlOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ3YxLXN0YWdlJywgYTogeyB4OiA2LjIsIHk6IDguNiB9LCBiOiB7IHg6IDAsIHk6IDguNiB9LCBhbHBoYTogMC4xNiwgbWF0ZXJpYWw6ICdzdGFnZScsIG1vdW50YWJsZTogZmFsc2UgfSxcbiAgICAgIHsgaWQ6ICd2MS1sZWZ0JywgYTogeyB4OiAwLCB5OiA4LjYgfSwgYjogeyB4OiAwLCB5OiAxLjIgfSwgYWxwaGE6IDAuMDYsIG1hdGVyaWFsOiAnYmxlZWQnLCBtb3VudGFibGU6IHRydWUgfSxcbiAgICBdLFxuICAgIHN0YWdlU291cmNlOiB7IHg6IDMuMSwgeTogNy4wIH0sXG4gICAgZW1pdEFuZ2xlTWluRGVnOiAtNTYsXG4gICAgZW1pdEFuZ2xlTWF4RGVnOiAxOCxcbiAgICBsaXN0ZW5lcnM6IFtcbiAgICAgIHsgaWQ6ICd6MScsIG5hbWU6ICdGcm9udCBSb3cnLCBwb3M6IHsgeDogOS44LCB5OiA4LjIgfSwgcmFkaXVzTTogMS4yNSwgbWluRGI6IDY2IH0sXG4gICAgICB7IGlkOiAnejInLCBuYW1lOiAnTWlkIEhhbGwnLCBwb3M6IHsgeDogMTUuMiwgeTogNy40IH0sIHJhZGl1c006IDEuMjUsIG1pbkRiOiA2NSB9LFxuICAgICAgeyBpZDogJ3ozJywgbmFtZTogJ1JlYXIgVGllcicsIHBvczogeyB4OiAyMC42LCB5OiA2LjUgfSwgcmFkaXVzTTogMS4yNSwgbWluRGI6IDY0IH0sXG4gICAgXSxcbiAgICBydW1ibGVTb3VyY2VzOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAncjEnLFxuICAgICAgICB3YWxsSWQ6ICd2MS1sZWZ0JyxcbiAgICAgICAgcG9zOiB7IHg6IDAsIHk6IDUuMCB9LFxuICAgICAgICBub3JtYWw6IHsgeDogMSwgeTogMCB9LFxuICAgICAgICBzdHJlbmd0aERiOiA1MCxcbiAgICAgICAgbGFiZWw6ICdIVkFDIFJPT00nLFxuICAgICAgICByb29tUmVjdDogeyB4OiAtMy40LCB5OiAxLjIsIHc6IDMuNCwgaDogNy40IH0sXG4gICAgICB9LFxuICAgIF0sXG4gICAgYnVkZ2V0UGFuZWxzOiA5LFxuICAgIHBhclBhbmVsczogNSxcbiAgICB0YXJnZXRzOiB7XG4gICAgICBydDYwTWluOiAwLjU1LFxuICAgICAgcnQ2ME1heDogMS4xNSxcbiAgICAgIGNsYXJpdHlNaW46IDc1LFxuICAgICAgbWF4UnVtYmxlRGI6IDM1LFxuICAgICAgbWF4U2xhcEJhY2s6IDAsXG4gICAgICBtYXhEZWFkU3BvdHM6IDAsXG4gICAgfSxcbiAgICBzZWF0aW5nVGllcnM6IFtcbiAgICAgIHsgeDE6IDcuNSwgeTE6IDkuNiwgeDI6IDExLjUsIHkyOiA5LjA1IH0sXG4gICAgICB7IHgxOiAxMi4yLCB5MTogOC45NSwgeDI6IDE2LjUsIHkyOiA4LjQgfSxcbiAgICAgIHsgeDE6IDE3LjIsIHkxOiA4LjMsIHgyOiAyMi44LCB5MjogNy41NSB9LFxuICAgIF0sXG4gIH0sXG5cbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyBWRU5VRSAyOiBDaGFtYmVyIE9yY2hlc3RyYSBIYWxsIFx1MjAxNCBXYXJtIFJlc29uYW5jZVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIHtcbiAgICBpZDogJ2NoYW1iZXItaGFsbCcsXG4gICAgaW5kZXg6IDEsXG4gICAgY29kZTogJ0hBTEwgMDInLFxuICAgIG5hbWU6ICdDaGFtYmVyIE9yY2hlc3RyYSBIYWxsJyxcbiAgICBib29raW5nVGl0bGU6ICdTdHJpbmcgUXVhcnRldCAmIENoYW1iZXIgUmVzaWRlbmN5JyxcbiAgICBnb2FsU3VtbWFyeTogJ1dhcm0gUmVzb25hbmNlIFx1MjAyMiBBaW0gYmFmZmxlcyB0byBiYWxjb255ICYgZGlmZnVzZSB3YWxscycsXG4gICAgZGVzY3JpcHRpb246XG4gICAgICAnQSB0YWxsIHZhdWx0ZWQgaGFsbCBidWlsdCBmb3Igc3RyaW5ncy4gT3Zlci1hYnNvcmJpbmcgd2l0aCBmYWJyaWMga2lsbHMgbXVzaWNhbCB3YXJtdGhcdTIwMTR1c2UgV29vZCBEaWZmdXNlcnMgdG8gbWFpbnRhaW4gcmljaCBSVDYwIGFuZCBhbmdsZSBDZWlsaW5nIEJhZmZsZXMgdG8gaWxsdW1pbmF0ZSB0aGUgdXBwZXIgYmFsY29ueS4nLFxuICAgIHdpZHRoTTogMjYsXG4gICAgaGVpZ2h0TTogMTIuNSxcbiAgICBkZXB0aEV4dHJ1c2lvbk06IDE2LFxuICAgIHBvbHlnb246IFtcbiAgICAgIHsgeDogMCwgeTogMS4wIH0sXG4gICAgICB7IHg6IDI2LCB5OiAxLjAgfSxcbiAgICAgIHsgeDogMjYsIHk6IDguNCB9LFxuICAgICAgeyB4OiA2LjUsIHk6IDExLjEgfSxcbiAgICAgIHsgeDogNi41LCB5OiA5LjggfSxcbiAgICAgIHsgeDogMCwgeTogOS44IH0sXG4gICAgXSxcbiAgICB3YWxsczogW1xuICAgICAgeyBpZDogJ3YyLWNlaWwnLCBhOiB7IHg6IDAsIHk6IDEuMCB9LCBiOiB7IHg6IDI2LCB5OiAxLjAgfSwgYWxwaGE6IDAuMDUsIG1hdGVyaWFsOiAnY29uY3JldGUnLCBtb3VudGFibGU6IHRydWUgfSxcbiAgICAgIHsgaWQ6ICd2Mi1yZWFyLXVwJywgYTogeyB4OiAyNiwgeTogMS4wIH0sIGI6IHsgeDogMjYsIHk6IDUuNyB9LCBhbHBoYTogMC4wNSwgbWF0ZXJpYWw6ICdjb25jcmV0ZScsIG1vdW50YWJsZTogdHJ1ZSB9LFxuICAgICAgeyBpZDogJ3YyLWJhbGMtdG9wJywgYTogeyB4OiAyNiwgeTogNS43IH0sIGI6IHsgeDogMTkuMiwgeTogNi4yIH0sIGFscGhhOiAwLjQyLCBtYXRlcmlhbDogJ2JhbGNvbnknLCBtb3VudGFibGU6IGZhbHNlIH0sXG4gICAgICB7IGlkOiAndjItYmFsYy1mcm9udCcsIGE6IHsgeDogMTkuMiwgeTogNi4yIH0sIGI6IHsgeDogMTkuMiwgeTogNi43IH0sIGFscGhhOiAwLjA4LCBtYXRlcmlhbDogJ2JhbGNvbnknLCBtb3VudGFibGU6IGZhbHNlIH0sXG4gICAgICB7IGlkOiAndjItYmFsYy11bmRlcicsIGE6IHsgeDogMTkuMiwgeTogNi43IH0sIGI6IHsgeDogMjYsIHk6IDYuNSB9LCBhbHBoYTogMC4wOCwgbWF0ZXJpYWw6ICdiYWxjb255JywgbW91bnRhYmxlOiB0cnVlIH0sXG4gICAgICB7IGlkOiAndjItcmVhci1sbycsIGE6IHsgeDogMjYsIHk6IDYuNSB9LCBiOiB7IHg6IDI2LCB5OiA4LjQgfSwgYWxwaGE6IDAuMDUsIG1hdGVyaWFsOiAnY29uY3JldGUnLCBtb3VudGFibGU6IHRydWUgfSxcbiAgICAgIHsgaWQ6ICd2Mi1zZWF0JywgYTogeyB4OiAyNiwgeTogOC40IH0sIGI6IHsgeDogNi41LCB5OiAxMS4xIH0sIGFscGhhOiAwLjQ1LCBtYXRlcmlhbDogJ3NlYXRpbmcnLCBtb3VudGFibGU6IGZhbHNlIH0sXG4gICAgICB7IGlkOiAndjItcmlzZXInLCBhOiB7IHg6IDYuNSwgeTogMTEuMSB9LCBiOiB7IHg6IDYuNSwgeTogOS44IH0sIGFscGhhOiAwLjE0LCBtYXRlcmlhbDogJ3N0YWdlJywgbW91bnRhYmxlOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ3YyLXN0YWdlJywgYTogeyB4OiA2LjUsIHk6IDkuOCB9LCBiOiB7IHg6IDAsIHk6IDkuOCB9LCBhbHBoYTogMC4xNiwgbWF0ZXJpYWw6ICdzdGFnZScsIG1vdW50YWJsZTogZmFsc2UgfSxcbiAgICAgIHsgaWQ6ICd2Mi1sZWZ0JywgYTogeyB4OiAwLCB5OiA5LjggfSwgYjogeyB4OiAwLCB5OiAxLjAgfSwgYWxwaGE6IDAuMDYsIG1hdGVyaWFsOiAnYmxlZWQnLCBtb3VudGFibGU6IHRydWUgfSxcbiAgICBdLFxuICAgIHN0YWdlU291cmNlOiB7IHg6IDMuMywgeTogOC4yIH0sXG4gICAgZW1pdEFuZ2xlTWluRGVnOiAtNjIsXG4gICAgZW1pdEFuZ2xlTWF4RGVnOiAxNCxcbiAgICBsaXN0ZW5lcnM6IFtcbiAgICAgIHsgaWQ6ICd6MScsIG5hbWU6ICdTdGFsbHMgRnJvbnQnLCBwb3M6IHsgeDogMTAuNiwgeTogOS40IH0sIHJhZGl1c006IDEuMywgbWluRGI6IDY2IH0sXG4gICAgICB7IGlkOiAnejInLCBuYW1lOiAnU3RhbGxzIFJlYXInLCBwb3M6IHsgeDogMTYuNSwgeTogOC42IH0sIHJhZGl1c006IDEuMywgbWluRGI6IDY1IH0sXG4gICAgICB7IGlkOiAnejMnLCBuYW1lOiAnVXBwZXIgQmFsY29ueScsIHBvczogeyB4OiAyMi42LCB5OiA0LjggfSwgcmFkaXVzTTogMS4zNSwgbWluRGI6IDY0IH0sXG4gICAgXSxcbiAgICBydW1ibGVTb3VyY2VzOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAncjEnLFxuICAgICAgICB3YWxsSWQ6ICd2Mi1sZWZ0JyxcbiAgICAgICAgcG9zOiB7IHg6IDAsIHk6IDUuNSB9LFxuICAgICAgICBub3JtYWw6IHsgeDogMSwgeTogMCB9LFxuICAgICAgICBzdHJlbmd0aERiOiA0NixcbiAgICAgICAgbGFiZWw6ICdSRUhFQVJTQUwgUk9PTScsXG4gICAgICAgIHJvb21SZWN0OiB7IHg6IC0zLjUsIHk6IDEuMCwgdzogMy41LCBoOiA4LjggfSxcbiAgICAgIH0sXG4gICAgXSxcbiAgICBidWRnZXRQYW5lbHM6IDEwLFxuICAgIHBhclBhbmVsczogNixcbiAgICB0YXJnZXRzOiB7XG4gICAgICBydDYwTWluOiAxLjIwLFxuICAgICAgcnQ2ME1heDogMS45NSxcbiAgICAgIGNsYXJpdHlNaW46IDcwLFxuICAgICAgbWF4UnVtYmxlRGI6IDM2LFxuICAgICAgbWF4U2xhcEJhY2s6IDAsXG4gICAgICBtYXhEZWFkU3BvdHM6IDAsXG4gICAgfSxcbiAgICBzZWF0aW5nVGllcnM6IFtcbiAgICAgIHsgeDE6IDguMCwgeTE6IDEwLjg1LCB4MjogMTMuNSwgeTI6IDEwLjEgfSxcbiAgICAgIHsgeDE6IDE0LjUsIHkxOiA5Ljk1LCB4MjogMjQuNSwgeTI6IDguNiB9LFxuICAgIF0sXG4gICAgYmFsY29ueVNsYWI6IFtcbiAgICAgIHsgeDogMTkuMiwgeTogNi4yIH0sXG4gICAgICB7IHg6IDI2LCB5OiA1LjcgfSxcbiAgICAgIHsgeDogMjYsIHk6IDYuNSB9LFxuICAgICAgeyB4OiAxOS4yLCB5OiA2LjcgfSxcbiAgICBdLFxuICB9LFxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gVkVOVUUgMzogVW5kZXJncm91bmQgSmF6eiBDbHViIFx1MjAxNCBSdW1ibGUgSXNvbGF0aW9uICYgQmFsYW5jZWQgTWl4XG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAge1xuICAgIGlkOiAnamF6ei1jbHViJyxcbiAgICBpbmRleDogMixcbiAgICBjb2RlOiAnSEFMTCAwMycsXG4gICAgbmFtZTogJ1VuZGVyZ3JvdW5kIEphenogQ2x1YicsXG4gICAgYm9va2luZ1RpdGxlOiAnTWlkbmlnaHQgUXVpbnRldCBMaXZlIFJlY29yZGluZycsXG4gICAgZ29hbFN1bW1hcnk6ICdTdWJ3YXkgUnVtYmxlIElzb2xhdGlvbiBcdTIwMjIgVGlnaHQgaW50aW1hdGUgZGVjYXkgJiBjbGFyaXR5JyxcbiAgICBkZXNjcmlwdGlvbjpcbiAgICAgICdBIHN1YnRlcnJhbmVhbiBjb25jcmV0ZSBjbHViIHNhbmR3aWNoZWQgYmVzaWRlIGEgcnVtYmxpbmcgc3Vid2F5IGxpbmUuIERlcGxveSBCYXNzIFRyYXBzIG9uIGJvdGggdmlicmF0aW5nIHdhbGxzIHdoaWxlIGNyYWZ0aW5nIGFuIGludGltYXRlLCBwdW5jaHkgYWNvdXN0aWMgbWl4LicsXG4gICAgd2lkdGhNOiAyMCxcbiAgICBoZWlnaHRNOiA5LjUsXG4gICAgZGVwdGhFeHRydXNpb25NOiAxMixcbiAgICBwb2x5Z29uOiBbXG4gICAgICB7IHg6IDAsIHk6IDEuNSB9LFxuICAgICAgeyB4OiAyMCwgeTogMS41IH0sXG4gICAgICB7IHg6IDIwLCB5OiA3LjQgfSxcbiAgICAgIHsgeDogNS4yLCB5OiA4LjQgfSxcbiAgICAgIHsgeDogNS4yLCB5OiA3LjQgfSxcbiAgICAgIHsgeDogMCwgeTogNy40IH0sXG4gICAgXSxcbiAgICB3YWxsczogW1xuICAgICAgeyBpZDogJ3YzLWNlaWwnLCBhOiB7IHg6IDAsIHk6IDEuNSB9LCBiOiB7IHg6IDIwLCB5OiAxLjUgfSwgYWxwaGE6IDAuMDYsIG1hdGVyaWFsOiAnY29uY3JldGUnLCBtb3VudGFibGU6IHRydWUgfSxcbiAgICAgIHsgaWQ6ICd2My1yZWFyJywgYTogeyB4OiAyMCwgeTogMS41IH0sIGI6IHsgeDogMjAsIHk6IDcuNCB9LCBhbHBoYTogMC4wNSwgbWF0ZXJpYWw6ICdibGVlZCcsIG1vdW50YWJsZTogdHJ1ZSB9LFxuICAgICAgeyBpZDogJ3YzLXNlYXQnLCBhOiB7IHg6IDIwLCB5OiA3LjQgfSwgYjogeyB4OiA1LjIsIHk6IDguNCB9LCBhbHBoYTogMC41MCwgbWF0ZXJpYWw6ICdzZWF0aW5nJywgbW91bnRhYmxlOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ3YzLXJpc2VyJywgYTogeyB4OiA1LjIsIHk6IDguNCB9LCBiOiB7IHg6IDUuMiwgeTogNy40IH0sIGFscGhhOiAwLjE2LCBtYXRlcmlhbDogJ3N0YWdlJywgbW91bnRhYmxlOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ3YzLXN0YWdlJywgYTogeyB4OiA1LjIsIHk6IDcuNCB9LCBiOiB7IHg6IDAsIHk6IDcuNCB9LCBhbHBoYTogMC4xOCwgbWF0ZXJpYWw6ICdzdGFnZScsIG1vdW50YWJsZTogZmFsc2UgfSxcbiAgICAgIHsgaWQ6ICd2My1sZWZ0JywgYTogeyB4OiAwLCB5OiA3LjQgfSwgYjogeyB4OiAwLCB5OiAxLjUgfSwgYWxwaGE6IDAuMDYsIG1hdGVyaWFsOiAnYmxlZWQnLCBtb3VudGFibGU6IHRydWUgfSxcbiAgICBdLFxuICAgIHN0YWdlU291cmNlOiB7IHg6IDIuNiwgeTogNS45IH0sXG4gICAgZW1pdEFuZ2xlTWluRGVnOiAtNTAsXG4gICAgZW1pdEFuZ2xlTWF4RGVnOiAyMCxcbiAgICBsaXN0ZW5lcnM6IFtcbiAgICAgIHsgaWQ6ICd6MScsIG5hbWU6ICdTdGFnZSBUYWJsZXMnLCBwb3M6IHsgeDogOC4yLCB5OiA2LjkgfSwgcmFkaXVzTTogMS4yLCBtaW5EYjogNjcgfSxcbiAgICAgIHsgaWQ6ICd6MicsIG5hbWU6ICdDZW50ZXIgQm9vdGhzJywgcG9zOiB7IHg6IDEzLjAsIHk6IDYuNiB9LCByYWRpdXNNOiAxLjIsIG1pbkRiOiA2NiB9LFxuICAgICAgeyBpZDogJ3ozJywgbmFtZTogJ1NvdW5kIEJvb3RoJywgcG9zOiB7IHg6IDE3LjUsIHk6IDYuMiB9LCByYWRpdXNNOiAxLjIsIG1pbkRiOiA2NSB9LFxuICAgIF0sXG4gICAgcnVtYmxlU291cmNlczogW1xuICAgICAge1xuICAgICAgICBpZDogJ3IxJyxcbiAgICAgICAgd2FsbElkOiAndjMtbGVmdCcsXG4gICAgICAgIHBvczogeyB4OiAwLCB5OiA0LjQgfSxcbiAgICAgICAgbm9ybWFsOiB7IHg6IDEsIHk6IDAgfSxcbiAgICAgICAgc3RyZW5ndGhEYjogNTQsXG4gICAgICAgIGxhYmVsOiAnU1VCV0FZIExJTkUgQScsXG4gICAgICAgIHJvb21SZWN0OiB7IHg6IC0zLjIsIHk6IDEuNSwgdzogMy4yLCBoOiA1LjkgfSxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAncjInLFxuICAgICAgICB3YWxsSWQ6ICd2My1yZWFyJyxcbiAgICAgICAgcG9zOiB7IHg6IDIwLCB5OiA0LjQgfSxcbiAgICAgICAgbm9ybWFsOiB7IHg6IC0xLCB5OiAwIH0sXG4gICAgICAgIHN0cmVuZ3RoRGI6IDUwLFxuICAgICAgICBsYWJlbDogJ1RSQU5TSVQgU0hBRlQnLFxuICAgICAgICByb29tUmVjdDogeyB4OiAyMCwgeTogMS41LCB3OiAzLjIsIGg6IDUuOSB9LFxuICAgICAgfSxcbiAgICBdLFxuICAgIGJ1ZGdldFBhbmVsczogMTAsXG4gICAgcGFyUGFuZWxzOiA2LFxuICAgIHRhcmdldHM6IHtcbiAgICAgIHJ0NjBNaW46IDAuNTUsXG4gICAgICBydDYwTWF4OiAxLjE1LFxuICAgICAgY2xhcml0eU1pbjogNzgsXG4gICAgICBtYXhSdW1ibGVEYjogMzQsXG4gICAgICBtYXhTbGFwQmFjazogMCxcbiAgICAgIG1heERlYWRTcG90czogMCxcbiAgICB9LFxuICAgIHNlYXRpbmdUaWVyczogW1xuICAgICAgeyB4MTogNi41LCB5MTogOC4zLCB4MjogMTEuMiwgeTI6IDguMCB9LFxuICAgICAgeyB4MTogMTIuMiwgeTE6IDcuOSwgeDI6IDE4LjgsIHkyOiA3LjUgfSxcbiAgICBdLFxuICB9LFxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gVkVOVUUgNDogR3JhbmQgUGhpbGhhcm1vbmljIEhhbGwgXHUyMDE0IEZ1bGwgQWNvdXN0aWMgTWFzdGVyeVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIHtcbiAgICBpZDogJ2dyYW5kLXBoaWxoYXJtb25pYycsXG4gICAgaW5kZXg6IDMsXG4gICAgY29kZTogJ0hBTEwgMDQnLFxuICAgIG5hbWU6ICdHcmFuZCBQaGlsaGFybW9uaWMgSGFsbCcsXG4gICAgYm9va2luZ1RpdGxlOiAnSW50ZXJuYXRpb25hbCBTeW1waG9ueSBHYWxhJyxcbiAgICBnb2FsU3VtbWFyeTogJ0Z1bGwgTWFzdGVyeSBcdTIwMjIgSWxsdW1pbmF0ZSB1bmRlci1iYWxjb255ICYgZ3JhbmQgdGllcicsXG4gICAgZGVzY3JpcHRpb246XG4gICAgICAnVGhlIGZsYWdzaGlwIHN5bXBob255IGNvbW1pc3Npb24uIEEgZGVlcCBiYWxjb255IG92ZXJoYW5nIGNyZWF0ZXMgYW4gYWNvdXN0aWMgc2hhZG93IHVuZGVybmVhdGggd2hpbGUgaGlnaCBjb25jcmV0ZSB2YXVsdHMgcHJvZHVjZSBzdHJvbmcgbGF0ZSBlY2hvZXMuIE1hc3RlciBldmVyeSBhY291c3RpYyB0b29sLicsXG4gICAgd2lkdGhNOiAyOCxcbiAgICBoZWlnaHRNOiAxMy41LFxuICAgIGRlcHRoRXh0cnVzaW9uTTogMTgsXG4gICAgcG9seWdvbjogW1xuICAgICAgeyB4OiAwLCB5OiAxLjAgfSxcbiAgICAgIHsgeDogMjgsIHk6IDEuMCB9LFxuICAgICAgeyB4OiAyOCwgeTogOS44IH0sXG4gICAgICB7IHg6IDYuOCwgeTogMTIuMCB9LFxuICAgICAgeyB4OiA2LjgsIHk6IDEwLjYgfSxcbiAgICAgIHsgeDogMCwgeTogMTAuNiB9LFxuICAgIF0sXG4gICAgd2FsbHM6IFtcbiAgICAgIHsgaWQ6ICd2NC1jZWlsJywgYTogeyB4OiAwLCB5OiAxLjAgfSwgYjogeyB4OiAyOCwgeTogMS4wIH0sIGFscGhhOiAwLjA1LCBtYXRlcmlhbDogJ2NvbmNyZXRlJywgbW91bnRhYmxlOiB0cnVlIH0sXG4gICAgICB7IGlkOiAndjQtcmVhci11cCcsIGE6IHsgeDogMjgsIHk6IDEuMCB9LCBiOiB7IHg6IDI4LCB5OiA2LjQgfSwgYWxwaGE6IDAuMDUsIG1hdGVyaWFsOiAnY29uY3JldGUnLCBtb3VudGFibGU6IHRydWUgfSxcbiAgICAgIHsgaWQ6ICd2NC1iYWxjLXRvcCcsIGE6IHsgeDogMjgsIHk6IDYuNCB9LCBiOiB7IHg6IDE5LjYsIHk6IDcuMCB9LCBhbHBoYTogMC40MiwgbWF0ZXJpYWw6ICdiYWxjb255JywgbW91bnRhYmxlOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ3Y0LWJhbGMtZnJvbnQnLCBhOiB7IHg6IDE5LjYsIHk6IDcuMCB9LCBiOiB7IHg6IDE5LjYsIHk6IDcuNiB9LCBhbHBoYTogMC4wOCwgbWF0ZXJpYWw6ICdiYWxjb255JywgbW91bnRhYmxlOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ3Y0LWJhbGMtdW5kZXInLCBhOiB7IHg6IDE5LjYsIHk6IDcuNiB9LCBiOiB7IHg6IDI4LCB5OiA3LjIgfSwgYWxwaGE6IDAuMDgsIG1hdGVyaWFsOiAnYmFsY29ueScsIG1vdW50YWJsZTogdHJ1ZSB9LFxuICAgICAgeyBpZDogJ3Y0LXJlYXItbG8nLCBhOiB7IHg6IDI4LCB5OiA3LjIgfSwgYjogeyB4OiAyOCwgeTogOS44IH0sIGFscGhhOiAwLjA1LCBtYXRlcmlhbDogJ2NvbmNyZXRlJywgbW91bnRhYmxlOiB0cnVlIH0sXG4gICAgICB7IGlkOiAndjQtc2VhdCcsIGE6IHsgeDogMjgsIHk6IDkuOCB9LCBiOiB7IHg6IDYuOCwgeTogMTIuMCB9LCBhbHBoYTogMC40NCwgbWF0ZXJpYWw6ICdzZWF0aW5nJywgbW91bnRhYmxlOiBmYWxzZSB9LFxuICAgICAgeyBpZDogJ3Y0LXJpc2VyJywgYTogeyB4OiA2LjgsIHk6IDEyLjAgfSwgYjogeyB4OiA2LjgsIHk6IDEwLjYgfSwgYWxwaGE6IDAuMTQsIG1hdGVyaWFsOiAnc3RhZ2UnLCBtb3VudGFibGU6IGZhbHNlIH0sXG4gICAgICB7IGlkOiAndjQtc3RhZ2UnLCBhOiB7IHg6IDYuOCwgeTogMTAuNiB9LCBiOiB7IHg6IDAsIHk6IDEwLjYgfSwgYWxwaGE6IDAuMTYsIG1hdGVyaWFsOiAnc3RhZ2UnLCBtb3VudGFibGU6IGZhbHNlIH0sXG4gICAgICB7IGlkOiAndjQtbGVmdCcsIGE6IHsgeDogMCwgeTogMTAuNiB9LCBiOiB7IHg6IDAsIHk6IDEuMCB9LCBhbHBoYTogMC4wNSwgbWF0ZXJpYWw6ICdibGVlZCcsIG1vdW50YWJsZTogdHJ1ZSB9LFxuICAgIF0sXG4gICAgc3RhZ2VTb3VyY2U6IHsgeDogMy41LCB5OiA5LjAgfSxcbiAgICBlbWl0QW5nbGVNaW5EZWc6IC02NSxcbiAgICBlbWl0QW5nbGVNYXhEZWc6IDE0LFxuICAgIGxpc3RlbmVyczogW1xuICAgICAgeyBpZDogJ3oxJywgbmFtZTogJ09yY2hlc3RyYScsIHBvczogeyB4OiAxMS40LCB5OiAxMC4yIH0sIHJhZGl1c006IDEuMzUsIG1pbkRiOiA2NiB9LFxuICAgICAgeyBpZDogJ3oyJywgbmFtZTogJ1VuZGVyIEJhbGNvbnknLCBwb3M6IHsgeDogMjMuMiwgeTogOS4xIH0sIHJhZGl1c006IDEuMzUsIG1pbkRiOiA2MyB9LFxuICAgICAgeyBpZDogJ3ozJywgbmFtZTogJ0dyYW5kIFRpZXInLCBwb3M6IHsgeDogMjMuNiwgeTogNS40IH0sIHJhZGl1c006IDEuMzUsIG1pbkRiOiA2NCB9LFxuICAgIF0sXG4gICAgcnVtYmxlU291cmNlczogW1xuICAgICAge1xuICAgICAgICBpZDogJ3IxJyxcbiAgICAgICAgd2FsbElkOiAndjQtbGVmdCcsXG4gICAgICAgIHBvczogeyB4OiAwLCB5OiA1LjggfSxcbiAgICAgICAgbm9ybWFsOiB7IHg6IDEsIHk6IDAgfSxcbiAgICAgICAgc3RyZW5ndGhEYjogNTQsXG4gICAgICAgIGxhYmVsOiAnUEVSQ1VTU0lPTiBTVFVESU8nLFxuICAgICAgICByb29tUmVjdDogeyB4OiAtMy42LCB5OiAxLjAsIHc6IDMuNiwgaDogOS42IH0sXG4gICAgICB9LFxuICAgIF0sXG4gICAgYnVkZ2V0UGFuZWxzOiAxMixcbiAgICBwYXJQYW5lbHM6IDcsXG4gICAgdGFyZ2V0czoge1xuICAgICAgcnQ2ME1pbjogMS4yNSxcbiAgICAgIHJ0NjBNYXg6IDIuMDUsXG4gICAgICBjbGFyaXR5TWluOiA3MixcbiAgICAgIG1heFJ1bWJsZURiOiAzNSxcbiAgICAgIG1heFNsYXBCYWNrOiAwLFxuICAgICAgbWF4RGVhZFNwb3RzOiAwLFxuICAgIH0sXG4gICAgc2VhdGluZ1RpZXJzOiBbXG4gICAgICB7IHgxOiA4LjUsIHkxOiAxMS44LCB4MjogMTcuNSwgeTI6IDEwLjg1IH0sXG4gICAgICB7IHgxOiAxOS44LCB5MTogMTAuNiwgeDI6IDI2LjgsIHkyOiA5LjkgfSxcbiAgICBdLFxuICAgIGJhbGNvbnlTbGFiOiBbXG4gICAgICB7IHg6IDE5LjYsIHk6IDcuMCB9LFxuICAgICAgeyB4OiAyOCwgeTogNi40IH0sXG4gICAgICB7IHg6IDI4LCB5OiA3LjIgfSxcbiAgICAgIHsgeDogMTkuNiwgeTogNy42IH0sXG4gICAgXSxcbiAgfSxcbl07XG4iLCAiaW1wb3J0IHR5cGUge1xuICBBY291c3RpY0FuYWx5c2lzLFxuICBIZWF0TWFwR3JpZCxcbiAgSW1wdWxzZVNwaWtlLFxuICBQbGFjZWRQYW5lbCxcbiAgUmF5U2VnbWVudCxcbiAgVmVjMixcbiAgVmVudWVDb25maWcsXG4gIFdhbGxTZWdtZW50LFxuICBab25lTWV0cmljcyxcbn0gZnJvbSAnLi4vdHlwZXMnO1xuaW1wb3J0IHsgUEFORUxfU1BFQ1MgfSBmcm9tICcuL3ZlbnVlcyc7XG5cbmV4cG9ydCBjb25zdCBTUEVFRF9PRl9TT1VORCA9IDM0MzsgLy8gbS9zXG5jb25zdCBNQVhfQk9VTkNFUyA9IDQ7XG5jb25zdCBNSU5fRU5FUkdZID0gMC4wNDU7XG5jb25zdCBOVU1fUFJJTUFSWV9SQVlTID0gNDY7XG5jb25zdCBTTEFQX0JBQ0tfREVMQVlfTVMgPSA1MDtcbmNvbnN0IFNMQVBfQkFDS19FTkVSR1lfVEhSRVNIT0xEID0gMC4yNDtcblxuaW50ZXJmYWNlIFN1cmZhY2VTZWdtZW50IHtcbiAgYTogVmVjMjtcbiAgYjogVmVjMjtcbiAgYWxwaGE6IG51bWJlcjtcbiAgc2NhdHRlckNvdW50OiBudW1iZXI7XG4gIGtpbmQ6ICd3YWxsJyB8ICdmYWJyaWMnIHwgJ2RpZmZ1c2VyJyB8ICdiYWZmbGUnIHwgJ2Jhc3N0cmFwJztcbiAgd2FsbElkPzogc3RyaW5nO1xuICBwYW5lbElkPzogc3RyaW5nO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZGlzdChhOiBWZWMyLCBiOiBWZWMyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE1hdGguaHlwb3QoYi54IC0gYS54LCBiLnkgLSBhLnkpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcGFuZWxFbmRwb2ludHMocGFuZWw6IFBsYWNlZFBhbmVsKTogeyBhOiBWZWMyOyBiOiBWZWMyIH0ge1xuICBjb25zdCBoYWxmID0gcGFuZWwubGVuZ3RoTSAqIDAuNTtcbiAgY29uc3QgZHggPSBNYXRoLmNvcyhwYW5lbC5hbmdsZVJhZCkgKiBoYWxmO1xuICBjb25zdCBkeSA9IE1hdGguc2luKHBhbmVsLmFuZ2xlUmFkKSAqIGhhbGY7XG4gIHJldHVybiB7XG4gICAgYTogeyB4OiBwYW5lbC54IC0gZHgsIHk6IHBhbmVsLnkgLSBkeSB9LFxuICAgIGI6IHsgeDogcGFuZWwueCArIGR4LCB5OiBwYW5lbC55ICsgZHkgfSxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHBvaW50VG9TZWdtZW50KFxuICBwOiBWZWMyLFxuICBhOiBWZWMyLFxuICBiOiBWZWMyXG4pOiB7IGRpc3Q6IG51bWJlcjsgY2xvc2VzdDogVmVjMjsgdDogbnVtYmVyIH0ge1xuICBjb25zdCBhYnggPSBiLnggLSBhLng7XG4gIGNvbnN0IGFieSA9IGIueSAtIGEueTtcbiAgY29uc3QgbGVuU3EgPSBhYnggKiBhYnggKyBhYnkgKiBhYnk7XG4gIGlmIChsZW5TcSA8IDFlLTgpIHJldHVybiB7IGRpc3Q6IGRpc3QocCwgYSksIGNsb3Nlc3Q6IHsgLi4uYSB9LCB0OiAwIH07XG4gIGNvbnN0IHQgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCAoKHAueCAtIGEueCkgKiBhYnggKyAocC55IC0gYS55KSAqIGFieSkgLyBsZW5TcSkpO1xuICBjb25zdCBjeCA9IGEueCArIGFieCAqIHQ7XG4gIGNvbnN0IGN5ID0gYS55ICsgYWJ5ICogdDtcbiAgcmV0dXJuIHsgZGlzdDogTWF0aC5oeXBvdChwLnggLSBjeCwgcC55IC0gY3kpLCBjbG9zZXN0OiB7IHg6IGN4LCB5OiBjeSB9LCB0IH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwb2ludEluUG9seWdvbihwOiBWZWMyLCBwb2x5OiBWZWMyW10pOiBib29sZWFuIHtcbiAgbGV0IGluc2lkZSA9IGZhbHNlO1xuICBmb3IgKGxldCBpID0gMCwgaiA9IHBvbHkubGVuZ3RoIC0gMTsgaSA8IHBvbHkubGVuZ3RoOyBqID0gaSsrKSB7XG4gICAgY29uc3QgeGkgPSBwb2x5W2ldLng7XG4gICAgY29uc3QgeWkgPSBwb2x5W2ldLnk7XG4gICAgY29uc3QgeGogPSBwb2x5W2pdLng7XG4gICAgY29uc3QgeWogPSBwb2x5W2pdLnk7XG4gICAgY29uc3QgaW50ZXJzZWN0ID1cbiAgICAgIHlpID4gcC55ICE9PSB5aiA+IHAueSAmJlxuICAgICAgcC54IDwgKCh4aiAtIHhpKSAqIChwLnkgLSB5aSkpIC8gKHlqIC0geWkgKyAxZS0xMikgKyB4aTtcbiAgICBpZiAoaW50ZXJzZWN0KSBpbnNpZGUgPSAhaW5zaWRlO1xuICB9XG4gIHJldHVybiBpbnNpZGU7XG59XG5cbmZ1bmN0aW9uIHBvbHlnb25BcmVhKHBvbHk6IFZlYzJbXSk6IG51bWJlciB7XG4gIGxldCBhcmVhID0gMDtcbiAgZm9yIChsZXQgaSA9IDAsIGogPSBwb2x5Lmxlbmd0aCAtIDE7IGkgPCBwb2x5Lmxlbmd0aDsgaiA9IGkrKykge1xuICAgIGFyZWEgKz0gcG9seVtqXS54ICogcG9seVtpXS55IC0gcG9seVtpXS54ICogcG9seVtqXS55O1xuICB9XG4gIHJldHVybiBNYXRoLmFicyhhcmVhKSAqIDAuNTtcbn1cblxuLyoqXG4gKiBTbmFwIGEgd2FsbC1tb3VudGVkIHBhbmVsIHRvIHRoZSBuZWFyZXN0IG1vdW50YWJsZSB3YWxsIHNlZ21lbnQgaWYgd2l0aGluIHNuYXBEaXN0TS5cbiAqIFJldHVybnMgdXBkYXRlZCBwb3NpdGlvbiwgYW5nbGUsIGFuZCB3YWxsSWQsIG9yIG51bGwgaWYgbm8gbW91bnRhYmxlIHdhbGwgaXMgbmVhcmJ5LlxuICovXG5leHBvcnQgZnVuY3Rpb24gc25hcFBhbmVsVG9XYWxsKFxuICB2ZW51ZTogVmVudWVDb25maWcsXG4gIHBvczogVmVjMixcbiAgbGVuZ3RoTTogbnVtYmVyLFxuICBtYXhTbmFwRGlzdE0gPSAzLjJcbik6IHsgeDogbnVtYmVyOyB5OiBudW1iZXI7IGFuZ2xlUmFkOiBudW1iZXI7IHdhbGxJZDogc3RyaW5nIH0gfCBudWxsIHtcbiAgbGV0IGJlc3RXYWxsOiBXYWxsU2VnbWVudCB8IG51bGwgPSBudWxsO1xuICBsZXQgYmVzdERpc3QgPSBtYXhTbmFwRGlzdE07XG4gIGxldCBiZXN0Q2xvc2VzdDogVmVjMiB8IG51bGwgPSBudWxsO1xuXG4gIGZvciAoY29uc3QgdyBvZiB2ZW51ZS53YWxscykge1xuICAgIGlmICghdy5tb3VudGFibGUpIGNvbnRpbnVlO1xuICAgIGNvbnN0IHJlcyA9IHBvaW50VG9TZWdtZW50KHBvcywgdy5hLCB3LmIpO1xuICAgIGlmIChyZXMuZGlzdCA8IGJlc3REaXN0KSB7XG4gICAgICBiZXN0RGlzdCA9IHJlcy5kaXN0O1xuICAgICAgYmVzdFdhbGwgPSB3O1xuICAgICAgYmVzdENsb3Nlc3QgPSByZXMuY2xvc2VzdDtcbiAgICB9XG4gIH1cbiAgaWYgKCFiZXN0V2FsbCB8fCAhYmVzdENsb3Nlc3QpIHJldHVybiBudWxsO1xuXG4gIGNvbnN0IHd4ID0gYmVzdFdhbGwuYi54IC0gYmVzdFdhbGwuYS54O1xuICBjb25zdCB3eSA9IGJlc3RXYWxsLmIueSAtIGJlc3RXYWxsLmEueTtcbiAgY29uc3Qgd2FsbExlbiA9IE1hdGguaHlwb3Qod3gsIHd5KTtcbiAgY29uc3QgdXggPSB3eCAvIHdhbGxMZW47XG4gIGNvbnN0IHV5ID0gd3kgLyB3YWxsTGVuO1xuXG4gIC8vIENsYW1wIGFsb25nIHdhbGwgc28gcGFuZWwgZG9lc24ndCBvdmVyaGFuZyBwYXN0IGNvcm5lcnNcbiAgY29uc3QgaGFsZkxlbiA9IE1hdGgubWluKGxlbmd0aE0gKiAwLjUsIHdhbGxMZW4gKiAwLjQ4KTtcbiAgY29uc3QgcHJvaiA9IChiZXN0Q2xvc2VzdC54IC0gYmVzdFdhbGwuYS54KSAqIHV4ICsgKGJlc3RDbG9zZXN0LnkgLSBiZXN0V2FsbC5hLnkpICogdXk7XG4gIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heChoYWxmTGVuLCBNYXRoLm1pbih3YWxsTGVuIC0gaGFsZkxlbiwgcHJvaikpO1xuXG4gIC8vIE9mZnNldCBzbGlnaHRseSBpbndhcmQgdG93YXJkIHJvb20gY2VudGVyIHNvIHJheSBpbnRlcnNlY3RzIHBhbmVsIGJlZm9yZSByYXcgd2FsbFxuICBsZXQgbnggPSAtdXk7XG4gIGxldCBueSA9IHV4O1xuICBjb25zdCBjeCA9IHZlbnVlLndpZHRoTSAqIDAuNTtcbiAgY29uc3QgY3kgPSB2ZW51ZS5oZWlnaHRNICogMC41O1xuICBjb25zdCBweCA9IGJlc3RXYWxsLmEueCArIHV4ICogY2xhbXBlZDtcbiAgY29uc3QgcHkgPSBiZXN0V2FsbC5hLnkgKyB1eSAqIGNsYW1wZWQ7XG4gIGlmIChueCAqIChjeCAtIHB4KSArIG55ICogKGN5IC0gcHkpIDwgMCkge1xuICAgIG54ID0gLW54O1xuICAgIG55ID0gLW55O1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICB4OiBweCArIG54ICogMC4xNCxcbiAgICB5OiBweSArIG55ICogMC4xNCxcbiAgICBhbmdsZVJhZDogTWF0aC5hdGFuMih1eSwgdXgpLFxuICAgIHdhbGxJZDogYmVzdFdhbGwuaWQsXG4gIH07XG59XG5cbmZ1bmN0aW9uIGludGVyc2VjdFJheVNlZ21lbnQoXG4gIG9yaWdpbjogVmVjMixcbiAgZGlyOiBWZWMyLFxuICBhOiBWZWMyLFxuICBiOiBWZWMyXG4pOiB7IHQ6IG51bWJlcjsgcG9pbnQ6IFZlYzI7IG5vcm1hbDogVmVjMiB9IHwgbnVsbCB7XG4gIGNvbnN0IHZ4ID0gYi54IC0gYS54O1xuICBjb25zdCB2eSA9IGIueSAtIGEueTtcbiAgY29uc3QgZGVub20gPSBkaXIueCAqIHZ5IC0gZGlyLnkgKiB2eDtcbiAgaWYgKE1hdGguYWJzKGRlbm9tKSA8IDFlLTgpIHJldHVybiBudWxsO1xuXG4gIGNvbnN0IHFweCA9IGEueCAtIG9yaWdpbi54O1xuICBjb25zdCBxcHkgPSBhLnkgLSBvcmlnaW4ueTtcbiAgY29uc3QgdCA9IChxcHggKiB2eSAtIHFweSAqIHZ4KSAvIGRlbm9tO1xuICBjb25zdCB1ID0gKHFweCAqIGRpci55IC0gcXB5ICogZGlyLngpIC8gZGVub207XG5cbiAgaWYgKHQgPiAwLjAzICYmIHUgPj0gMCAmJiB1IDw9IDEpIHtcbiAgICBjb25zdCBzZWdMZW4gPSBNYXRoLmh5cG90KHZ4LCB2eSk7XG4gICAgbGV0IG54ID0gLXZ5IC8gc2VnTGVuO1xuICAgIGxldCBueSA9IHZ4IC8gc2VnTGVuO1xuICAgIGlmIChueCAqIGRpci54ICsgbnkgKiBkaXIueSA+IDApIHtcbiAgICAgIG54ID0gLW54O1xuICAgICAgbnkgPSAtbnk7XG4gICAgfVxuICAgIHJldHVybiB7XG4gICAgICB0LFxuICAgICAgcG9pbnQ6IHsgeDogb3JpZ2luLnggKyBkaXIueCAqIHQsIHk6IG9yaWdpbi55ICsgZGlyLnkgKiB0IH0sXG4gICAgICBub3JtYWw6IHsgeDogbngsIHk6IG55IH0sXG4gICAgfTtcbiAgfVxuICByZXR1cm4gbnVsbDtcbn1cblxuZnVuY3Rpb24gYnVpbGRTdXJmYWNlcyh2ZW51ZTogVmVudWVDb25maWcsIHBhbmVsczogUGxhY2VkUGFuZWxbXSk6IFN1cmZhY2VTZWdtZW50W10ge1xuICBjb25zdCBzdXJmYWNlczogU3VyZmFjZVNlZ21lbnRbXSA9IFtdO1xuICBmb3IgKGNvbnN0IHcgb2YgdmVudWUud2FsbHMpIHtcbiAgICBzdXJmYWNlcy5wdXNoKHtcbiAgICAgIGE6IHcuYSxcbiAgICAgIGI6IHcuYixcbiAgICAgIGFscGhhOiB3LmFscGhhLFxuICAgICAgc2NhdHRlckNvdW50OiAxLFxuICAgICAga2luZDogJ3dhbGwnLFxuICAgICAgd2FsbElkOiB3LmlkLFxuICAgIH0pO1xuICB9XG4gIGZvciAoY29uc3QgcCBvZiBwYW5lbHMpIHtcbiAgICBjb25zdCBzcGVjID0gUEFORUxfU1BFQ1NbcC50eXBlXTtcbiAgICBjb25zdCB7IGEsIGIgfSA9IHBhbmVsRW5kcG9pbnRzKHApO1xuICAgIHN1cmZhY2VzLnB1c2goe1xuICAgICAgYSxcbiAgICAgIGIsXG4gICAgICBhbHBoYTogc3BlYy5hbHBoYSxcbiAgICAgIHNjYXR0ZXJDb3VudDogc3BlYy5zY2F0dGVyQ291bnQsXG4gICAgICBraW5kOiBwLnR5cGUsXG4gICAgICBwYW5lbElkOiBwLmlkLFxuICAgIH0pO1xuICB9XG4gIHJldHVybiBzdXJmYWNlcztcbn1cblxuZnVuY3Rpb24gY29tcHV0ZVNhYmluZVJUNjAodmVudWU6IFZlbnVlQ29uZmlnLCBwYW5lbHM6IFBsYWNlZFBhbmVsW10pOiBudW1iZXIge1xuICBjb25zdCBhcmVhMkQgPSBwb2x5Z29uQXJlYSh2ZW51ZS5wb2x5Z29uKTtcbiAgY29uc3Qgdm9sdW1lID0gYXJlYTJEICogdmVudWUuZGVwdGhFeHRydXNpb25NO1xuXG4gIC8vIEJhc2Ugc3VyZmFjZSBhYnNvcnB0aW9uIGZyb20gcmF3IGFyY2hpdGVjdHVyYWwgd2FsbHMgKyBzaWRlIHdhbGxzIChleHRydXNpb24gZW5kcylcbiAgbGV0IHRvdGFsQWJzb3JwdGlvbiA9IDA7XG4gIGZvciAoY29uc3QgdyBvZiB2ZW51ZS53YWxscykge1xuICAgIGNvbnN0IGxlbiA9IGRpc3Qody5hLCB3LmIpO1xuICAgIHRvdGFsQWJzb3JwdGlvbiArPSBsZW4gKiB2ZW51ZS5kZXB0aEV4dHJ1c2lvbk0gKiB3LmFscGhhO1xuICB9XG4gIC8vIFNpZGUgd2FsbHMgKDIgXHUwMEQ3IGNyb3NzLXNlY3Rpb24gYXJlYSwgbGlnaHRseSBwbGFzdGVyL2NvbmNyZXRlIFx1MDNCMSA9IDAuMDgpXG4gIHRvdGFsQWJzb3JwdGlvbiArPSAyICogYXJlYTJEICogMC4wODU7XG5cbiAgLy8gQWRkIGRlbHRhIGFic29ycHRpb24gZnJvbSBwbGFjZWQgcGFuZWxzIChyZXBsYWNpbmcgcmF3IHdhbGwgXHUwM0IxIFx1MjI0OCAwLjA1IHdpdGggcGFuZWwgXHUwM0IxKVxuICBmb3IgKGNvbnN0IHAgb2YgcGFuZWxzKSB7XG4gICAgY29uc3Qgc3BlYyA9IFBBTkVMX1NQRUNTW3AudHlwZV07XG4gICAgY29uc3QgZWZmZWN0aXZlQXJlYSA9IHAubGVuZ3RoTSAqICh2ZW51ZS5kZXB0aEV4dHJ1c2lvbk0gKiAwLjk2KTtcbiAgICBjb25zdCBkZWx0YUFscGhhID0gc3BlYy5zdXJmYWNlU25hcCA/IE1hdGgubWF4KDAuMDUsIHNwZWMuYWxwaGEgLSAwLjA1KSA6IHNwZWMuYWxwaGEgKiAxLjI1O1xuICAgIHRvdGFsQWJzb3JwdGlvbiArPSBlZmZlY3RpdmVBcmVhICogZGVsdGFBbHBoYTtcbiAgfVxuXG4gIC8vIFNhYmluZSBmb3JtdWxhOiBSVDYwID0gMC4xNjEgKiBWIC8gQVxuICBjb25zdCBydDYwID0gKDAuMTYxICogdm9sdW1lKSAvIE1hdGgubWF4KDEyLCB0b3RhbEFic29ycHRpb24pO1xuICByZXR1cm4gTWF0aC5tYXgoMC4zMiwgTWF0aC5taW4oMy40LCBydDYwKSk7XG59XG5cbmZ1bmN0aW9uIGNvbXB1dGVSdW1ibGVEYih2ZW51ZTogVmVudWVDb25maWcsIHBhbmVsczogUGxhY2VkUGFuZWxbXSk6IG51bWJlciB7XG4gIGlmICh2ZW51ZS5ydW1ibGVTb3VyY2VzLmxlbmd0aCA9PT0gMCkgcmV0dXJuIDIyO1xuXG4gIGxldCB0b3RhbFBvd2VyID0gMDtcbiAgZm9yIChjb25zdCBzcmMgb2YgdmVudWUucnVtYmxlU291cmNlcykge1xuICAgIC8vIENoZWNrIGJhc3MgdHJhcHMgJiBmYWJyaWMgcGFuZWxzIHBsYWNlZCBuZWFyL29uIHRoaXMgYmxlZWQgd2FsbFxuICAgIGxldCBhdHRlbnVhdGlvbkRiID0gMDtcbiAgICBmb3IgKGNvbnN0IHAgb2YgcGFuZWxzKSB7XG4gICAgICBjb25zdCBzcGVjID0gUEFORUxfU1BFQ1NbcC50eXBlXTtcbiAgICAgIGNvbnN0IGQgPSBkaXN0KHAsIHNyYy5wb3MpO1xuICAgICAgY29uc3Qgb25XYWxsID0gcC53YWxsSWQgPT09IHNyYy53YWxsSWQ7XG4gICAgICBpZiAob25XYWxsIHx8IGQgPCAzLjUpIHtcbiAgICAgICAgY29uc3QgcHJveGltaXR5ID0gb25XYWxsID8gMS4wIDogTWF0aC5tYXgoMC4yLCAxIC0gZCAvIDMuNSk7XG4gICAgICAgIGF0dGVudWF0aW9uRGIgKz0gc3BlYy5sb3dBbHBoYSAqIDE3LjUgKiBwcm94aW1pdHk7XG4gICAgICB9XG4gICAgfVxuICAgIGNvbnN0IGVmZmVjdGl2ZURiID0gTWF0aC5tYXgoMjAsIHNyYy5zdHJlbmd0aERiIC0gYXR0ZW51YXRpb25EYik7XG4gICAgdG90YWxQb3dlciArPSBNYXRoLnBvdygxMCwgZWZmZWN0aXZlRGIgLyAxMCk7XG4gIH1cbiAgcmV0dXJuIE1hdGgucm91bmQoMTAgKiBNYXRoLmxvZzEwKE1hdGgubWF4KDEsIHRvdGFsUG93ZXIpKSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBhbmFseXplQWNvdXN0aWNzKFxuICB2ZW51ZTogVmVudWVDb25maWcsXG4gIHBhbmVsczogUGxhY2VkUGFuZWxbXVxuKTogQWNvdXN0aWNBbmFseXNpcyB7XG4gIGNvbnN0IHN1cmZhY2VzID0gYnVpbGRTdXJmYWNlcyh2ZW51ZSwgcGFuZWxzKTtcbiAgY29uc3QgcmF5czogUmF5U2VnbWVudFtdID0gW107XG5cbiAgLy8gVHJhY2UgZmFuIG9mIHJheXMgZnJvbSBzdGFnZSBzb3VyY2VcbiAgY29uc3QgbWluUmFkID0gKHZlbnVlLmVtaXRBbmdsZU1pbkRlZyAqIE1hdGguUEkpIC8gMTgwO1xuICBjb25zdCBtYXhSYWQgPSAodmVudWUuZW1pdEFuZ2xlTWF4RGVnICogTWF0aC5QSSkgLyAxODA7XG5cbiAgaW50ZXJmYWNlIFJheUpvYiB7XG4gICAgb3JpZ2luOiBWZWMyO1xuICAgIGRpcjogVmVjMjtcbiAgICBzdGFydERpc3RNOiBudW1iZXI7XG4gICAgZW5lcmd5OiBudW1iZXI7XG4gICAgYm91bmNlOiBudW1iZXI7XG4gICAgZGlmZnVzZWQ6IGJvb2xlYW47XG4gIH1cblxuICBjb25zdCBxdWV1ZTogUmF5Sm9iW10gPSBbXTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBOVU1fUFJJTUFSWV9SQVlTOyBpKyspIHtcbiAgICBjb25zdCBmcmFjID0gaSAvIChOVU1fUFJJTUFSWV9SQVlTIC0gMSk7XG4gICAgY29uc3QgYW5nbGUgPSBtaW5SYWQgKyAobWF4UmFkIC0gbWluUmFkKSAqIGZyYWM7XG4gICAgcXVldWUucHVzaCh7XG4gICAgICBvcmlnaW46IHsgLi4udmVudWUuc3RhZ2VTb3VyY2UgfSxcbiAgICAgIGRpcjogeyB4OiBNYXRoLmNvcyhhbmdsZSksIHk6IE1hdGguc2luKGFuZ2xlKSB9LFxuICAgICAgc3RhcnREaXN0TTogMCxcbiAgICAgIGVuZXJneTogMS4wLFxuICAgICAgYm91bmNlOiAwLFxuICAgICAgZGlmZnVzZWQ6IGZhbHNlLFxuICAgIH0pO1xuICB9XG5cbiAgd2hpbGUgKHF1ZXVlLmxlbmd0aCA+IDApIHtcbiAgICBjb25zdCBqb2IgPSBxdWV1ZS5zaGlmdCgpITtcbiAgICBpZiAoam9iLmJvdW5jZSA+IE1BWF9CT1VOQ0VTIHx8IGpvYi5lbmVyZ3kgPCBNSU5fRU5FUkdZKSBjb250aW51ZTtcblxuICAgIGxldCBjbG9zZXN0VCA9IEluZmluaXR5O1xuICAgIGxldCBoaXRQb2ludDogVmVjMiB8IG51bGwgPSBudWxsO1xuICAgIGxldCBoaXROb3JtYWw6IFZlYzIgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgaGl0U3VyZmFjZTogU3VyZmFjZVNlZ21lbnQgfCBudWxsID0gbnVsbDtcblxuICAgIGZvciAoY29uc3QgcyBvZiBzdXJmYWNlcykge1xuICAgICAgY29uc3QgaGl0ID0gaW50ZXJzZWN0UmF5U2VnbWVudChqb2Iub3JpZ2luLCBqb2IuZGlyLCBzLmEsIHMuYik7XG4gICAgICBpZiAoaGl0ICYmIGhpdC50IDwgY2xvc2VzdFQpIHtcbiAgICAgICAgY2xvc2VzdFQgPSBoaXQudDtcbiAgICAgICAgaGl0UG9pbnQgPSBoaXQucG9pbnQ7XG4gICAgICAgIGhpdE5vcm1hbCA9IGhpdC5ub3JtYWw7XG4gICAgICAgIGhpdFN1cmZhY2UgPSBzO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmICghaGl0UG9pbnQgfHwgIWhpdE5vcm1hbCB8fCAhaGl0U3VyZmFjZSkgY29udGludWU7XG5cbiAgICBjb25zdCBlbmREaXN0TSA9IGpvYi5zdGFydERpc3RNICsgY2xvc2VzdFQ7XG4gICAgcmF5cy5wdXNoKHtcbiAgICAgIGE6IGpvYi5vcmlnaW4sXG4gICAgICBiOiBoaXRQb2ludCxcbiAgICAgIHN0YXJ0RGlzdE06IGpvYi5zdGFydERpc3RNLFxuICAgICAgZW5kRGlzdE0sXG4gICAgICBlbmVyZ3k6IGpvYi5lbmVyZ3ksXG4gICAgICBib3VuY2U6IGpvYi5ib3VuY2UsXG4gICAgICBkaWZmdXNlZDogam9iLmRpZmZ1c2VkLFxuICAgICAgaGl0VHlwZTogaGl0U3VyZmFjZS5raW5kLFxuICAgICAgc2xhcEJhY2tGbGFnOiBmYWxzZSxcbiAgICB9KTtcblxuICAgIGlmIChqb2IuYm91bmNlID49IE1BWF9CT1VOQ0VTKSBjb250aW51ZTtcblxuICAgIGNvbnN0IHJlZmxlY3RlZEVuZXJneSA9IGpvYi5lbmVyZ3kgKiAoMSAtIGhpdFN1cmZhY2UuYWxwaGEpO1xuICAgIGlmIChyZWZsZWN0ZWRFbmVyZ3kgPCBNSU5fRU5FUkdZKSBjb250aW51ZTtcblxuICAgIC8vIExhdyBvZiByZWZsZWN0aW9uOiByID0gZCAtIDIoZFx1MDBCN24pblxuICAgIGNvbnN0IGRvdCA9IGpvYi5kaXIueCAqIGhpdE5vcm1hbC54ICsgam9iLmRpci55ICogaGl0Tm9ybWFsLnk7XG4gICAgY29uc3QgcnggPSBqb2IuZGlyLnggLSAyICogZG90ICogaGl0Tm9ybWFsLng7XG4gICAgY29uc3QgcnkgPSBqb2IuZGlyLnkgLSAyICogZG90ICogaGl0Tm9ybWFsLnk7XG4gICAgY29uc3QgYmFzZUFuZ2xlID0gTWF0aC5hdGFuMihyeSwgcngpO1xuXG4gICAgaWYgKGhpdFN1cmZhY2Uuc2NhdHRlckNvdW50ID4gMSAmJiAham9iLmRpZmZ1c2VkKSB7XG4gICAgICAvLyBXb29kIGRpZmZ1c2VyIHNjYXR0ZXJzIGludG8gMyBzb2Z0ZXIgYmVhbXNcbiAgICAgIGNvbnN0IG9mZnNldHMgPSBbLTAuNDIsIDAsIDAuNDJdOyAvLyBcdTAwQjEyNCBkZWdcbiAgICAgIGNvbnN0IGNoaWxkRW5lcmd5ID0gKHJlZmxlY3RlZEVuZXJneSAvIG9mZnNldHMubGVuZ3RoKSAqIDEuMTU7XG4gICAgICBmb3IgKGNvbnN0IG9mZiBvZiBvZmZzZXRzKSB7XG4gICAgICAgIGNvbnN0IGFuZyA9IGJhc2VBbmdsZSArIG9mZjtcbiAgICAgICAgY29uc3QgZHggPSBNYXRoLmNvcyhhbmcpO1xuICAgICAgICBjb25zdCBkeSA9IE1hdGguc2luKGFuZyk7XG4gICAgICAgIC8vIEVuc3VyZSBzY2F0dGVyZWQgcmF5IHN0YXlzIG9uIGZyb250IHNpZGUgb2Ygbm9ybWFsXG4gICAgICAgIGlmIChkeCAqIGhpdE5vcm1hbC54ICsgZHkgKiBoaXROb3JtYWwueSA+IDAuMDgpIHtcbiAgICAgICAgICBxdWV1ZS5wdXNoKHtcbiAgICAgICAgICAgIG9yaWdpbjoge1xuICAgICAgICAgICAgICB4OiBoaXRQb2ludC54ICsgaGl0Tm9ybWFsLnggKiAwLjA0LFxuICAgICAgICAgICAgICB5OiBoaXRQb2ludC55ICsgaGl0Tm9ybWFsLnkgKiAwLjA0LFxuICAgICAgICAgICAgfSxcbiAgICAgICAgICAgIGRpcjogeyB4OiBkeCwgeTogZHkgfSxcbiAgICAgICAgICAgIHN0YXJ0RGlzdE06IGVuZERpc3RNLFxuICAgICAgICAgICAgZW5lcmd5OiBjaGlsZEVuZXJneSxcbiAgICAgICAgICAgIGJvdW5jZTogam9iLmJvdW5jZSArIDEsXG4gICAgICAgICAgICBkaWZmdXNlZDogdHJ1ZSxcbiAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICBxdWV1ZS5wdXNoKHtcbiAgICAgICAgb3JpZ2luOiB7XG4gICAgICAgICAgeDogaGl0UG9pbnQueCArIGhpdE5vcm1hbC54ICogMC4wNCxcbiAgICAgICAgICB5OiBoaXRQb2ludC55ICsgaGl0Tm9ybWFsLnkgKiAwLjA0LFxuICAgICAgICB9LFxuICAgICAgICBkaXI6IHsgeDogcngsIHk6IHJ5IH0sXG4gICAgICAgIHN0YXJ0RGlzdE06IGVuZERpc3RNLFxuICAgICAgICBlbmVyZ3k6IHJlZmxlY3RlZEVuZXJneSxcbiAgICAgICAgYm91bmNlOiBqb2IuYm91bmNlICsgMSxcbiAgICAgICAgZGlmZnVzZWQ6IGpvYi5kaWZmdXNlZCxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIC8vIEV2YWx1YXRlIFJUNjAgJiBMb3ctRW5kIFJ1bWJsZVxuICBjb25zdCBydDYwID0gY29tcHV0ZVNhYmluZVJUNjAodmVudWUsIHBhbmVscyk7XG4gIGNvbnN0IHJ1bWJsZURiID0gY29tcHV0ZVJ1bWJsZURiKHZlbnVlLCBwYW5lbHMpO1xuICBjb25zdCBydW1ibGVOb2lzZVBlbmFsdHkgPSBNYXRoLm1heCgwLCAocnVtYmxlRGIgLSAzMikgKiAwLjA0NSk7XG5cbiAgLy8gRXZhbHVhdGUgTGlzdGVuZXIgWm9uZXMgJiBJbXB1bHNlIFJlc3BvbnNlIFNwaWtlc1xuICBjb25zdCBpbXB1bHNlczogSW1wdWxzZVNwaWtlW10gPSBbXTtcbiAgY29uc3Qgem9uZXM6IFpvbmVNZXRyaWNzW10gPSBbXTtcblxuICBmb3IgKGNvbnN0IGxpc3RlbmVyIG9mIHZlbnVlLmxpc3RlbmVycykge1xuICAgIGNvbnN0IGRpcmVjdERpc3RNID0gZGlzdCh2ZW51ZS5zdGFnZVNvdXJjZSwgbGlzdGVuZXIucG9zKTtcbiAgICBjb25zdCBkaXJlY3RUaW1lTXMgPSAoZGlyZWN0RGlzdE0gLyBTUEVFRF9PRl9TT1VORCkgKiAxMDAwO1xuXG4gICAgbGV0IGVhcmx5RW5lcmd5ID0gMDtcbiAgICBsZXQgbGF0ZUVuZXJneSA9IDA7XG4gICAgbGV0IHNsYXBCYWNrQ291bnQgPSAwO1xuICAgIGxldCBtYXhTbGFwRGVsYXlNcyA9IDA7XG5cbiAgICBmb3IgKGNvbnN0IHJheSBvZiByYXlzKSB7XG4gICAgICBjb25zdCBzZWdIaXQgPSBwb2ludFRvU2VnbWVudChsaXN0ZW5lci5wb3MsIHJheS5hLCByYXkuYik7XG4gICAgICBpZiAoc2VnSGl0LmRpc3QgPD0gbGlzdGVuZXIucmFkaXVzTSkge1xuICAgICAgICBjb25zdCBoaXREaXN0TSA9IHJheS5zdGFydERpc3RNICsgZGlzdChyYXkuYSwgc2VnSGl0LmNsb3Nlc3QpO1xuICAgICAgICBjb25zdCBhcnJpdmFsTXMgPSAoaGl0RGlzdE0gLyBTUEVFRF9PRl9TT1VORCkgKiAxMDAwO1xuICAgICAgICBjb25zdCBkZWxheU1zID0gTWF0aC5tYXgoMCwgYXJyaXZhbE1zIC0gZGlyZWN0VGltZU1zKTtcblxuICAgICAgICAvLyBEaXN0YW5jZSBhdHRlbnVhdGlvbiAoaW52ZXJzZSBkaXN0YW5jZSBpbiAyRCBhY291c3RpYyBzZWN0aW9uKVxuICAgICAgICBjb25zdCBkaXN0QXR0ZW4gPSAxIC8gKDEgKyBoaXREaXN0TSAqIDAuMDQ1KTtcbiAgICAgICAgY29uc3QgZWZmZWN0aXZlRW5lcmd5ID0gcmF5LmVuZXJneSAqIGRpc3RBdHRlbjtcblxuICAgICAgICBjb25zdCBpc0RpcmVjdCA9IHJheS5ib3VuY2UgPT09IDAgJiYgZGVsYXlNcyA8IDY7XG4gICAgICAgIGNvbnN0IGlzU2xhcEJhY2sgPVxuICAgICAgICAgICFpc0RpcmVjdCAmJlxuICAgICAgICAgICFyYXkuZGlmZnVzZWQgJiZcbiAgICAgICAgICBkZWxheU1zID4gU0xBUF9CQUNLX0RFTEFZX01TICYmXG4gICAgICAgICAgZWZmZWN0aXZlRW5lcmd5ID49IFNMQVBfQkFDS19FTkVSR1lfVEhSRVNIT0xEO1xuXG4gICAgICAgIGlmIChpc1NsYXBCYWNrKSB7XG4gICAgICAgICAgc2xhcEJhY2tDb3VudCsrO1xuICAgICAgICAgIG1heFNsYXBEZWxheU1zID0gTWF0aC5tYXgobWF4U2xhcERlbGF5TXMsIGRlbGF5TXMpO1xuICAgICAgICAgIHJheS5zbGFwQmFja0ZsYWcgPSB0cnVlO1xuICAgICAgICAgIHJheS5hcnJpdmFsRGVsYXlNcyA9IE1hdGgucm91bmQoZGVsYXlNcyk7XG4gICAgICAgIH1cblxuICAgICAgICBpZiAoZGVsYXlNcyA8PSBTTEFQX0JBQ0tfREVMQVlfTVMpIHtcbiAgICAgICAgICBlYXJseUVuZXJneSArPSBlZmZlY3RpdmVFbmVyZ3k7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgbGF0ZUVuZXJneSArPSBlZmZlY3RpdmVFbmVyZ3kgKiAoaXNTbGFwQmFjayA/IDEuNSA6IDAuODUpO1xuICAgICAgICB9XG5cbiAgICAgICAgaW1wdWxzZXMucHVzaCh7XG4gICAgICAgICAgZGVsYXlNcyxcbiAgICAgICAgICBlbmVyZ3k6IE1hdGgubWluKDEsIGVmZmVjdGl2ZUVuZXJneSAqIDEuNDUpLFxuICAgICAgICAgIGlzRGlyZWN0LFxuICAgICAgICAgIGlzU2xhcEJhY2ssXG4gICAgICAgICAgZGlmZnVzZWQ6IHJheS5kaWZmdXNlZCxcbiAgICAgICAgICB6b25lSWQ6IGxpc3RlbmVyLmlkLFxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBBZGQgcmV2ZXJiZXJhbnQgdGFpbCBjb250cmlidXRpb24gc2NhbGVkIGJ5IFJUNjBcbiAgICBjb25zdCB0YWlsTGF0ZSA9IE1hdGgubWF4KDAuMDUsIChydDYwIC0gMC40NSkgKiAwLjMyKSArIHJ1bWJsZU5vaXNlUGVuYWx0eTtcbiAgICBjb25zdCB0b3RhbEVuZXJneSA9IGVhcmx5RW5lcmd5ICsgbGF0ZUVuZXJneTtcblxuICAgIC8vIFNvdW5kIFByZXNzdXJlIExldmVsIGluIGRCIChjYWxpYnJhdGVkIH41OC4uODYgZEIpXG4gICAgY29uc3QgZGIgPVxuICAgICAgdG90YWxFbmVyZ3kgPiAwLjAxXG4gICAgICAgID8gTWF0aC5taW4oOTIsIE1hdGgubWF4KDQ2LCA2MiArIDEyLjUgKiBNYXRoLmxvZzEwKHRvdGFsRW5lcmd5ICogMy44ICsgMC4xKSkpXG4gICAgICAgIDogNDg7XG5cbiAgICAvLyBDNTAgc3BlZWNoIGNsYXJpdHkgbWV0cmljOiAxMCAqIGxvZzEwKGVhcmx5IC8gKGxhdGUgKyB0YWlsKSlcbiAgICBjb25zdCBjNTBEYiA9IDEwICogTWF0aC5sb2cxMCgoZWFybHlFbmVyZ3kgKyAwLjA4KSAvIChsYXRlRW5lcmd5ICsgdGFpbExhdGUgKyAwLjA4KSk7XG4gICAgLy8gTWFwIEM1MCAoLTYgZEIgLi4gKzEwIGRCKSB0byBpbnR1aXRpdmUgQ2xhcml0eSAlICgyNSUgLi4gOTglKVxuICAgIGNvbnN0IGNsYXJpdHlQY3QgPSBNYXRoLnJvdW5kKFxuICAgICAgTWF0aC5tYXgoMTgsIE1hdGgubWluKDk5LCA1NCArIGM1MERiICogNC42IC0gc2xhcEJhY2tDb3VudCAqIDUuNSkpXG4gICAgKTtcblxuICAgIGNvbnN0IGlzRGVhZFNwb3QgPSBkYiA8IGxpc3RlbmVyLm1pbkRiIHx8IGVhcmx5RW5lcmd5IDwgMC4yMjtcbiAgICBjb25zdCBzdGF0dXM6IFpvbmVNZXRyaWNzWydzdGF0dXMnXSA9XG4gICAgICBzbGFwQmFja0NvdW50ID4gMCA/ICdzbGFwYmFjaycgOiBpc0RlYWRTcG90ID8gJ2RlYWQnIDogJ29wdGltYWwnO1xuXG4gICAgem9uZXMucHVzaCh7XG4gICAgICB6b25lSWQ6IGxpc3RlbmVyLmlkLFxuICAgICAgbmFtZTogbGlzdGVuZXIubmFtZSxcbiAgICAgIGRpcmVjdERpc3RNLFxuICAgICAgZGlyZWN0VGltZU1zLFxuICAgICAgZGI6IE1hdGgucm91bmQoZGIpLFxuICAgICAgZWFybHlFbmVyZ3ksXG4gICAgICBsYXRlRW5lcmd5LFxuICAgICAgYzUwRGI6IE51bWJlcihjNTBEYi50b0ZpeGVkKDEpKSxcbiAgICAgIGNsYXJpdHlQY3QsXG4gICAgICBzbGFwQmFja0NvdW50LFxuICAgICAgbWF4U2xhcERlbGF5TXM6IE1hdGgucm91bmQobWF4U2xhcERlbGF5TXMpLFxuICAgICAgaXNEZWFkU3BvdCxcbiAgICAgIHN0YXR1cyxcbiAgICB9KTtcbiAgfVxuXG4gIC8vIEFnZ3JlZ2F0ZSBtZXRyaWNzXG4gIGNvbnN0IGF2Z0NsYXJpdHlQY3QgPSBNYXRoLnJvdW5kKFxuICAgIHpvbmVzLnJlZHVjZSgoYWNjLCB6KSA9PiBhY2MgKyB6LmNsYXJpdHlQY3QsIDApIC8gTWF0aC5tYXgoMSwgem9uZXMubGVuZ3RoKVxuICApO1xuICBjb25zdCBhdmdDNTBEYiA9IE51bWJlcihcbiAgICAoem9uZXMucmVkdWNlKChhY2MsIHopID0+IGFjYyArIHouYzUwRGIsIDApIC8gTWF0aC5tYXgoMSwgem9uZXMubGVuZ3RoKSkudG9GaXhlZCgxKVxuICApO1xuICBjb25zdCBhdmdEYiA9IE1hdGgucm91bmQoXG4gICAgem9uZXMucmVkdWNlKChhY2MsIHopID0+IGFjYyArIHouZGIsIDApIC8gTWF0aC5tYXgoMSwgem9uZXMubGVuZ3RoKVxuICApO1xuICBjb25zdCBzbGFwQmFja1pvbmVzID0gem9uZXMuZmlsdGVyKCh6KSA9PiB6LnNsYXBCYWNrQ291bnQgPiAwKS5sZW5ndGg7XG4gIGNvbnN0IGRlYWRTcG90Wm9uZXMgPSB6b25lcy5maWx0ZXIoKHopID0+IHouaXNEZWFkU3BvdCkubGVuZ3RoO1xuXG4gIGNvbnN0IHQgPSB2ZW51ZS50YXJnZXRzO1xuICBjb25zdCBydDYwT2sgPSBydDYwID49IHQucnQ2ME1pbiAmJiBydDYwIDw9IHQucnQ2ME1heDtcbiAgY29uc3QgY2xhcml0eU9rID0gYXZnQ2xhcml0eVBjdCA+PSB0LmNsYXJpdHlNaW47XG4gIGNvbnN0IHpvbmVzT2sgPSBzbGFwQmFja1pvbmVzIDw9IHQubWF4U2xhcEJhY2sgJiYgZGVhZFNwb3Rab25lcyA8PSB0Lm1heERlYWRTcG90cztcbiAgY29uc3QgcnVtYmxlT2sgPSBydW1ibGVEYiA8PSB0Lm1heFJ1bWJsZURiO1xuICBjb25zdCBhbGxUYXJnZXRzTWV0ID0gcnQ2ME9rICYmIGNsYXJpdHlPayAmJiB6b25lc09rICYmIHJ1bWJsZU9rO1xuXG4gIC8vIFNjb3JlIDAuLjEwMCAmIFByZXN0aWdlIFN0YXJzIDAuLjNcbiAgY29uc3QgcnQ2ME1pZCA9ICh0LnJ0NjBNaW4gKyB0LnJ0NjBNYXgpICogMC41O1xuICBjb25zdCBydDYwU3BhbiA9IE1hdGgubWF4KDAuMiwgKHQucnQ2ME1heCAtIHQucnQ2ME1pbikgKiAwLjUpO1xuICBjb25zdCBydDYwU2NvcmUgPSBNYXRoLm1heCgwLCAxIC0gTWF0aC5hYnMocnQ2MCAtIHJ0NjBNaWQpIC8gKHJ0NjBTcGFuICogMi40KSkgKiAyODtcbiAgY29uc3QgY2xhcml0eVNjb3JlID0gTWF0aC5taW4oMSwgYXZnQ2xhcml0eVBjdCAvIE1hdGgubWF4KDYwLCB0LmNsYXJpdHlNaW4gKyAxMCkpICogMzI7XG4gIGNvbnN0IHpvbmVTY29yZSA9XG4gICAgTWF0aC5tYXgoMCwgMSAtIChzbGFwQmFja1pvbmVzICogMC40NSArIGRlYWRTcG90Wm9uZXMgKiAwLjQ1KSkgKiAyNTtcbiAgY29uc3QgcnVtYmxlU2NvcmUgPVxuICAgIHJ1bWJsZURiIDw9IHQubWF4UnVtYmxlRGJcbiAgICAgID8gMTVcbiAgICAgIDogTWF0aC5tYXgoMCwgMTUgLSAocnVtYmxlRGIgLSB0Lm1heFJ1bWJsZURiKSAqIDAuOSk7XG4gIGNvbnN0IG92ZXJhbGxTY29yZSA9IE1hdGgucm91bmQoXG4gICAgTWF0aC5taW4oMTAwLCBydDYwU2NvcmUgKyBjbGFyaXR5U2NvcmUgKyB6b25lU2NvcmUgKyBydW1ibGVTY29yZSlcbiAgKTtcblxuICBsZXQgc3RhcnNFYXJuZWQgPSAwO1xuICBpZiAoYWxsVGFyZ2V0c01ldCkge1xuICAgIHN0YXJzRWFybmVkID0gMTtcbiAgICBpZiAob3ZlcmFsbFNjb3JlID49IDgyIHx8IGF2Z0NsYXJpdHlQY3QgPj0gdC5jbGFyaXR5TWluICsgNSkgc3RhcnNFYXJuZWQgPSAyO1xuICAgIGlmIChcbiAgICAgIChvdmVyYWxsU2NvcmUgPj0gODggJiYgcGFuZWxzLmxlbmd0aCA8PSB2ZW51ZS5wYXJQYW5lbHMgKyAxKSB8fFxuICAgICAgKG92ZXJhbGxTY29yZSA+PSA5MiAmJiBwYW5lbHMubGVuZ3RoIDw9IHZlbnVlLmJ1ZGdldFBhbmVscylcbiAgICApIHtcbiAgICAgIHN0YXJzRWFybmVkID0gMztcbiAgICB9XG4gIH1cblxuICAvLyBCdWlsZCByZWFsLXRpbWUgRGVjaWJlbCBIZWF0IE1hcCBHcmlkXG4gIGNvbnN0IGhlYXRNYXAgPSBjb21wdXRlSGVhdE1hcEdyaWQodmVudWUsIHJheXMpO1xuXG4gIHJldHVybiB7XG4gICAgcmF5cyxcbiAgICB6b25lcyxcbiAgICBpbXB1bHNlcyxcbiAgICBydDYwOiBOdW1iZXIocnQ2MC50b0ZpeGVkKDIpKSxcbiAgICBhdmdDbGFyaXR5UGN0LFxuICAgIGF2Z0M1MERiLFxuICAgIGF2Z0RiLFxuICAgIHJ1bWJsZURiLFxuICAgIHNsYXBCYWNrWm9uZXMsXG4gICAgZGVhZFNwb3Rab25lcyxcbiAgICBydDYwT2ssXG4gICAgY2xhcml0eU9rLFxuICAgIHpvbmVzT2ssXG4gICAgcnVtYmxlT2ssXG4gICAgYWxsVGFyZ2V0c01ldCxcbiAgICBvdmVyYWxsU2NvcmUsXG4gICAgc3RhcnNFYXJuZWQsXG4gICAgaGVhdE1hcCxcbiAgfTtcbn1cblxuZnVuY3Rpb24gY29tcHV0ZUhlYXRNYXBHcmlkKHZlbnVlOiBWZW51ZUNvbmZpZywgcmF5czogUmF5U2VnbWVudFtdKTogSGVhdE1hcEdyaWQge1xuICBjb25zdCBjb2xzID0gNDI7XG4gIGNvbnN0IHJvd3MgPSAyMjtcbiAgY29uc3QgdG90YWwgPSBjb2xzICogcm93cztcbiAgY29uc3QgZGIgPSBuZXcgRmxvYXQzMkFycmF5KHRvdGFsKTtcbiAgY29uc3QgbGF0ZVJhdGlvID0gbmV3IEZsb2F0MzJBcnJheSh0b3RhbCk7XG4gIGNvbnN0IGluc2lkZSA9IG5ldyBVaW50OEFycmF5KHRvdGFsKTtcblxuICBjb25zdCBjZWxsVyA9IHZlbnVlLndpZHRoTSAvIGNvbHM7XG4gIGNvbnN0IGNlbGxIID0gdmVudWUuaGVpZ2h0TSAvIHJvd3M7XG4gIGNvbnN0IHNhbXBsZVJhZGl1cyA9IE1hdGgubWF4KGNlbGxXLCBjZWxsSCkgKiAxLjQ1O1xuXG4gIGZvciAobGV0IHIgPSAwOyByIDwgcm93czsgcisrKSB7XG4gICAgY29uc3QgcHkgPSAociArIDAuNSkgKiBjZWxsSDtcbiAgICBmb3IgKGxldCBjID0gMDsgYyA8IGNvbHM7IGMrKykge1xuICAgICAgY29uc3QgcHggPSAoYyArIDAuNSkgKiBjZWxsVztcbiAgICAgIGNvbnN0IGlkeCA9IHIgKiBjb2xzICsgYztcbiAgICAgIGNvbnN0IHA6IFZlYzIgPSB7IHg6IHB4LCB5OiBweSB9O1xuXG4gICAgICBjb25zdCBpblBvbHkgPSBwb2ludEluUG9seWdvbihwLCB2ZW51ZS5wb2x5Z29uKTtcbiAgICAgIGlmICghaW5Qb2x5KSB7XG4gICAgICAgIGluc2lkZVtpZHhdID0gMDtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBpZiAodmVudWUuYmFsY29ueVNsYWIgJiYgcG9pbnRJblBvbHlnb24ocCwgdmVudWUuYmFsY29ueVNsYWIpKSB7XG4gICAgICAgIGluc2lkZVtpZHhdID0gMDtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBpbnNpZGVbaWR4XSA9IDE7XG5cbiAgICAgIGNvbnN0IGRpcmVjdERpc3QgPSBkaXN0KHZlbnVlLnN0YWdlU291cmNlLCBwKTtcbiAgICAgIGNvbnN0IGRpcmVjdE1zID0gKGRpcmVjdERpc3QgLyBTUEVFRF9PRl9TT1VORCkgKiAxMDAwO1xuXG4gICAgICBsZXQgZWFybHlFID0gMDtcbiAgICAgIGxldCBsYXRlRSA9IDA7XG4gICAgICBsZXQgc2xhcEJvb3N0ID0gMDtcblxuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCByYXlzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHJheSA9IHJheXNbaV07XG4gICAgICAgIC8vIFF1aWNrIEFBQkIgcmVqZWN0XG4gICAgICAgIGNvbnN0IG1pblggPSBNYXRoLm1pbihyYXkuYS54LCByYXkuYi54KSAtIHNhbXBsZVJhZGl1cztcbiAgICAgICAgY29uc3QgbWF4WCA9IE1hdGgubWF4KHJheS5hLngsIHJheS5iLngpICsgc2FtcGxlUmFkaXVzO1xuICAgICAgICBpZiAocHggPCBtaW5YIHx8IHB4ID4gbWF4WCkgY29udGludWU7XG4gICAgICAgIGNvbnN0IG1pblkgPSBNYXRoLm1pbihyYXkuYS55LCByYXkuYi55KSAtIHNhbXBsZVJhZGl1cztcbiAgICAgICAgY29uc3QgbWF4WSA9IE1hdGgubWF4KHJheS5hLnksIHJheS5iLnkpICsgc2FtcGxlUmFkaXVzO1xuICAgICAgICBpZiAocHkgPCBtaW5ZIHx8IHB5ID4gbWF4WSkgY29udGludWU7XG5cbiAgICAgICAgY29uc3Qgc2VnID0gcG9pbnRUb1NlZ21lbnQocCwgcmF5LmEsIHJheS5iKTtcbiAgICAgICAgaWYgKHNlZy5kaXN0IDw9IHNhbXBsZVJhZGl1cykge1xuICAgICAgICAgIGNvbnN0IHcgPSAxIC0gc2VnLmRpc3QgLyBzYW1wbGVSYWRpdXM7XG4gICAgICAgICAgY29uc3QgaGl0RGlzdCA9IHJheS5zdGFydERpc3RNICsgZGlzdChyYXkuYSwgc2VnLmNsb3Nlc3QpO1xuICAgICAgICAgIGNvbnN0IGRlbGF5TXMgPSBNYXRoLm1heCgwLCAoaGl0RGlzdCAvIFNQRUVEX09GX1NPVU5EKSAqIDEwMDAgLSBkaXJlY3RNcyk7XG4gICAgICAgICAgY29uc3QgZSA9IHJheS5lbmVyZ3kgKiB3ICogKDEgLyAoMSArIGhpdERpc3QgKiAwLjA0NSkpO1xuICAgICAgICAgIGlmIChkZWxheU1zIDw9IFNMQVBfQkFDS19ERUxBWV9NUykge1xuICAgICAgICAgICAgZWFybHlFICs9IGU7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGxhdGVFICs9IGU7XG4gICAgICAgICAgICBpZiAoIXJheS5kaWZmdXNlZCAmJiByYXkuZW5lcmd5ID4gMC4zNSkge1xuICAgICAgICAgICAgICBzbGFwQm9vc3QgKz0gZSAqIDEuMztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY29uc3QgdG90ID0gZWFybHlFICsgbGF0ZUU7XG4gICAgICBkYltpZHhdID0gdG90ID4gMC4wMSA/IE1hdGgubWluKDkwLCBNYXRoLm1heCg0OCwgNjAgKyAxMyAqIE1hdGgubG9nMTAodG90ICogMy4yICsgMC4xKSkpIDogNTA7XG4gICAgICBsYXRlUmF0aW9baWR4XSA9IHRvdCA+IDAuMDIgPyBNYXRoLm1pbigxLCAobGF0ZUUgKyBzbGFwQm9vc3QpIC8gKHRvdCArIDAuMTUpKSA6IDA7XG4gICAgfVxuICB9XG5cbiAgcmV0dXJuIHsgY29scywgcm93cywgd2lkdGhNOiB2ZW51ZS53aWR0aE0sIGhlaWdodE06IHZlbnVlLmhlaWdodE0sIGRiLCBsYXRlUmF0aW8sIGluc2lkZSB9O1xufVxuIiwgImltcG9ydCB0eXBlIHtcbiAgQWNvdXN0aWNBbmFseXNpcyxcbiAgQWN0aXZlUHVsc2UsXG4gIFBhbmVsVHlwZSxcbiAgUGxhY2VkUGFuZWwsXG4gIFZlYzIsXG4gIFZlbnVlQ29uZmlnLFxufSBmcm9tICcuLi90eXBlcyc7XG5pbXBvcnQgeyBQQU5FTF9TUEVDUyB9IGZyb20gJy4uL3NpbXVsYXRpb24vdmVudWVzJztcbmltcG9ydCB7IHBhbmVsRW5kcG9pbnRzIH0gZnJvbSAnLi4vc2ltdWxhdGlvbi9hY291c3RpY3MnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFZpZXdwb3J0VHJhbnNmb3JtIHtcbiAgc2NhbGU6IG51bWJlcjsgICAgIC8vIHBpeGVscyBwZXIgbWV0ZXJcbiAgb2Zmc2V0WDogbnVtYmVyOyAgIC8vIHdvcmxkICgwLDApIC0+IHNjcmVlbiBYXG4gIG9mZnNldFk6IG51bWJlcjsgICAvLyB3b3JsZCAoMCwwKSAtPiBzY3JlZW4gWVxuICB3aWR0aDogbnVtYmVyO1xuICBoZWlnaHQ6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSZW5kZXJPcHRpb25zIHtcbiAgdmVudWU6IFZlbnVlQ29uZmlnO1xuICBwYW5lbHM6IFBsYWNlZFBhbmVsW107XG4gIGFuYWx5c2lzOiBBY291c3RpY0FuYWx5c2lzO1xuICBwdWxzZTogQWN0aXZlUHVsc2U7XG4gIHRpbWVTZWM6IG51bWJlcjtcbiAgaGVhdE1hcFZpc2libGU6IGJvb2xlYW47XG4gIHNlbGVjdGVkUGFuZWxJZDogc3RyaW5nIHwgbnVsbDtcbiAgaG92ZXJHaG9zdDoge1xuICAgIHR5cGU6IFBhbmVsVHlwZTtcbiAgICB4OiBudW1iZXI7XG4gICAgeTogbnVtYmVyO1xuICAgIGFuZ2xlUmFkOiBudW1iZXI7XG4gICAgdmFsaWQ6IGJvb2xlYW47XG4gIH0gfCBudWxsO1xuICBpc1RpdGxlTW9kZTogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGNsYXNzIEJsdWVwcmludFJlbmRlcmVyIHtcbiAgcHJpdmF0ZSBoZWF0Q2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBoZWF0Q3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gIHByaXZhdGUgbGFzdEhlYXRSZWY6IEZsb2F0MzJBcnJheSB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuaGVhdENhbnZhcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICAgIHRoaXMuaGVhdENhbnZhcy53aWR0aCA9IDQyO1xuICAgIHRoaXMuaGVhdENhbnZhcy5oZWlnaHQgPSAyMjtcbiAgICBjb25zdCBjdHggPSB0aGlzLmhlYXRDYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCdGYWlsZWQgdG8gY3JlYXRlIG9mZnNjcmVlbiBoZWF0bWFwIGNvbnRleHQnKTtcbiAgICB0aGlzLmhlYXRDdHggPSBjdHg7XG4gIH1cblxuICBjb21wdXRlVHJhbnNmb3JtKFxuICAgIGNhbnZhc1c6IG51bWJlcixcbiAgICBjYW52YXNIOiBudW1iZXIsXG4gICAgdmVudWU6IFZlbnVlQ29uZmlnLFxuICAgIGlzVGl0bGVNb2RlOiBib29sZWFuXG4gICk6IFZpZXdwb3J0VHJhbnNmb3JtIHtcbiAgICBjb25zdCBoYXNMZWZ0Um9vbSA9IHZlbnVlLnJ1bWJsZVNvdXJjZXMuc29tZSgocikgPT4gci5yb29tUmVjdC54IDwgMCk7XG4gICAgY29uc3QgaGFzUmlnaHRSb29tID0gdmVudWUucnVtYmxlU291cmNlcy5zb21lKChyKSA9PiByLnJvb21SZWN0LnggPj0gdmVudWUud2lkdGhNKTtcbiAgICBjb25zdCBleHRyYUxlZnRNID0gaGFzTGVmdFJvb20gPyA0LjAgOiAxLjA7XG4gICAgY29uc3QgZXh0cmFSaWdodE0gPSBoYXNSaWdodFJvb20gPyAzLjggOiAxLjI7XG4gICAgY29uc3QgdG90YWxXID0gdmVudWUud2lkdGhNICsgZXh0cmFMZWZ0TSArIGV4dHJhUmlnaHRNO1xuICAgIGNvbnN0IHRvdGFsSCA9IHZlbnVlLmhlaWdodE0gKyAxLjQ7XG5cbiAgICBjb25zdCB0b3BQYWQgPSBpc1RpdGxlTW9kZSA/IDQ4IDogY2FudmFzSCA8IDQ2MCA/IDY4IDogMTE2O1xuICAgIGNvbnN0IGJvdHRvbVBhZCA9IGlzVGl0bGVNb2RlID8gNDggOiBjYW52YXNIIDwgNDYwID8gNzQgOiAxMDA7XG4gICAgY29uc3Qgc2lkZVBhZCA9IGNhbnZhc1cgPCA3MDAgPyAxNiA6IDM2O1xuXG4gICAgY29uc3QgYXZhaWxXID0gTWF0aC5tYXgoMjAwLCBjYW52YXNXIC0gc2lkZVBhZCAqIDIpO1xuICAgIGNvbnN0IGF2YWlsSCA9IE1hdGgubWF4KDE2MCwgY2FudmFzSCAtIHRvcFBhZCAtIGJvdHRvbVBhZCk7XG5cbiAgICBjb25zdCBzY2FsZSA9IE1hdGgubWluKGF2YWlsVyAvIHRvdGFsVywgYXZhaWxIIC8gdG90YWxIKTtcbiAgICBjb25zdCBkcmF3blcgPSB0b3RhbFcgKiBzY2FsZTtcbiAgICBjb25zdCBkcmF3bkggPSB0b3RhbEggKiBzY2FsZTtcblxuICAgIGNvbnN0IG9mZnNldFggPSAoY2FudmFzVyAtIGRyYXduVykgKiAwLjUgKyBleHRyYUxlZnRNICogc2NhbGU7XG4gICAgY29uc3Qgb2Zmc2V0WSA9IHRvcFBhZCArIChhdmFpbEggLSBkcmF3bkgpICogMC41ICsgMC42ICogc2NhbGU7XG5cbiAgICByZXR1cm4geyBzY2FsZSwgb2Zmc2V0WCwgb2Zmc2V0WSwgd2lkdGg6IGNhbnZhc1csIGhlaWdodDogY2FudmFzSCB9O1xuICB9XG5cbiAgd29ybGRUb1NjcmVlbihwOiBWZWMyLCB0ZjogVmlld3BvcnRUcmFuc2Zvcm0pOiBWZWMyIHtcbiAgICByZXR1cm4ge1xuICAgICAgeDogdGYub2Zmc2V0WCArIHAueCAqIHRmLnNjYWxlLFxuICAgICAgeTogdGYub2Zmc2V0WSArIHAueSAqIHRmLnNjYWxlLFxuICAgIH07XG4gIH1cblxuICBzY3JlZW5Ub1dvcmxkKHN4OiBudW1iZXIsIHN5OiBudW1iZXIsIHRmOiBWaWV3cG9ydFRyYW5zZm9ybSk6IFZlYzIge1xuICAgIHJldHVybiB7XG4gICAgICB4OiAoc3ggLSB0Zi5vZmZzZXRYKSAvIHRmLnNjYWxlLFxuICAgICAgeTogKHN5IC0gdGYub2Zmc2V0WSkgLyB0Zi5zY2FsZSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVIZWF0VGV4dHVyZShhbmFseXNpczogQWNvdXN0aWNBbmFseXNpcyk6IHZvaWQge1xuICAgIGNvbnN0IGhtID0gYW5hbHlzaXMuaGVhdE1hcDtcbiAgICBpZiAodGhpcy5sYXN0SGVhdFJlZiA9PT0gaG0uZGIpIHJldHVybjtcbiAgICB0aGlzLmxhc3RIZWF0UmVmID0gaG0uZGI7XG5cbiAgICBpZiAodGhpcy5oZWF0Q2FudmFzLndpZHRoICE9PSBobS5jb2xzIHx8IHRoaXMuaGVhdENhbnZhcy5oZWlnaHQgIT09IGhtLnJvd3MpIHtcbiAgICAgIHRoaXMuaGVhdENhbnZhcy53aWR0aCA9IGhtLmNvbHM7XG4gICAgICB0aGlzLmhlYXRDYW52YXMuaGVpZ2h0ID0gaG0ucm93cztcbiAgICB9XG5cbiAgICBjb25zdCBpbWcgPSB0aGlzLmhlYXRDdHguY3JlYXRlSW1hZ2VEYXRhKGhtLmNvbHMsIGhtLnJvd3MpO1xuICAgIGNvbnN0IGRhdGEgPSBpbWcuZGF0YTtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgaG0uY29scyAqIGhtLnJvd3M7IGkrKykge1xuICAgICAgY29uc3QgbyA9IGkgKiA0O1xuICAgICAgaWYgKCFobS5pbnNpZGVbaV0pIHtcbiAgICAgICAgZGF0YVtvICsgM10gPSAwO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgY29uc3QgZGJWYWwgPSBobS5kYltpXTtcbiAgICAgIGNvbnN0IGxhdGUgPSBobS5sYXRlUmF0aW9baV07XG5cbiAgICAgIGxldCByID0gMDtcbiAgICAgIGxldCBnID0gMDtcbiAgICAgIGxldCBiID0gMDtcbiAgICAgIGxldCBhID0gMTUwO1xuXG4gICAgICBpZiAobGF0ZSA+IDAuNDIgJiYgZGJWYWwgPiA2NCkge1xuICAgICAgICAvLyBTbGFwLWJhY2sgLyBob3QgZWNobyBpbnRlcmZlcmVuY2UgLT4gQ3JpbXNvbiAvIE1hZ2VudGFcbiAgICAgICAgY29uc3QgdCA9IE1hdGgubWluKDEsIChsYXRlIC0gMC40MikgLyAwLjQyKTtcbiAgICAgICAgciA9IE1hdGgucm91bmQoMjM1ICsgMjAgKiB0KTtcbiAgICAgICAgZyA9IE1hdGgucm91bmQoNzIgLSAyMiAqIHQpO1xuICAgICAgICBiID0gTWF0aC5yb3VuZCgxMzAgKyAxMDAgKiB0KTtcbiAgICAgICAgYSA9IE1hdGgucm91bmQoMTI1ICsgNjUgKiB0KTtcbiAgICAgIH0gZWxzZSBpZiAoZGJWYWwgPCA2My41KSB7XG4gICAgICAgIC8vIERlYWQgc3BvdCAtPiBDb29sIGRlZXAgaW5kaWdvL2JsdWVcbiAgICAgICAgY29uc3QgdCA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIChkYlZhbCAtIDUwKSAvIDEzLjUpKTtcbiAgICAgICAgciA9IE1hdGgucm91bmQoMTggKyAyNCAqIHQpO1xuICAgICAgICBnID0gTWF0aC5yb3VuZCg0OCArIDc1ICogdCk7XG4gICAgICAgIGIgPSBNYXRoLnJvdW5kKDE1MCArIDg1ICogdCk7XG4gICAgICAgIGEgPSBNYXRoLnJvdW5kKDE1NSAtIDMwICogdCk7XG4gICAgICB9IGVsc2UgaWYgKGRiVmFsIDw9IDc5KSB7XG4gICAgICAgIC8vIE9wdGltYWwgY2xhcml0eSAtPiBFbWVyYWxkIHRvIHdhcm0gZ29sZFxuICAgICAgICBjb25zdCB0ID0gKGRiVmFsIC0gNjMuNSkgLyAxNS41O1xuICAgICAgICByID0gTWF0aC5yb3VuZCgzMiArIDE5NSAqIHQpO1xuICAgICAgICBnID0gTWF0aC5yb3VuZCgyMDUgLSAyMCAqIHQpO1xuICAgICAgICBiID0gTWF0aC5yb3VuZCgxNjUgLSAxMjUgKiB0KTtcbiAgICAgICAgYSA9IDEyODtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIFZlcnkgbG91ZCAvIG5lYXIgc3RhZ2UgLT4gV2FybSBnb2xkIHRvIGNvcmFsXG4gICAgICAgIGNvbnN0IHQgPSBNYXRoLm1pbigxLCAoZGJWYWwgLSA3OSkgLyAxMCk7XG4gICAgICAgIHIgPSBNYXRoLnJvdW5kKDI0MCArIDE1ICogdCk7XG4gICAgICAgIGcgPSBNYXRoLnJvdW5kKDE3NSAtIDg1ICogdCk7XG4gICAgICAgIGIgPSBNYXRoLnJvdW5kKDUyICsgNDAgKiB0KTtcbiAgICAgICAgYSA9IDE0MDtcbiAgICAgIH1cblxuICAgICAgZGF0YVtvXSA9IHI7XG4gICAgICBkYXRhW28gKyAxXSA9IGc7XG4gICAgICBkYXRhW28gKyAyXSA9IGI7XG4gICAgICBkYXRhW28gKyAzXSA9IGE7XG4gICAgfVxuXG4gICAgdGhpcy5oZWF0Q3R4LnB1dEltYWdlRGF0YShpbWcsIDAsIDApO1xuICB9XG5cbiAgcmVuZGVyKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHRmOiBWaWV3cG9ydFRyYW5zZm9ybSxcbiAgICBvcHRzOiBSZW5kZXJPcHRpb25zXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHsgdmVudWUsIHBhbmVscywgYW5hbHlzaXMsIHB1bHNlLCB0aW1lU2VjLCBoZWF0TWFwVmlzaWJsZSwgc2VsZWN0ZWRQYW5lbElkLCBob3Zlckdob3N0LCBpc1RpdGxlTW9kZSB9ID0gb3B0cztcblxuICAgIC8vIDEuIERlZXAgc2xhdGUgYXJjaGl0ZWN0dXJhbCBiYWNrZ3JvdW5kXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMEQxMzFGJztcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGYud2lkdGgsIHRmLmhlaWdodCk7XG5cbiAgICAvLyBTdWJ0bGUgcmFkaWFsIGJsdWVwcmludCB2aWduZXR0ZSBnbG93XG4gICAgY29uc3QgYmdHcmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KFxuICAgICAgdGYud2lkdGggKiAwLjQ1LFxuICAgICAgdGYuaGVpZ2h0ICogMC41LFxuICAgICAgNDAsXG4gICAgICB0Zi53aWR0aCAqIDAuNSxcbiAgICAgIHRmLmhlaWdodCAqIDAuNSxcbiAgICAgIE1hdGgubWF4KHRmLndpZHRoLCB0Zi5oZWlnaHQpICogMC43MlxuICAgICk7XG4gICAgYmdHcmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgyNCwgNDYsIDc4LCAwLjM0KScpO1xuICAgIGJnR3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoNiwgMTAsIDE4LCAwLjQ1KScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBiZ0dyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHRmLndpZHRoLCB0Zi5oZWlnaHQpO1xuXG4gICAgLy8gMi4gQ3Jpc3AgQmx1ZXByaW50IEdyaWQgJiBNZXRlciBEaW1lbnNpb24gTGluZXNcbiAgICB0aGlzLmRyYXdCbHVlcHJpbnRHcmlkKGN0eCwgdGYsIHZlbnVlKTtcblxuICAgIC8vIDMuIEFkamFjZW50IFJ1bWJsZSBSb29tcyAmIExvdy1FbmQgQmxlZWQgV2F2ZXNcbiAgICB0aGlzLmRyYXdSdW1ibGVSb29tcyhjdHgsIHRmLCB2ZW51ZSwgYW5hbHlzaXMsIHRpbWVTZWMpO1xuXG4gICAgLy8gNC4gQXVkaXRvcml1bSBJbnRlcmlvciBGaWxsICYgRGVjaWJlbCBIZWF0IE1hcFxuICAgIGN0eC5zYXZlKCk7XG4gICAgdGhpcy50cmFjZVZlbnVlUG9seWdvbihjdHgsIHRmLCB2ZW51ZS5wb2x5Z29uKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTUsIDI1LCA0MiwgMC44OCknO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LmNsaXAoKTtcblxuICAgIGlmIChoZWF0TWFwVmlzaWJsZSkge1xuICAgICAgdGhpcy51cGRhdGVIZWF0VGV4dHVyZShhbmFseXNpcyk7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LmltYWdlU21vb3RoaW5nRW5hYmxlZCA9IHRydWU7XG4gICAgICBjdHguaW1hZ2VTbW9vdGhpbmdRdWFsaXR5ID0gJ2hpZ2gnO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMC42MjtcbiAgICAgIGN0eC5kcmF3SW1hZ2UoXG4gICAgICAgIHRoaXMuaGVhdENhbnZhcyxcbiAgICAgICAgdGYub2Zmc2V0WCxcbiAgICAgICAgdGYub2Zmc2V0WSxcbiAgICAgICAgdmVudWUud2lkdGhNICogdGYuc2NhbGUsXG4gICAgICAgIHZlbnVlLmhlaWdodE0gKiB0Zi5zY2FsZVxuICAgICAgKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gU3VidGxlIGludGVyaW9yIDFtIHJlZmVyZW5jZSBjcm9zc2hhaXJzXG4gICAgdGhpcy5kcmF3SW50ZXJpb3JHcmlkKGN0eCwgdGYsIHZlbnVlKTtcblxuICAgIC8vIDUuIFRpZXJlZCBTZWF0aW5nIFNpbGhvdWV0dGVzICYgU3RhZ2UgUGxhdGZvcm1cbiAgICB0aGlzLmRyYXdBcmNoaXRlY3R1cmVJbnRlcmlvcihjdHgsIHRmLCB2ZW51ZSk7XG5cbiAgICAvLyA2LiBTb3VuZCBSYXlzICYgQW5pbWF0ZWQgRXhwYW5kaW5nIFdhdmUgRnJvbnRzXG4gICAgdGhpcy5kcmF3QWNvdXN0aWNSYXlzQW5kUHVsc2UoY3R4LCB0ZiwgdmVudWUsIGFuYWx5c2lzLCBwdWxzZSwgdGltZVNlYyk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gNy4gQmFsY29ueSBDYW50aWxldmVyIFNsYWIgKGlmIHByZXNlbnQpXG4gICAgaWYgKHZlbnVlLmJhbGNvbnlTbGFiKSB7XG4gICAgICB0aGlzLmRyYXdCYWxjb255U2xhYihjdHgsIHRmLCB2ZW51ZS5iYWxjb255U2xhYik7XG4gICAgfVxuXG4gICAgLy8gOC4gQXJjaGl0ZWN0dXJhbCBPdXRlciBXYWxscyAmIEJsZWVkIFdhbGwgSW5kaWNhdG9yc1xuICAgIHRoaXMuZHJhd1ZlbnVlV2FsbHMoY3R4LCB0ZiwgdmVudWUsIGFuYWx5c2lzLCB0aW1lU2VjKTtcblxuICAgIC8vIDkuIFN0YWdlIFRyYW5zZHVjZXIgLyBTcGVha2VyIFNvdXJjZVxuICAgIHRoaXMuZHJhd1N0YWdlU291cmNlKGN0eCwgdGYsIHZlbnVlLCBwdWxzZSwgdGltZVNlYyk7XG5cbiAgICAvLyAxMC4gUGxhY2VkIEFjb3VzdGljIFBhbmVscyArIFNlbGVjdGlvbiBHaXptb1xuICAgIGZvciAoY29uc3QgcCBvZiBwYW5lbHMpIHtcbiAgICAgIHRoaXMuZHJhd1BhbmVsKGN0eCwgdGYsIHZlbnVlLCBwLCBwLmlkID09PSBzZWxlY3RlZFBhbmVsSWQsIGZhbHNlKTtcbiAgICB9XG5cbiAgICAvLyBIb3ZlciBwbGFjZW1lbnQgZ2hvc3RcbiAgICBpZiAoaG92ZXJHaG9zdCAmJiAhaXNUaXRsZU1vZGUpIHtcbiAgICAgIGNvbnN0IGdob3N0UGFuZWw6IFBsYWNlZFBhbmVsID0ge1xuICAgICAgICBpZDogJ19fZ2hvc3RfXycsXG4gICAgICAgIHR5cGU6IGhvdmVyR2hvc3QudHlwZSxcbiAgICAgICAgeDogaG92ZXJHaG9zdC54LFxuICAgICAgICB5OiBob3Zlckdob3N0LnksXG4gICAgICAgIGFuZ2xlUmFkOiBob3Zlckdob3N0LmFuZ2xlUmFkLFxuICAgICAgICBsZW5ndGhNOiBQQU5FTF9TUEVDU1tob3Zlckdob3N0LnR5cGVdLmxlbmd0aE0sXG4gICAgICB9O1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IGhvdmVyR2hvc3QudmFsaWQgPyAwLjY4IDogMC4yODtcbiAgICAgIHRoaXMuZHJhd1BhbmVsKGN0eCwgdGYsIHZlbnVlLCBnaG9zdFBhbmVsLCBmYWxzZSwgdHJ1ZSk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIDExLiBMaXN0ZW5lciBNaWNyb3Bob25lIE5vZGVzIChBdWRpZW5jZSBDaGVja3BvaW50cylcbiAgICB0aGlzLmRyYXdMaXN0ZW5lcnMoY3R4LCB0ZiwgdmVudWUsIGFuYWx5c2lzLCBwdWxzZSwgdGltZVNlYyk7XG5cbiAgICAvLyAxMi4gTGl2ZSBJbXB1bHNlIFJlc3BvbnNlIE9zY2lsbG9zY29wZSAmIEhlYXQgTWFwIExlZ2VuZCAoR2FtZXBsYXkgbW9kZSlcbiAgICBpZiAoIWlzVGl0bGVNb2RlKSB7XG4gICAgICB0aGlzLmRyYXdJbXB1bHNlT3NjaWxsb3Njb3BlKGN0eCwgdGYsIGFuYWx5c2lzKTtcbiAgICAgIGlmIChoZWF0TWFwVmlzaWJsZSkge1xuICAgICAgICB0aGlzLmRyYXdIZWF0TWFwTGVnZW5kKGN0eCwgdGYpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdHJhY2VWZW51ZVBvbHlnb24oXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgdGY6IFZpZXdwb3J0VHJhbnNmb3JtLFxuICAgIHBvbHk6IFZlYzJbXVxuICApOiB2b2lkIHtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgcG9seS5mb3JFYWNoKChwdCwgaWR4KSA9PiB7XG4gICAgICBjb25zdCBzID0gdGhpcy53b3JsZFRvU2NyZWVuKHB0LCB0Zik7XG4gICAgICBpZiAoaWR4ID09PSAwKSBjdHgubW92ZVRvKHMueCwgcy55KTtcbiAgICAgIGVsc2UgY3R4LmxpbmVUbyhzLngsIHMueSk7XG4gICAgfSk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Qmx1ZXByaW50R3JpZChcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICB0ZjogVmlld3BvcnRUcmFuc2Zvcm0sXG4gICAgdmVudWU6IFZlbnVlQ29uZmlnXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHN0ZXAxbSA9IHRmLnNjYWxlO1xuICAgIGNvbnN0IHN0YXJ0WCA9IHRmLm9mZnNldFggJSBzdGVwMW07XG4gICAgY29uc3Qgc3RhcnRZID0gdGYub2Zmc2V0WSAlIHN0ZXAxbTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgLy8gTWlub3IgMW0gZ3JpZFxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDU2LCAxODksIDI0OCwgMC4wNTUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgeCA9IHN0YXJ0WDsgeCA8IHRmLndpZHRoOyB4ICs9IHN0ZXAxbSkge1xuICAgICAgY3R4Lm1vdmVUbyh4LCAwKTtcbiAgICAgIGN0eC5saW5lVG8oeCwgdGYuaGVpZ2h0KTtcbiAgICB9XG4gICAgZm9yIChsZXQgeSA9IHN0YXJ0WTsgeSA8IHRmLmhlaWdodDsgeSArPSBzdGVwMW0pIHtcbiAgICAgIGN0eC5tb3ZlVG8oMCwgeSk7XG4gICAgICBjdHgubGluZVRvKHRmLndpZHRoLCB5KTtcbiAgICB9XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gTWFqb3IgNW0gYXJjaGl0ZWN0dXJhbCBsaW5lc1xuICAgIGNvbnN0IHN0ZXA1bSA9IHRmLnNjYWxlICogNTtcbiAgICBjb25zdCBzdGFydFg1ID0gdGYub2Zmc2V0WCAlIHN0ZXA1bTtcbiAgICBjb25zdCBzdGFydFk1ID0gdGYub2Zmc2V0WSAlIHN0ZXA1bTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSg1NiwgMTg5LCAyNDgsIDAuMTIpJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgeCA9IHN0YXJ0WDU7IHggPCB0Zi53aWR0aDsgeCArPSBzdGVwNW0pIHtcbiAgICAgIGN0eC5tb3ZlVG8oeCwgMCk7XG4gICAgICBjdHgubGluZVRvKHgsIHRmLmhlaWdodCk7XG4gICAgfVxuICAgIGZvciAobGV0IHkgPSBzdGFydFk1OyB5IDwgdGYuaGVpZ2h0OyB5ICs9IHN0ZXA1bSkge1xuICAgICAgY3R4Lm1vdmVUbygwLCB5KTtcbiAgICAgIGN0eC5saW5lVG8odGYud2lkdGgsIHkpO1xuICAgIH1cbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBUb3AgYXJjaGl0ZWN0dXJhbCBkaW1lbnNpb24gbGluZSAoMG0gLi4gd2lkdGhNKVxuICAgIGNvbnN0IGRpbVkgPSB0Zi5vZmZzZXRZICsgMC40NSAqIHRmLnNjYWxlO1xuICAgIGNvbnN0IGxlZnRYID0gdGYub2Zmc2V0WDtcbiAgICBjb25zdCByaWdodFggPSB0Zi5vZmZzZXRYICsgdmVudWUud2lkdGhNICogdGYuc2NhbGU7XG5cbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxMjUsIDIxMSwgMjUyLCAwLjM4KSc7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE0OCwgMTk3LCAyNDIsIDAuNzIpJztcbiAgICBjdHguZm9udCA9ICc2MDAgMTBweCBTcGFjZU1vbm8sIG1vbm9zcGFjZSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnYm90dG9tJztcblxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGxlZnRYLCBkaW1ZKTtcbiAgICBjdHgubGluZVRvKHJpZ2h0WCwgZGltWSk7XG4gICAgZm9yIChsZXQgbSA9IDA7IG0gPD0gdmVudWUud2lkdGhNOyBtICs9IDQpIHtcbiAgICAgIGNvbnN0IHR4ID0gdGYub2Zmc2V0WCArIG0gKiB0Zi5zY2FsZTtcbiAgICAgIGN0eC5tb3ZlVG8odHgsIGRpbVkgLSA0KTtcbiAgICAgIGN0eC5saW5lVG8odHgsIGRpbVkgKyA0KTtcbiAgICAgIGN0eC5maWxsVGV4dChgJHttfW1gLCB0eCwgZGltWSAtIDYpO1xuICAgIH1cbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0ludGVyaW9yR3JpZChcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICB0ZjogVmlld3BvcnRUcmFuc2Zvcm0sXG4gICAgdmVudWU6IFZlbnVlQ29uZmlnXG4gICk6IHZvaWQge1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTI1LCAyMTEsIDI1MiwgMC4wNiknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBmb3IgKGxldCBtID0gMjsgbSA8IHZlbnVlLndpZHRoTTsgbSArPSAyKSB7XG4gICAgICBjb25zdCB4ID0gdGYub2Zmc2V0WCArIG0gKiB0Zi5zY2FsZTtcbiAgICAgIGN0eC5tb3ZlVG8oeCwgdGYub2Zmc2V0WSk7XG4gICAgICBjdHgubGluZVRvKHgsIHRmLm9mZnNldFkgKyB2ZW51ZS5oZWlnaHRNICogdGYuc2NhbGUpO1xuICAgIH1cbiAgICBmb3IgKGxldCBtID0gMjsgbSA8IHZlbnVlLmhlaWdodE07IG0gKz0gMikge1xuICAgICAgY29uc3QgeSA9IHRmLm9mZnNldFkgKyBtICogdGYuc2NhbGU7XG4gICAgICBjdHgubW92ZVRvKHRmLm9mZnNldFgsIHkpO1xuICAgICAgY3R4LmxpbmVUbyh0Zi5vZmZzZXRYICsgdmVudWUud2lkdGhNICogdGYuc2NhbGUsIHkpO1xuICAgIH1cbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1J1bWJsZVJvb21zKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHRmOiBWaWV3cG9ydFRyYW5zZm9ybSxcbiAgICB2ZW51ZTogVmVudWVDb25maWcsXG4gICAgYW5hbHlzaXM6IEFjb3VzdGljQW5hbHlzaXMsXG4gICAgdGltZVNlYzogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGludGVuc2l0eSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIChhbmFseXNpcy5ydW1ibGVEYiAtIDI4KSAvIDI2KSk7XG5cbiAgICBmb3IgKGNvbnN0IHNyYyBvZiB2ZW51ZS5ydW1ibGVTb3VyY2VzKSB7XG4gICAgICBjb25zdCByeCA9IHRmLm9mZnNldFggKyBzcmMucm9vbVJlY3QueCAqIHRmLnNjYWxlO1xuICAgICAgY29uc3QgcnkgPSB0Zi5vZmZzZXRZICsgc3JjLnJvb21SZWN0LnkgKiB0Zi5zY2FsZTtcbiAgICAgIGNvbnN0IHJ3ID0gc3JjLnJvb21SZWN0LncgKiB0Zi5zY2FsZTtcbiAgICAgIGNvbnN0IHJoID0gc3JjLnJvb21SZWN0LmggKiB0Zi5zY2FsZTtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPVxuICAgICAgICBpbnRlbnNpdHkgPiAwLjI1XG4gICAgICAgICAgPyBgcmdiYSgxOTAsIDI0LCA2NSwgJHswLjEyICsgaW50ZW5zaXR5ICogMC4xNH0pYFxuICAgICAgICAgIDogJ3JnYmEoMjAsIDMyLCA1MiwgMC41NSknO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID1cbiAgICAgICAgaW50ZW5zaXR5ID4gMC4yNVxuICAgICAgICAgID8gYHJnYmEoMjUxLCAxMTMsIDEzMywgJHswLjM1ICsgaW50ZW5zaXR5ICogMC40NX0pYFxuICAgICAgICAgIDogJ3JnYmEoMTI1LCAyMTEsIDI1MiwgMC4yOCknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgIGN0eC5maWxsUmVjdChyeCwgcnksIHJ3LCByaCk7XG4gICAgICBjdHguc3Ryb2tlUmVjdChyeCwgcnksIHJ3LCByaCk7XG5cbiAgICAgIC8vIERpYWdvbmFsIGFyY2hpdGVjdHVyYWwgaGF0Y2ggaW5zaWRlIGFkamFjZW50IHJvb21cbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5yZWN0KHJ4LCByeSwgcncsIHJoKTtcbiAgICAgIGN0eC5jbGlwKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPVxuICAgICAgICBpbnRlbnNpdHkgPiAwLjI1XG4gICAgICAgICAgPyAncmdiYSgyNTEsIDExMywgMTMzLCAwLjE0KSdcbiAgICAgICAgICA6ICdyZ2JhKDEyNSwgMjExLCAyNTIsIDAuMDgpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgZm9yIChsZXQgZCA9IC1yaDsgZCA8IHJ3ICsgcmg7IGQgKz0gMTIpIHtcbiAgICAgICAgY3R4Lm1vdmVUbyhyeCArIGQsIHJ5KTtcbiAgICAgICAgY3R4LmxpbmVUbyhyeCArIGQgLSByaCwgcnkgKyByaCk7XG4gICAgICB9XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIFJvb20gbGFiZWxcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBpbnRlbnNpdHkgPiAwLjI1ID8gJyNGREE0QUYnIDogJyM4Q0E1QzQnO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggU3BhY2VNb25vLCBtb25vc3BhY2UnO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KHNyYy5sYWJlbCwgcnggKyBydyAqIDAuNSwgcnkgKyByaCAqIDAuNDQpO1xuICAgICAgY3R4LmZvbnQgPSAnNjAwIDlweCBTcGFjZU1vbm8sIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFRleHQoXG4gICAgICAgIGludGVuc2l0eSA+IDAuMjUgPyAnTE9XLUh6IEJMRUVEJyA6ICdJU09MQVRFRCcsXG4gICAgICAgIHJ4ICsgcncgKiAwLjUsXG4gICAgICAgIHJ5ICsgcmggKiAwLjU1XG4gICAgICApO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcblxuICAgICAgLy8gUHVsc2luZyBsb3ctZW5kIHJ1bWJsZSB3YXZlIGFyY3MgYmxlZWRpbmcgaW50byB0aGUgaGFsbFxuICAgICAgaWYgKGludGVuc2l0eSA+IDAuMTIpIHtcbiAgICAgICAgY29uc3Qgb3JpZ2luID0gdGhpcy53b3JsZFRvU2NyZWVuKHNyYy5wb3MsIHRmKTtcbiAgICAgICAgY29uc3QgZGlyQW5nbGUgPSBNYXRoLmF0YW4yKHNyYy5ub3JtYWwueSwgc3JjLm5vcm1hbC54KTtcbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgZm9yIChsZXQgayA9IDA7IGsgPCAzOyBrKyspIHtcbiAgICAgICAgICBjb25zdCBwaGFzZSA9ICh0aW1lU2VjICogMC44NSArIGsgKiAwLjMzKSAlIDE7XG4gICAgICAgICAgY29uc3QgcmFkaXVzUHggPSAoMC42ICsgcGhhc2UgKiA0LjIpICogdGYuc2NhbGU7XG4gICAgICAgICAgY29uc3QgYWxwaGEgPSAoMSAtIHBoYXNlKSAqICgwLjI1ICsgaW50ZW5zaXR5ICogMC41NSk7XG4gICAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoMjUxLCAxMTMsIDEzMywgJHthbHBoYS50b0ZpeGVkKDMpfSlgO1xuICAgICAgICAgIGN0eC5saW5lV2lkdGggPSAyLjI7XG4gICAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICAgIGN0eC5hcmMob3JpZ2luLngsIG9yaWdpbi55LCByYWRpdXNQeCwgZGlyQW5nbGUgLSAwLjcyLCBkaXJBbmdsZSArIDAuNzIpO1xuICAgICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgICAgfVxuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0FyY2hpdGVjdHVyZUludGVyaW9yKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHRmOiBWaWV3cG9ydFRyYW5zZm9ybSxcbiAgICB2ZW51ZTogVmVudWVDb25maWdcbiAgKTogdm9pZCB7XG4gICAgLy8gU3RhZ2UgZmxvb3IgaGlnaGxpZ2h0XG4gICAgY29uc3Qgc3RhZ2VXYWxsID0gdmVudWUud2FsbHMuZmluZCgodykgPT4gdy5tYXRlcmlhbCA9PT0gJ3N0YWdlJyAmJiBNYXRoLmFicyh3LmEueSAtIHcuYi55KSA8IDAuMDUpO1xuICAgIGlmIChzdGFnZVdhbGwpIHtcbiAgICAgIGNvbnN0IGEgPSB0aGlzLndvcmxkVG9TY3JlZW4oc3RhZ2VXYWxsLmEsIHRmKTtcbiAgICAgIGNvbnN0IGIgPSB0aGlzLndvcmxkVG9TY3JlZW4oc3RhZ2VXYWxsLmIsIHRmKTtcbiAgICAgIGNvbnN0IHgwID0gTWF0aC5taW4oYS54LCBiLngpO1xuICAgICAgY29uc3QgdyA9IE1hdGguYWJzKGIueCAtIGEueCk7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDU2LCAxODksIDI0OCwgMC4xMCknO1xuICAgICAgY3R4LmZpbGxSZWN0KHgwLCBhLnksIHcsIHRmLnNjYWxlICogMS40KTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxMjUsIDIxMSwgMjUyLCAwLjY1KSc7XG4gICAgICBjdHguZm9udCA9ICc3MDAgMTBweCBTcGFjZU1vbm8sIG1vbm9zcGFjZSc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHguZmlsbFRleHQoJ1NUQUdFJywgeDAgKyB3ICogMC41LCBhLnkgLSA2KTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gQ2xlYW4gYXJjaGl0ZWN0dXJhbCBzZWF0aW5nIHNpbGhvdWV0dGVzIGFsb25nIHNlYXRpbmcgdGllcnNcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0OCwgMTk3LCAyNDIsIDAuMzYpJztcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjEyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgICBmb3IgKGNvbnN0IHRpZXIgb2YgdmVudWUuc2VhdGluZ1RpZXJzKSB7XG4gICAgICBjb25zdCBjb3VudCA9IE1hdGgubWF4KDMsIE1hdGguZmxvb3IoTWF0aC5oeXBvdCh0aWVyLngyIC0gdGllci54MSwgdGllci55MiAtIHRpZXIueTEpIC8gMS4xNSkpO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHQgPSAoaSArIDAuNSkgLyBjb3VudDtcbiAgICAgICAgY29uc3Qgd3ggPSB0aWVyLngxICsgKHRpZXIueDIgLSB0aWVyLngxKSAqIHQ7XG4gICAgICAgIGNvbnN0IHd5ID0gdGllci55MSArICh0aWVyLnkyIC0gdGllci55MSkgKiB0O1xuICAgICAgICBjb25zdCBzID0gdGhpcy53b3JsZFRvU2NyZWVuKHsgeDogd3gsIHk6IHd5IH0sIHRmKTtcbiAgICAgICAgY29uc3Qgc2VhdFcgPSBNYXRoLm1heCg1LCB0Zi5zY2FsZSAqIDAuNDIpO1xuICAgICAgICBjb25zdCBzZWF0SCA9IE1hdGgubWF4KDcsIHRmLnNjYWxlICogMC41OCk7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhzLnggLSBzZWF0VyAqIDAuNSwgcy55KTtcbiAgICAgICAgY3R4LmxpbmVUbyhzLnggLSBzZWF0VyAqIDAuNSwgcy55IC0gc2VhdEggKiAwLjQ1KTtcbiAgICAgICAgY3R4LmxpbmVUbyhzLnggKyBzZWF0VyAqIDAuNDUsIHMueSAtIHNlYXRIICogMC40NSk7XG4gICAgICAgIGN0eC5saW5lVG8ocy54ICsgc2VhdFcgKiAwLjQ1LCBzLnkgLSBzZWF0SCk7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIH1cbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0JhbGNvbnlTbGFiKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHRmOiBWaWV3cG9ydFRyYW5zZm9ybSxcbiAgICBzbGFiOiBWZWMyW11cbiAgKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICB0aGlzLnRyYWNlVmVudWVQb2x5Z29uKGN0eCwgdGYsIHNsYWIpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzE4MjQzOCc7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzYwQTVGQSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdWZW51ZVdhbGxzKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHRmOiBWaWV3cG9ydFRyYW5zZm9ybSxcbiAgICB2ZW51ZTogVmVudWVDb25maWcsXG4gICAgYW5hbHlzaXM6IEFjb3VzdGljQW5hbHlzaXMsXG4gICAgdGltZVNlYzogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHJ1bWJsZUhpZ2ggPSBhbmFseXNpcy5ydW1ibGVEYiA+IHZlbnVlLnRhcmdldHMubWF4UnVtYmxlRGI7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5saW5lQ2FwID0gJ3JvdW5kJztcbiAgICBjdHgubGluZUpvaW4gPSAncm91bmQnO1xuXG4gICAgZm9yIChjb25zdCB3IG9mIHZlbnVlLndhbGxzKSB7XG4gICAgICBjb25zdCBhID0gdGhpcy53b3JsZFRvU2NyZWVuKHcuYSwgdGYpO1xuICAgICAgY29uc3QgYiA9IHRoaXMud29ybGRUb1NjcmVlbih3LmIsIHRmKTtcblxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhhLngsIGEueSk7XG4gICAgICBjdHgubGluZVRvKGIueCwgYi55KTtcblxuICAgICAgaWYgKHcubWF0ZXJpYWwgPT09ICdibGVlZCcgJiYgcnVtYmxlSGlnaCkge1xuICAgICAgICBjb25zdCBwdWxzZUdsb3cgPSAwLjY1ICsgMC4zNSAqIE1hdGguc2luKHRpbWVTZWMgKiA2LjUpO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgyNTEsIDExMywgMTMzLCAke3B1bHNlR2xvdy50b0ZpeGVkKDIpfSlgO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gNDtcbiAgICAgIH0gZWxzZSBpZiAody5tYXRlcmlhbCA9PT0gJ3NlYXRpbmcnKSB7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjNDc1NTY5JztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgICB9IGVsc2UgaWYgKHcubWF0ZXJpYWwgPT09ICdzdGFnZScpIHtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMzOEJERjgnO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMztcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjN0REM0ZDJztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgICB9XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIFN1YnRsZSBtb3VudGFibGUgc3VyZmFjZSB0aWNrIGhpbnQgb24gY29uY3JldGUvYmxlZWQgd2FsbHNcbiAgICAgIGlmICh3Lm1vdW50YWJsZSkge1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxMjUsIDIxMSwgMjUyLCAwLjIyKSc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgICBjdHguc2V0TGluZURhc2goWzQsIDZdKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgICBjdHguc2V0TGluZURhc2goW10pO1xuICAgICAgfVxuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QWNvdXN0aWNSYXlzQW5kUHVsc2UoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgdGY6IFZpZXdwb3J0VHJhbnNmb3JtLFxuICAgIHZlbnVlOiBWZW51ZUNvbmZpZyxcbiAgICBhbmFseXNpczogQWNvdXN0aWNBbmFseXNpcyxcbiAgICBwdWxzZTogQWN0aXZlUHVsc2UsXG4gICAgdGltZVNlYzogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4Lmdsb2JhbENvbXBvc2l0ZU9wZXJhdGlvbiA9ICdsaWdodGVyJztcblxuICAgIC8vIDEuIFN1YnRsZSBwZXJzaXN0ZW50IGJsdWVwcmludCByYXkgcGF0aHMgKHNvIHBsYXllciBzZWVzIHJlZmxlY3Rpb24gZ2VvbWV0cnkgbGl2ZSlcbiAgICBmb3IgKGNvbnN0IHJheSBvZiBhbmFseXNpcy5yYXlzKSB7XG4gICAgICBjb25zdCBhID0gdGhpcy53b3JsZFRvU2NyZWVuKHJheS5hLCB0Zik7XG4gICAgICBjb25zdCBiID0gdGhpcy53b3JsZFRvU2NyZWVuKHJheS5iLCB0Zik7XG5cbiAgICAgIGxldCBzdHJva2U6IHN0cmluZztcbiAgICAgIGxldCB3aWR0aCA9IDEuMTtcbiAgICAgIGlmIChyYXkuc2xhcEJhY2tGbGFnKSB7XG4gICAgICAgIGNvbnN0IGJsaW5rID0gMC40NSArIDAuMzUgKiBNYXRoLnNpbih0aW1lU2VjICogNS4yKTtcbiAgICAgICAgc3Ryb2tlID0gYHJnYmEoMjUxLCAxMTMsIDEzMywgJHtibGluay50b0ZpeGVkKDIpfSlgO1xuICAgICAgICB3aWR0aCA9IDEuOTtcbiAgICAgIH0gZWxzZSBpZiAocmF5LmJvdW5jZSA9PT0gMCkge1xuICAgICAgICBzdHJva2UgPSBgcmdiYSg1NiwgMTg5LCAyNDgsICR7KDAuMTIgKyByYXkuZW5lcmd5ICogMC4xNCkudG9GaXhlZCgyKX0pYDtcbiAgICAgIH0gZWxzZSBpZiAocmF5LmRpZmZ1c2VkKSB7XG4gICAgICAgIHN0cm9rZSA9IGByZ2JhKDI1MSwgMTkxLCAzNiwgJHsoMC4xNCArIHJheS5lbmVyZ3kgKiAwLjI4KS50b0ZpeGVkKDIpfSlgO1xuICAgICAgICB3aWR0aCA9IDEuMjU7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBzdHJva2UgPSBgcmdiYSg1MiwgMjExLCAxNTMsICR7KDAuMTAgKyByYXkuZW5lcmd5ICogMC4yMikudG9GaXhlZCgyKX0pYDtcbiAgICAgIH1cblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gc3Ryb2tlO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IHdpZHRoO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhhLngsIGEueSk7XG4gICAgICBjdHgubGluZVRvKGIueCwgYi55KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyAyLiBBbmltYXRlZCBFeHBhbmRpbmcgQ2lyY3VsYXIgV2F2ZSBGcm9udHMgJiBUcmF2ZWxpbmcgUmF5IFBhY2tldHNcbiAgICBpZiAocHVsc2UuYWN0aXZlKSB7XG4gICAgICBjb25zdCBzcmMgPSB0aGlzLndvcmxkVG9TY3JlZW4odmVudWUuc3RhZ2VTb3VyY2UsIHRmKTtcbiAgICAgIGNvbnN0IG1pblJhZCA9ICh2ZW51ZS5lbWl0QW5nbGVNaW5EZWcgKiBNYXRoLlBJKSAvIDE4MDtcbiAgICAgIGNvbnN0IG1heFJhZCA9ICh2ZW51ZS5lbWl0QW5nbGVNYXhEZWcgKiBNYXRoLlBJKSAvIDE4MDtcblxuICAgICAgLy8gVGhyZWUgbmVzdGVkIGV4cGFuZGluZyB3YXZlIGFyY3MgZnJvbSBzdGFnZVxuICAgICAgZm9yIChsZXQgcmluZyA9IDA7IHJpbmcgPCAzOyByaW5nKyspIHtcbiAgICAgICAgY29uc3QgcmluZ0Rpc3QgPSBwdWxzZS53YXZlRGlzdE0gLSByaW5nICogMS40O1xuICAgICAgICBpZiAocmluZ0Rpc3QgPD0gMC4xIHx8IHJpbmdEaXN0ID4gdmVudWUud2lkdGhNICogMS4xNSkgY29udGludWU7XG4gICAgICAgIGNvbnN0IGZhZGUgPSBNYXRoLm1heCgwLCAxIC0gcmluZ0Rpc3QgLyAodmVudWUud2lkdGhNICogMS4xNSkpO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSg1NiwgMTg5LCAyNDgsICR7KGZhZGUgKiAoMC42MiAtIHJpbmcgKiAwLjE2KSkudG9GaXhlZCgzKX0pYDtcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNiAtIHJpbmcgKiAwLjY7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhzcmMueCwgc3JjLnksIHJpbmdEaXN0ICogdGYuc2NhbGUsIG1pblJhZCwgbWF4UmFkKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuXG4gICAgICAvLyBMdW1pbm91cyBzb3VuZCBwYWNrZXRzIHJhY2luZyBhbG9uZyBlYWNoIHRyYWNlZCByYXkgc2VnbWVudFxuICAgICAgY29uc3QgdGFpbE0gPSAzLjI7XG4gICAgICBmb3IgKGNvbnN0IHJheSBvZiBhbmFseXNpcy5yYXlzKSB7XG4gICAgICAgIGlmIChwdWxzZS53YXZlRGlzdE0gPCByYXkuc3RhcnREaXN0TSkgY29udGludWU7XG4gICAgICAgIGlmIChwdWxzZS53YXZlRGlzdE0gLSB0YWlsTSA+IHJheS5lbmREaXN0TSkgY29udGludWU7XG5cbiAgICAgICAgY29uc3Qgc2VnTGVuID0gTWF0aC5tYXgoMC4wMDEsIHJheS5lbmREaXN0TSAtIHJheS5zdGFydERpc3RNKTtcbiAgICAgICAgY29uc3QgdEhlYWQgPSBNYXRoLm1pbigxLCAocHVsc2Uud2F2ZURpc3RNIC0gcmF5LnN0YXJ0RGlzdE0pIC8gc2VnTGVuKTtcbiAgICAgICAgY29uc3QgdFRhaWwgPSBNYXRoLm1heCgwLCAocHVsc2Uud2F2ZURpc3RNIC0gdGFpbE0gLSByYXkuc3RhcnREaXN0TSkgLyBzZWdMZW4pO1xuXG4gICAgICAgIGNvbnN0IGh4ID0gcmF5LmEueCArIChyYXkuYi54IC0gcmF5LmEueCkgKiB0SGVhZDtcbiAgICAgICAgY29uc3QgaHkgPSByYXkuYS55ICsgKHJheS5iLnkgLSByYXkuYS55KSAqIHRIZWFkO1xuICAgICAgICBjb25zdCB0eCA9IHJheS5hLnggKyAocmF5LmIueCAtIHJheS5hLngpICogdFRhaWw7XG4gICAgICAgIGNvbnN0IHR5ID0gcmF5LmEueSArIChyYXkuYi55IC0gcmF5LmEueSkgKiB0VGFpbDtcblxuICAgICAgICBjb25zdCBzaCA9IHRoaXMud29ybGRUb1NjcmVlbih7IHg6IGh4LCB5OiBoeSB9LCB0Zik7XG4gICAgICAgIGNvbnN0IHN0ID0gdGhpcy53b3JsZFRvU2NyZWVuKHsgeDogdHgsIHk6IHR5IH0sIHRmKTtcblxuICAgICAgICBjb25zdCBhbHBoYSA9IE1hdGgubWluKDEsIHJheS5lbmVyZ3kgKiAxLjE1KTtcbiAgICAgICAgbGV0IGNvbG9yQ29yZTogc3RyaW5nO1xuICAgICAgICBpZiAocmF5LnNsYXBCYWNrRmxhZykge1xuICAgICAgICAgIGNvbG9yQ29yZSA9IGByZ2JhKDI1NSwgOTIsIDE0OCwgJHthbHBoYS50b0ZpeGVkKDIpfSlgO1xuICAgICAgICB9IGVsc2UgaWYgKHJheS5kaWZmdXNlZCkge1xuICAgICAgICAgIGNvbG9yQ29yZSA9IGByZ2JhKDI1MywgMjI0LCA3MSwgJHthbHBoYS50b0ZpeGVkKDIpfSlgO1xuICAgICAgICB9IGVsc2UgaWYgKHJheS5ib3VuY2UgPT09IDApIHtcbiAgICAgICAgICBjb2xvckNvcmUgPSBgcmdiYSgxMjUsIDIxMSwgMjUyLCAke2FscGhhLnRvRml4ZWQoMil9KWA7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgY29sb3JDb3JlID0gYHJnYmEoNTIsIDIxMSwgMTUzLCAke2FscGhhLnRvRml4ZWQoMil9KWA7XG4gICAgICAgIH1cblxuICAgICAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHN0LngsIHN0LnksIHNoLngsIHNoLnkpO1xuICAgICAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSg1NiwgMTg5LCAyNDgsIDApJyk7XG4gICAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsIGNvbG9yQ29yZSk7XG5cbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gZ3JhZDtcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IHJheS5zbGFwQmFja0ZsYWcgPyAzLjIgOiAyLjM7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhzdC54LCBzdC55KTtcbiAgICAgICAgY3R4LmxpbmVUbyhzaC54LCBzaC55KTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAgIC8vIFNwYXJrIHJpcHBsZSByaWdodCB3aGVuIHRoZSByYXkgaGl0cyBhIHN1cmZhY2VcbiAgICAgICAgaWYgKE1hdGguYWJzKHB1bHNlLndhdmVEaXN0TSAtIHJheS5lbmREaXN0TSkgPCAwLjcgJiYgcmF5LmVuZXJneSA+IDAuMTYpIHtcbiAgICAgICAgICBjb25zdCBoaXRTID0gdGhpcy53b3JsZFRvU2NyZWVuKHJheS5iLCB0Zik7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGNvbG9yQ29yZTtcbiAgICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgICAgY3R4LmFyYyhoaXRTLngsIGhpdFMueSwgMy4yLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdTdGFnZVNvdXJjZShcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICB0ZjogVmlld3BvcnRUcmFuc2Zvcm0sXG4gICAgdmVudWU6IFZlbnVlQ29uZmlnLFxuICAgIHB1bHNlOiBBY3RpdmVQdWxzZSxcbiAgICB0aW1lU2VjOiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgcyA9IHRoaXMud29ybGRUb1NjcmVlbih2ZW51ZS5zdGFnZVNvdXJjZSwgdGYpO1xuICAgIGNvbnN0IHB1bHNlU2NhbGUgPSBwdWxzZS5hY3RpdmUgJiYgcHVsc2Uud2F2ZURpc3RNIDwgNCA/IDEgKyAoMSAtIHB1bHNlLndhdmVEaXN0TSAvIDQpICogMC40NSA6IDEgKyBNYXRoLnNpbih0aW1lU2VjICogMy4yKSAqIDAuMDY7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIC8vIE91dGVyIGhhbG9cbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KHMueCwgcy55LCAyLCBzLngsIHMueSwgMjQgKiBwdWxzZVNjYWxlKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSg1NiwgMTg5LCAyNDgsIDAuNzUpJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwKScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHMueCwgcy55LCAyNCAqIHB1bHNlU2NhbGUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gU3BlYWtlciB0cmFuc2R1Y2VyIGRpYW1vbmQvY29uZSBpY29uXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMEQxMzFGJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzM4QkRGOCc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDIuMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhzLngsIHMueSwgOSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRTBGMkZFJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhzLngsIHMueSwgMy41LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIExhYmVsXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjN0REM0ZDJztcbiAgICBjdHguZm9udCA9ICc3MDAgMTBweCBTcGFjZU1vbm8sIG1vbm9zcGFjZSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC5maWxsVGV4dCgnU09VUkNFJywgcy54LCBzLnkgLSAxNCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhbmVsKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHRmOiBWaWV3cG9ydFRyYW5zZm9ybSxcbiAgICB2ZW51ZTogVmVudWVDb25maWcsXG4gICAgcGFuZWw6IFBsYWNlZFBhbmVsLFxuICAgIHNlbGVjdGVkOiBib29sZWFuLFxuICAgIGlzR2hvc3Q6IGJvb2xlYW5cbiAgKTogdm9pZCB7XG4gICAgY29uc3Qgc3BlYyA9IFBBTkVMX1NQRUNTW3BhbmVsLnR5cGVdO1xuICAgIGNvbnN0IGNlbnRlciA9IHRoaXMud29ybGRUb1NjcmVlbih7IHg6IHBhbmVsLngsIHk6IHBhbmVsLnkgfSwgdGYpO1xuICAgIGNvbnN0IGxlblB4ID0gcGFuZWwubGVuZ3RoTSAqIHRmLnNjYWxlO1xuICAgIGNvbnN0IHRoaWNrUHggPSBNYXRoLm1heCg4LCBzcGVjLnRoaWNrbmVzc00gKiB0Zi5zY2FsZSk7XG5cbiAgICAvLyBEcmF3IHR3aW4gc3RlZWwgc3VzcGVuc2lvbiBjYWJsZXMgdXAgdG8gdGhlIGNlaWxpbmcgZm9yIENlaWxpbmcgQmFmZmxlc1xuICAgIGlmIChwYW5lbC50eXBlID09PSAnYmFmZmxlJykge1xuICAgICAgY29uc3QgeyBhLCBiIH0gPSBwYW5lbEVuZHBvaW50cyhwYW5lbCk7XG4gICAgICBjb25zdCBzYSA9IHRoaXMud29ybGRUb1NjcmVlbihhLCB0Zik7XG4gICAgICBjb25zdCBzYiA9IHRoaXMud29ybGRUb1NjcmVlbihiLCB0Zik7XG4gICAgICBjb25zdCBjZWlsWSA9IHRmLm9mZnNldFkgKyB2ZW51ZS53YWxsc1swXS5hLnkgKiB0Zi5zY2FsZTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNjcsIDI0MywgMjA4LCAwLjM1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbMywgM10pO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhzYS54LCBzYS55KTtcbiAgICAgIGN0eC5saW5lVG8oc2EueCwgTWF0aC5taW4oc2EueSwgY2VpbFkpKTtcbiAgICAgIGN0eC5tb3ZlVG8oc2IueCwgc2IueSk7XG4gICAgICBjdHgubGluZVRvKHNiLngsIE1hdGgubWluKHNiLnksIGNlaWxZKSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goW10pO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC50cmFuc2xhdGUoY2VudGVyLngsIGNlbnRlci55KTtcbiAgICBjdHgucm90YXRlKHBhbmVsLmFuZ2xlUmFkKTtcblxuICAgIC8vIFN1YnRsZSBnbG93IGJlaGluZCBwYW5lbFxuICAgIGlmIChzZWxlY3RlZCkge1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gc3BlYy5jb2xvcjtcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTY7XG4gICAgfVxuXG4gICAgaWYgKHBhbmVsLnR5cGUgPT09ICdmYWJyaWMnKSB7XG4gICAgICAvLyBBY291c3RpYyByaWJiZWQgZm9hbS9mYWJyaWMgYWJzb3JiZXJcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzBDMzU1OSc7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBzcGVjLmFjY2VudENvbG9yO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IHNlbGVjdGVkID8gMi40IDogMS42O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LnJvdW5kUmVjdCgtbGVuUHggKiAwLjUsIC10aGlja1B4ICogMC41LCBsZW5QeCwgdGhpY2tQeCwgNCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBBY291c3RpYyByaWJiaW5nIGxpbmVzXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBzcGVjLmNvbG9yO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuMjtcbiAgICAgIGNvbnN0IHJpYnMgPSBNYXRoLm1heCg0LCBNYXRoLmZsb29yKGxlblB4IC8gMTApKTtcbiAgICAgIGZvciAobGV0IGkgPSAxOyBpIDwgcmliczsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHJ4ID0gLWxlblB4ICogMC41ICsgKGxlblB4ICogaSkgLyByaWJzO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8ocngsIC10aGlja1B4ICogMC40Mik7XG4gICAgICAgIGN0eC5saW5lVG8ocngsIHRoaWNrUHggKiAwLjQyKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAocGFuZWwudHlwZSA9PT0gJ2RpZmZ1c2VyJykge1xuICAgICAgLy8gU3RlcHBlZCBRUkQgY2VkYXIgd29vZCBkaWZmdXNlciBwcm9maWxlXG4gICAgICBjdHguZmlsbFN0eWxlID0gJyM0NTJBMEUnO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gc3BlYy5hY2NlbnRDb2xvcjtcbiAgICAgIGN0eC5saW5lV2lkdGggPSBzZWxlY3RlZCA/IDIuNCA6IDEuNjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5yb3VuZFJlY3QoLWxlblB4ICogMC41LCAtdGhpY2tQeCAqIDAuNSwgbGVuUHgsIHRoaWNrUHgsIDMpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgLy8gUVJEIHN0ZXBwZWQgd2VsbHNcbiAgICAgIGNvbnN0IHdlbGxzID0gNztcbiAgICAgIGNvbnN0IHdlbGxXID0gbGVuUHggLyB3ZWxscztcbiAgICAgIGNvbnN0IGRlcHRocyA9IFswLjQ1LCAwLjg1LCAwLjM1LCAwLjk1LCAwLjUsIDAuOCwgMC40XTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBzcGVjLmNvbG9yO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCB3ZWxsczsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHd4ID0gLWxlblB4ICogMC41ICsgaSAqIHdlbGxXICsgMS41O1xuICAgICAgICBjb25zdCBoID0gdGhpY2tQeCAqIGRlcHRoc1tpXSAqIDAuNzI7XG4gICAgICAgIGN0eC5maWxsUmVjdCh3eCwgLWggKiAwLjUsIHdlbGxXIC0gMywgaCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChwYW5lbC50eXBlID09PSAnYmFmZmxlJykge1xuICAgICAgLy8gU2xlZWsgYWVyb2R5bmFtaWMgc3VzcGVuZGVkIGFjb3VzdGljIHJlZmxlY3RvciBibGFkZVxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMEUzQjJFJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHNwZWMuYWNjZW50Q29sb3I7XG4gICAgICBjdHgubGluZVdpZHRoID0gc2VsZWN0ZWQgPyAyLjYgOiAxLjg7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKC1sZW5QeCAqIDAuNSwgMCk7XG4gICAgICBjdHgubGluZVRvKC1sZW5QeCAqIDAuNDIsIC10aGlja1B4ICogMC41KTtcbiAgICAgIGN0eC5saW5lVG8obGVuUHggKiAwLjQyLCAtdGhpY2tQeCAqIDAuNSk7XG4gICAgICBjdHgubGluZVRvKGxlblB4ICogMC41LCAwKTtcbiAgICAgIGN0eC5saW5lVG8obGVuUHggKiAwLjQyLCB0aGlja1B4ICogMC41KTtcbiAgICAgIGN0eC5saW5lVG8oLWxlblB4ICogMC40MiwgdGhpY2tQeCAqIDAuNSk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBTcGVjdWxhciByZWZsZWN0aXZlIGNlbnRlciBzdHJpcFxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMzNEQzOTknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKC1sZW5QeCAqIDAuMzYsIDApO1xuICAgICAgY3R4LmxpbmVUbyhsZW5QeCAqIDAuMzYsIDApO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBCYXNzIFRyYXA6IGNodW5reSBjaGFtZmVyZWQgbG93LWZyZXF1ZW5jeSBhYnNvcmJlclxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjNEMxMzI0JztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHNwZWMuYWNjZW50Q29sb3I7XG4gICAgICBjdHgubGluZVdpZHRoID0gc2VsZWN0ZWQgPyAyLjQgOiAxLjg7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucm91bmRSZWN0KC1sZW5QeCAqIDAuNSwgLXRoaWNrUHggKiAwLjUsIGxlblB4LCB0aGlja1B4LCA0KTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIERpYWdvbmFsIGxvdy1IeiBjaGV2cm9uIGhhdGNoaW5nXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBzcGVjLmNvbG9yO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgICAgIGZvciAobGV0IHggPSAtbGVuUHggKiAwLjQ7IHggPD0gbGVuUHggKiAwLjQ7IHggKz0gMTIpIHtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgubW92ZVRvKHggLSA0LCAtdGhpY2tQeCAqIDAuMzYpO1xuICAgICAgICBjdHgubGluZVRvKHggKyA0LCB0aGlja1B4ICogMC4zNik7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBTZWxlY3Rpb24gZ2l6bW8gJiBjaXJjdWxhciByb3RhdGlvbiBoYW5kbGUgZm9yIHJvdGF0YWJsZSBwYW5lbHNcbiAgICBpZiAoc2VsZWN0ZWQgJiYgIWlzR2hvc3QpIHtcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gMDtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMzhCREY4JztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjM7XG4gICAgICBjdHguc2V0TGluZURhc2goWzQsIDRdKTtcbiAgICAgIGN0eC5zdHJva2VSZWN0KC1sZW5QeCAqIDAuNSAtIDYsIC10aGlja1B4ICogMC41IC0gNiwgbGVuUHggKyAxMiwgdGhpY2tQeCArIDEyKTtcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbXSk7XG5cbiAgICAgIGlmIChzcGVjLnJvdGF0YWJsZSkge1xuICAgICAgICBjb25zdCBoYW5kbGVYID0gbGVuUHggKiAwLjUgKyAyMjtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMzOEJERjgnO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMS42O1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8obGVuUHggKiAwLjUgKyA2LCAwKTtcbiAgICAgICAgY3R4LmxpbmVUbyhoYW5kbGVYIC0gOCwgMCk7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyMwRDEzMUYnO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzM0RDM5OSc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAyLjI7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhoYW5kbGVYLCAwLCA5LCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyMzNEQzOTknO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMoaGFuZGxlWCwgMCwgMywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBBbmdsZSByZWFkb3V0IGJhZGdlIGZvciBzZWxlY3RlZCByb3RhdGFibGUgcGFuZWxcbiAgICBpZiAoc2VsZWN0ZWQgJiYgIWlzR2hvc3QgJiYgc3BlYy5yb3RhdGFibGUpIHtcbiAgICAgIGNvbnN0IGRlZyA9IE1hdGgucm91bmQoKHBhbmVsLmFuZ2xlUmFkICogMTgwKSAvIE1hdGguUEkpO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxMywgMjEsIDM1LCAwLjkpJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDUyLCAyMTEsIDE1MywgMC42NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucm91bmRSZWN0KGNlbnRlci54IC0gMjIsIGNlbnRlci55IC0gMzQsIDQ0LCAxOCwgNSk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjQTdGM0QwJztcbiAgICAgIGN0eC5mb250ID0gJzcwMCAxMHB4IFNwYWNlTW9ubywgbW9ub3NwYWNlJztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgIGN0eC5maWxsVGV4dChgJHtkZWd9XHUwMEIwYCwgY2VudGVyLngsIGNlbnRlci55IC0gMjUpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdMaXN0ZW5lcnMoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgdGY6IFZpZXdwb3J0VHJhbnNmb3JtLFxuICAgIHZlbnVlOiBWZW51ZUNvbmZpZyxcbiAgICBhbmFseXNpczogQWNvdXN0aWNBbmFseXNpcyxcbiAgICBwdWxzZTogQWN0aXZlUHVsc2UsXG4gICAgdGltZVNlYzogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdmVudWUubGlzdGVuZXJzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBsID0gdmVudWUubGlzdGVuZXJzW2ldO1xuICAgICAgY29uc3QgeiA9IGFuYWx5c2lzLnpvbmVzW2ldO1xuICAgICAgY29uc3QgcyA9IHRoaXMud29ybGRUb1NjcmVlbihsLnBvcywgdGYpO1xuXG4gICAgICBjb25zdCBpc09wdGltYWwgPSB6LnN0YXR1cyA9PT0gJ29wdGltYWwnO1xuICAgICAgY29uc3QgaXNTbGFwID0gei5zdGF0dXMgPT09ICdzbGFwYmFjayc7XG4gICAgICBjb25zdCByaW5nQ29sb3IgPSBpc09wdGltYWwgPyAnIzM0RDM5OScgOiBpc1NsYXAgPyAnI0ZCNzE4NScgOiAnIzYwQTVGQSc7XG5cbiAgICAgIC8vIFB1bHNlIGFycml2YWwgaGlnaGxpZ2h0IHJpbmdcbiAgICAgIGNvbnN0IHB1bHNlSGl0ID1cbiAgICAgICAgcHVsc2UuYWN0aXZlICYmIE1hdGguYWJzKHB1bHNlLndhdmVEaXN0TSAtIHouZGlyZWN0RGlzdE0pIDwgMi4yO1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgLy8gU3VidGxlIGxpc3RlbmluZyBjYXB0dXJlIHpvbmUgY2lyY2xlXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc09wdGltYWxcbiAgICAgICAgPyAncmdiYSg1MiwgMjExLCAxNTMsIDAuMjUpJ1xuICAgICAgICA6IGlzU2xhcFxuICAgICAgICAgID8gJ3JnYmEoMjUxLCAxMTMsIDEzMywgMC4zNSknXG4gICAgICAgICAgOiAncmdiYSg5NiwgMTY1LCAyNTAsIDAuMzUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBwdWxzZUhpdCA/IDIuNSA6IDEuMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocy54LCBzLnksIGwucmFkaXVzTSAqIHRmLnNjYWxlICogMC42NSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBQdWxzaW5nIGFsZXJ0IGhhbG8gZm9yIGRlYWQgc3BvdCBvciBzbGFwLWJhY2tcbiAgICAgIGlmICghaXNPcHRpbWFsKSB7XG4gICAgICAgIGNvbnN0IGJlYXQgPSAwLjM1ICsgMC4zNSAqIE1hdGguc2luKHRpbWVTZWMgKiA0LjUgKyBpKTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzU2xhcFxuICAgICAgICAgID8gYHJnYmEoMjUxLCAxMTMsIDEzMywgJHsoYmVhdCAqIDAuMjgpLnRvRml4ZWQoMil9KWBcbiAgICAgICAgICA6IGByZ2JhKDk2LCAxNjUsIDI1MCwgJHsoYmVhdCAqIDAuMjgpLnRvRml4ZWQoMil9KWA7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhzLngsIHMueSwgMTgsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH1cblxuICAgICAgLy8gTWljIG5vZGUgY29yZVxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMEQxMzFGJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHJpbmdDb2xvcjtcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyLjI7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHMueCwgcy55LCA5LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBJbm5lciBtaWMgZG90XG4gICAgICBjdHguZmlsbFN0eWxlID0gcmluZ0NvbG9yO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhzLngsIHMueSwgMy4yLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICAvLyBDcmlzcCBkQiArIFN0YXR1cyBwaWxsIGFib3ZlIGxpc3RlbmVyXG4gICAgICBjb25zdCBzdGF0dXNUZXh0ID0gaXNTbGFwXG4gICAgICAgID8gYCske3oubWF4U2xhcERlbGF5TXN9bXMgRUNIT2BcbiAgICAgICAgOiB6LmlzRGVhZFNwb3RcbiAgICAgICAgICA/ICdERUFEIFNQT1QnXG4gICAgICAgICAgOiAnQ0xFQVInO1xuICAgICAgY29uc3QgbGFiZWxMaW5lMSA9IGAke2wubmFtZX0gXHUwMEI3ICR7ei5kYn0gZEJgO1xuXG4gICAgICBjdHguZm9udCA9ICc3MDAgMTBweCBTcGFjZU1vbm8sIG1vbm9zcGFjZSc7XG4gICAgICBjb25zdCB3MSA9IGN0eC5tZWFzdXJlVGV4dChsYWJlbExpbmUxKS53aWR0aDtcbiAgICAgIGNvbnN0IHcyID0gY3R4Lm1lYXN1cmVUZXh0KHN0YXR1c1RleHQpLndpZHRoO1xuICAgICAgY29uc3QgYm94VyA9IE1hdGgubWF4KHcxLCB3MikgKyAxNDtcbiAgICAgIGNvbnN0IGJveEggPSAzMDtcbiAgICAgIGNvbnN0IGJ4ID0gTWF0aC5tYXgoMTAsIE1hdGgubWluKHRmLndpZHRoIC0gYm94VyAtIDEwLCBzLnggLSBib3hXICogMC41KSk7XG4gICAgICBjb25zdCBieSA9IHMueSAtIDQ2O1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTEsIDE4LCAzMCwgMC45MCknO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gcmluZ0NvbG9yO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5yb3VuZFJlY3QoYngsIGJ5LCBib3hXLCBib3hILCA2KTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0VCRjRGRic7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgICBjdHguZmlsbFRleHQobGFiZWxMaW5lMSwgYnggKyBib3hXICogMC41LCBieSArIDQpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gcmluZ0NvbG9yO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDlweCBTcGFjZU1vbm8sIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFRleHQoc3RhdHVzVGV4dCwgYnggKyBib3hXICogMC41LCBieSArIDE3KTtcblxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdJbXB1bHNlT3NjaWxsb3Njb3BlKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHRmOiBWaWV3cG9ydFRyYW5zZm9ybSxcbiAgICBhbmFseXNpczogQWNvdXN0aWNBbmFseXNpc1xuICApOiB2b2lkIHtcbiAgICAvLyBDb21wYWN0IEltcHVsc2UgUmVzcG9uc2UgKElSKSBPc2NpbGxvc2NvcGUgaW4gdG9wLXJpZ2h0IGJlbG93IEhVRFxuICAgIGlmICh0Zi53aWR0aCA8IDUyMCB8fCB0Zi5oZWlnaHQgPCAzNDApIHJldHVybjtcblxuICAgIGNvbnN0IHcgPSB0Zi53aWR0aCA8IDg4MCA/IDE3MiA6IDIxMDtcbiAgICBjb25zdCBoID0gdGYuaGVpZ2h0IDwgNDYwID8gNjQgOiA4MDtcbiAgICBjb25zdCB4ID0gdGYud2lkdGggLSB3IC0gMTY7XG4gICAgY29uc3QgeSA9IHRmLmhlaWdodCA8IDQ2MCA/IDU4IDogNzg7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxMCwgMTcsIDI5LCAwLjg4KSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjM1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LnJvdW5kUmVjdCh4LCB5LCB3LCBoLCA4KTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIEhlYWRlclxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzhDQTVDNCc7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDlweCBTcGFjZU1vbm8sIG1vbm9zcGFjZSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgY3R4LmZpbGxUZXh0KCdJTVBVTFNFIFJFU1BPTlNFIChtcyknLCB4ICsgOCwgeSArIDYpO1xuXG4gICAgY29uc3QgcGxvdFggPSB4ICsgODtcbiAgICBjb25zdCBwbG90WSA9IHkgKyAyMDtcbiAgICBjb25zdCBwbG90VyA9IHcgLSAxNjtcbiAgICBjb25zdCBwbG90SCA9IGggLSAzNjtcbiAgICBjb25zdCBiYXNlWSA9IHBsb3RZICsgcGxvdEg7XG5cbiAgICAvLyBCYXNlbGluZVxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0MCwgMTY1LCAxOTYsIDAuMyknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHBsb3RYLCBiYXNlWSk7XG4gICAgY3R4LmxpbmVUbyhwbG90WCArIHBsb3RXLCBiYXNlWSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gNTBtcyBDbGFyaXR5IHRocmVzaG9sZCB2ZXJ0aWNhbCBkYXNoZWQgbGluZVxuICAgIGNvbnN0IG1heE1zID0gMTQwO1xuICAgIGNvbnN0IHg1MCA9IHBsb3RYICsgKDUwIC8gbWF4TXMpICogcGxvdFc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjUxLCAxOTEsIDM2LCAwLjU1KSc7XG4gICAgY3R4LnNldExpbmVEYXNoKFszLCAzXSk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oeDUwLCBwbG90WSk7XG4gICAgY3R4LmxpbmVUbyh4NTAsIGJhc2VZKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnNldExpbmVEYXNoKFtdKTtcblxuICAgIC8vIERyYXcgaW1wdWxzZSBhcnJpdmFsIHNwaWtlc1xuICAgIGZvciAoY29uc3Qgc3Agb2YgYW5hbHlzaXMuaW1wdWxzZXMpIHtcbiAgICAgIGlmIChzcC5kZWxheU1zID4gbWF4TXMpIGNvbnRpbnVlO1xuICAgICAgY29uc3Qgc3ggPSBwbG90WCArIChzcC5kZWxheU1zIC8gbWF4TXMpICogcGxvdFc7XG4gICAgICBjb25zdCBzaCA9IE1hdGgubWF4KDMsIE1hdGgubWluKHBsb3RILCBzcC5lbmVyZ3kgKiBwbG90SCkpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gc3AuaXNTbGFwQmFja1xuICAgICAgICA/ICcjRkI3MTg1J1xuICAgICAgICA6IHNwLmlzRGlyZWN0XG4gICAgICAgICAgPyAnIzM4QkRGOCdcbiAgICAgICAgICA6IHNwLmRpZmZ1c2VkXG4gICAgICAgICAgICA/ICcjRkJCRjI0J1xuICAgICAgICAgICAgOiAnIzM0RDM5OSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gc3AuaXNEaXJlY3QgfHwgc3AuaXNTbGFwQmFjayA/IDIgOiAxLjM7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHN4LCBiYXNlWSk7XG4gICAgICBjdHgubGluZVRvKHN4LCBiYXNlWSAtIHNoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyBYLWF4aXMgdGlja3NcbiAgICBjdHguZmlsbFN0eWxlID0gJyM4Q0E1QzQnO1xuICAgIGN0eC5mb250ID0gJzYwMCA4cHggU3BhY2VNb25vLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC5maWxsVGV4dCgnMG1zJywgcGxvdFgsIGJhc2VZICsgMik7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZCQkYyNCc7XG4gICAgY3R4LmZpbGxUZXh0KCc1MG1zJywgeDUwLCBiYXNlWSArIDIpO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzhDQTVDNCc7XG4gICAgY3R4LmZpbGxUZXh0KCcxNDBtcycsIHBsb3RYICsgcGxvdFcsIGJhc2VZICsgMik7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0hlYXRNYXBMZWdlbmQoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgdGY6IFZpZXdwb3J0VHJhbnNmb3JtXG4gICk6IHZvaWQge1xuICAgIGlmICh0Zi5oZWlnaHQgPCAzNjApIHJldHVybjtcbiAgICBjb25zdCB3ID0gMTYwO1xuICAgIGNvbnN0IGggPSAyODtcbiAgICBjb25zdCB4ID0gMTY7XG4gICAgY29uc3QgeSA9IHRmLmhlaWdodCA8IDQ2MCA/IDU4IDogNzg7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxMCwgMTcsIDI5LCAwLjg0KSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNTYsIDE4OSwgMjQ4LCAwLjI4KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QoeCwgeSwgdywgaCwgNyk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHggKyA4LCAwLCB4ICsgdyAtIDgsIDApO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMUQ0RUQ4Jyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMC40NSwgJyMzNEQzOTknKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLjc1LCAnI0ZCQkYyNCcpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICcjRUM0ODk5Jyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QoeCArIDgsIHkgKyA2LCB3IC0gMTYsIDYsIDMpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJyM5NEEzQjgnO1xuICAgIGN0eC5mb250ID0gJzcwMCA4cHggU3BhY2VNb25vLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAndG9wJztcbiAgICBjdHgudGV4dEFsaWduID0gJ2xlZnQnO1xuICAgIGN0eC5maWxsVGV4dCgnREVBRCcsIHggKyA4LCB5ICsgMTUpO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHguZmlsbFN0eWxlID0gJyMzNEQzOTknO1xuICAgIGN0eC5maWxsVGV4dCgnQ0xFQVInLCB4ICsgdyAqIDAuNSwgeSArIDE1KTtcbiAgICBjdHgudGV4dEFsaWduID0gJ3JpZ2h0JztcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGQjcxODUnO1xuICAgIGN0eC5maWxsVGV4dCgnRUNITycsIHggKyB3IC0gOCwgeSArIDE1KTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5jb25zdCBUUkFDS1M6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fc3R1ZGlvLm1wMycsXG4gIHB1bHNlOiAnYXNzZXRzL2F1ZGlvL3NmeF9wdWxzZS53YXYnLFxuICBwbGFjZTogJ2Fzc2V0cy9hdWRpby9zZnhfcGxhY2Uud2F2JyxcbiAgcm90YXRlOiAnYXNzZXRzL2F1ZGlvL3NmeF9yb3RhdGUud2F2JyxcbiAgcmVtb3ZlOiAnYXNzZXRzL2F1ZGlvL3NmeF9yZW1vdmUud2F2JyxcbiAgY2xpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X2NsaWNrLndhdicsXG4gIGNsZWFyOiAnYXNzZXRzL2F1ZGlvL3NmeF9jbGVhci53YXYnLFxuICBlY2hvV2FybjogJ2Fzc2V0cy9hdWRpby9zZnhfZWNob193YXJuLndhdicsXG59O1xuXG5jbGFzcyBTb3VuZENvbnRyb2xsZXIge1xuICBwcml2YXRlIGF1ZGlvOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMjgsXG4gICAgICBzZnhWb2x1bWU6IDAuNjIsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ2VjaG9fYXJjaGl0ZWN0X211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNDUsXG4gICAgfSk7XG4gIH1cblxuICBhc3luYyBwcmVsb2FkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICBhd2FpdCB0aGlzLmF1ZGlvLmxvYWQoVFJBQ0tTKTtcbiAgfVxuXG4gIHVubG9ja0FuZFN0YXJ0QmdtKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgaWYgKCF0aGlzLmJnbVN0YXJ0ZWQpIHtcbiAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlCZ20oJ2JnbScsIHsgbG9vcDogdHJ1ZSwgdm9sdW1lOiAwLjI4LCBmYWRlTXM6IDYwMCB9KTtcbiAgICB9XG4gIH1cblxuICBwbGF5UHVsc2UoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdwdWxzZScsIHsgdm9sdW1lOiAwLjY1LCBqaXR0ZXI6IDAuMDQsIG1pbkdhcE1zOiAxMjAgfSk7XG4gIH1cblxuICBwbGF5UGxhY2UoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdwbGFjZScsIHsgdm9sdW1lOiAwLjcyLCBqaXR0ZXI6IDAuMDYsIG1pbkdhcE1zOiA0MCB9KTtcbiAgfVxuXG4gIHBsYXlSb3RhdGUoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdyb3RhdGUnLCB7IHZvbHVtZTogMC40NSwgaml0dGVyOiAwLjA1LCBtaW5HYXBNczogMzUgfSk7XG4gIH1cblxuICBwbGF5UmVtb3ZlKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgncmVtb3ZlJywgeyB2b2x1bWU6IDAuNTgsIGppdHRlcjogMC4wNSwgbWluR2FwTXM6IDQwIH0pO1xuICB9XG5cbiAgcGxheUNsaWNrKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnY2xpY2snLCB7IHZvbHVtZTogMC40OCwgaml0dGVyOiAwLjAzLCBtaW5HYXBNczogMzAgfSk7XG4gIH1cblxuICBwbGF5Q2xlYXIoKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdjbGVhcicsIHsgdm9sdW1lOiAwLjc1LCBtaW5HYXBNczogMjUwIH0pO1xuICB9XG5cbiAgcGxheUVjaG9XYXJuKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnZWNob1dhcm4nLCB7IHZvbHVtZTogMC40NSwgbWluR2FwTXM6IDQ1MCB9KTtcbiAgfVxuXG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICB9XG5cbiAgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gIH1cbn1cblxuZXhwb3J0IGNvbnN0IHNvdW5kID0gbmV3IFNvdW5kQ29udHJvbGxlcigpO1xuIiwgImltcG9ydCB7IGxvYWRTdGF0ZSwgc2F2ZVN0YXRlLCByZWdpc3RlckF1dG9TYXZlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQgdHlwZSB7XG4gIEFjb3VzdGljQW5hbHlzaXMsXG4gIEFjdGl2ZVB1bHNlLFxuICBQYW5lbFR5cGUsXG4gIFBsYWNlZFBhbmVsLFxuICBTYXZlRGF0YSxcbiAgVmVjMixcbiAgVmVudWVDb25maWcsXG59IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgUEFORUxfT1JERVIsIFBBTkVMX1NQRUNTLCBWRU5VRVMgfSBmcm9tICcuL3NpbXVsYXRpb24vdmVudWVzJztcbmltcG9ydCB7XG4gIGFuYWx5emVBY291c3RpY3MsXG4gIGRpc3QsXG4gIHBhbmVsRW5kcG9pbnRzLFxuICBwb2ludEluUG9seWdvbixcbiAgcG9pbnRUb1NlZ21lbnQsXG4gIHNuYXBQYW5lbFRvV2FsbCxcbn0gZnJvbSAnLi9zaW11bGF0aW9uL2Fjb3VzdGljcyc7XG5pbXBvcnQgeyBCbHVlcHJpbnRSZW5kZXJlciwgdHlwZSBWaWV3cG9ydFRyYW5zZm9ybSB9IGZyb20gJy4vcmVuZGVyaW5nL2JsdWVwcmludFJlbmRlcmVyJztcbmltcG9ydCB7IHNvdW5kIH0gZnJvbSAnLi9hdWRpbyc7XG5cbmNvbnN0IFNBVkVfS0VZID0gJ2VjaG9fYXJjaGl0ZWN0X3NhdmVfdjEnO1xuY29uc3QgREVGQVVMVF9TQVZFOiBTYXZlRGF0YSA9IHtcbiAgc2NoZW1hVmVyc2lvbjogMSxcbiAgdW5sb2NrZWRWZW51ZXM6IDEsXG4gIHZlbnVlU3RhcnM6IHt9LFxuICBiZXN0U2NvcmVzOiB7fSxcbiAgbGFzdFZlbnVlSWQ6IFZFTlVFU1swXS5pZCxcbn07XG5cbmNvbnN0IFBVTFNFX1ZJU1VBTF9TUEVFRF9NUFMgPSAxOC41OyAvLyBTbG93LW1vIHJlYWRhYmxlIGFjb3VzdGljIHByb3BhZ2F0aW9uIHNwZWVkXG5cbmNsYXNzIEVjaG9BcmNoaXRlY3RBcHAge1xuICBwcml2YXRlIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gIHByaXZhdGUgcmVuZGVyZXIgPSBuZXcgQmx1ZXByaW50UmVuZGVyZXIoKTtcbiAgcHJpdmF0ZSB0ZjogVmlld3BvcnRUcmFuc2Zvcm07XG5cbiAgcHJpdmF0ZSBzY3JlZW46ICd0aXRsZScgfCAncGxheWluZycgfCAnZ2FtZW92ZXInID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB0aW1lU2VjID0gMDtcbiAgcHJpdmF0ZSBsYXN0UmFmTXMgPSAwO1xuICBwcml2YXRlIHRpdGxlQXV0b1B1bHNlVGltZXIgPSAwO1xuXG4gIHByaXZhdGUgc2F2ZURhdGE6IFNhdmVEYXRhID0gc3RydWN0dXJlZENsb25lKERFRkFVTFRfU0FWRSk7XG4gIHByaXZhdGUgdmVudWVJbmRleCA9IDA7XG4gIHByaXZhdGUgdmVudWU6IFZlbnVlQ29uZmlnID0gVkVOVUVTWzBdO1xuICBwcml2YXRlIHBhbmVsczogUGxhY2VkUGFuZWxbXSA9IFtdO1xuICBwcml2YXRlIG5leHRQYW5lbElkID0gMTtcbiAgcHJpdmF0ZSBhbmFseXNpczogQWNvdXN0aWNBbmFseXNpcztcblxuICBwcml2YXRlIHNlbGVjdGVkVG9vbDogUGFuZWxUeXBlID0gJ2ZhYnJpYyc7XG4gIHByaXZhdGUgc2VsZWN0ZWRQYW5lbElkOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBoZWF0TWFwVmlzaWJsZSA9IHRydWU7XG5cbiAgcHJpdmF0ZSBwdWxzZTogQWN0aXZlUHVsc2UgPSB7XG4gICAgaWQ6IDAsXG4gICAgZWxhcHNlZFNlYzogMCxcbiAgICB3YXZlRGlzdE06IDAsXG4gICAgbWF4RGlzdE06IDU0LFxuICAgIGFjdGl2ZTogZmFsc2UsXG4gIH07XG5cbiAgLy8gUG9pbnRlciBpbnRlcmFjdGlvbiBzdGF0ZVxuICBwcml2YXRlIGRyYWdNb2RlOiAnbm9uZScgfCAnbW92ZS1wYW5lbCcgfCAncm90YXRlLXBhbmVsJyA9ICdub25lJztcbiAgcHJpdmF0ZSBkcmFnUGFuZWxJZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaG92ZXJXb3JsZDogVmVjMiB8IG51bGwgPSBudWxsO1xuXG4gIC8vIERPTSBlbGVtZW50c1xuICBwcml2YXRlIGh1ZExheWVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1sYXllcicpITtcbiAgcHJpdmF0ZSB0aXRsZU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtb3ZlcmxheScpITtcbiAgcHJpdmF0ZSB2ZW51ZXNNb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2ZW51ZXMtbW9kYWwnKSE7XG4gIHByaXZhdGUgaGVscE1vZGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2hlbHAtbW9kYWwnKSE7XG4gIHByaXZhdGUgdmljdG9yeU1vZGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZpY3RvcnktbW9kYWwnKSE7XG4gIHByaXZhdGUgc2VsZWN0aW9uQmFyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlbGVjdGlvbi1iYXInKSE7XG4gIHByaXZhdGUgdG9vbFBhbGV0dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndG9vbC1wYWxldHRlJykhO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdibHVlcHJpbnQtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQgfCBudWxsO1xuICAgIGlmICghY2FudmFzKSB0aHJvdyBuZXcgRXJyb3IoJ01pc3NpbmcgI2JsdWVwcmludC1jYW52YXMnKTtcbiAgICBjb25zdCBjdHggPSBjYW52YXMuZ2V0Q29udGV4dCgnMmQnKTtcbiAgICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCdNaXNzaW5nIDJEIGNhbnZhcyBjb250ZXh0Jyk7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgdGhpcy5jdHggPSBjdHg7XG5cbiAgICB0aGlzLnRmID0gdGhpcy5yZW5kZXJlci5jb21wdXRlVHJhbnNmb3JtKHdpbmRvdy5pbm5lcldpZHRoLCB3aW5kb3cuaW5uZXJIZWlnaHQsIHRoaXMudmVudWUsIHRydWUpO1xuICAgIHRoaXMuYW5hbHlzaXMgPSBhbmFseXplQWNvdXN0aWNzKHRoaXMudmVudWUsIHRoaXMucGFuZWxzKTtcblxuICAgIHRoaXMuYnVpbGRUb29sUGFsZXR0ZSgpO1xuICAgIHRoaXMuYmluZFVJRXZlbnRzKCk7XG4gICAgdGhpcy5iaW5kQ2FudmFzRXZlbnRzKCk7XG4gICAgdGhpcy5iaW5kS2V5Ym9hcmRFdmVudHMoKTtcbiAgICB0aGlzLmhhbmRsZVJlc2l6ZSgpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCAoKSA9PiB0aGlzLmhhbmRsZVJlc2l6ZSgpKTtcblxuICAgIHRoaXMuZXhwb3NlV2luZG93R2FtZSgpO1xuICAgIHZvaWQgdGhpcy5pbml0QXN5bmMoKTtcblxuICAgIC8vIEtpY2sgb2ZmIGxpdmUgYW1iaWVudCB3YXZlIHB1bHNlIG9uIHRpdGxlIHNjcmVlblxuICAgIHRoaXMuZmlyZVB1bHNlKHRydWUpO1xuICAgIHRoaXMubGFzdFJhZk1zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCh0cykgPT4gdGhpcy5sb29wKHRzKSk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIGluaXRBc3luYygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBhd2FpdCBzb3VuZC5wcmVsb2FkKCk7XG4gICAgY29uc3QgcmF3ID0gYXdhaXQgbG9hZFN0YXRlPFBhcnRpYWw8U2F2ZURhdGE+PihTQVZFX0tFWSwgREVGQVVMVF9TQVZFKTtcbiAgICBpZiAocmF3ICYmIHR5cGVvZiByYXcgPT09ICdvYmplY3QnKSB7XG4gICAgICB0aGlzLnNhdmVEYXRhID0ge1xuICAgICAgICAuLi5zdHJ1Y3R1cmVkQ2xvbmUoREVGQVVMVF9TQVZFKSxcbiAgICAgICAgLi4ucmF3LFxuICAgICAgICB1bmxvY2tlZFZlbnVlczogTnVtYmVyLmlzRmluaXRlKHJhdy51bmxvY2tlZFZlbnVlcylcbiAgICAgICAgICA/IE1hdGgubWF4KDEsIE1hdGgubWluKFZFTlVFUy5sZW5ndGgsIE51bWJlcihyYXcudW5sb2NrZWRWZW51ZXMpKSlcbiAgICAgICAgICA6IDEsXG4gICAgICAgIHZlbnVlU3RhcnM6IHJhdy52ZW51ZVN0YXJzICYmIHR5cGVvZiByYXcudmVudWVTdGFycyA9PT0gJ29iamVjdCcgPyB7IC4uLnJhdy52ZW51ZVN0YXJzIH0gOiB7fSxcbiAgICAgICAgYmVzdFNjb3JlczogcmF3LmJlc3RTY29yZXMgJiYgdHlwZW9mIHJhdy5iZXN0U2NvcmVzID09PSAnb2JqZWN0JyA/IHsgLi4ucmF3LmJlc3RTY29yZXMgfSA6IHt9LFxuICAgICAgfTtcbiAgICB9XG5cbiAgICByZWdpc3RlckF1dG9TYXZlKCgpID0+ICh7IFtTQVZFX0tFWV06IHRoaXMuc2F2ZURhdGEgfSksIHsgaW50ZXJ2YWxNczogMTIwMDAsIGtleTogU0FWRV9LRVkgfSk7XG5cbiAgICBpZiAoZG9jdW1lbnQuZm9udHM/LnJlYWR5KSB7XG4gICAgICBhd2FpdCBkb2N1bWVudC5mb250cy5yZWFkeTtcbiAgICB9XG4gICAgdGhpcy51cGRhdGVNdXRlQnV0dG9uKCk7XG4gICAgdGhpcy51cGRhdGVIVUQoKTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IGRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuICAgIGNvbnN0IHcgPSB3aW5kb3cuaW5uZXJXaWR0aDtcbiAgICBjb25zdCBoID0gd2luZG93LmlubmVySGVpZ2h0O1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcih3ICogZHByKSk7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcihoICogZHByKSk7XG4gICAgdGhpcy5jdHguc2V0VHJhbnNmb3JtKGRwciwgMCwgMCwgZHByLCAwLCAwKTtcbiAgICB0aGlzLnRmID0gdGhpcy5yZW5kZXJlci5jb21wdXRlVHJhbnNmb3JtKHcsIGgsIHRoaXMudmVudWUsIHRoaXMuc2NyZWVuID09PSAndGl0bGUnKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRUb29sUGFsZXR0ZSgpOiB2b2lkIHtcbiAgICB0aGlzLnRvb2xQYWxldHRlLmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgUEFORUxfT1JERVIubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IHR5cGUgPSBQQU5FTF9PUkRFUltpXTtcbiAgICAgIGNvbnN0IHNwZWMgPSBQQU5FTF9TUEVDU1t0eXBlXTtcbiAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9IGB0b29sLWNhcmQke3R5cGUgPT09IHRoaXMuc2VsZWN0ZWRUb29sID8gJyBzZWxlY3RlZCcgOiAnJ31gO1xuICAgICAgYnRuLmRhdGFzZXQudG9vbCA9IHR5cGU7XG4gICAgICBidG4udGl0bGUgPSBgJHtzcGVjLm5hbWV9ICgke2kgKyAxfSk6ICR7c3BlYy5zdW1tYXJ5fWA7XG4gICAgICBidG4uaW5uZXJIVE1MID0gYFxuICAgICAgICA8c3BhbiBjbGFzcz1cInRvb2wtc3dhdGNoXCIgc3R5bGU9XCJiYWNrZ3JvdW5kOiR7c3BlYy5jb2xvcn0yODsgYm9yZGVyLWNvbG9yOiR7c3BlYy5jb2xvcn07IGNvbG9yOiR7c3BlYy5hY2NlbnRDb2xvcn07XCI+JHtpICsgMX08L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwidG9vbC1pbmZvXCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJ0b29sLW5hbWVcIj4ke3NwZWMuc2hvcnROYW1lfTwvc3Bhbj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cInRvb2wtbWV0YVwiPiR7c3BlYy5iYWRnZX08L3NwYW4+XG4gICAgICAgIDwvc3Bhbj5cbiAgICAgIGA7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgIHNvdW5kLnBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLnNlbGVjdFRvb2wodHlwZSk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMudG9vbFBhbGV0dGUuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNlbGVjdFRvb2wodHlwZTogUGFuZWxUeXBlKTogdm9pZCB7XG4gICAgdGhpcy5zZWxlY3RlZFRvb2wgPSB0eXBlO1xuICAgIHRoaXMuc2VsZWN0ZWRQYW5lbElkID0gbnVsbDtcbiAgICB0aGlzLnRvb2xQYWxldHRlLnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcudG9vbC1jYXJkJykuZm9yRWFjaCgoZWwpID0+IHtcbiAgICAgIGVsLmNsYXNzTGlzdC50b2dnbGUoJ3NlbGVjdGVkJywgZWwuZGF0YXNldC50b29sID09PSB0eXBlKTtcbiAgICB9KTtcbiAgICB0aGlzLnVwZGF0ZVNlbGVjdGlvbkJhcigpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kVUlFdmVudHMoKTogdm9pZCB7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICBzb3VuZC5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuc3RhcnRQbGF5aW5nKHRoaXMudmVudWVJbmRleCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXRpdGxlLXZlbnVlcycpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICBzb3VuZC5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMub3BlblZlbnVlc01vZGFsKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhlYXRtYXAnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgc291bmQucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLmhlYXRNYXBWaXNpYmxlID0gIXRoaXMuaGVhdE1hcFZpc2libGU7XG4gICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhlYXRtYXAnKSEuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhpcy5oZWF0TWFwVmlzaWJsZSk7XG4gICAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi12ZW51ZXMnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgc291bmQucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLm9wZW5WZW51ZXNNb2RhbCgpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1jbG9zZS12ZW51ZXMnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBzb3VuZC5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMudmVudWVzTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhlbHAnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgc291bmQucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLmhlbHBNb2RhbC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB9KTtcblxuICAgIGNvbnN0IGNsb3NlSGVscCA9ICgpID0+IHtcbiAgICAgIHNvdW5kLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5oZWxwTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNsb3NlLWhlbHAnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBjbG9zZUhlbHApO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taGVscC1vaycpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIGNsb3NlSGVscCk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgc291bmQudG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy51cGRhdGVNdXRlQnV0dG9uKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNsZWFyJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHNvdW5kLnBsYXlSZW1vdmUoKTtcbiAgICAgIHRoaXMuY2xlYXJQYW5lbHMoKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZmlyZS1wdWxzZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmZpcmVQdWxzZShmYWxzZSk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNlcnRpZnknKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5jZXJ0aWZ5VmVudWUoKTtcbiAgICB9KTtcblxuICAgIC8vIFNlbGVjdGlvbiBiYXIgY29udHJvbHNcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2VsLXJvdC1jY3cnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnJvdGF0ZVNlbGVjdGVkUGFuZWwoLTEwKTtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2VsLXJvdC1jdycpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMucm90YXRlU2VsZWN0ZWRQYW5lbCgxMCk7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlbC1kZWxldGUnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmRlbGV0ZVNlbGVjdGVkUGFuZWwoKTtcbiAgICB9KTtcblxuICAgIC8vIFZpY3RvcnkgbW9kYWwgY29udHJvbHNcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXZpYy1yZXBsYXknKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBzb3VuZC5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMudmljdG9yeU1vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi12aWMtbmV4dCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHNvdW5kLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy52aWN0b3J5TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICBjb25zdCBuZXh0SWR4ID0gKHRoaXMudmVudWVJbmRleCArIDEpICUgVkVOVUVTLmxlbmd0aDtcbiAgICAgIHRoaXMuc3RhcnRQbGF5aW5nKG5leHRJZHgpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kS2V5Ym9hcmRFdmVudHMoKTogdm9pZCB7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgIGlmIChlLmNvZGUgPT09ICdTcGFjZScgfHwgZS5jb2RlID09PSAnRW50ZXInKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICAgICAgdGhpcy5zdGFydFBsYXlpbmcodGhpcy52ZW51ZUluZGV4KTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIGlmIChlLmNvZGUgPT09ICdTcGFjZScpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBzb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICB0aGlzLmZpcmVQdWxzZShmYWxzZSk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnaCcgfHwgZS5rZXkgPT09ICdIJykge1xuICAgICAgICB0aGlzLmhlYXRNYXBWaXNpYmxlID0gIXRoaXMuaGVhdE1hcFZpc2libGU7XG4gICAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taGVhdG1hcCcpIS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCB0aGlzLmhlYXRNYXBWaXNpYmxlKTtcbiAgICAgICAgc291bmQucGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnMScpIHtcbiAgICAgICAgdGhpcy5zZWxlY3RUb29sKCdmYWJyaWMnKTtcbiAgICAgICAgc291bmQucGxheUNsaWNrKCk7XG4gICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnMicpIHtcbiAgICAgICAgdGhpcy5zZWxlY3RUb29sKCdkaWZmdXNlcicpO1xuICAgICAgICBzb3VuZC5wbGF5Q2xpY2soKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICczJykge1xuICAgICAgICB0aGlzLnNlbGVjdFRvb2woJ2JhZmZsZScpO1xuICAgICAgICBzb3VuZC5wbGF5Q2xpY2soKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICc0Jykge1xuICAgICAgICB0aGlzLnNlbGVjdFRvb2woJ2Jhc3N0cmFwJyk7XG4gICAgICAgIHNvdW5kLnBsYXlDbGljaygpO1xuICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ3EnIHx8IGUua2V5ID09PSAnUScpIHtcbiAgICAgICAgdGhpcy5yb3RhdGVTZWxlY3RlZFBhbmVsKC04KTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdlJyB8fCBlLmtleSA9PT0gJ0UnKSB7XG4gICAgICAgIHRoaXMucm90YXRlU2VsZWN0ZWRQYW5lbCg4KTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnRGVsZXRlJyB8fCBlLmNvZGUgPT09ICdCYWNrc3BhY2UnKSB7XG4gICAgICAgIGlmICh0aGlzLnNlbGVjdGVkUGFuZWxJZCkge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICB0aGlzLmRlbGV0ZVNlbGVjdGVkUGFuZWwoKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdFc2NhcGUnKSB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWRQYW5lbElkID0gbnVsbDtcbiAgICAgICAgdGhpcy51cGRhdGVTZWxlY3Rpb25CYXIoKTtcbiAgICAgICAgdGhpcy5oZWxwTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICAgIHRoaXMudmVudWVzTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRDYW52YXNFdmVudHMoKTogdm9pZCB7XG4gICAgY29uc3QgZ2V0Q2FudmFzUG9zID0gKGV2OiBQb2ludGVyRXZlbnQpOiB7IHN4OiBudW1iZXI7IHN5OiBudW1iZXI7IHdvcmxkOiBWZWMyIH0gPT4ge1xuICAgICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgY29uc3Qgc3ggPSBldi5jbGllbnRYIC0gcmVjdC5sZWZ0O1xuICAgICAgY29uc3Qgc3kgPSBldi5jbGllbnRZIC0gcmVjdC50b3A7XG4gICAgICByZXR1cm4geyBzeCwgc3ksIHdvcmxkOiB0aGlzLnJlbmRlcmVyLnNjcmVlblRvV29ybGQoc3gsIHN5LCB0aGlzLnRmKSB9O1xuICAgIH07XG5cbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChldikgPT4ge1xuICAgICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgIHNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG5cbiAgICAgIGNvbnN0IHsgc3gsIHN5LCB3b3JsZCB9ID0gZ2V0Q2FudmFzUG9zKGV2KTtcblxuICAgICAgLy8gMS4gQ2hlY2sgcm90YXRpb24gaGFuZGxlIG9mIGN1cnJlbnRseSBzZWxlY3RlZCBwYW5lbFxuICAgICAgaWYgKHRoaXMuc2VsZWN0ZWRQYW5lbElkKSB7XG4gICAgICAgIGNvbnN0IHNlbCA9IHRoaXMucGFuZWxzLmZpbmQoKHApID0+IHAuaWQgPT09IHRoaXMuc2VsZWN0ZWRQYW5lbElkKTtcbiAgICAgICAgaWYgKHNlbCAmJiBQQU5FTF9TUEVDU1tzZWwudHlwZV0ucm90YXRhYmxlKSB7XG4gICAgICAgICAgY29uc3QgY2VudGVyID0gdGhpcy5yZW5kZXJlci53b3JsZFRvU2NyZWVuKHNlbCwgdGhpcy50Zik7XG4gICAgICAgICAgY29uc3QgaGFuZGxlRGlzdFB4ID0gc2VsLmxlbmd0aE0gKiB0aGlzLnRmLnNjYWxlICogMC41ICsgMjI7XG4gICAgICAgICAgY29uc3QgaHggPSBjZW50ZXIueCArIE1hdGguY29zKHNlbC5hbmdsZVJhZCkgKiBoYW5kbGVEaXN0UHg7XG4gICAgICAgICAgY29uc3QgaHkgPSBjZW50ZXIueSArIE1hdGguc2luKHNlbC5hbmdsZVJhZCkgKiBoYW5kbGVEaXN0UHg7XG4gICAgICAgICAgaWYgKE1hdGguaHlwb3Qoc3ggLSBoeCwgc3kgLSBoeSkgPD0gMjApIHtcbiAgICAgICAgICAgIHRoaXMuZHJhZ01vZGUgPSAncm90YXRlLXBhbmVsJztcbiAgICAgICAgICAgIHRoaXMuZHJhZ1BhbmVsSWQgPSBzZWwuaWQ7XG4gICAgICAgICAgICB0aGlzLmNhbnZhcy5zZXRQb2ludGVyQ2FwdHVyZShldi5wb2ludGVySWQpO1xuICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyAyLiBDaGVjayBjbGlja2luZyBhbiBleGlzdGluZyBwYW5lbCB0byBzZWxlY3QgLyBkcmFnIGl0XG4gICAgICBjb25zdCBoaXRQYW5lbCA9IHRoaXMuZmluZFBhbmVsQXRXb3JsZCh3b3JsZCk7XG4gICAgICBpZiAoaGl0UGFuZWwpIHtcbiAgICAgICAgdGhpcy5zZWxlY3RlZFBhbmVsSWQgPSBoaXRQYW5lbC5pZDtcbiAgICAgICAgdGhpcy5kcmFnTW9kZSA9ICdtb3ZlLXBhbmVsJztcbiAgICAgICAgdGhpcy5kcmFnUGFuZWxJZCA9IGhpdFBhbmVsLmlkO1xuICAgICAgICB0aGlzLmNhbnZhcy5zZXRQb2ludGVyQ2FwdHVyZShldi5wb2ludGVySWQpO1xuICAgICAgICBzb3VuZC5wbGF5Q2xpY2soKTtcbiAgICAgICAgdGhpcy51cGRhdGVTZWxlY3Rpb25CYXIoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICAvLyAzLiBPdGhlcndpc2UgcGxhY2UgYSBuZXcgcGFuZWwgb2Ygc2VsZWN0ZWRUb29sXG4gICAgICBjb25zdCBwbGFjZWQgPSB0aGlzLnBsYWNlUGFuZWxBdCh0aGlzLnNlbGVjdGVkVG9vbCwgd29ybGQueCwgd29ybGQueSk7XG4gICAgICBpZiAocGxhY2VkKSB7XG4gICAgICAgIHRoaXMuc2VsZWN0ZWRQYW5lbElkID0gcGxhY2VkLmlkO1xuICAgICAgICB0aGlzLmRyYWdNb2RlID0gJ21vdmUtcGFuZWwnO1xuICAgICAgICB0aGlzLmRyYWdQYW5lbElkID0gcGxhY2VkLmlkO1xuICAgICAgICB0aGlzLmNhbnZhcy5zZXRQb2ludGVyQ2FwdHVyZShldi5wb2ludGVySWQpO1xuICAgICAgICB0aGlzLnVwZGF0ZVNlbGVjdGlvbkJhcigpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zZWxlY3RlZFBhbmVsSWQgPSBudWxsO1xuICAgICAgICB0aGlzLnVwZGF0ZVNlbGVjdGlvbkJhcigpO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCAoZXYpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICBjb25zdCB7IHdvcmxkIH0gPSBnZXRDYW52YXNQb3MoZXYpO1xuICAgICAgdGhpcy5ob3ZlcldvcmxkID0gd29ybGQ7XG5cbiAgICAgIGlmICh0aGlzLmRyYWdNb2RlID09PSAncm90YXRlLXBhbmVsJyAmJiB0aGlzLmRyYWdQYW5lbElkKSB7XG4gICAgICAgIGNvbnN0IHAgPSB0aGlzLnBhbmVscy5maW5kKChpdGVtKSA9PiBpdGVtLmlkID09PSB0aGlzLmRyYWdQYW5lbElkKTtcbiAgICAgICAgaWYgKHApIHtcbiAgICAgICAgICBjb25zdCBhbmcgPSBNYXRoLmF0YW4yKHdvcmxkLnkgLSBwLnksIHdvcmxkLnggLSBwLngpO1xuICAgICAgICAgIC8vIENsYW1wIGJhZmZsZSBhbmdsZSBnZW50bHkgdG8gWy03NVx1MDBCMCwgNzVcdTAwQjBdXG4gICAgICAgICAgY29uc3QgZGVnID0gTWF0aC5tYXgoLTc1LCBNYXRoLm1pbig3NSwgKGFuZyAqIDE4MCkgLyBNYXRoLlBJKSk7XG4gICAgICAgICAgcC5hbmdsZVJhZCA9IChkZWcgKiBNYXRoLlBJKSAvIDE4MDtcbiAgICAgICAgICB0aGlzLnJlY29tcHV0ZUFjb3VzdGljcygpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKHRoaXMuZHJhZ01vZGUgPT09ICdtb3ZlLXBhbmVsJyAmJiB0aGlzLmRyYWdQYW5lbElkKSB7XG4gICAgICAgIGNvbnN0IHAgPSB0aGlzLnBhbmVscy5maW5kKChpdGVtKSA9PiBpdGVtLmlkID09PSB0aGlzLmRyYWdQYW5lbElkKTtcbiAgICAgICAgaWYgKHApIHtcbiAgICAgICAgICB0aGlzLm1vdmVQYW5lbFRvKHAsIHdvcmxkKTtcbiAgICAgICAgICB0aGlzLnJlY29tcHV0ZUFjb3VzdGljcygpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICBjb25zdCBlbmREcmFnID0gKGV2OiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgIGlmICh0aGlzLmRyYWdNb2RlICE9PSAnbm9uZScpIHtcbiAgICAgICAgaWYgKHRoaXMuY2FudmFzLmhhc1BvaW50ZXJDYXB0dXJlKGV2LnBvaW50ZXJJZCkpIHtcbiAgICAgICAgICB0aGlzLmNhbnZhcy5yZWxlYXNlUG9pbnRlckNhcHR1cmUoZXYucG9pbnRlcklkKTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLmRyYWdNb2RlID0gJ25vbmUnO1xuICAgICAgICB0aGlzLmRyYWdQYW5lbElkID0gbnVsbDtcbiAgICAgICAgdGhpcy5maXJlUHVsc2UodHJ1ZSk7XG4gICAgICB9XG4gICAgfTtcblxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIGVuZERyYWcpO1xuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCBlbmREcmFnKTtcbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybGVhdmUnLCAoKSA9PiB7XG4gICAgICB0aGlzLmhvdmVyV29ybGQgPSBudWxsO1xuICAgIH0pO1xuXG4gICAgLy8gTW91c2Ugd2hlZWwgcm90YXRlcyBzZWxlY3RlZCBiYWZmbGUgY2xlYW5seVxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgICAnd2hlZWwnLFxuICAgICAgKGV2KSA9PiB7XG4gICAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8ICF0aGlzLnNlbGVjdGVkUGFuZWxJZCkgcmV0dXJuO1xuICAgICAgICBjb25zdCBwID0gdGhpcy5wYW5lbHMuZmluZCgoaXRlbSkgPT4gaXRlbS5pZCA9PT0gdGhpcy5zZWxlY3RlZFBhbmVsSWQpO1xuICAgICAgICBpZiAocCAmJiBQQU5FTF9TUEVDU1twLnR5cGVdLnJvdGF0YWJsZSkge1xuICAgICAgICAgIGV2LnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5yb3RhdGVTZWxlY3RlZFBhbmVsKGV2LmRlbHRhWSA+IDAgPyA2IDogLTYpO1xuICAgICAgICB9XG4gICAgICB9LFxuICAgICAgeyBwYXNzaXZlOiBmYWxzZSB9XG4gICAgKTtcbiAgfVxuXG4gIHByaXZhdGUgZmluZFBhbmVsQXRXb3JsZCh3b3JsZDogVmVjMik6IFBsYWNlZFBhbmVsIHwgbnVsbCB7XG4gICAgbGV0IGJlc3Q6IFBsYWNlZFBhbmVsIHwgbnVsbCA9IG51bGw7XG4gICAgbGV0IGJlc3REaXN0ID0gMC45NTtcbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5wYW5lbHMpIHtcbiAgICAgIGNvbnN0IHsgYSwgYiB9ID0gcGFuZWxFbmRwb2ludHMocCk7XG4gICAgICBjb25zdCBkID0gcG9pbnRUb1NlZ21lbnQod29ybGQsIGEsIGIpLmRpc3Q7XG4gICAgICBpZiAoZCA8IGJlc3REaXN0KSB7XG4gICAgICAgIGJlc3REaXN0ID0gZDtcbiAgICAgICAgYmVzdCA9IHA7XG4gICAgICB9XG4gICAgfVxuICAgIHJldHVybiBiZXN0O1xuICB9XG5cbiAgcHJpdmF0ZSBtb3ZlUGFuZWxUbyhwOiBQbGFjZWRQYW5lbCwgd29ybGQ6IFZlYzIpOiB2b2lkIHtcbiAgICBjb25zdCBzcGVjID0gUEFORUxfU1BFQ1NbcC50eXBlXTtcbiAgICBpZiAoc3BlYy5zdXJmYWNlU25hcCkge1xuICAgICAgY29uc3Qgc25hcHBlZCA9IHNuYXBQYW5lbFRvV2FsbCh0aGlzLnZlbnVlLCB3b3JsZCwgcC5sZW5ndGhNLCA2LjApO1xuICAgICAgaWYgKHNuYXBwZWQpIHtcbiAgICAgICAgcC54ID0gc25hcHBlZC54O1xuICAgICAgICBwLnkgPSBzbmFwcGVkLnk7XG4gICAgICAgIHAuYW5nbGVSYWQgPSBzbmFwcGVkLmFuZ2xlUmFkO1xuICAgICAgICBwLndhbGxJZCA9IHNuYXBwZWQud2FsbElkO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICAvLyBDZWlsaW5nIGJhZmZsZToga2VlcCBpbnNpZGUgYXVkaXRvcml1bSB1cHBlci9taWQgYWlyc3BhY2VcbiAgICAgIGNvbnN0IGN4ID0gTWF0aC5tYXgoMi4yLCBNYXRoLm1pbih0aGlzLnZlbnVlLndpZHRoTSAtIDIuMiwgd29ybGQueCkpO1xuICAgICAgY29uc3QgY3kgPSBNYXRoLm1heCgxLjgsIE1hdGgubWluKHRoaXMudmVudWUuaGVpZ2h0TSAtIDMuMCwgd29ybGQueSkpO1xuICAgICAgaWYgKHBvaW50SW5Qb2x5Z29uKHsgeDogY3gsIHk6IGN5IH0sIHRoaXMudmVudWUucG9seWdvbikpIHtcbiAgICAgICAgcC54ID0gY3g7XG4gICAgICAgIHAueSA9IGN5O1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcGxhY2VQYW5lbEF0KFxuICAgIHR5cGU6IFBhbmVsVHlwZSxcbiAgICB4TTogbnVtYmVyLFxuICAgIHlNOiBudW1iZXIsXG4gICAgYW5nbGVEZWc/OiBudW1iZXJcbiAgKTogUGxhY2VkUGFuZWwgfCBudWxsIHtcbiAgICBpZiAodGhpcy5wYW5lbHMubGVuZ3RoID49IHRoaXMudmVudWUuYnVkZ2V0UGFuZWxzKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBzcGVjID0gUEFORUxfU1BFQ1NbdHlwZV07XG5cbiAgICBsZXQgeCA9IHhNO1xuICAgIGxldCB5ID0geU07XG4gICAgbGV0IGFuZ2xlUmFkID0gKChhbmdsZURlZyA/PyAodHlwZSA9PT0gJ2JhZmZsZScgPyAxNCA6IDApKSAqIE1hdGguUEkpIC8gMTgwO1xuICAgIGxldCB3YWxsSWQ6IHN0cmluZyB8IHVuZGVmaW5lZDtcblxuICAgIGlmIChzcGVjLnN1cmZhY2VTbmFwKSB7XG4gICAgICBjb25zdCBzbmFwcGVkID0gc25hcFBhbmVsVG9XYWxsKHRoaXMudmVudWUsIHsgeDogeE0sIHk6IHlNIH0sIHNwZWMubGVuZ3RoTSwgNC4yKTtcbiAgICAgIGlmICghc25hcHBlZCkgcmV0dXJuIG51bGw7XG4gICAgICB4ID0gc25hcHBlZC54O1xuICAgICAgeSA9IHNuYXBwZWQueTtcbiAgICAgIGFuZ2xlUmFkID0gc25hcHBlZC5hbmdsZVJhZDtcbiAgICAgIHdhbGxJZCA9IHNuYXBwZWQud2FsbElkO1xuICAgIH0gZWxzZSB7XG4gICAgICB4ID0gTWF0aC5tYXgoMi4yLCBNYXRoLm1pbih0aGlzLnZlbnVlLndpZHRoTSAtIDIuMiwgeE0pKTtcbiAgICAgIHkgPSBNYXRoLm1heCgxLjgsIE1hdGgubWluKHRoaXMudmVudWUuaGVpZ2h0TSAtIDMuMCwgeU0pKTtcbiAgICAgIGlmICghcG9pbnRJblBvbHlnb24oeyB4LCB5IH0sIHRoaXMudmVudWUucG9seWdvbikpIHJldHVybiBudWxsO1xuICAgIH1cblxuICAgIGNvbnN0IHBhbmVsOiBQbGFjZWRQYW5lbCA9IHtcbiAgICAgIGlkOiBgcF8ke3RoaXMubmV4dFBhbmVsSWQrK31gLFxuICAgICAgdHlwZSxcbiAgICAgIHgsXG4gICAgICB5LFxuICAgICAgYW5nbGVSYWQsXG4gICAgICBsZW5ndGhNOiBzcGVjLmxlbmd0aE0sXG4gICAgICB3YWxsSWQsXG4gICAgfTtcblxuICAgIHRoaXMucGFuZWxzLnB1c2gocGFuZWwpO1xuICAgIHNvdW5kLnBsYXlQbGFjZSgpO1xuICAgIHRoaXMucmVjb21wdXRlQWNvdXN0aWNzKCk7XG4gICAgcmV0dXJuIHBhbmVsO1xuICB9XG5cbiAgcHJpdmF0ZSByb3RhdGVTZWxlY3RlZFBhbmVsKGRlbHRhRGVnOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuc2VsZWN0ZWRQYW5lbElkKSByZXR1cm47XG4gICAgY29uc3QgcCA9IHRoaXMucGFuZWxzLmZpbmQoKGl0ZW0pID0+IGl0ZW0uaWQgPT09IHRoaXMuc2VsZWN0ZWRQYW5lbElkKTtcbiAgICBpZiAoIXAgfHwgIVBBTkVMX1NQRUNTW3AudHlwZV0ucm90YXRhYmxlKSByZXR1cm47XG4gICAgY29uc3QgY3VyRGVnID0gKHAuYW5nbGVSYWQgKiAxODApIC8gTWF0aC5QSTtcbiAgICBjb25zdCBuZXh0RGVnID0gTWF0aC5tYXgoLTc1LCBNYXRoLm1pbig3NSwgY3VyRGVnICsgZGVsdGFEZWcpKTtcbiAgICBwLmFuZ2xlUmFkID0gKG5leHREZWcgKiBNYXRoLlBJKSAvIDE4MDtcbiAgICBzb3VuZC5wbGF5Um90YXRlKCk7XG4gICAgdGhpcy5yZWNvbXB1dGVBY291c3RpY3MoKTtcbiAgfVxuXG4gIHByaXZhdGUgZGVsZXRlU2VsZWN0ZWRQYW5lbCgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuc2VsZWN0ZWRQYW5lbElkKSByZXR1cm47XG4gICAgdGhpcy5wYW5lbHMgPSB0aGlzLnBhbmVscy5maWx0ZXIoKHApID0+IHAuaWQgIT09IHRoaXMuc2VsZWN0ZWRQYW5lbElkKTtcbiAgICB0aGlzLnNlbGVjdGVkUGFuZWxJZCA9IG51bGw7XG4gICAgc291bmQucGxheVJlbW92ZSgpO1xuICAgIHRoaXMudXBkYXRlU2VsZWN0aW9uQmFyKCk7XG4gICAgdGhpcy5yZWNvbXB1dGVBY291c3RpY3MoKTtcbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJQYW5lbHMoKTogdm9pZCB7XG4gICAgdGhpcy5wYW5lbHMgPSBbXTtcbiAgICB0aGlzLnNlbGVjdGVkUGFuZWxJZCA9IG51bGw7XG4gICAgdGhpcy51cGRhdGVTZWxlY3Rpb25CYXIoKTtcbiAgICB0aGlzLnJlY29tcHV0ZUFjb3VzdGljcygpO1xuICB9XG5cbiAgcHJpdmF0ZSByZWNvbXB1dGVBY291c3RpY3MoKTogdm9pZCB7XG4gICAgdGhpcy5hbmFseXNpcyA9IGFuYWx5emVBY291c3RpY3ModGhpcy52ZW51ZSwgdGhpcy5wYW5lbHMpO1xuICAgIHRoaXMudXBkYXRlSFVEKCk7XG4gICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RhcnRQbGF5aW5nKGluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBzYWZlSW5kZXggPSBNYXRoLm1heCgwLCBNYXRoLm1pbihWRU5VRVMubGVuZ3RoIC0gMSwgaW5kZXgpKTtcbiAgICB0aGlzLnZlbnVlSW5kZXggPSBzYWZlSW5kZXg7XG4gICAgdGhpcy52ZW51ZSA9IFZFTlVFU1tzYWZlSW5kZXhdO1xuICAgIHRoaXMucGFuZWxzID0gW107XG4gICAgdGhpcy5zZWxlY3RlZFBhbmVsSWQgPSBudWxsO1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuXG4gICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy52ZW51ZXNNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnZpY3RvcnlNb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmh1ZExheWVyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuXG4gICAgdGhpcy50ZiA9IHRoaXMucmVuZGVyZXIuY29tcHV0ZVRyYW5zZm9ybShcbiAgICAgIHdpbmRvdy5pbm5lcldpZHRoLFxuICAgICAgd2luZG93LmlubmVySGVpZ2h0LFxuICAgICAgdGhpcy52ZW51ZSxcbiAgICAgIGZhbHNlXG4gICAgKTtcbiAgICB0aGlzLnVwZGF0ZVNlbGVjdGlvbkJhcigpO1xuICAgIHRoaXMucmVjb21wdXRlQWNvdXN0aWNzKCk7XG4gICAgdGhpcy5maXJlUHVsc2UoZmFsc2UpO1xuICB9XG5cbiAgcHJpdmF0ZSBmaXJlUHVsc2Uoc2lsZW50ID0gZmFsc2UpOiB2b2lkIHtcbiAgICB0aGlzLnB1bHNlID0ge1xuICAgICAgaWQ6IHRoaXMucHVsc2UuaWQgKyAxLFxuICAgICAgZWxhcHNlZFNlYzogMCxcbiAgICAgIHdhdmVEaXN0TTogMCxcbiAgICAgIG1heERpc3RNOiB0aGlzLnZlbnVlLndpZHRoTSAqIDIuNSxcbiAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICB9O1xuICAgIGlmICghc2lsZW50KSB7XG4gICAgICBzb3VuZC5wbGF5UHVsc2UoKTtcbiAgICAgIGlmICh0aGlzLmFuYWx5c2lzLnNsYXBCYWNrWm9uZXMgPiAwKSB7XG4gICAgICAgIHNldFRpbWVvdXQoKCkgPT4gc291bmQucGxheUVjaG9XYXJuKCksIDMyMCk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMuYW5hbHlzaXMuYWxsVGFyZ2V0c01ldCkge1xuICAgICAgICBzZXRUaW1lb3V0KCgpID0+IHNvdW5kLnBsYXlDbGVhcigpLCAyNjApO1xuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjZXJ0aWZ5VmVudWUoKTogYm9vbGVhbiB7XG4gICAgaWYgKCF0aGlzLmFuYWx5c2lzLmFsbFRhcmdldHNNZXQpIHtcbiAgICAgIHNvdW5kLnBsYXlFY2hvV2FybigpO1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cblxuICAgIHNvdW5kLnBsYXlDbGVhcigpO1xuICAgIGNvbnN0IHN0YXJzID0gTWF0aC5tYXgoMSwgdGhpcy5hbmFseXNpcy5zdGFyc0Vhcm5lZCk7XG4gICAgY29uc3QgcHJldlN0YXJzID0gdGhpcy5zYXZlRGF0YS52ZW51ZVN0YXJzW3RoaXMudmVudWUuaWRdID8/IDA7XG4gICAgY29uc3QgcHJldlNjb3JlID0gdGhpcy5zYXZlRGF0YS5iZXN0U2NvcmVzW3RoaXMudmVudWUuaWRdID8/IDA7XG5cbiAgICB0aGlzLnNhdmVEYXRhLnZlbnVlU3RhcnNbdGhpcy52ZW51ZS5pZF0gPSBNYXRoLm1heChwcmV2U3RhcnMsIHN0YXJzKTtcbiAgICB0aGlzLnNhdmVEYXRhLmJlc3RTY29yZXNbdGhpcy52ZW51ZS5pZF0gPSBNYXRoLm1heChwcmV2U2NvcmUsIHRoaXMuYW5hbHlzaXMub3ZlcmFsbFNjb3JlKTtcbiAgICBpZiAodGhpcy52ZW51ZUluZGV4ICsgMSA+PSB0aGlzLnNhdmVEYXRhLnVubG9ja2VkVmVudWVzICYmIHRoaXMudmVudWVJbmRleCArIDEgPCBWRU5VRVMubGVuZ3RoKSB7XG4gICAgICB0aGlzLnNhdmVEYXRhLnVubG9ja2VkVmVudWVzID0gdGhpcy52ZW51ZUluZGV4ICsgMjtcbiAgICB9XG4gICAgdGhpcy5zYXZlRGF0YS5sYXN0VmVudWVJZCA9IHRoaXMudmVudWUuaWQ7XG4gICAgdm9pZCBzYXZlU3RhdGUoU0FWRV9LRVksIHRoaXMuc2F2ZURhdGEpO1xuXG4gICAgLy8gUG9wdWxhdGUgVmljdG9yeSBNb2RhbFxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2aWMtdGl0bGUnKSEudGV4dENvbnRlbnQgPSBgJHt0aGlzLnZlbnVlLm5hbWV9IENlcnRpZmllZCFgO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2aWMtc3RhcnMnKSEudGV4dENvbnRlbnQgPSAnXHUyNjA1Jy5yZXBlYXQoc3RhcnMpICsgJ1x1MjYwNicucmVwZWF0KDMgLSBzdGFycyk7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZpYy1zdW1tYXJ5JykhLnRleHRDb250ZW50ID1cbiAgICAgIGBCb29rZWQgZm9yOiAke3RoaXMudmVudWUuYm9va2luZ1RpdGxlfSBcdTIwMjIgQWNvdXN0aWMgU2NvcmUgJHt0aGlzLmFuYWx5c2lzLm92ZXJhbGxTY29yZX0vMTAwYDtcblxuICAgIGNvbnN0IHN0YXRzRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmljLXN0YXRzJykhO1xuICAgIHN0YXRzRWwuaW5uZXJIVE1MID0gYFxuICAgICAgPGRpdiBjbGFzcz1cInYtc3RhdFwiPjxkaXYgY2xhc3M9XCJ2LXN0YXQta1wiPlJldmVyYiBUaW1lIChSVDYwKTwvZGl2PjxkaXYgY2xhc3M9XCJ2LXN0YXQtdlwiPiR7dGhpcy5hbmFseXNpcy5ydDYwLnRvRml4ZWQoMil9czwvZGl2PjwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cInYtc3RhdFwiPjxkaXYgY2xhc3M9XCJ2LXN0YXQta1wiPlNwZWVjaCBDbGFyaXR5IChDNTApPC9kaXY+PGRpdiBjbGFzcz1cInYtc3RhdC12XCI+JHt0aGlzLmFuYWx5c2lzLmF2Z0NsYXJpdHlQY3R9JSAoJHt0aGlzLmFuYWx5c2lzLmF2Z0M1MERiID49IDAgPyAnKycgOiAnJ30ke3RoaXMuYW5hbHlzaXMuYXZnQzUwRGJ9IGRCKTwvZGl2PjwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cInYtc3RhdFwiPjxkaXYgY2xhc3M9XCJ2LXN0YXQta1wiPlJ1bWJsZSBJc29sYXRpb248L2Rpdj48ZGl2IGNsYXNzPVwidi1zdGF0LXZcIj4ke3RoaXMuYW5hbHlzaXMucnVtYmxlRGJ9IGRCPC9kaXY+PC9kaXY+XG4gICAgICA8ZGl2IGNsYXNzPVwidi1zdGF0XCI+PGRpdiBjbGFzcz1cInYtc3RhdC1rXCI+UGFuZWxzIEluc3RhbGxlZDwvZGl2PjxkaXYgY2xhc3M9XCJ2LXN0YXQtdlwiPiR7dGhpcy5wYW5lbHMubGVuZ3RofSAvICR7dGhpcy52ZW51ZS5idWRnZXRQYW5lbHN9IChQYXIgJHt0aGlzLnZlbnVlLnBhclBhbmVsc30pPC9kaXY+PC9kaXY+XG4gICAgYDtcblxuICAgIGNvbnN0IG5leHRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXZpYy1uZXh0JykhO1xuICAgIG5leHRCdG4udGV4dENvbnRlbnQgPVxuICAgICAgdGhpcy52ZW51ZUluZGV4ICsgMSA8IFZFTlVFUy5sZW5ndGggPyAnTkVYVCBDT01NSVNTSU9OIFx1MjE5MicgOiAnUExBWSBBR0FJTiAoSEFMTCAwMSknO1xuXG4gICAgdGhpcy52aWN0b3J5TW9kYWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHByaXZhdGUgb3BlblZlbnVlc01vZGFsKCk6IHZvaWQge1xuICAgIGNvbnN0IGxpc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmVudWUtbGlzdCcpITtcbiAgICBsaXN0LmlubmVySFRNTCA9ICcnO1xuXG4gICAgZm9yIChjb25zdCB2IG9mIFZFTlVFUykge1xuICAgICAgY29uc3QgdW5sb2NrZWQgPSB2LmluZGV4IDwgdGhpcy5zYXZlRGF0YS51bmxvY2tlZFZlbnVlcztcbiAgICAgIGNvbnN0IHN0YXJzID0gdGhpcy5zYXZlRGF0YS52ZW51ZVN0YXJzW3YuaWRdID8/IDA7XG4gICAgICBjb25zdCBjYXJkID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBjYXJkLmNsYXNzTmFtZSA9IGB2ZW51ZS1jYXJkJHt2LmluZGV4ID09PSB0aGlzLnZlbnVlSW5kZXggPyAnIGN1cnJlbnQnIDogJyd9JHt1bmxvY2tlZCA/ICcnIDogJyBsb2NrZWQnfWA7XG4gICAgICBjYXJkLmRpc2FibGVkID0gIXVubG9ja2VkO1xuICAgICAgY2FyZC5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJ2Yy10b3BcIj5cbiAgICAgICAgICA8c3BhbiBjbGFzcz1cInZlbnVlLWJhZGdlXCI+JHt2LmNvZGV9PC9zcGFuPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwidmMtc3RhcnNcIj4ke3VubG9ja2VkID8gJ1x1MjYwNScucmVwZWF0KHN0YXJzKSArICdcdTI2MDYnLnJlcGVhdCgzIC0gc3RhcnMpIDogJ0xPQ0tFRCd9PC9zcGFuPlxuICAgICAgICA8L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInZjLW5hbWVcIj4ke3YubmFtZX08L2Rpdj5cbiAgICAgICAgPGRpdiBjbGFzcz1cInZjLWRlc2NcIj4ke3YuZGVzY3JpcHRpb259PC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJ2Yy10YXJnZXRzXCI+UlQ2MCAke3YudGFyZ2V0cy5ydDYwTWlufVx1MjAxMyR7di50YXJnZXRzLnJ0NjBNYXh9cyBcdTAwQjcgQ2xhcml0eSBcdTIyNjUke3YudGFyZ2V0cy5jbGFyaXR5TWlufSUgXHUwMEI3IFJ1bWJsZSBcdTIyNjQke3YudGFyZ2V0cy5tYXhSdW1ibGVEYn0gZEI8L2Rpdj5cbiAgICAgIGA7XG4gICAgICBpZiAodW5sb2NrZWQpIHtcbiAgICAgICAgY2FyZC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgICBzb3VuZC5wbGF5Q2xpY2soKTtcbiAgICAgICAgICB0aGlzLnN0YXJ0UGxheWluZyh2LmluZGV4KTtcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgICBsaXN0LmFwcGVuZENoaWxkKGNhcmQpO1xuICAgIH1cblxuICAgIHRoaXMudmVudWVzTW9kYWwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVNlbGVjdGlvbkJhcigpOiB2b2lkIHtcbiAgICBjb25zdCBzZWwgPSB0aGlzLnNlbGVjdGVkUGFuZWxJZFxuICAgICAgPyB0aGlzLnBhbmVscy5maW5kKChwKSA9PiBwLmlkID09PSB0aGlzLnNlbGVjdGVkUGFuZWxJZClcbiAgICAgIDogbnVsbDtcblxuICAgIGlmICghc2VsKSB7XG4gICAgICB0aGlzLnNlbGVjdGlvbkJhci5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3Qgc3BlYyA9IFBBTkVMX1NQRUNTW3NlbC50eXBlXTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2VsLW5hbWUnKSEudGV4dENvbnRlbnQgPSBzcGVjLm5hbWU7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlbC1yb3QtY2N3JykhLnN0eWxlLmRpc3BsYXkgPSBzcGVjLnJvdGF0YWJsZSA/ICdpbmxpbmUtYmxvY2snIDogJ25vbmUnO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzZWwtcm90LWN3JykhLnN0eWxlLmRpc3BsYXkgPSBzcGVjLnJvdGF0YWJsZSA/ICdpbmxpbmUtYmxvY2snIDogJ25vbmUnO1xuICAgIHRoaXMuc2VsZWN0aW9uQmFyLmNsYXNzTGlzdC5hZGQoJ3Zpc2libGUnKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTXV0ZUJ1dHRvbigpOiB2b2lkIHtcbiAgICBjb25zdCBidG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSE7XG4gICAgYnRuLnRleHRDb250ZW50ID0gc291bmQuaXNNdXRlZCgpID8gJ011dGVkJyA6ICdTRlggT24nO1xuICAgIGJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCAhc291bmQuaXNNdXRlZCgpKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlSFVEKCk6IHZvaWQge1xuICAgIGNvbnN0IGEgPSB0aGlzLmFuYWx5c2lzO1xuICAgIGNvbnN0IHQgPSB0aGlzLnZlbnVlLnRhcmdldHM7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXZlbnVlLWJhZGdlJykhLnRleHRDb250ZW50ID0gdGhpcy52ZW51ZS5jb2RlO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtdmVudWUtbmFtZScpIS50ZXh0Q29udGVudCA9IHRoaXMudmVudWUubmFtZTtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXZlbnVlLWdvYWwnKSEudGV4dENvbnRlbnQgPSB0aGlzLnZlbnVlLmdvYWxTdW1tYXJ5O1xuXG4gICAgLy8gUlQ2MFxuICAgIGNvbnN0IHJ0Qm94ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21ldHJpYy1ydDYwJykhO1xuICAgIHJ0Qm94LmNsYXNzTmFtZSA9IGBtZXRyaWMtYm94ICR7YS5ydDYwT2sgPyAnb2snIDogJ3dhcm4nfWA7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1ydDYwJykhLnRleHRDb250ZW50ID0gYCR7YS5ydDYwLnRvRml4ZWQoMil9c2A7XG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RndC1ydDYwJykhLnRleHRDb250ZW50ID0gYCR7dC5ydDYwTWluLnRvRml4ZWQoMSl9XHUyMDEzJHt0LnJ0NjBNYXgudG9GaXhlZCgxKX1zYDtcblxuICAgIC8vIENsYXJpdHlcbiAgICBjb25zdCBjbEJveCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtZXRyaWMtY2xhcml0eScpITtcbiAgICBjbEJveC5jbGFzc05hbWUgPSBgbWV0cmljLWJveCAke2EuY2xhcml0eU9rID8gJ29rJyA6ICd3YXJuJ31gO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtY2xhcml0eScpIS50ZXh0Q29udGVudCA9IGAke2EuYXZnQ2xhcml0eVBjdH0lYDtcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGd0LWNsYXJpdHknKSEudGV4dENvbnRlbnQgPSBgXHUyMjY1ICR7dC5jbGFyaXR5TWlufSVgO1xuXG4gICAgLy8gWm9uZXMgKFNsYXAtYmFjayAvIERlYWQgc3BvdHMpXG4gICAgY29uc3QgaXNzdWVDb3VudCA9IGEuc2xhcEJhY2tab25lcyArIGEuZGVhZFNwb3Rab25lcztcbiAgICBjb25zdCB6bkJveCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtZXRyaWMtaXNzdWVzJykhO1xuICAgIHpuQm94LmNsYXNzTmFtZSA9IGBtZXRyaWMtYm94ICR7YS56b25lc09rID8gJ29rJyA6ICd3YXJuJ31gO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtaXNzdWVzJykhLnRleHRDb250ZW50ID1cbiAgICAgIGlzc3VlQ291bnQgPT09IDBcbiAgICAgICAgPyAnT3B0aW1hbCdcbiAgICAgICAgOiBgJHthLnNsYXBCYWNrWm9uZXMgPiAwID8gYCR7YS5zbGFwQmFja1pvbmVzfSBFY2hvYCA6ICcnfSR7YS5zbGFwQmFja1pvbmVzID4gMCAmJiBhLmRlYWRTcG90Wm9uZXMgPiAwID8gJyBcdTAwQjcgJyA6ICcnfSR7YS5kZWFkU3BvdFpvbmVzID4gMCA/IGAke2EuZGVhZFNwb3Rab25lc30gRGVhZGAgOiAnJ31gO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0Z3QtaXNzdWVzJykhLnRleHRDb250ZW50ID0gJzAgRWNoby9EZWFkJztcblxuICAgIC8vIFJ1bWJsZVxuICAgIGNvbnN0IHJtQm94ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21ldHJpYy1ydW1ibGUnKSE7XG4gICAgcm1Cb3guY2xhc3NOYW1lID0gYG1ldHJpYy1ib3ggJHthLnJ1bWJsZU9rID8gJ29rJyA6ICd3YXJuJ31gO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtcnVtYmxlJykhLnRleHRDb250ZW50ID0gYCR7YS5ydW1ibGVEYn0gZEJgO1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0Z3QtcnVtYmxlJykhLnRleHRDb250ZW50ID0gYFx1MjI2NCAke3QubWF4UnVtYmxlRGJ9IGRCYDtcblxuICAgIC8vIEJ1ZGdldFxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtYnVkZ2V0JykhLnRleHRDb250ZW50ID1cbiAgICAgIGAke3RoaXMucGFuZWxzLmxlbmd0aH0gLyAke3RoaXMudmVudWUuYnVkZ2V0UGFuZWxzfWA7XG5cbiAgICAvLyBDZXJ0aWZ5IENUQVxuICAgIGNvbnN0IGNlcnRCdG4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNlcnRpZnknKSE7XG4gICAgY2VydEJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdsb2NrZWQnLCAhYS5hbGxUYXJnZXRzTWV0KTtcbiAgICBjZXJ0QnRuLnRleHRDb250ZW50ID0gYS5hbGxUYXJnZXRzTWV0ID8gJ1x1MjYwNSBDRVJUSUZZIEhBTEwnIDogJ1x1MjYwNSBDRVJUSUZZJztcbiAgfVxuXG4gIHByaXZhdGUgZ2V0SG92ZXJHaG9zdCgpOiB7XG4gICAgdHlwZTogUGFuZWxUeXBlO1xuICAgIHg6IG51bWJlcjtcbiAgICB5OiBudW1iZXI7XG4gICAgYW5nbGVSYWQ6IG51bWJlcjtcbiAgICB2YWxpZDogYm9vbGVhbjtcbiAgfSB8IG51bGwge1xuICAgIGlmICghdGhpcy5ob3ZlcldvcmxkIHx8IHRoaXMuZHJhZ01vZGUgIT09ICdub25lJyB8fCB0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm4gbnVsbDtcbiAgICBpZiAodGhpcy5wYW5lbHMubGVuZ3RoID49IHRoaXMudmVudWUuYnVkZ2V0UGFuZWxzKSByZXR1cm4gbnVsbDtcbiAgICBpZiAodGhpcy5maW5kUGFuZWxBdFdvcmxkKHRoaXMuaG92ZXJXb3JsZCkpIHJldHVybiBudWxsO1xuXG4gICAgY29uc3Qgc3BlYyA9IFBBTkVMX1NQRUNTW3RoaXMuc2VsZWN0ZWRUb29sXTtcbiAgICBpZiAoc3BlYy5zdXJmYWNlU25hcCkge1xuICAgICAgY29uc3Qgc25hcHBlZCA9IHNuYXBQYW5lbFRvV2FsbCh0aGlzLnZlbnVlLCB0aGlzLmhvdmVyV29ybGQsIHNwZWMubGVuZ3RoTSwgNC4wKTtcbiAgICAgIGlmICghc25hcHBlZCkgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0eXBlOiB0aGlzLnNlbGVjdGVkVG9vbCxcbiAgICAgICAgeDogc25hcHBlZC54LFxuICAgICAgICB5OiBzbmFwcGVkLnksXG4gICAgICAgIGFuZ2xlUmFkOiBzbmFwcGVkLmFuZ2xlUmFkLFxuICAgICAgICB2YWxpZDogdHJ1ZSxcbiAgICAgIH07XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IGluc2lkZSA9IHBvaW50SW5Qb2x5Z29uKHRoaXMuaG92ZXJXb3JsZCwgdGhpcy52ZW51ZS5wb2x5Z29uKTtcbiAgICAgIGlmICghaW5zaWRlKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHR5cGU6IHRoaXMuc2VsZWN0ZWRUb29sLFxuICAgICAgICB4OiB0aGlzLmhvdmVyV29ybGQueCxcbiAgICAgICAgeTogdGhpcy5ob3ZlcldvcmxkLnksXG4gICAgICAgIGFuZ2xlUmFkOiAoMTQgKiBNYXRoLlBJKSAvIDE4MCxcbiAgICAgICAgdmFsaWQ6IHRydWUsXG4gICAgICB9O1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3RlcChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZER0ID0gTWF0aC5taW4oMC4xLCBNYXRoLm1heCgwLCBkdCkpO1xuICAgIHRoaXMudGltZVNlYyArPSBjbGFtcGVkRHQ7XG5cbiAgICBpZiAodGhpcy5wdWxzZS5hY3RpdmUpIHtcbiAgICAgIHRoaXMucHVsc2UuZWxhcHNlZFNlYyArPSBjbGFtcGVkRHQ7XG4gICAgICB0aGlzLnB1bHNlLndhdmVEaXN0TSA9IHRoaXMucHVsc2UuZWxhcHNlZFNlYyAqIFBVTFNFX1ZJU1VBTF9TUEVFRF9NUFM7XG4gICAgICBpZiAodGhpcy5wdWxzZS53YXZlRGlzdE0gPiB0aGlzLnB1bHNlLm1heERpc3RNKSB7XG4gICAgICAgIHRoaXMucHVsc2UuYWN0aXZlID0gZmFsc2U7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLnRpdGxlQXV0b1B1bHNlVGltZXIgKz0gY2xhbXBlZER0O1xuICAgICAgaWYgKHRoaXMudGl0bGVBdXRvUHVsc2VUaW1lciA+PSAzLjIpIHtcbiAgICAgICAgdGhpcy50aXRsZUF1dG9QdWxzZVRpbWVyID0gMDtcbiAgICAgICAgdGhpcy5maXJlUHVsc2UodHJ1ZSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJGcmFtZSgpOiB2b2lkIHtcbiAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcih0aGlzLmN0eCwgdGhpcy50Ziwge1xuICAgICAgdmVudWU6IHRoaXMudmVudWUsXG4gICAgICBwYW5lbHM6IHRoaXMucGFuZWxzLFxuICAgICAgYW5hbHlzaXM6IHRoaXMuYW5hbHlzaXMsXG4gICAgICBwdWxzZTogdGhpcy5wdWxzZSxcbiAgICAgIHRpbWVTZWM6IHRoaXMudGltZVNlYyxcbiAgICAgIGhlYXRNYXBWaXNpYmxlOiB0aGlzLmhlYXRNYXBWaXNpYmxlLFxuICAgICAgc2VsZWN0ZWRQYW5lbElkOiB0aGlzLnNlbGVjdGVkUGFuZWxJZCxcbiAgICAgIGhvdmVyR2hvc3Q6IHRoaXMuZ2V0SG92ZXJHaG9zdCgpLFxuICAgICAgaXNUaXRsZU1vZGU6IHRoaXMuc2NyZWVuID09PSAndGl0bGUnLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBsb29wKG5vd01zOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IChub3dNcyAtIHRoaXMubGFzdFJhZk1zKSAvIDEwMDA7XG4gICAgdGhpcy5sYXN0UmFmTXMgPSBub3dNcztcbiAgICBpZiAoIXRoaXMucGF1c2VkKSB7XG4gICAgICB0aGlzLnN0ZXAoZHQpO1xuICAgIH1cbiAgICB0aGlzLnJlbmRlckZyYW1lKCk7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCh0cykgPT4gdGhpcy5sb29wKHRzKSk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNXaW5kb3dTdGF0ZSgpOiB2b2lkIHtcbiAgICBpZiAoIXdpbmRvdy5nYW1lKSByZXR1cm47XG4gICAgd2luZG93LmdhbWUuc3RhdGUuc2NyZWVuID0gdGhpcy5zY3JlZW47XG4gICAgd2luZG93LmdhbWUuc3RhdGUuc2NvcmUgPSB0aGlzLmFuYWx5c2lzLm92ZXJhbGxTY29yZTtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS52ZW51ZUlkID0gdGhpcy52ZW51ZS5pZDtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS52ZW51ZUluZGV4ID0gdGhpcy52ZW51ZUluZGV4O1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLnBhbmVsQ291bnQgPSB0aGlzLnBhbmVscy5sZW5ndGg7XG4gICAgd2luZG93LmdhbWUuc3RhdGUucnQ2MCA9IHRoaXMuYW5hbHlzaXMucnQ2MDtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5jbGFyaXR5UGN0ID0gdGhpcy5hbmFseXNpcy5hdmdDbGFyaXR5UGN0O1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLnJ1bWJsZURiID0gdGhpcy5hbmFseXNpcy5ydW1ibGVEYjtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5zbGFwQmFja1pvbmVzID0gdGhpcy5hbmFseXNpcy5zbGFwQmFja1pvbmVzO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLmRlYWRTcG90Wm9uZXMgPSB0aGlzLmFuYWx5c2lzLmRlYWRTcG90Wm9uZXM7XG4gICAgd2luZG93LmdhbWUuc3RhdGUuYWxsVGFyZ2V0c01ldCA9IHRoaXMuYW5hbHlzaXMuYWxsVGFyZ2V0c01ldDtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5oZWF0TWFwVmlzaWJsZSA9IHRoaXMuaGVhdE1hcFZpc2libGU7XG4gICAgd2luZG93LmdhbWUuc3RhdGUucHVsc2VBY3RpdmUgPSB0aGlzLnB1bHNlLmFjdGl2ZTtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5wbGF5ZXIgPSB7XG4gICAgICB4OiB0aGlzLnZlbnVlLnN0YWdlU291cmNlLngsXG4gICAgICB5OiB0aGlzLnZlbnVlLnN0YWdlU291cmNlLnksXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgZXhwb3NlV2luZG93R2FtZSgpOiB2b2lkIHtcbiAgICB3aW5kb3cuZ2FtZSA9IHtcbiAgICAgIHN0YXRlOiB7XG4gICAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICAgIHNjb3JlOiB0aGlzLmFuYWx5c2lzLm92ZXJhbGxTY29yZSxcbiAgICAgICAgbGl2ZXM6IDMsXG4gICAgICAgIHZlbnVlSWQ6IHRoaXMudmVudWUuaWQsXG4gICAgICAgIHZlbnVlSW5kZXg6IHRoaXMudmVudWVJbmRleCxcbiAgICAgICAgcGFuZWxDb3VudDogdGhpcy5wYW5lbHMubGVuZ3RoLFxuICAgICAgICBydDYwOiB0aGlzLmFuYWx5c2lzLnJ0NjAsXG4gICAgICAgIGNsYXJpdHlQY3Q6IHRoaXMuYW5hbHlzaXMuYXZnQ2xhcml0eVBjdCxcbiAgICAgICAgcnVtYmxlRGI6IHRoaXMuYW5hbHlzaXMucnVtYmxlRGIsXG4gICAgICAgIHNsYXBCYWNrWm9uZXM6IHRoaXMuYW5hbHlzaXMuc2xhcEJhY2tab25lcyxcbiAgICAgICAgZGVhZFNwb3Rab25lczogdGhpcy5hbmFseXNpcy5kZWFkU3BvdFpvbmVzLFxuICAgICAgICBhbGxUYXJnZXRzTWV0OiB0aGlzLmFuYWx5c2lzLmFsbFRhcmdldHNNZXQsXG4gICAgICAgIGhlYXRNYXBWaXNpYmxlOiB0aGlzLmhlYXRNYXBWaXNpYmxlLFxuICAgICAgICBwdWxzZUFjdGl2ZTogdGhpcy5wdWxzZS5hY3RpdmUsXG4gICAgICAgIHBsYXllcjogeyB4OiB0aGlzLnZlbnVlLnN0YWdlU291cmNlLngsIHk6IHRoaXMudmVudWUuc3RhZ2VTb3VyY2UueSB9LFxuICAgICAgfSxcbiAgICAgIHNpbTogKHNlY29uZHM6IG51bWJlcikgPT4ge1xuICAgICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQoc2Vjb25kcyAqIDYwKSk7XG4gICAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgICB0aGlzLnN0ZXAoZHQpO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMucmVuZGVyRnJhbWUoKTtcbiAgICAgICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lOiAoKSA9PiB7XG4gICAgICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgICB9LFxuICAgICAgZmlyZVB1bHNlOiAoKSA9PiB7XG4gICAgICAgIHRoaXMuZmlyZVB1bHNlKHRydWUpO1xuICAgICAgfSxcbiAgICAgIGxvYWRWZW51ZTogKGluZGV4OiBudW1iZXIpID0+IHtcbiAgICAgICAgdGhpcy5zdGFydFBsYXlpbmcoaW5kZXgpO1xuICAgICAgfSxcbiAgICAgIHBsYWNlUGFuZWw6ICh0eXBlOiBQYW5lbFR5cGUsIHhNOiBudW1iZXIsIHlNOiBudW1iZXIsIGFuZ2xlRGVnPzogbnVtYmVyKSA9PiB7XG4gICAgICAgIHJldHVybiB0aGlzLnBsYWNlUGFuZWxBdCh0eXBlLCB4TSwgeU0sIGFuZ2xlRGVnKSAhPT0gbnVsbDtcbiAgICAgIH0sXG4gICAgICBjbGVhclBhbmVsczogKCkgPT4ge1xuICAgICAgICB0aGlzLmNsZWFyUGFuZWxzKCk7XG4gICAgICB9LFxuICAgICAgY2VydGlmeTogKCkgPT4ge1xuICAgICAgICByZXR1cm4gdGhpcy5jZXJ0aWZ5VmVudWUoKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxufVxuXG5uZXcgRWNob0FyY2hpdGVjdEFwcCgpO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7QUE0REEsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQsV0FBUyxnQkFBOEM7QUFDckQsV0FBUSxXQUErQztBQUFBLEVBQ3pEO0FBRUEsV0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixRQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxhQUFPLFFBQVEsT0FBTyxJQUFJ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
