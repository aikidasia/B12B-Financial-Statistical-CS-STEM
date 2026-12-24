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

  // src/taxModel.ts
  var BASE_STANDARD_DEDUCTION = 14600;
  var HELPER_DEDUCTION_BOOST = 4e3;
  var MAX_GROSS_INCOME = 26e4;
  var TAX_TIERS = [
    {
      id: "deduction",
      label: "Std. Deduction",
      shortLabel: "0% DEDUCT",
      rate: 0,
      capacity: BASE_STANDARD_DEDUCTION,
      visualCap: BASE_STANDARD_DEDUCTION,
      color: "#10b981",
      colorLight: "#34d399",
      colorGlow: "rgba(16, 185, 129, 0.45)",
      isDeduction: true
    },
    {
      id: "b10",
      label: "Bracket 1",
      shortLabel: "10%",
      rate: 0.1,
      capacity: 11600,
      visualCap: 11600,
      color: "#0ea5e9",
      colorLight: "#38bdf8",
      colorGlow: "rgba(14, 165, 233, 0.45)"
    },
    {
      id: "b12",
      label: "Bracket 2",
      shortLabel: "12%",
      rate: 0.12,
      capacity: 35550,
      visualCap: 35550,
      color: "#3b82f6",
      colorLight: "#60a5fa",
      colorGlow: "rgba(59, 130, 246, 0.45)"
    },
    {
      id: "b22",
      label: "Bracket 3",
      shortLabel: "22%",
      rate: 0.22,
      capacity: 53375,
      visualCap: 53375,
      color: "#8b5cf6",
      colorLight: "#a78bfa",
      colorGlow: "rgba(139, 92, 246, 0.45)"
    },
    {
      id: "b24",
      label: "Bracket 4",
      shortLabel: "24%",
      rate: 0.24,
      capacity: 91425,
      visualCap: 91425,
      color: "#f59e0b",
      colorLight: "#fbbf24",
      colorGlow: "rgba(245, 158, 11, 0.45)"
    },
    {
      id: "b32",
      label: "Bracket 5",
      shortLabel: "32%",
      rate: 0.32,
      capacity: Infinity,
      visualCap: 55e3,
      color: "#f43f5e",
      colorLight: "#fb7185",
      colorGlow: "rgba(244, 63, 94, 0.45)"
    }
  ];
  var RAISE_PUZZLES = [
    {
      id: 1,
      title: "First Promotion",
      character: "Maya \xB7 Junior Designer",
      oldGross: 24e3,
      newGross: 34e3,
      prompt: "Maya jumped from $24k to $34k, crossing into the 12% bracket! Predict her new Take-Home Pay.",
      mythNote: "Only the overflow above $26,200 gross is taxed at 12%\u2014her first $14,600 stays 100% tax-free!"
    },
    {
      id: 2,
      title: "The 22% Cliff Myth",
      character: "Devon \xB7 Lab Tech",
      oldGross: 56e3,
      newGross: 68e3,
      prompt: "Devon got a +$12k raise into the 22% bracket. Friends warned he would make less\u2014predict his Take-Home!",
      mythNote: "His 0%, 10%, and 12% tanks stay locked in! Only the top $6,250 slice is taxed at 22%, so he keeps +$9,935 more."
    },
    {
      id: 3,
      title: "Year-End Surge",
      character: "Elena \xB7 Systems Analyst",
      oldGross: 105e3,
      newGross: 122e3,
      prompt: "Elena moves from $105k to $122k, spilling into the 24% tank. Predict her new Take-Home Pay!",
      mythNote: "Even with a surprise bonus inside the 24% bracket, she keeps 76 cents of every bonus dollar!",
      surpriseBonus: {
        amount: 8e3,
        title: "+$8,000 Year-End Bonus!",
        triggerDelaySec: 3.2,
        adjustWindowSec: 12
      }
    },
    {
      id: 4,
      title: "Pre-Tax Shield Test",
      character: "Marcus \xB7 Product Lead",
      oldGross: 62e3,
      newGross: 78e3,
      prompt: "Marcus gets a +$16k raise deep in the 22% tier. Tip: activate your Deduction Helper to pull overflow down!",
      mythNote: "A pre-tax 401(k)/HSA deduction expands your 0% tank and shaves dollars right off your highest marginal tier."
    },
    {
      id: 5,
      title: "Executive Leap",
      character: "Priya \xB7 Principal Architect",
      oldGross: 195e3,
      newGross: 218e3,
      prompt: "Priya crosses the 32% threshold ($206.5k gross). Watch for a surprise drop\u2014predict her Take-Home Pay!",
      mythNote: "Crossing into 32% never retroactively taxes the first $206.5k. Her effective rate stays far below 32%!",
      surpriseBonus: {
        amount: 12e3,
        title: "+$12,000 Stock Bonus!",
        triggerDelaySec: 3,
        adjustWindowSec: 12
      }
    },
    {
      id: 6,
      title: "Cascade Finale",
      character: "Alex \xB7 Chief Hydro-Economist",
      oldGross: 155e3,
      newGross: 23e4,
      prompt: "A massive +$75k promotion spans the 24% and 32% tanks! Nail the final take-home prediction.",
      mythNote: "Take-home pay rises smoothly at every single dollar of gross income\u2014the tax cliff myth is officially busted!",
      surpriseBonus: {
        amount: 1e4,
        title: "+$10,000 Signing Bonus!",
        triggerDelaySec: 3.2,
        adjustWindowSec: 12
      }
    }
  ];
  function calculateTaxBreakdown(grossIncome, bonusDeduction = 0) {
    const gross = Math.max(0, grossIncome);
    const standardDeduction = BASE_STANDARD_DEDUCTION;
    const totalDeductionCap = standardDeduction + Math.max(0, bonusDeduction);
    let remaining = gross;
    let totalTax = 0;
    let activeTierIndex = 0;
    const tiers = [];
    for (let i = 0; i < TAX_TIERS.length; i++) {
      const tier = TAX_TIERS[i];
      const effectiveCap = tier.isDeduction ? totalDeductionCap : tier.capacity;
      const visualCap = tier.isDeduction ? totalDeductionCap : tier.visualCap;
      const dollarsInTier = effectiveCap === Infinity ? remaining : Math.min(remaining, effectiveCap);
      const overflowOut = Math.max(0, remaining - dollarsInTier);
      const taxPaid = dollarsInTier * tier.rate;
      const takeHomeKept = dollarsInTier - taxPaid;
      const fillRatio = visualCap > 0 ? Math.min(1, dollarsInTier / visualCap) : 0;
      const isActive = dollarsInTier > 0.01;
      if (isActive) {
        activeTierIndex = i;
      }
      totalTax += taxPaid;
      tiers.push({
        tier,
        capacity: effectiveCap,
        dollarsInTier,
        fillRatio,
        taxPaid,
        takeHomeKept,
        overflowOut,
        isActive
      });
      remaining = overflowOut;
    }
    const deductionFilled = tiers[0]?.dollarsInTier ?? 0;
    const taxableIncome = Math.max(0, gross - deductionFilled);
    const takeHomePay = Math.max(0, gross - totalTax);
    const marginalRate = taxableIncome > 0 ? TAX_TIERS[activeTierIndex].rate : 0;
    const effectiveRate = gross > 0 ? totalTax / gross : 0;
    return {
      grossIncome: gross,
      standardDeduction,
      bonusDeduction: Math.max(0, bonusDeduction),
      totalDeduction: deductionFilled,
      taxableIncome,
      totalTax,
      takeHomePay,
      marginalRate,
      effectiveRate,
      activeTierIndex,
      tiers
    };
  }
  function evaluatePrediction(predicted, actual, puzzleId, usedHelper) {
    const diff = Math.abs(predicted - actual);
    let stars = 0;
    if (diff <= 1200) {
      stars = 3;
    } else if (diff <= 2800) {
      stars = 2;
    } else if (diff <= 4800) {
      stars = 1;
    }
    const solved = stars >= 1;
    const pointsEarned = stars === 3 ? 300 : stars === 2 ? 200 : stars === 1 ? 120 : 0;
    return {
      puzzleId,
      predictedTakeHome: Math.round(predicted),
      actualTakeHome: Math.round(actual),
      diff: Math.round(diff),
      stars,
      solved,
      pointsEarned,
      usedHelper
    };
  }
  function formatCurrency(value) {
    const rounded = Math.round(value);
    return "$" + rounded.toLocaleString("en-US");
  }
  function formatCompactCurrency(value) {
    const abs = Math.abs(value);
    if (abs >= 1e3) {
      const k = value / 1e3;
      const formatted = Math.abs(k - Math.round(k)) < 0.05 ? Math.round(k).toString() : k.toFixed(1);
      return `$${formatted}k`;
    }
    return `$${Math.round(value)}`;
  }
  function formatPercent(rate, decimals = 1) {
    return `${(rate * 100).toFixed(decimals)}%`;
  }

  // src/hydraulicsCanvas.ts
  var HydraulicsRenderer = class {
    canvas;
    ctx;
    width = 1280;
    height = 720;
    dpr = 1;
    time = 0;
    smoothFills = [0, 0, 0, 0, 0, 0];
    tankFlash = [0, 0, 0, 0, 0, 0];
    bubbles = [];
    droplets = [];
    callouts = [];
    ripple = {
      progress: 0,
      active: false,
      intensity: 0,
      color: "#34d399"
    };
    constructor(canvas) {
      this.canvas = canvas;
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Could not initialize 2D canvas context");
      }
      this.ctx = context;
      this.seedParticles();
      this.resize();
    }
    seedParticles() {
      this.bubbles = [];
      for (let t = 0; t < 6; t++) {
        for (let i = 0; i < 6; i++) {
          this.bubbles.push({
            tierIndex: t,
            xNorm: 0.14 + Math.random() * 0.72,
            yNorm: Math.random() * 0.85,
            radius: 1.8 + Math.random() * 2.6,
            speed: 0.16 + Math.random() * 0.24,
            wobblePhase: Math.random() * Math.PI * 2
          });
        }
      }
      this.droplets = [];
      for (let t = 0; t < 6; t++) {
        for (let i = 0; i < 3; i++) {
          this.droplets.push({
            tierIndex: t,
            kind: "takehome",
            t: i / 3,
            speed: 0.85 + Math.random() * 0.25,
            radius: 3.2
          });
          if (t > 0) {
            this.droplets.push({
              tierIndex: t,
              kind: "tax",
              t: (i + 0.5) / 3,
              speed: 0.8 + Math.random() * 0.25,
              radius: 2.8
            });
          }
          if (t < 5) {
            this.droplets.push({
              tierIndex: t,
              kind: "overflow",
              t: i / 3,
              speed: 1.45,
              radius: 3
            });
          }
        }
      }
      for (let i = 0; i < 4; i++) {
        this.droplets.push({
          tierIndex: 0,
          kind: "inlet",
          t: i / 4,
          speed: 1.65,
          radius: 3.4
        });
      }
    }
    resize() {
      const rect = this.canvas.parentElement?.getBoundingClientRect();
      const cssW = Math.max(320, Math.round(rect?.width ?? window.innerWidth));
      const cssH = Math.max(240, Math.round(rect?.height ?? window.innerHeight));
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = cssW;
      this.height = cssH;
      this.canvas.width = Math.round(cssW * this.dpr);
      this.canvas.height = Math.round(cssH * this.dpr);
      this.canvas.style.width = `${cssW}px`;
      this.canvas.style.height = `${cssH}px`;
    }
    flashTier(tierIndex) {
      if (tierIndex >= 0 && tierIndex < this.tankFlash.length) {
        this.tankFlash[tierIndex] = 1;
      }
    }
    snapFills(breakdown) {
      for (let i = 0; i < 6; i++) {
        this.smoothFills[i] = breakdown.tiers[i]?.fillRatio ?? 0;
      }
    }
    triggerCascadeRipple(color = "#2dd4bf") {
      this.ripple = {
        progress: 0,
        active: true,
        intensity: 1,
        color
      };
      for (let i = 0; i < this.tankFlash.length; i++) {
        this.tankFlash[i] = Math.max(this.tankFlash[i], 0.85);
      }
    }
    spawnCallout(text, xNorm, yNorm, color) {
      this.callouts.push({
        text,
        xNorm,
        yNorm,
        color,
        age: 0,
        maxAge: 2
      });
      if (this.callouts.length > 8) {
        this.callouts.shift();
      }
    }
    step(dt, state) {
      this.time += dt;
      const lerpRate = state.isPouring ? 11 : 9;
      const alpha = 1 - Math.exp(-lerpRate * dt);
      for (let i = 0; i < 6; i++) {
        const target = state.breakdown.tiers[i]?.fillRatio ?? 0;
        this.smoothFills[i] += (target - this.smoothFills[i]) * alpha;
        if (Math.abs(target - this.smoothFills[i]) < 5e-4) {
          this.smoothFills[i] = target;
        }
        if (this.tankFlash[i] > 0) {
          this.tankFlash[i] = Math.max(0, this.tankFlash[i] - dt * 1.9);
        }
      }
      if (this.ripple.active) {
        this.ripple.progress += dt * 0.95;
        this.ripple.intensity = Math.max(0, 1 - this.ripple.progress * 0.85);
        if (this.ripple.progress >= 1.25) {
          this.ripple.active = false;
        }
      }
      for (const b of this.bubbles) {
        const fill = this.smoothFills[b.tierIndex] ?? 0;
        if (fill > 0.04) {
          b.yNorm += b.speed * dt * (state.isPouring ? 1.8 : 1);
          if (b.yNorm >= fill) {
            b.yNorm = 0.03;
            b.xNorm = 0.14 + Math.random() * 0.72;
          }
        }
      }
      const flowMult = state.isPouring ? 1.7 : 1;
      for (const d of this.droplets) {
        d.t = (d.t + d.speed * flowMult * dt) % 1;
      }
      for (let i = this.callouts.length - 1; i >= 0; i--) {
        this.callouts[i].age += dt;
        if (this.callouts[i].age >= this.callouts[i].maxAge) {
          this.callouts.splice(i, 1);
        }
      }
    }
    render(state, bounds) {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      this.drawBackdrop(ctx);
      const safeLeft = Math.max(12, bounds.left);
      const safeRight = Math.min(this.width - 12, bounds.right);
      const safeTop = Math.max(12, bounds.top);
      const safeBottom = Math.min(this.height - 12, bounds.bottom);
      const stageW = Math.max(260, safeRight - safeLeft);
      const stageH = Math.max(140, safeBottom - safeTop);
      const compact = stageH < 245 || stageW < 640;
      const tankCount = 6;
      const gap = Math.max(8, Math.min(26, stageW * 0.022));
      const maxTotalW = Math.min(stageW * 0.94, 1140);
      const tankW = Math.max(38, (maxTotalW - gap * (tankCount - 1)) / tankCount);
      const totalW = tankW * tankCount + gap * (tankCount - 1);
      const startX = safeLeft + (stageW - totalW) * 0.5;
      const headerAllowance = compact ? 30 : 44;
      const footerAllowance = compact ? 46 : 64;
      const usableH = Math.max(76, stageH - headerAllowance - footerAllowance);
      const stairDropTotal = Math.min(usableH * 0.22, compact ? 22 : 42);
      const tankH = Math.max(64, usableH - stairDropTotal);
      const rects = [];
      for (let i = 0; i < tankCount; i++) {
        const x = startX + i * (tankW + gap);
        const y = safeTop + headerAllowance + i / (tankCount - 1) * stairDropTotal;
        rects.push({ x, y, w: tankW, h: tankH });
      }
      const manifoldY = safeBottom - (compact ? 24 : 34);
      this.drawInletPipe(ctx, rects[0], state, compact);
      for (let i = 0; i < tankCount - 1; i++) {
        const tierState = state.breakdown.tiers[i];
        const overflowing = (tierState?.overflowOut ?? 0) > 1;
        this.drawOverflowSpout(
          ctx,
          rects[i],
          rects[i + 1],
          tierState.tier.colorLight,
          overflowing,
          i
        );
      }
      this.drawOutflowManifolds(ctx, rects, state, manifoldY, compact);
      for (let i = 0; i < tankCount; i++) {
        this.drawTank(ctx, rects[i], i, state, compact);
      }
      if (this.ripple.active) {
        this.drawCascadeRippleOverlay(ctx, rects);
      }
      if (state.bonusDropFlash > 0.01) {
        this.drawBonusDropEffect(ctx, rects[0], state.bonusDropFlash, state.bonusDropLabel);
      }
      this.drawCallouts(ctx, safeLeft, safeTop, stageW, stageH);
      ctx.restore();
    }
    drawBackdrop(ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, this.height);
      grad.addColorStop(0, "#091121");
      grad.addColorStop(0.55, "#0e192e");
      grad.addColorStop(1, "#09111f");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
      const radial = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.45,
        20,
        this.width * 0.5,
        this.height * 0.48,
        Math.max(this.width, this.height) * 0.65
      );
      radial.addColorStop(0, "rgba(34, 211, 238, 0.08)");
      radial.addColorStop(0.55, "rgba(16, 185, 129, 0.03)");
      radial.addColorStop(1, "rgba(9, 17, 33, 0)");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, this.width, this.height);
      const step = 36;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.055)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < this.width; x += step) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, this.height);
      }
      for (let y = 0; y < this.height; y += step) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(this.width, y + 0.5);
      }
      ctx.stroke();
    }
    drawInletPipe(ctx, firstTank, state, compact) {
      const entryX = firstTank.x + 14;
      const pipeY = firstTank.y + 12;
      const pipeStartX = Math.max(8, firstTank.x - (compact ? 18 : 34));
      const active = state.breakdown.grossIncome > 0;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pipeStartX, pipeY);
      ctx.lineTo(entryX, pipeY);
      ctx.strokeStyle = active ? "rgba(148, 163, 184, 0.55)" : "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = compact ? 8 : 11;
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.5)";
      ctx.lineWidth = 1.2;
      this.roundRect(ctx, firstTank.x - 5, pipeY - 7, 10, 14, 3);
      ctx.fill();
      ctx.stroke();
      if (active) {
        ctx.beginPath();
        ctx.moveTo(pipeStartX, pipeY);
        ctx.lineTo(entryX, pipeY);
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = compact ? 4 : 5.5;
        ctx.stroke();
        const fillY = firstTank.y + firstTank.h - this.smoothFills[0] * (firstTank.h - 6);
        if (fillY > pipeY) {
          const streamGrad = ctx.createLinearGradient(0, pipeY, 0, fillY);
          streamGrad.addColorStop(0, "rgba(52, 211, 153, 0.92)");
          streamGrad.addColorStop(1, "rgba(16, 185, 129, 0.45)");
          const streamW = state.isPouring ? 5.5 : 3.5;
          ctx.fillStyle = streamGrad;
          ctx.fillRect(entryX - streamW / 2, pipeY, streamW, Math.max(0, fillY - pipeY));
          ctx.fillStyle = "#a7f3d0";
          for (const d of this.droplets) {
            if (d.kind !== "inlet") continue;
            const dy = pipeY + d.t * Math.max(10, fillY - pipeY);
            ctx.beginPath();
            ctx.arc(entryX, dy, d.radius * 0.7, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      if (!compact && firstTank.x > 46) {
        ctx.font = '700 10px "Chakra Petch", sans-serif';
        ctx.fillStyle = "#94a3b8";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText("IN", pipeStartX - 6, pipeY);
      }
      ctx.restore();
    }
    drawOverflowSpout(ctx, from, to, colorLight, overflowing, tierIndex) {
      const startX = from.x + from.w;
      const startY = from.y + 12;
      const endX = to.x + to.w * 0.25;
      const endY = to.y + 4;
      const midX = (startX + endX) * 0.52;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(startX - 2, startY);
      ctx.quadraticCurveTo(midX, startY - 2, endX, endY);
      ctx.strokeStyle = overflowing ? "rgba(148, 163, 184, 0.45)" : "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 9;
      ctx.lineCap = "round";
      ctx.stroke();
      if (overflowing) {
        ctx.beginPath();
        ctx.moveTo(startX - 2, startY);
        ctx.quadraticCurveTo(midX, startY - 2, endX, endY);
        ctx.strokeStyle = colorLight;
        ctx.lineWidth = 4.5;
        ctx.shadowColor = colorLight;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;
        const targetFill = this.smoothFills[tierIndex + 1] ?? 0;
        const surfaceY = to.y + to.h - targetFill * (to.h - 6);
        if (surfaceY > endY + 2) {
          const grad = ctx.createLinearGradient(0, endY, 0, surfaceY);
          grad.addColorStop(0, colorLight);
          grad.addColorStop(1, "rgba(255,255,255,0.2)");
          ctx.strokeStyle = grad;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(endX, endY);
          ctx.lineTo(endX, surfaceY);
          ctx.stroke();
        }
        ctx.fillStyle = "#ffffff";
        for (const d of this.droplets) {
          if (d.kind !== "overflow" || d.tierIndex !== tierIndex) continue;
          const t = d.t;
          const bx = (1 - t) * (1 - t) * (startX - 2) + 2 * (1 - t) * t * midX + t * t * endX;
          const by = (1 - t) * (1 - t) * startY + 2 * (1 - t) * t * (startY - 2) + t * t * endY;
          ctx.beginPath();
          ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    drawOutflowManifolds(ctx, rects, state, manifoldY, compact) {
      const leftX = rects[0].x;
      const rightX = rects[rects.length - 1].x + rects[rects.length - 1].w;
      const totalW = rightX - leftX;
      const barH = compact ? 18 : 22;
      const barY = manifoldY - barH * 0.5;
      ctx.save();
      for (let i = 0; i < rects.length; i++) {
        const r = rects[i];
        const tierState = state.breakdown.tiers[i];
        const active = tierState.isActive;
        const takeHomeRatio = 1 - tierState.tier.rate;
        const taxRatio = tierState.tier.rate;
        const thX = r.x + r.w * (tierState.tier.rate === 0 ? 0.5 : 0.34);
        const txX = r.x + r.w * 0.68;
        const pipeTop = r.y + r.h;
        const pipeBottom = barY;
        ctx.strokeStyle = active ? "rgba(16, 185, 129, 0.3)" : "rgba(148, 163, 184, 0.12)";
        ctx.lineWidth = Math.max(4, 7 * takeHomeRatio);
        ctx.beginPath();
        ctx.moveTo(thX, pipeTop);
        ctx.lineTo(thX, pipeBottom);
        ctx.stroke();
        if (active) {
          ctx.strokeStyle = "#2dd4bf";
          ctx.lineWidth = Math.max(2, 3.6 * takeHomeRatio);
          ctx.beginPath();
          ctx.moveTo(thX, pipeTop);
          ctx.lineTo(thX, pipeBottom);
          ctx.stroke();
          ctx.fillStyle = "#a7f3d0";
          for (const d of this.droplets) {
            if (d.kind !== "takehome" || d.tierIndex !== i) continue;
            const dy = pipeTop + d.t * Math.max(8, pipeBottom - pipeTop);
            ctx.beginPath();
            ctx.arc(thX, dy, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (taxRatio > 0) {
          ctx.strokeStyle = active ? "rgba(244, 63, 94, 0.28)" : "rgba(148, 163, 184, 0.1)";
          ctx.lineWidth = Math.max(3, 8 * taxRatio + 1.5);
          ctx.beginPath();
          ctx.moveTo(txX, pipeTop);
          ctx.lineTo(txX, pipeBottom);
          ctx.stroke();
          if (active) {
            ctx.strokeStyle = "#fb7185";
            ctx.lineWidth = Math.max(1.8, 4.2 * taxRatio + 0.8);
            ctx.beginPath();
            ctx.moveTo(txX, pipeTop);
            ctx.lineTo(txX, pipeBottom);
            ctx.stroke();
            ctx.fillStyle = "#fecdd3";
            for (const d of this.droplets) {
              if (d.kind !== "tax" || d.tierIndex !== i) continue;
              const dy = pipeTop + d.t * Math.max(8, pipeBottom - pipeTop);
              ctx.beginPath();
              ctx.arc(txX, dy, 2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
      const gross = state.breakdown.grossIncome;
      const keptFrac = gross > 0 ? state.breakdown.takeHomePay / gross : 1;
      const taxFrac = gross > 0 ? state.breakdown.totalTax / gross : 0;
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 1.5;
      this.roundRect(ctx, leftX, barY, totalW, barH, barH * 0.5);
      ctx.fill();
      ctx.stroke();
      if (gross > 0) {
        ctx.save();
        this.roundRect(ctx, leftX + 2, barY + 2, totalW - 4, barH - 4, (barH - 4) * 0.5);
        ctx.clip();
        const keptW = (totalW - 4) * keptFrac;
        const thGrad = ctx.createLinearGradient(leftX, barY, leftX + keptW, barY);
        thGrad.addColorStop(0, "#059669");
        thGrad.addColorStop(1, "#14b8a6");
        ctx.fillStyle = thGrad;
        ctx.fillRect(leftX + 2, barY + 2, keptW, barH - 4);
        if (taxFrac > 1e-3) {
          const txGrad = ctx.createLinearGradient(leftX + 2 + keptW, barY, rightX, barY);
          txGrad.addColorStop(0, "#f59e0b");
          txGrad.addColorStop(1, "#f43f5e");
          ctx.fillStyle = txGrad;
          ctx.fillRect(leftX + 2 + keptW, barY + 2, totalW - 4 - keptW, barH - 4);
        }
        ctx.restore();
      }
      ctx.font = `700 ${compact ? 11 : 12}px "Space Mono", monospace`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f8fafc";
      ctx.textAlign = "left";
      const thText = gross > 0 ? `TAKE-HOME ${formatCurrency(state.breakdown.takeHomePay)} (${formatPercent(keptFrac, 1)})` : "TAKE-HOME PAY (0% TAX ON FIRST $14.6K)";
      ctx.fillText(thText, leftX + 12, manifoldY + 0.5);
      if (gross > 0 && totalW > 360) {
        ctx.textAlign = "right";
        ctx.fillStyle = "#fff1f2";
        const txText = `TAX ${formatCurrency(state.breakdown.totalTax)} (${formatPercent(taxFrac, 1)})`;
        ctx.fillText(txText, rightX - 12, manifoldY + 0.5);
      }
      ctx.restore();
    }
    drawTank(ctx, rect, index, state, compact) {
      const tierState = state.breakdown.tiers[index];
      const tier = tierState.tier;
      const fill = this.smoothFills[index] ?? 0;
      const flash = this.tankFlash[index] ?? 0;
      const isActive = tierState.isActive;
      let rippleBoost = 0;
      if (this.ripple.active) {
        const tankPos = index / 5;
        const dist = Math.abs(this.ripple.progress - tankPos);
        if (dist < 0.3) {
          rippleBoost = (1 - dist / 0.3) * this.ripple.intensity;
        }
      }
      ctx.save();
      if (isActive || flash > 0.05 || rippleBoost > 0.05) {
        ctx.shadowColor = rippleBoost > 0.2 ? this.ripple.color : tier.colorGlow;
        ctx.shadowBlur = 12 + flash * 16 + rippleBoost * 18;
      }
      const bgGrad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
      bgGrad.addColorStop(0, "rgba(15, 23, 42, 0.88)");
      bgGrad.addColorStop(1, "rgba(30, 41, 59, 0.72)");
      ctx.fillStyle = bgGrad;
      this.roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (fill > 2e-3) {
        ctx.save();
        this.roundRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 8);
        ctx.clip();
        const liquidH = fill * (rect.h - 4);
        const surfaceY = rect.y + rect.h - 2 - liquidH;
        const waveAmp = (state.isPouring ? 3.2 : 1.6) + rippleBoost * 5.5;
        const liqGrad = ctx.createLinearGradient(rect.x, surfaceY, rect.x, rect.y + rect.h);
        liqGrad.addColorStop(0, tier.colorLight);
        liqGrad.addColorStop(1, tier.color);
        ctx.fillStyle = liqGrad;
        ctx.beginPath();
        ctx.moveTo(rect.x, rect.y + rect.h);
        ctx.lineTo(rect.x, surfaceY);
        const steps = 16;
        for (let s = 0; s <= steps; s++) {
          const frac = s / steps;
          const wx = rect.x + frac * rect.w;
          const wy = surfaceY + Math.sin(frac * Math.PI * 2 + this.time * 4.2 + index * 1.1) * waveAmp + Math.cos(frac * Math.PI * 4 - this.time * 2.8) * (waveAmp * 0.35);
          ctx.lineTo(wx, wy);
        }
        ctx.lineTo(rect.x + rect.w, rect.y + rect.h);
        ctx.closePath();
        ctx.fill();
        const baselineFill = state.baselineBreakdown?.tiers[index]?.fillRatio ?? 0;
        if (state.mode === "puzzle" && baselineFill < fill - 0.01 && baselineFill >= 0) {
          const baseY = rect.y + rect.h - 2 - baselineFill * (rect.h - 4);
          ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
          ctx.fillRect(rect.x + 2, surfaceY, rect.w - 4, Math.max(0, baseY - surfaceY));
        }
        ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const frac = s / steps;
          const wx = rect.x + frac * rect.w;
          const wy = surfaceY + Math.sin(frac * Math.PI * 2 + this.time * 4.2 + index * 1.1) * waveAmp + Math.cos(frac * Math.PI * 4 - this.time * 2.8) * (waveAmp * 0.35);
          if (s === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.stroke();
        ctx.fillStyle = "rgba(255, 255, 255, 0.38)";
        for (const b of this.bubbles) {
          if (b.tierIndex !== index || b.yNorm > fill) continue;
          const bx = rect.x + b.xNorm * rect.w + Math.sin(this.time * 3 + b.wobblePhase) * 2.5;
          const by = rect.y + rect.h - 4 - b.yNorm * (rect.h - 8);
          ctx.beginPath();
          ctx.arc(bx, by, b.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      const baseFill = state.baselineBreakdown?.tiers[index]?.fillRatio ?? 0;
      if (state.mode === "puzzle" && baseFill > 0.01 && baseFill < 0.995) {
        const baseY = rect.y + rect.h - 2 - baseFill * (rect.h - 4);
        ctx.save();
        ctx.strokeStyle = "rgba(248, 250, 252, 0.75)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(rect.x + 4, baseY);
        ctx.lineTo(rect.x + rect.w - 4, baseY);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      this.roundRect(ctx, rect.x + 5, rect.y + 8, Math.max(4, rect.w * 0.11), rect.h - 16, 4);
      ctx.fill();
      ctx.strokeStyle = "rgba(203, 213, 225, 0.25)";
      ctx.lineWidth = 1;
      for (let t = 1; t <= 3; t++) {
        const ty = rect.y + rect.h * t / 4;
        ctx.beginPath();
        ctx.moveTo(rect.x + rect.w - 10, ty);
        ctx.lineTo(rect.x + rect.w - 3, ty);
        ctx.stroke();
      }
      ctx.strokeStyle = rippleBoost > 0.15 ? "#5eead4" : isActive ? tier.colorLight : "rgba(148, 163, 184, 0.32)";
      ctx.lineWidth = isActive || flash > 0.1 ? 2.2 : 1.4;
      this.roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
      ctx.stroke();
      const badgeH = compact ? 18 : 22;
      const badgeW = Math.min(rect.w + 4, Math.max(rect.w * 0.88, compact ? 52 : 76));
      const badgeX = rect.x + (rect.w - badgeW) * 0.5;
      const badgeY = rect.y - badgeH - (compact ? 4 : 6);
      ctx.fillStyle = isActive ? tier.color : "rgba(30, 41, 59, 0.92)";
      ctx.strokeStyle = isActive ? "#ffffff" : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = isActive ? 1.4 : 1;
      this.roundRect(ctx, badgeX, badgeY, badgeW, badgeH, badgeH * 0.5);
      ctx.fill();
      ctx.stroke();
      ctx.font = `700 ${compact ? 10 : 12}px "Chakra Petch", sans-serif`;
      ctx.fillStyle = isActive ? "#091121" : "#cbd5e1";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const badgeLabel = index === 0 ? state.breakdown.bonusDeduction > 0 ? "0% +SHIELD" : compact ? "0% DED" : "0% DEDUCT" : `${Math.round(tier.rate * 100)}% TAX`;
      ctx.fillText(badgeLabel, rect.x + rect.w * 0.5, badgeY + badgeH * 0.5 + 0.5);
      const pillW = Math.min(rect.w - 8, compact ? 54 : 78);
      const pillH = compact ? 28 : 36;
      const pillX = rect.x + (rect.w - pillW) * 0.5;
      const pillY = rect.y + rect.h * 0.5 - pillH * 0.5;
      ctx.fillStyle = "rgba(9, 17, 33, 0.78)";
      ctx.strokeStyle = isActive ? "rgba(255,255,255,0.22)" : "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1;
      this.roundRect(ctx, pillX, pillY, pillW, pillH, 7);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.font = `700 ${compact ? 10 : 13}px "Space Mono", monospace`;
      ctx.fillStyle = isActive ? "#f8fafc" : "#64748b";
      ctx.fillText(
        tierState.dollarsInTier > 0 ? formatCompactCurrency(tierState.dollarsInTier) : "$0",
        rect.x + rect.w * 0.5,
        pillY + (compact ? 10 : 13)
      );
      ctx.font = `700 ${compact ? 8 : 10}px "Chakra Petch", sans-serif`;
      ctx.fillStyle = isActive ? "#94a3b8" : "#475569";
      const capLabel = tierState.capacity === Infinity ? "OVERFLOW" : `/ ${formatCompactCurrency(tierState.capacity)}`;
      ctx.fillText(capLabel, rect.x + rect.w * 0.5, pillY + (compact ? 21 : 27));
      if (state.helperActive && isActive && !compact) {
        const keepPct = Math.round((1 - tier.rate) * 100);
        ctx.font = '700 10px "Space Mono", monospace';
        ctx.fillStyle = "#5eead4";
        ctx.fillText(`KEEP ${keepPct}%`, rect.x + rect.w * 0.5, badgeY - 8);
      }
      ctx.restore();
    }
    drawCascadeRippleOverlay(ctx, rects) {
      const first = rects[0];
      const last = rects[rects.length - 1];
      const x = first.x + (last.x + last.w - first.x) * Math.min(1, this.ripple.progress);
      const y = (first.y + last.y + last.h) * 0.5;
      const radius = 32 + this.ripple.progress * 70;
      ctx.save();
      ctx.strokeStyle = `rgba(94, 234, 212, ${this.ripple.intensity * 0.7})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawBonusDropEffect(ctx, firstTank, flash, label) {
      const cx = firstTank.x + firstTank.w * 0.5;
      const cy = firstTank.y - 12 + (1 - flash) * 28;
      ctx.save();
      ctx.globalAlpha = Math.min(1, flash * 1.4);
      ctx.fillStyle = "#fbbf24";
      ctx.shadowColor = "#f59e0b";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(cx, cy, 10 + (1 - flash) * 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.font = '700 14px "Chakra Petch", sans-serif';
      ctx.fillStyle = "#fef3c7";
      ctx.textAlign = "center";
      ctx.fillText(label, cx + 44, Math.max(24, cy - 16));
      ctx.restore();
    }
    drawCallouts(ctx, left, top, stageW, stageH) {
      ctx.save();
      for (const c of this.callouts) {
        const progress = c.age / c.maxAge;
        const alpha = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);
        const x = left + c.xNorm * stageW;
        const y = top + c.yNorm * stageH - progress * 28;
        ctx.globalAlpha = alpha;
        ctx.font = '700 14px "Chakra Petch", sans-serif';
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(9, 17, 33, 0.85)";
        const w = ctx.measureText(c.text).width + 18;
        this.roundRect(ctx, x - w * 0.5, y - 13, w, 24, 12);
        ctx.fill();
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, x, y + 3);
      }
      ctx.restore();
    }
    roundRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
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

  // src/sound.ts
  var SoundController = class {
    audio;
    loaded = false;
    bgmStarted = false;
    lastPourTickMs = 0;
    constructor(initialMuted = false) {
      this.audio = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.72,
        muted: initialMuted,
        muteStorageKey: "tax_bracket_cascade_muted",
        defaultSfxMinGapMs: 45
      });
    }
    async init() {
      if (this.loaded) return;
      try {
        await this.audio.load({
          bgm: "assets/audio/bgm_cascade.mp3",
          pour_tick: "assets/audio/sfx_pour_tick.wav",
          bracket_chime: "assets/audio/sfx_bracket_chime.wav",
          ripple_whoosh: "assets/audio/sfx_ripple_whoosh.wav",
          puzzle_win: "assets/audio/sfx_puzzle_win.wav",
          puzzle_miss: "assets/audio/sfx_puzzle_miss.wav",
          bonus_drop: "assets/audio/sfx_bonus_drop.wav",
          ui_click: "assets/audio/sfx_ui_click.wav",
          helper_activate: "assets/audio/sfx_helper_activate.wav"
        });
        this.loaded = true;
      } catch {
      }
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (!this.bgmStarted && this.loaded) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
      } else if (!this.bgmStarted) {
        void this.init().then(() => {
          if (!this.bgmStarted) {
            this.bgmStarted = true;
            this.audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
          }
        });
      }
    }
    toggleMute() {
      this.audio.unlock();
      const muted = this.audio.toggleMute();
      if (!muted && !this.bgmStarted) {
        this.unlockAndStartBgm();
      }
      return muted;
    }
    isMuted() {
      return this.audio.isMuted();
    }
    playUiClick() {
      if (!this.loaded) return;
      this.audio.playSfx("ui_click", { volume: 0.55, jitter: 0.05 });
    }
    playPourBubble(fillRatio, tierIndex) {
      if (!this.loaded) return;
      const now = performance.now();
      if (now - this.lastPourTickMs < 75) return;
      this.lastPourTickMs = now;
      const rate = 0.78 + tierIndex * 0.1 + fillRatio * 0.28;
      this.audio.playSfx("pour_tick", { volume: 0.36, rate, jitter: 0.04, minGapMs: 65 });
    }
    playBracketChime(tierIndex) {
      if (!this.loaded) return;
      const rates = [0.84, 0.94, 1.05, 1.18, 1.32, 1.5];
      const rate = rates[Math.min(tierIndex, rates.length - 1)] ?? 1;
      this.audio.playSfx("bracket_chime", { volume: 0.72, rate, minGapMs: 90 });
    }
    playRippleWhoosh() {
      if (!this.loaded) return;
      this.audio.playSfx("ripple_whoosh", { volume: 0.8 });
    }
    playPuzzleWin() {
      if (!this.loaded) return;
      this.audio.playSfx("puzzle_win", { volume: 0.85 });
    }
    playPuzzleMiss() {
      if (!this.loaded) return;
      this.audio.playSfx("puzzle_miss", { volume: 0.7 });
    }
    playBonusDrop() {
      if (!this.loaded) return;
      this.audio.playSfx("bonus_drop", { volume: 0.88 });
    }
    playHelperActivate() {
      if (!this.loaded) return;
      this.audio.playSfx("helper_activate", { volume: 0.8 });
    }
    dispose() {
      this.audio.dispose();
    }
  };

  // src/main.ts
  var STORAGE_KEY = "tax_bracket_cascade_v1";
  var TaxBracketCascadeApp = class {
    canvas;
    renderer;
    sound;
    // Core game state
    screen = "title";
    mode = "puzzle";
    phase = "predicting";
    paused = false;
    score = 0;
    bestScore = 0;
    totalStars = 0;
    puzzleIndex = 0;
    // Hydraulic simulation values
    targetGross = 68e3;
    displayedGross = 68e3;
    explorerGross = 68e3;
    explorerBonusDeduction = 0;
    predictedTakeHome = 5e4;
    lastActiveTierIndex = 0;
    // Deduction Helper & Surprise Bonus
    deductionHelperUnlocked = false;
    deductionHelperActive = false;
    surpriseBonusDropped = false;
    surpriseBonusElapsed = 0;
    surpriseBonusCountdown = 0;
    bonusDropFlash = 0;
    bonusDropLabel = "";
    titleDemoTime = 0;
    // Loop timing
    rafId = null;
    lastFrameMs = 0;
    gamepadCooldown = 0;
    // Cached DOM references
    elHudLayer;
    elTopHud;
    elBottomDock;
    elTitleOverlay;
    elResultOverlay;
    elVictoryOverlay;
    elDockPuzzle;
    elDockExplorer;
    elBtnModePuzzle;
    elBtnModeExplorer;
    elBtnMute;
    elLblPuzzleCount;
    elLblScore;
    elValGross;
    elValDeduction;
    elValTaxable;
    elValTax;
    elValTakeHome;
    elValMarginal;
    elValEffective;
    // Puzzle dock elements
    elPuzzleTag;
    elPuzzleCopy;
    elBonusAlert;
    elBonusAlertText;
    elBonusTimer;
    elPredictCaption;
    elPredictValue;
    elSliderPredict;
    elBtnHelper;
    elBtnPour;
    // Explorer dock elements
    elExplorerInsightCopy;
    elExplorerGrossValue;
    elSliderExplorer;
    elBtnExpDeduct;
    // Result & Victory elements
    elResEyebrow;
    elResStars;
    elResPredicted;
    elResActual;
    elResMythNote;
    elBtnNextPuzzle;
    elVicScore;
    elVicStars;
    elVicSummary;
    boundResize;
    boundKeyDown;
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.renderer = new HydraulicsRenderer(this.canvas);
      this.sound = new SoundController(false);
      this.elHudLayer = document.getElementById("hud-layer");
      this.elTopHud = document.getElementById("top-hud");
      this.elBottomDock = document.getElementById("bottom-dock");
      this.elTitleOverlay = document.getElementById("title-overlay");
      this.elResultOverlay = document.getElementById("result-overlay");
      this.elVictoryOverlay = document.getElementById("victory-overlay");
      this.elDockPuzzle = document.getElementById("dock-puzzle");
      this.elDockExplorer = document.getElementById("dock-explorer");
      this.elBtnModePuzzle = document.getElementById("btn-mode-puzzle");
      this.elBtnModeExplorer = document.getElementById("btn-mode-explorer");
      this.elBtnMute = document.getElementById("btn-mute");
      this.elLblPuzzleCount = document.getElementById("lbl-puzzle-count");
      this.elLblScore = document.getElementById("lbl-score");
      this.elValGross = document.getElementById("val-gross");
      this.elValDeduction = document.getElementById("val-deduction");
      this.elValTaxable = document.getElementById("val-taxable");
      this.elValTax = document.getElementById("val-tax");
      this.elValTakeHome = document.getElementById("val-takehome");
      this.elValMarginal = document.getElementById("val-marginal");
      this.elValEffective = document.getElementById("val-effective");
      this.elPuzzleTag = document.getElementById("puzzle-tag");
      this.elPuzzleCopy = document.getElementById("puzzle-copy");
      this.elBonusAlert = document.getElementById("bonus-alert");
      this.elBonusAlertText = document.getElementById("bonus-alert-text");
      this.elBonusTimer = document.getElementById("bonus-timer");
      this.elPredictCaption = document.getElementById("predict-caption");
      this.elPredictValue = document.getElementById("predict-value");
      this.elSliderPredict = document.getElementById("slider-predict");
      this.elBtnHelper = document.getElementById("btn-helper");
      this.elBtnPour = document.getElementById("btn-pour");
      this.elExplorerInsightCopy = document.getElementById("explorer-insight-copy");
      this.elExplorerGrossValue = document.getElementById("explorer-gross-value");
      this.elSliderExplorer = document.getElementById("slider-explorer");
      this.elBtnExpDeduct = document.getElementById("btn-exp-deduct");
      this.elResEyebrow = document.getElementById("res-eyebrow");
      this.elResStars = document.getElementById("res-stars");
      this.elResPredicted = document.getElementById("res-predicted");
      this.elResActual = document.getElementById("res-actual");
      this.elResMythNote = document.getElementById("res-myth-note");
      this.elBtnNextPuzzle = document.getElementById("btn-next-puzzle");
      this.elVicScore = document.getElementById("vic-score");
      this.elVicStars = document.getElementById("vic-stars");
      this.elVicSummary = document.getElementById("vic-summary");
      this.boundResize = () => this.renderer.resize();
      this.boundKeyDown = (e) => this.handleKeyDown(e);
      this.bindEvents();
      this.exposeWindowHandle();
      void this.bootstrap();
    }
    async bootstrap() {
      await this.sound.init();
      const saved = await loadState(STORAGE_KEY, {
        bestScore: 0,
        puzzlesSolved: 0,
        muted: false
      });
      this.bestScore = saved.bestScore ?? 0;
      this.updateMuteLabel();
      this.syncHud();
      this.startLoop();
    }
    bindEvents() {
      window.addEventListener("resize", this.boundResize);
      window.addEventListener("keydown", this.boundKeyDown);
      document.getElementById("btn-start-puzzles").addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUiClick();
        this.startPuzzleRun();
      });
      document.getElementById("btn-start-explorer").addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUiClick();
        this.switchMode("explorer");
        this.screen = "playing";
        this.elTitleOverlay.classList.add("hidden");
        this.syncHud();
      });
      this.elBtnModePuzzle.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUiClick();
        if (this.screen === "title") {
          this.startPuzzleRun();
        } else {
          this.switchMode("puzzle");
        }
      });
      this.elBtnModeExplorer.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUiClick();
        if (this.screen === "title") {
          this.screen = "playing";
          this.elTitleOverlay.classList.add("hidden");
        }
        this.switchMode("explorer");
      });
      this.elBtnMute.addEventListener("click", () => {
        this.sound.toggleMute();
        this.updateMuteLabel();
        this.persistProgress();
      });
      this.elSliderPredict.addEventListener("input", () => {
        this.sound.unlockAndStartBgm();
        this.setPrediction(Number(this.elSliderPredict.value));
      });
      document.getElementById("btn-pred-minus").addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUiClick();
        this.setPrediction(this.predictedTakeHome - 500);
      });
      document.getElementById("btn-pred-plus").addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUiClick();
        this.setPrediction(this.predictedTakeHome + 500);
      });
      this.elBtnHelper.addEventListener("click", () => {
        if (!this.deductionHelperUnlocked || this.phase !== "predicting") return;
        this.sound.unlockAndStartBgm();
        this.deductionHelperActive = !this.deductionHelperActive;
        if (this.deductionHelperActive) {
          this.sound.playHelperActivate();
          this.renderer.triggerCascadeRipple("#34d399");
          this.renderer.spawnCallout("+$4,000 PRE-TAX SHIELD!", 0.22, 0.25, "#5eead4");
        } else {
          this.sound.playUiClick();
        }
        this.syncHud();
      });
      this.elBtnPour.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.triggerPour();
      });
      this.elSliderExplorer.addEventListener("input", () => {
        this.sound.unlockAndStartBgm();
        this.setExplorerGross(Number(this.elSliderExplorer.value));
      });
      document.getElementById("btn-exp-minus").addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUiClick();
        this.setExplorerGross(this.explorerGross - 2e3);
      });
      document.getElementById("btn-exp-plus").addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        this.sound.playUiClick();
        this.setExplorerGross(this.explorerGross + 2e3);
      });
      document.querySelectorAll(".preset-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.sound.unlockAndStartBgm();
          this.sound.playUiClick();
          const val = Number(btn.dataset.gross ?? 65e3);
          this.setExplorerGross(val);
        });
      });
      this.elBtnExpDeduct.addEventListener("click", () => {
        this.sound.unlockAndStartBgm();
        if (this.explorerBonusDeduction === 0) {
          this.explorerBonusDeduction = 5e3;
          this.sound.playHelperActivate();
          this.renderer.triggerCascadeRipple("#34d399");
        } else if (this.explorerBonusDeduction === 5e3) {
          this.explorerBonusDeduction = 1e4;
          this.sound.playHelperActivate();
          this.renderer.triggerCascadeRipple("#34d399");
        } else {
          this.explorerBonusDeduction = 0;
          this.sound.playUiClick();
        }
        this.syncHud();
      });
      document.getElementById("btn-retry-puzzle").addEventListener("click", () => {
        this.sound.playUiClick();
        this.elResultOverlay.classList.add("hidden");
        this.loadPuzzle(this.puzzleIndex);
      });
      this.elBtnNextPuzzle.addEventListener("click", () => {
        this.sound.playUiClick();
        this.elResultOverlay.classList.add("hidden");
        if (this.puzzleIndex + 1 < RAISE_PUZZLES.length) {
          this.loadPuzzle(this.puzzleIndex + 1);
        } else {
          this.showVictory();
        }
      });
      document.getElementById("btn-play-again").addEventListener("click", () => {
        this.sound.playUiClick();
        this.elVictoryOverlay.classList.add("hidden");
        this.startPuzzleRun();
      });
      document.getElementById("btn-go-explorer").addEventListener("click", () => {
        this.sound.playUiClick();
        this.elVictoryOverlay.classList.add("hidden");
        this.screen = "playing";
        this.switchMode("explorer");
      });
    }
    handleKeyDown(e) {
      if (e.key === "m" || e.key === "M") {
        this.sound.toggleMute();
        this.updateMuteLabel();
        return;
      }
      if (this.screen === "title" && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        this.sound.unlockAndStartBgm();
        this.startPuzzleRun();
        return;
      }
      if (this.screen !== "playing") return;
      if (this.mode === "puzzle") {
        if (this.phase === "predicting") {
          if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
            e.preventDefault();
            this.setPrediction(this.predictedTakeHome - 500);
          } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
            e.preventDefault();
            this.setPrediction(this.predictedTakeHome + 500);
          } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            this.triggerPour();
          }
        } else if (this.phase === "result" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.elBtnNextPuzzle.click();
        }
      } else {
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
          e.preventDefault();
          this.setExplorerGross(this.explorerGross - 2e3);
        } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
          e.preventDefault();
          this.setExplorerGross(this.explorerGross + 2e3);
        }
      }
    }
    pollGamepad(dt) {
      if (this.gamepadCooldown > 0) {
        this.gamepadCooldown -= dt;
        return;
      }
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads[0];
      if (!pad) return;
      const axisX = pad.axes[0] ?? 0;
      const dpadLeft = pad.buttons[14]?.pressed;
      const dpadRight = pad.buttons[15]?.pressed;
      const btnA = pad.buttons[0]?.pressed;
      if (this.screen === "title" && btnA) {
        this.sound.unlockAndStartBgm();
        this.startPuzzleRun();
        this.gamepadCooldown = 0.35;
        return;
      }
      if (this.screen !== "playing") return;
      if (axisX < -0.45 || dpadLeft) {
        if (this.mode === "puzzle" && this.phase === "predicting") {
          this.setPrediction(this.predictedTakeHome - 500);
        } else if (this.mode === "explorer") {
          this.setExplorerGross(this.explorerGross - 2e3);
        }
        this.gamepadCooldown = 0.08;
      } else if (axisX > 0.45 || dpadRight) {
        if (this.mode === "puzzle" && this.phase === "predicting") {
          this.setPrediction(this.predictedTakeHome + 500);
        } else if (this.mode === "explorer") {
          this.setExplorerGross(this.explorerGross + 2e3);
        }
        this.gamepadCooldown = 0.08;
      } else if (btnA) {
        if (this.mode === "puzzle" && this.phase === "predicting") {
          this.triggerPour();
        } else if (this.mode === "puzzle" && this.phase === "result") {
          this.elBtnNextPuzzle.click();
        }
        this.gamepadCooldown = 0.35;
      }
    }
    startPuzzleRun() {
      this.screen = "playing";
      this.mode = "puzzle";
      this.score = 0;
      this.totalStars = 0;
      this.deductionHelperUnlocked = false;
      this.deductionHelperActive = false;
      this.elTitleOverlay.classList.add("hidden");
      this.elResultOverlay.classList.add("hidden");
      this.elVictoryOverlay.classList.add("hidden");
      this.loadPuzzle(0);
    }
    switchMode(newMode) {
      this.mode = newMode;
      this.elResultOverlay.classList.add("hidden");
      this.elVictoryOverlay.classList.add("hidden");
      if (newMode === "puzzle") {
        this.loadPuzzle(this.puzzleIndex);
      } else {
        this.targetGross = this.explorerGross;
        this.displayedGross = this.explorerGross;
        this.syncHud();
      }
    }
    loadPuzzle(index) {
      this.puzzleIndex = Math.max(0, Math.min(RAISE_PUZZLES.length - 1, index));
      const puzzle = RAISE_PUZZLES[this.puzzleIndex];
      this.phase = "predicting";
      this.deductionHelperActive = false;
      this.surpriseBonusDropped = false;
      this.surpriseBonusElapsed = 0;
      this.surpriseBonusCountdown = puzzle.surpriseBonus?.adjustWindowSec ?? 0;
      this.bonusDropFlash = 0;
      this.bonusDropLabel = "";
      this.targetGross = puzzle.oldGross;
      this.displayedGross = puzzle.oldGross;
      const oldBreakdown = calculateTaxBreakdown(puzzle.oldGross, 0);
      this.lastActiveTierIndex = oldBreakdown.activeTierIndex;
      this.renderer.snapFills(oldBreakdown);
      const maxGrossPossible = puzzle.newGross + (puzzle.surpriseBonus?.amount ?? 0);
      const minSlider = Math.max(1e4, Math.floor((oldBreakdown.takeHomePay - 6e3) / 500) * 500);
      const maxSlider = Math.ceil(maxGrossPossible * 0.96 / 500) * 500;
      this.elSliderPredict.min = String(minSlider);
      this.elSliderPredict.max = String(maxSlider);
      const startPred = Math.round(oldBreakdown.takeHomePay / 250) * 250;
      this.predictedTakeHome = startPred;
      this.elSliderPredict.value = String(startPred);
      this.syncHud();
    }
    getCurrentPuzzleEffectiveGross() {
      const puzzle = RAISE_PUZZLES[this.puzzleIndex];
      return puzzle.newGross + (this.surpriseBonusDropped && puzzle.surpriseBonus ? puzzle.surpriseBonus.amount : 0);
    }
    getCurrentBonusDeduction() {
      if (this.mode === "explorer") return this.explorerBonusDeduction;
      return this.deductionHelperActive ? HELPER_DEDUCTION_BOOST : 0;
    }
    setPrediction(amount) {
      const min = Number(this.elSliderPredict.min);
      const max = Number(this.elSliderPredict.max);
      this.predictedTakeHome = Math.max(min, Math.min(max, Math.round(amount / 250) * 250));
      this.elSliderPredict.value = String(this.predictedTakeHome);
      this.elPredictValue.textContent = formatCurrency(this.predictedTakeHome);
    }
    setExplorerGross(amount) {
      const clamped = Math.max(0, Math.min(MAX_GROSS_INCOME, Math.round(amount / 500) * 500));
      this.explorerGross = clamped;
      this.targetGross = clamped;
      this.elSliderExplorer.value = String(clamped);
      const prevTier = this.lastActiveTierIndex;
      const bd = calculateTaxBreakdown(clamped, this.explorerBonusDeduction);
      if (bd.activeTierIndex > prevTier) {
        this.sound.playBracketChime(bd.activeTierIndex);
        this.renderer.flashTier(bd.activeTierIndex);
        this.renderer.spawnCallout(
          `Entered ${Math.round(bd.marginalRate * 100)}% Bracket (Overflow Only!)`,
          0.5,
          0.2,
          "#fbbf24"
        );
      } else {
        this.sound.playPourBubble(bd.tiers[bd.activeTierIndex]?.fillRatio ?? 0.5, bd.activeTierIndex);
      }
      this.lastActiveTierIndex = bd.activeTierIndex;
      this.syncHud();
    }
    triggerPour() {
      if (this.mode !== "puzzle" || this.phase !== "predicting") return;
      this.sound.playUiClick();
      this.phase = "pouring";
      this.targetGross = this.getCurrentPuzzleEffectiveGross();
      this.elBtnPour.disabled = true;
      this.syncHud();
    }
    finishPourAndEvaluate() {
      this.phase = "result";
      const puzzle = RAISE_PUZZLES[this.puzzleIndex];
      const finalGross = this.getCurrentPuzzleEffectiveGross();
      const actualBreakdown = calculateTaxBreakdown(finalGross, this.getCurrentBonusDeduction());
      const oldBreakdown = calculateTaxBreakdown(puzzle.oldGross, 0);
      const outcome = evaluatePrediction(
        this.predictedTakeHome,
        actualBreakdown.takeHomePay,
        puzzle.id,
        this.deductionHelperActive
      );
      if (outcome.solved) {
        this.score += outcome.pointsEarned;
        this.totalStars += outcome.stars;
        this.deductionHelperUnlocked = true;
        this.sound.playPuzzleWin();
        this.sound.playRippleWhoosh();
        this.renderer.triggerCascadeRipple("#2dd4bf");
        this.renderer.spawnCallout("DEDUCTION HELPER UNLOCKED!", 0.5, 0.24, "#5eead4");
        if (this.score > this.bestScore) {
          this.bestScore = this.score;
        }
        this.persistProgress();
      } else {
        this.sound.playPuzzleMiss();
      }
      const raiseGain = Math.round(actualBreakdown.takeHomePay - oldBreakdown.takeHomePay);
      this.elResEyebrow.textContent = outcome.solved ? `PUZZLE ${puzzle.id} SOLVED \xB7 +${outcome.pointsEarned} PTS` : `OFF BY ${formatCurrency(outcome.diff)} \u2014 TRY AGAIN!`;
      this.elResStars.textContent = outcome.stars === 3 ? "\u2605\u2605\u2605" : outcome.stars === 2 ? "\u2605\u2605\u2606" : outcome.stars === 1 ? "\u2605\u2606\u2606" : "\u2606\u2606\u2606";
      this.elResPredicted.textContent = formatCurrency(outcome.predictedTakeHome);
      this.elResActual.textContent = formatCurrency(outcome.actualTakeHome);
      this.elResMythNote.textContent = `Take-home pay rose by +${formatCurrency(raiseGain)}! ${puzzle.mythNote}` + (outcome.solved && this.puzzleIndex + 1 < RAISE_PUZZLES.length ? " Deduction Helper (+$4k shield) is ready for the next puzzle!" : "");
      this.elBtnNextPuzzle.classList.toggle("hidden", !outcome.solved);
      this.elBtnNextPuzzle.textContent = this.puzzleIndex + 1 < RAISE_PUZZLES.length ? "Next Puzzle" : "View Results";
      this.elResultOverlay.classList.remove("hidden");
      this.syncHud();
    }
    showVictory() {
      this.screen = "gameover";
      this.elVicScore.textContent = `${this.score} PTS`;
      this.elVicStars.textContent = `${this.totalStars} / ${RAISE_PUZZLES.length * 3}`;
      this.elVicSummary.textContent = `You busted the tax-bracket cliff myth across all ${RAISE_PUZZLES.length} raise cascades! Best Score: ${this.bestScore} PTS.`;
      this.elVictoryOverlay.classList.remove("hidden");
      this.syncHud();
    }
    persistProgress() {
      void saveState(STORAGE_KEY, {
        bestScore: this.bestScore,
        puzzlesSolved: Math.min(RAISE_PUZZLES.length, this.puzzleIndex + 1),
        muted: this.sound.isMuted()
      });
    }
    updateMuteLabel() {
      this.elBtnMute.textContent = this.sound.isMuted() ? "MUTE" : "SFX";
    }
    syncHud() {
      const modalOpen = !this.elTitleOverlay.classList.contains("hidden") || !this.elResultOverlay.classList.contains("hidden") || !this.elVictoryOverlay.classList.contains("hidden");
      this.elHudLayer.classList.toggle("hidden", modalOpen);
      this.elBtnModePuzzle.classList.toggle("active", this.mode === "puzzle");
      this.elBtnModeExplorer.classList.toggle("active", this.mode === "explorer");
      this.elDockPuzzle.classList.toggle("hidden", this.mode !== "puzzle");
      this.elDockExplorer.classList.toggle("hidden", this.mode !== "explorer");
      if (this.mode === "puzzle") {
        this.elLblPuzzleCount.textContent = `PUZZLE ${this.puzzleIndex + 1}/${RAISE_PUZZLES.length}`;
        this.elLblScore.textContent = `${this.score} PTS`;
      } else {
        this.elLblPuzzleCount.textContent = "FREE EXPLORER";
        this.elLblScore.textContent = `BEST ${this.bestScore}`;
      }
      const bd = calculateTaxBreakdown(this.displayedGross, this.getCurrentBonusDeduction());
      this.elValGross.textContent = formatCurrency(bd.grossIncome);
      this.elValDeduction.textContent = formatCurrency(bd.totalDeduction);
      this.elValTaxable.textContent = formatCurrency(bd.taxableIncome);
      this.elValTax.textContent = formatCurrency(bd.totalTax);
      this.elValTakeHome.textContent = formatCurrency(bd.takeHomePay);
      this.elValMarginal.textContent = `${Math.round(bd.marginalRate * 100)}%`;
      this.elValEffective.textContent = formatPercent(bd.effectiveRate, 1);
      if (this.mode === "puzzle") {
        const puzzle = RAISE_PUZZLES[this.puzzleIndex];
        const oldBd = calculateTaxBreakdown(puzzle.oldGross, 0);
        const effGross = this.getCurrentPuzzleEffectiveGross();
        this.elPuzzleTag.textContent = `PUZZLE ${puzzle.id} \xB7 ${puzzle.character}`;
        this.elPuzzleCopy.textContent = this.surpriseBonusDropped && puzzle.surpriseBonus ? `${puzzle.oldGross / 1e3}k \u2192 ${formatCompactCurrency(effGross)} (with ${puzzle.surpriseBonus.title})! Adjust & pour!` : puzzle.prompt;
        this.elPredictCaption.textContent = `Predict New Take-Home (Old: ${formatCurrency(oldBd.takeHomePay)} \xB7 Target Gross: ${formatCurrency(effGross)})`;
        this.elPredictValue.textContent = formatCurrency(this.predictedTakeHome);
        this.elBtnPour.disabled = this.phase !== "predicting";
        this.elBtnPour.textContent = this.phase === "pouring" ? "Pouring..." : "Pour & Test";
        if (this.surpriseBonusDropped && puzzle.surpriseBonus && this.phase === "predicting") {
          this.elBonusAlert.classList.add("visible");
          this.elBonusAlertText.textContent = `SURPRISE ${puzzle.surpriseBonus.title}`;
          this.elBonusTimer.textContent = `${Math.ceil(this.surpriseBonusCountdown)}s`;
        } else {
          this.elBonusAlert.classList.remove("visible");
        }
        if (this.deductionHelperUnlocked) {
          this.elBtnHelper.classList.remove("hidden");
          this.elBtnHelper.classList.toggle("helper-active", this.deductionHelperActive);
          this.elBtnHelper.classList.toggle("helper-ready", !this.deductionHelperActive);
          this.elBtnHelper.textContent = this.deductionHelperActive ? "Helper Active (+$4k)" : "Use Deduction Helper (+$4k)";
        } else {
          this.elBtnHelper.classList.add("hidden");
        }
      } else {
        this.elExplorerGrossValue.textContent = formatCurrency(this.explorerGross);
        this.elSliderExplorer.value = String(this.explorerGross);
        const nextKeep = Math.round(1e3 * (1 - bd.marginalRate));
        this.elExplorerInsightCopy.textContent = `At ${formatCurrency(bd.grossIncome)} gross (${Math.round(bd.marginalRate * 100)}% marginal), your next +$1,000 raise adds +${formatCurrency(nextKeep)} to Take-Home!`;
        this.elBtnExpDeduct.textContent = this.explorerBonusDeduction > 0 ? `401(k)/HSA Boost: +${formatCompactCurrency(this.explorerBonusDeduction)}` : "401(k)/HSA Boost: OFF";
        this.elBtnExpDeduct.classList.toggle("helper-active", this.explorerBonusDeduction > 0);
      }
    }
    getStageBounds() {
      if (this.elHudLayer.classList.contains("hidden")) {
        return {
          top: 28,
          bottom: window.innerHeight - 24,
          left: 20,
          right: window.innerWidth - 20
        };
      }
      const topRect = this.elTopHud.getBoundingClientRect();
      const bottomRect = this.elBottomDock.getBoundingClientRect();
      return {
        top: topRect.bottom + 12,
        bottom: bottomRect.top - 10,
        left: 14,
        right: window.innerWidth - 14
      };
    }
    step(dt) {
      const clampedDt = Math.min(dt, 0.1);
      this.pollGamepad(clampedDt);
      if (this.bonusDropFlash > 0) {
        this.bonusDropFlash = Math.max(0, this.bonusDropFlash - clampedDt * 0.7);
      }
      if (this.screen === "title") {
        this.titleDemoTime += clampedDt;
        const demoGross = 88e3 + Math.sin(this.titleDemoTime * 0.55) * 62e3;
        this.displayedGross = demoGross;
        this.targetGross = demoGross;
      } else if (this.screen === "playing") {
        if (this.mode === "puzzle") {
          const puzzle = RAISE_PUZZLES[this.puzzleIndex];
          if (this.phase === "predicting" && puzzle.surpriseBonus) {
            if (!this.surpriseBonusDropped) {
              this.surpriseBonusElapsed += clampedDt;
              if (this.surpriseBonusElapsed >= puzzle.surpriseBonus.triggerDelaySec) {
                this.surpriseBonusDropped = true;
                this.surpriseBonusCountdown = puzzle.surpriseBonus.adjustWindowSec;
                this.bonusDropFlash = 1;
                this.bonusDropLabel = puzzle.surpriseBonus.title;
                this.sound.playBonusDrop();
                this.renderer.spawnCallout(
                  `SURPRISE ${puzzle.surpriseBonus.title}`,
                  0.5,
                  0.22,
                  "#fbbf24"
                );
                this.syncHud();
              }
            } else {
              this.surpriseBonusCountdown = Math.max(0, this.surpriseBonusCountdown - clampedDt);
              this.elBonusTimer.textContent = `${Math.ceil(this.surpriseBonusCountdown)}s`;
              if (this.surpriseBonusCountdown <= 0) {
                this.triggerPour();
              }
            }
          }
          if (this.phase === "pouring") {
            const speed = Math.max(18e3, (this.targetGross - puzzle.oldGross) * 0.85);
            const prevGross = this.displayedGross;
            this.displayedGross = Math.min(this.targetGross, this.displayedGross + speed * clampedDt);
            const prevBd = calculateTaxBreakdown(prevGross, this.getCurrentBonusDeduction());
            const curBd = calculateTaxBreakdown(this.displayedGross, this.getCurrentBonusDeduction());
            if (curBd.activeTierIndex > prevBd.activeTierIndex) {
              this.sound.playBracketChime(curBd.activeTierIndex);
              this.renderer.flashTier(curBd.activeTierIndex);
              this.renderer.spawnCallout(
                `Overflow \u2192 ${Math.round(curBd.marginalRate * 100)}% Tank`,
                0.52,
                0.24,
                "#fbbf24"
              );
            } else {
              this.sound.playPourBubble(
                curBd.tiers[curBd.activeTierIndex]?.fillRatio ?? 0.5,
                curBd.activeTierIndex
              );
            }
            this.syncHud();
            if (this.displayedGross >= this.targetGross - 1) {
              this.displayedGross = this.targetGross;
              this.finishPourAndEvaluate();
            }
          }
        } else {
          const diff = this.targetGross - this.displayedGross;
          if (Math.abs(diff) > 10) {
            this.displayedGross += diff * Math.min(1, clampedDt * 12);
            this.syncHud();
          } else {
            this.displayedGross = this.targetGross;
          }
        }
      }
      const breakdown = calculateTaxBreakdown(
        this.displayedGross,
        this.getCurrentBonusDeduction()
      );
      const baselineBreakdown = this.mode === "puzzle" && this.screen === "playing" ? calculateTaxBreakdown(RAISE_PUZZLES[this.puzzleIndex].oldGross, 0) : null;
      const renderState = {
        breakdown,
        baselineBreakdown,
        mode: this.mode,
        isPouring: this.phase === "pouring" || this.screen === "title",
        helperActive: this.deductionHelperActive || this.explorerBonusDeduction > 0,
        bonusDropFlash: this.bonusDropFlash,
        bonusDropLabel: this.bonusDropLabel
      };
      this.renderer.step(clampedDt, renderState);
      this.renderer.render(renderState, this.getStageBounds());
    }
    startLoop() {
      this.lastFrameMs = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, Math.max(1e-3, (now - this.lastFrameMs) / 1e3));
        this.lastFrameMs = now;
        if (!this.paused) {
          this.step(dt);
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
    getSnapshot() {
      const bd = calculateTaxBreakdown(this.displayedGross, this.getCurrentBonusDeduction());
      const targetBd = calculateTaxBreakdown(
        this.mode === "puzzle" ? this.getCurrentPuzzleEffectiveGross() : this.explorerGross,
        this.getCurrentBonusDeduction()
      );
      return {
        screen: this.screen,
        mode: this.mode,
        phase: this.phase,
        score: this.score,
        lives: 3,
        puzzleIndex: this.puzzleIndex,
        totalPuzzles: RAISE_PUZZLES.length,
        grossIncome: this.mode === "puzzle" ? this.getCurrentPuzzleEffectiveGross() : this.explorerGross,
        displayedGross: Math.round(this.displayedGross),
        predictedTakeHome: this.predictedTakeHome,
        actualTakeHome: Math.round(targetBd.takeHomePay),
        marginalRate: bd.marginalRate,
        effectiveRate: bd.effectiveRate,
        deductionHelperUnlocked: this.deductionHelperUnlocked,
        deductionHelperActive: this.deductionHelperActive,
        surpriseBonusDropped: this.surpriseBonusDropped,
        player: {
          x: Math.round(this.displayedGross),
          y: Math.round(bd.takeHomePay),
          stars: this.totalStars
        }
      };
    }
    exposeWindowHandle() {
      const self = this;
      window.game = {
        get state() {
          return self.getSnapshot();
        },
        sim(seconds) {
          const steps = Math.max(1, Math.ceil(seconds / (1 / 60)));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            self.step(dt);
          }
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
        },
        startPuzzles() {
          self.startPuzzleRun();
        },
        startExplorer() {
          self.screen = "playing";
          self.elTitleOverlay.classList.add("hidden");
          self.switchMode("explorer");
        },
        setGross(amount) {
          self.setExplorerGross(amount);
        },
        setPrediction(amount) {
          self.setPrediction(amount);
        },
        triggerPour() {
          self.triggerPour();
        }
      };
    }
    dispose() {
      if (this.rafId !== null) cancelAnimationFrame(this.rafId);
      window.removeEventListener("resize", this.boundResize);
      window.removeEventListener("keydown", this.boundKeyDown);
      this.sound.dispose();
    }
  };
  async function boot() {
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    new TaxBracketCascadeApp();
  }
  void boot();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi9zcmMvdGF4TW9kZWwudHMiLCAiLi4vc3JjL2h5ZHJhdWxpY3NDYW52YXMudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvc291bmQudHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgUmFpc2VQdXp6bGUsIFRheEJyZWFrZG93biwgVGF4VGllckNvbmZpZywgVGllckZpbGxTdGF0ZSB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgQkFTRV9TVEFOREFSRF9ERURVQ1RJT04gPSAxNDYwMDtcbmV4cG9ydCBjb25zdCBIRUxQRVJfREVEVUNUSU9OX0JPT1NUID0gNDAwMDtcbmV4cG9ydCBjb25zdCBNQVhfR1JPU1NfSU5DT01FID0gMjYwMDAwO1xuXG5leHBvcnQgY29uc3QgVEFYX1RJRVJTOiBUYXhUaWVyQ29uZmlnW10gPSBbXG4gIHtcbiAgICBpZDogJ2RlZHVjdGlvbicsXG4gICAgbGFiZWw6ICdTdGQuIERlZHVjdGlvbicsXG4gICAgc2hvcnRMYWJlbDogJzAlIERFRFVDVCcsXG4gICAgcmF0ZTogMC4wLFxuICAgIGNhcGFjaXR5OiBCQVNFX1NUQU5EQVJEX0RFRFVDVElPTixcbiAgICB2aXN1YWxDYXA6IEJBU0VfU1RBTkRBUkRfREVEVUNUSU9OLFxuICAgIGNvbG9yOiAnIzEwYjk4MScsXG4gICAgY29sb3JMaWdodDogJyMzNGQzOTknLFxuICAgIGNvbG9yR2xvdzogJ3JnYmEoMTYsIDE4NSwgMTI5LCAwLjQ1KScsXG4gICAgaXNEZWR1Y3Rpb246IHRydWUsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2IxMCcsXG4gICAgbGFiZWw6ICdCcmFja2V0IDEnLFxuICAgIHNob3J0TGFiZWw6ICcxMCUnLFxuICAgIHJhdGU6IDAuMSxcbiAgICBjYXBhY2l0eTogMTE2MDAsXG4gICAgdmlzdWFsQ2FwOiAxMTYwMCxcbiAgICBjb2xvcjogJyMwZWE1ZTknLFxuICAgIGNvbG9yTGlnaHQ6ICcjMzhiZGY4JyxcbiAgICBjb2xvckdsb3c6ICdyZ2JhKDE0LCAxNjUsIDIzMywgMC40NSknLFxuICB9LFxuICB7XG4gICAgaWQ6ICdiMTInLFxuICAgIGxhYmVsOiAnQnJhY2tldCAyJyxcbiAgICBzaG9ydExhYmVsOiAnMTIlJyxcbiAgICByYXRlOiAwLjEyLFxuICAgIGNhcGFjaXR5OiAzNTU1MCxcbiAgICB2aXN1YWxDYXA6IDM1NTUwLFxuICAgIGNvbG9yOiAnIzNiODJmNicsXG4gICAgY29sb3JMaWdodDogJyM2MGE1ZmEnLFxuICAgIGNvbG9yR2xvdzogJ3JnYmEoNTksIDEzMCwgMjQ2LCAwLjQ1KScsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2IyMicsXG4gICAgbGFiZWw6ICdCcmFja2V0IDMnLFxuICAgIHNob3J0TGFiZWw6ICcyMiUnLFxuICAgIHJhdGU6IDAuMjIsXG4gICAgY2FwYWNpdHk6IDUzMzc1LFxuICAgIHZpc3VhbENhcDogNTMzNzUsXG4gICAgY29sb3I6ICcjOGI1Y2Y2JyxcbiAgICBjb2xvckxpZ2h0OiAnI2E3OGJmYScsXG4gICAgY29sb3JHbG93OiAncmdiYSgxMzksIDkyLCAyNDYsIDAuNDUpJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYjI0JyxcbiAgICBsYWJlbDogJ0JyYWNrZXQgNCcsXG4gICAgc2hvcnRMYWJlbDogJzI0JScsXG4gICAgcmF0ZTogMC4yNCxcbiAgICBjYXBhY2l0eTogOTE0MjUsXG4gICAgdmlzdWFsQ2FwOiA5MTQyNSxcbiAgICBjb2xvcjogJyNmNTllMGInLFxuICAgIGNvbG9yTGlnaHQ6ICcjZmJiZjI0JyxcbiAgICBjb2xvckdsb3c6ICdyZ2JhKDI0NSwgMTU4LCAxMSwgMC40NSknLFxuICB9LFxuICB7XG4gICAgaWQ6ICdiMzInLFxuICAgIGxhYmVsOiAnQnJhY2tldCA1JyxcbiAgICBzaG9ydExhYmVsOiAnMzIlJyxcbiAgICByYXRlOiAwLjMyLFxuICAgIGNhcGFjaXR5OiBJbmZpbml0eSxcbiAgICB2aXN1YWxDYXA6IDU1MDAwLFxuICAgIGNvbG9yOiAnI2Y0M2Y1ZScsXG4gICAgY29sb3JMaWdodDogJyNmYjcxODUnLFxuICAgIGNvbG9yR2xvdzogJ3JnYmEoMjQ0LCA2MywgOTQsIDAuNDUpJyxcbiAgfSxcbl07XG5cbmV4cG9ydCBjb25zdCBSQUlTRV9QVVpaTEVTOiBSYWlzZVB1enpsZVtdID0gW1xuICB7XG4gICAgaWQ6IDEsXG4gICAgdGl0bGU6ICdGaXJzdCBQcm9tb3Rpb24nLFxuICAgIGNoYXJhY3RlcjogJ01heWEgXHUwMEI3IEp1bmlvciBEZXNpZ25lcicsXG4gICAgb2xkR3Jvc3M6IDI0MDAwLFxuICAgIG5ld0dyb3NzOiAzNDAwMCxcbiAgICBwcm9tcHQ6ICdNYXlhIGp1bXBlZCBmcm9tICQyNGsgdG8gJDM0aywgY3Jvc3NpbmcgaW50byB0aGUgMTIlIGJyYWNrZXQhIFByZWRpY3QgaGVyIG5ldyBUYWtlLUhvbWUgUGF5LicsXG4gICAgbXl0aE5vdGU6ICdPbmx5IHRoZSBvdmVyZmxvdyBhYm92ZSAkMjYsMjAwIGdyb3NzIGlzIHRheGVkIGF0IDEyJVx1MjAxNGhlciBmaXJzdCAkMTQsNjAwIHN0YXlzIDEwMCUgdGF4LWZyZWUhJyxcbiAgfSxcbiAge1xuICAgIGlkOiAyLFxuICAgIHRpdGxlOiAnVGhlIDIyJSBDbGlmZiBNeXRoJyxcbiAgICBjaGFyYWN0ZXI6ICdEZXZvbiBcdTAwQjcgTGFiIFRlY2gnLFxuICAgIG9sZEdyb3NzOiA1NjAwMCxcbiAgICBuZXdHcm9zczogNjgwMDAsXG4gICAgcHJvbXB0OiAnRGV2b24gZ290IGEgKyQxMmsgcmFpc2UgaW50byB0aGUgMjIlIGJyYWNrZXQuIEZyaWVuZHMgd2FybmVkIGhlIHdvdWxkIG1ha2UgbGVzc1x1MjAxNHByZWRpY3QgaGlzIFRha2UtSG9tZSEnLFxuICAgIG15dGhOb3RlOiAnSGlzIDAlLCAxMCUsIGFuZCAxMiUgdGFua3Mgc3RheSBsb2NrZWQgaW4hIE9ubHkgdGhlIHRvcCAkNiwyNTAgc2xpY2UgaXMgdGF4ZWQgYXQgMjIlLCBzbyBoZSBrZWVwcyArJDksOTM1IG1vcmUuJyxcbiAgfSxcbiAge1xuICAgIGlkOiAzLFxuICAgIHRpdGxlOiAnWWVhci1FbmQgU3VyZ2UnLFxuICAgIGNoYXJhY3RlcjogJ0VsZW5hIFx1MDBCNyBTeXN0ZW1zIEFuYWx5c3QnLFxuICAgIG9sZEdyb3NzOiAxMDUwMDAsXG4gICAgbmV3R3Jvc3M6IDEyMjAwMCxcbiAgICBwcm9tcHQ6ICdFbGVuYSBtb3ZlcyBmcm9tICQxMDVrIHRvICQxMjJrLCBzcGlsbGluZyBpbnRvIHRoZSAyNCUgdGFuay4gUHJlZGljdCBoZXIgbmV3IFRha2UtSG9tZSBQYXkhJyxcbiAgICBteXRoTm90ZTogJ0V2ZW4gd2l0aCBhIHN1cnByaXNlIGJvbnVzIGluc2lkZSB0aGUgMjQlIGJyYWNrZXQsIHNoZSBrZWVwcyA3NiBjZW50cyBvZiBldmVyeSBib251cyBkb2xsYXIhJyxcbiAgICBzdXJwcmlzZUJvbnVzOiB7XG4gICAgICBhbW91bnQ6IDgwMDAsXG4gICAgICB0aXRsZTogJyskOCwwMDAgWWVhci1FbmQgQm9udXMhJyxcbiAgICAgIHRyaWdnZXJEZWxheVNlYzogMy4yLFxuICAgICAgYWRqdXN0V2luZG93U2VjOiAxMi4wLFxuICAgIH0sXG4gIH0sXG4gIHtcbiAgICBpZDogNCxcbiAgICB0aXRsZTogJ1ByZS1UYXggU2hpZWxkIFRlc3QnLFxuICAgIGNoYXJhY3RlcjogJ01hcmN1cyBcdTAwQjcgUHJvZHVjdCBMZWFkJyxcbiAgICBvbGRHcm9zczogNjIwMDAsXG4gICAgbmV3R3Jvc3M6IDc4MDAwLFxuICAgIHByb21wdDogJ01hcmN1cyBnZXRzIGEgKyQxNmsgcmFpc2UgZGVlcCBpbiB0aGUgMjIlIHRpZXIuIFRpcDogYWN0aXZhdGUgeW91ciBEZWR1Y3Rpb24gSGVscGVyIHRvIHB1bGwgb3ZlcmZsb3cgZG93biEnLFxuICAgIG15dGhOb3RlOiAnQSBwcmUtdGF4IDQwMShrKS9IU0EgZGVkdWN0aW9uIGV4cGFuZHMgeW91ciAwJSB0YW5rIGFuZCBzaGF2ZXMgZG9sbGFycyByaWdodCBvZmYgeW91ciBoaWdoZXN0IG1hcmdpbmFsIHRpZXIuJyxcbiAgfSxcbiAge1xuICAgIGlkOiA1LFxuICAgIHRpdGxlOiAnRXhlY3V0aXZlIExlYXAnLFxuICAgIGNoYXJhY3RlcjogJ1ByaXlhIFx1MDBCNyBQcmluY2lwYWwgQXJjaGl0ZWN0JyxcbiAgICBvbGRHcm9zczogMTk1MDAwLFxuICAgIG5ld0dyb3NzOiAyMTgwMDAsXG4gICAgcHJvbXB0OiAnUHJpeWEgY3Jvc3NlcyB0aGUgMzIlIHRocmVzaG9sZCAoJDIwNi41ayBncm9zcykuIFdhdGNoIGZvciBhIHN1cnByaXNlIGRyb3BcdTIwMTRwcmVkaWN0IGhlciBUYWtlLUhvbWUgUGF5IScsXG4gICAgbXl0aE5vdGU6ICdDcm9zc2luZyBpbnRvIDMyJSBuZXZlciByZXRyb2FjdGl2ZWx5IHRheGVzIHRoZSBmaXJzdCAkMjA2LjVrLiBIZXIgZWZmZWN0aXZlIHJhdGUgc3RheXMgZmFyIGJlbG93IDMyJSEnLFxuICAgIHN1cnByaXNlQm9udXM6IHtcbiAgICAgIGFtb3VudDogMTIwMDAsXG4gICAgICB0aXRsZTogJyskMTIsMDAwIFN0b2NrIEJvbnVzIScsXG4gICAgICB0cmlnZ2VyRGVsYXlTZWM6IDMuMCxcbiAgICAgIGFkanVzdFdpbmRvd1NlYzogMTIuMCxcbiAgICB9LFxuICB9LFxuICB7XG4gICAgaWQ6IDYsXG4gICAgdGl0bGU6ICdDYXNjYWRlIEZpbmFsZScsXG4gICAgY2hhcmFjdGVyOiAnQWxleCBcdTAwQjcgQ2hpZWYgSHlkcm8tRWNvbm9taXN0JyxcbiAgICBvbGRHcm9zczogMTU1MDAwLFxuICAgIG5ld0dyb3NzOiAyMzAwMDAsXG4gICAgcHJvbXB0OiAnQSBtYXNzaXZlICskNzVrIHByb21vdGlvbiBzcGFucyB0aGUgMjQlIGFuZCAzMiUgdGFua3MhIE5haWwgdGhlIGZpbmFsIHRha2UtaG9tZSBwcmVkaWN0aW9uLicsXG4gICAgbXl0aE5vdGU6ICdUYWtlLWhvbWUgcGF5IHJpc2VzIHNtb290aGx5IGF0IGV2ZXJ5IHNpbmdsZSBkb2xsYXIgb2YgZ3Jvc3MgaW5jb21lXHUyMDE0dGhlIHRheCBjbGlmZiBteXRoIGlzIG9mZmljaWFsbHkgYnVzdGVkIScsXG4gICAgc3VycHJpc2VCb251czoge1xuICAgICAgYW1vdW50OiAxMDAwMCxcbiAgICAgIHRpdGxlOiAnKyQxMCwwMDAgU2lnbmluZyBCb251cyEnLFxuICAgICAgdHJpZ2dlckRlbGF5U2VjOiAzLjIsXG4gICAgICBhZGp1c3RXaW5kb3dTZWM6IDEyLjAsXG4gICAgfSxcbiAgfSxcbl07XG5cbmV4cG9ydCBmdW5jdGlvbiBjYWxjdWxhdGVUYXhCcmVha2Rvd24oZ3Jvc3NJbmNvbWU6IG51bWJlciwgYm9udXNEZWR1Y3Rpb24gPSAwKTogVGF4QnJlYWtkb3duIHtcbiAgY29uc3QgZ3Jvc3MgPSBNYXRoLm1heCgwLCBncm9zc0luY29tZSk7XG4gIGNvbnN0IHN0YW5kYXJkRGVkdWN0aW9uID0gQkFTRV9TVEFOREFSRF9ERURVQ1RJT047XG4gIGNvbnN0IHRvdGFsRGVkdWN0aW9uQ2FwID0gc3RhbmRhcmREZWR1Y3Rpb24gKyBNYXRoLm1heCgwLCBib251c0RlZHVjdGlvbik7XG5cbiAgbGV0IHJlbWFpbmluZyA9IGdyb3NzO1xuICBsZXQgdG90YWxUYXggPSAwO1xuICBsZXQgYWN0aXZlVGllckluZGV4ID0gMDtcbiAgY29uc3QgdGllcnM6IFRpZXJGaWxsU3RhdGVbXSA9IFtdO1xuXG4gIGZvciAobGV0IGkgPSAwOyBpIDwgVEFYX1RJRVJTLmxlbmd0aDsgaSsrKSB7XG4gICAgY29uc3QgdGllciA9IFRBWF9USUVSU1tpXTtcbiAgICBjb25zdCBlZmZlY3RpdmVDYXAgPSB0aWVyLmlzRGVkdWN0aW9uID8gdG90YWxEZWR1Y3Rpb25DYXAgOiB0aWVyLmNhcGFjaXR5O1xuICAgIGNvbnN0IHZpc3VhbENhcCA9IHRpZXIuaXNEZWR1Y3Rpb24gPyB0b3RhbERlZHVjdGlvbkNhcCA6IHRpZXIudmlzdWFsQ2FwO1xuXG4gICAgY29uc3QgZG9sbGFyc0luVGllciA9XG4gICAgICBlZmZlY3RpdmVDYXAgPT09IEluZmluaXR5ID8gcmVtYWluaW5nIDogTWF0aC5taW4ocmVtYWluaW5nLCBlZmZlY3RpdmVDYXApO1xuICAgIGNvbnN0IG92ZXJmbG93T3V0ID0gTWF0aC5tYXgoMCwgcmVtYWluaW5nIC0gZG9sbGFyc0luVGllcik7XG4gICAgY29uc3QgdGF4UGFpZCA9IGRvbGxhcnNJblRpZXIgKiB0aWVyLnJhdGU7XG4gICAgY29uc3QgdGFrZUhvbWVLZXB0ID0gZG9sbGFyc0luVGllciAtIHRheFBhaWQ7XG4gICAgY29uc3QgZmlsbFJhdGlvID0gdmlzdWFsQ2FwID4gMCA/IE1hdGgubWluKDEsIGRvbGxhcnNJblRpZXIgLyB2aXN1YWxDYXApIDogMDtcbiAgICBjb25zdCBpc0FjdGl2ZSA9IGRvbGxhcnNJblRpZXIgPiAwLjAxO1xuXG4gICAgaWYgKGlzQWN0aXZlKSB7XG4gICAgICBhY3RpdmVUaWVySW5kZXggPSBpO1xuICAgIH1cblxuICAgIHRvdGFsVGF4ICs9IHRheFBhaWQ7XG4gICAgdGllcnMucHVzaCh7XG4gICAgICB0aWVyLFxuICAgICAgY2FwYWNpdHk6IGVmZmVjdGl2ZUNhcCxcbiAgICAgIGRvbGxhcnNJblRpZXIsXG4gICAgICBmaWxsUmF0aW8sXG4gICAgICB0YXhQYWlkLFxuICAgICAgdGFrZUhvbWVLZXB0LFxuICAgICAgb3ZlcmZsb3dPdXQsXG4gICAgICBpc0FjdGl2ZSxcbiAgICB9KTtcblxuICAgIHJlbWFpbmluZyA9IG92ZXJmbG93T3V0O1xuICB9XG5cbiAgY29uc3QgZGVkdWN0aW9uRmlsbGVkID0gdGllcnNbMF0/LmRvbGxhcnNJblRpZXIgPz8gMDtcbiAgY29uc3QgdGF4YWJsZUluY29tZSA9IE1hdGgubWF4KDAsIGdyb3NzIC0gZGVkdWN0aW9uRmlsbGVkKTtcbiAgY29uc3QgdGFrZUhvbWVQYXkgPSBNYXRoLm1heCgwLCBncm9zcyAtIHRvdGFsVGF4KTtcbiAgY29uc3QgbWFyZ2luYWxSYXRlID0gdGF4YWJsZUluY29tZSA+IDAgPyBUQVhfVElFUlNbYWN0aXZlVGllckluZGV4XS5yYXRlIDogMDtcbiAgY29uc3QgZWZmZWN0aXZlUmF0ZSA9IGdyb3NzID4gMCA/IHRvdGFsVGF4IC8gZ3Jvc3MgOiAwO1xuXG4gIHJldHVybiB7XG4gICAgZ3Jvc3NJbmNvbWU6IGdyb3NzLFxuICAgIHN0YW5kYXJkRGVkdWN0aW9uLFxuICAgIGJvbnVzRGVkdWN0aW9uOiBNYXRoLm1heCgwLCBib251c0RlZHVjdGlvbiksXG4gICAgdG90YWxEZWR1Y3Rpb246IGRlZHVjdGlvbkZpbGxlZCxcbiAgICB0YXhhYmxlSW5jb21lLFxuICAgIHRvdGFsVGF4LFxuICAgIHRha2VIb21lUGF5LFxuICAgIG1hcmdpbmFsUmF0ZSxcbiAgICBlZmZlY3RpdmVSYXRlLFxuICAgIGFjdGl2ZVRpZXJJbmRleCxcbiAgICB0aWVycyxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGV2YWx1YXRlUHJlZGljdGlvbihcbiAgcHJlZGljdGVkOiBudW1iZXIsXG4gIGFjdHVhbDogbnVtYmVyLFxuICBwdXp6bGVJZDogbnVtYmVyLFxuICB1c2VkSGVscGVyOiBib29sZWFuLFxuKToge1xuICBwdXp6bGVJZDogbnVtYmVyO1xuICBwcmVkaWN0ZWRUYWtlSG9tZTogbnVtYmVyO1xuICBhY3R1YWxUYWtlSG9tZTogbnVtYmVyO1xuICBkaWZmOiBudW1iZXI7XG4gIHN0YXJzOiBudW1iZXI7XG4gIHNvbHZlZDogYm9vbGVhbjtcbiAgcG9pbnRzRWFybmVkOiBudW1iZXI7XG4gIHVzZWRIZWxwZXI6IGJvb2xlYW47XG59IHtcbiAgY29uc3QgZGlmZiA9IE1hdGguYWJzKHByZWRpY3RlZCAtIGFjdHVhbCk7XG4gIGxldCBzdGFycyA9IDA7XG4gIGlmIChkaWZmIDw9IDEyMDApIHtcbiAgICBzdGFycyA9IDM7XG4gIH0gZWxzZSBpZiAoZGlmZiA8PSAyODAwKSB7XG4gICAgc3RhcnMgPSAyO1xuICB9IGVsc2UgaWYgKGRpZmYgPD0gNDgwMCkge1xuICAgIHN0YXJzID0gMTtcbiAgfVxuICBjb25zdCBzb2x2ZWQgPSBzdGFycyA+PSAxO1xuICBjb25zdCBwb2ludHNFYXJuZWQgPSBzdGFycyA9PT0gMyA/IDMwMCA6IHN0YXJzID09PSAyID8gMjAwIDogc3RhcnMgPT09IDEgPyAxMjAgOiAwO1xuICByZXR1cm4ge1xuICAgIHB1enpsZUlkLFxuICAgIHByZWRpY3RlZFRha2VIb21lOiBNYXRoLnJvdW5kKHByZWRpY3RlZCksXG4gICAgYWN0dWFsVGFrZUhvbWU6IE1hdGgucm91bmQoYWN0dWFsKSxcbiAgICBkaWZmOiBNYXRoLnJvdW5kKGRpZmYpLFxuICAgIHN0YXJzLFxuICAgIHNvbHZlZCxcbiAgICBwb2ludHNFYXJuZWQsXG4gICAgdXNlZEhlbHBlcixcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdEN1cnJlbmN5KHZhbHVlOiBudW1iZXIpOiBzdHJpbmcge1xuICBjb25zdCByb3VuZGVkID0gTWF0aC5yb3VuZCh2YWx1ZSk7XG4gIHJldHVybiAnJCcgKyByb3VuZGVkLnRvTG9jYWxlU3RyaW5nKCdlbi1VUycpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0Q29tcGFjdEN1cnJlbmN5KHZhbHVlOiBudW1iZXIpOiBzdHJpbmcge1xuICBjb25zdCBhYnMgPSBNYXRoLmFicyh2YWx1ZSk7XG4gIGlmIChhYnMgPj0gMTAwMCkge1xuICAgIGNvbnN0IGsgPSB2YWx1ZSAvIDEwMDA7XG4gICAgY29uc3QgZm9ybWF0dGVkID0gTWF0aC5hYnMoayAtIE1hdGgucm91bmQoaykpIDwgMC4wNSA/IE1hdGgucm91bmQoaykudG9TdHJpbmcoKSA6IGsudG9GaXhlZCgxKTtcbiAgICByZXR1cm4gYCQke2Zvcm1hdHRlZH1rYDtcbiAgfVxuICByZXR1cm4gYCQke01hdGgucm91bmQodmFsdWUpfWA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRQZXJjZW50KHJhdGU6IG51bWJlciwgZGVjaW1hbHMgPSAxKTogc3RyaW5nIHtcbiAgcmV0dXJuIGAkeyhyYXRlICogMTAwKS50b0ZpeGVkKGRlY2ltYWxzKX0lYDtcbn1cbiIsICJpbXBvcnQgeyBmb3JtYXRDb21wYWN0Q3VycmVuY3ksIGZvcm1hdEN1cnJlbmN5LCBmb3JtYXRQZXJjZW50IH0gZnJvbSAnLi90YXhNb2RlbCc7XG5pbXBvcnQgdHlwZSB7XG4gIEJ1YmJsZVBhcnRpY2xlLFxuICBGbG9hdGluZ0NhbGxvdXQsXG4gIEZsb3dEcm9wbGV0LFxuICBHYW1lTW9kZSxcbiAgUmlwcGxlV2F2ZSxcbiAgVGF4QnJlYWtkb3duLFxufSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBTdGFnZUJvdW5kcyB7XG4gIHRvcDogbnVtYmVyO1xuICBib3R0b206IG51bWJlcjtcbiAgbGVmdDogbnVtYmVyO1xuICByaWdodDogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgVGFua1JlY3Qge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdzogbnVtYmVyO1xuICBoOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgSHlkcmF1bGljc1JlbmRlclN0YXRlIHtcbiAgYnJlYWtkb3duOiBUYXhCcmVha2Rvd247XG4gIGJhc2VsaW5lQnJlYWtkb3duOiBUYXhCcmVha2Rvd24gfCBudWxsO1xuICBtb2RlOiBHYW1lTW9kZTtcbiAgaXNQb3VyaW5nOiBib29sZWFuO1xuICBoZWxwZXJBY3RpdmU6IGJvb2xlYW47XG4gIGJvbnVzRHJvcEZsYXNoOiBudW1iZXI7IC8vIDAuLjFcbiAgYm9udXNEcm9wTGFiZWw6IHN0cmluZztcbn1cblxuZXhwb3J0IGNsYXNzIEh5ZHJhdWxpY3NSZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSB3aWR0aCA9IDEyODA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gNzIwO1xuICBwcml2YXRlIGRwciA9IDE7XG4gIHByaXZhdGUgdGltZSA9IDA7XG5cbiAgcHJpdmF0ZSBzbW9vdGhGaWxsczogbnVtYmVyW10gPSBbMCwgMCwgMCwgMCwgMCwgMF07XG4gIHByaXZhdGUgdGFua0ZsYXNoOiBudW1iZXJbXSA9IFswLCAwLCAwLCAwLCAwLCAwXTtcbiAgcHJpdmF0ZSBidWJibGVzOiBCdWJibGVQYXJ0aWNsZVtdID0gW107XG4gIHByaXZhdGUgZHJvcGxldHM6IEZsb3dEcm9wbGV0W10gPSBbXTtcbiAgcHJpdmF0ZSBjYWxsb3V0czogRmxvYXRpbmdDYWxsb3V0W10gPSBbXTtcbiAgcHJpdmF0ZSByaXBwbGU6IFJpcHBsZVdhdmUgPSB7XG4gICAgcHJvZ3Jlc3M6IDAsXG4gICAgYWN0aXZlOiBmYWxzZSxcbiAgICBpbnRlbnNpdHk6IDAsXG4gICAgY29sb3I6ICcjMzRkMzk5JyxcbiAgfTtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgY29uc3QgY29udGV4dCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY29udGV4dCkge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKCdDb3VsZCBub3QgaW5pdGlhbGl6ZSAyRCBjYW52YXMgY29udGV4dCcpO1xuICAgIH1cbiAgICB0aGlzLmN0eCA9IGNvbnRleHQ7XG4gICAgdGhpcy5zZWVkUGFydGljbGVzKCk7XG4gICAgdGhpcy5yZXNpemUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2VlZFBhcnRpY2xlcygpOiB2b2lkIHtcbiAgICB0aGlzLmJ1YmJsZXMgPSBbXTtcbiAgICBmb3IgKGxldCB0ID0gMDsgdCA8IDY7IHQrKykge1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCA2OyBpKyspIHtcbiAgICAgICAgdGhpcy5idWJibGVzLnB1c2goe1xuICAgICAgICAgIHRpZXJJbmRleDogdCxcbiAgICAgICAgICB4Tm9ybTogMC4xNCArIE1hdGgucmFuZG9tKCkgKiAwLjcyLFxuICAgICAgICAgIHlOb3JtOiBNYXRoLnJhbmRvbSgpICogMC44NSxcbiAgICAgICAgICByYWRpdXM6IDEuOCArIE1hdGgucmFuZG9tKCkgKiAyLjYsXG4gICAgICAgICAgc3BlZWQ6IDAuMTYgKyBNYXRoLnJhbmRvbSgpICogMC4yNCxcbiAgICAgICAgICB3b2JibGVQaGFzZTogTWF0aC5yYW5kb20oKSAqIE1hdGguUEkgKiAyLFxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmRyb3BsZXRzID0gW107XG4gICAgZm9yIChsZXQgdCA9IDA7IHQgPCA2OyB0KyspIHtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7XG4gICAgICAgIHRoaXMuZHJvcGxldHMucHVzaCh7XG4gICAgICAgICAgdGllckluZGV4OiB0LFxuICAgICAgICAgIGtpbmQ6ICd0YWtlaG9tZScsXG4gICAgICAgICAgdDogaSAvIDMsXG4gICAgICAgICAgc3BlZWQ6IDAuODUgKyBNYXRoLnJhbmRvbSgpICogMC4yNSxcbiAgICAgICAgICByYWRpdXM6IDMuMixcbiAgICAgICAgfSk7XG4gICAgICAgIGlmICh0ID4gMCkge1xuICAgICAgICAgIHRoaXMuZHJvcGxldHMucHVzaCh7XG4gICAgICAgICAgICB0aWVySW5kZXg6IHQsXG4gICAgICAgICAgICBraW5kOiAndGF4JyxcbiAgICAgICAgICAgIHQ6IChpICsgMC41KSAvIDMsXG4gICAgICAgICAgICBzcGVlZDogMC44ICsgTWF0aC5yYW5kb20oKSAqIDAuMjUsXG4gICAgICAgICAgICByYWRpdXM6IDIuOCxcbiAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgICAgICBpZiAodCA8IDUpIHtcbiAgICAgICAgICB0aGlzLmRyb3BsZXRzLnB1c2goe1xuICAgICAgICAgICAgdGllckluZGV4OiB0LFxuICAgICAgICAgICAga2luZDogJ292ZXJmbG93JyxcbiAgICAgICAgICAgIHQ6IGkgLyAzLFxuICAgICAgICAgICAgc3BlZWQ6IDEuNDUsXG4gICAgICAgICAgICByYWRpdXM6IDMuMCxcbiAgICAgICAgICB9KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDQ7IGkrKykge1xuICAgICAgdGhpcy5kcm9wbGV0cy5wdXNoKHtcbiAgICAgICAgdGllckluZGV4OiAwLFxuICAgICAgICBraW5kOiAnaW5sZXQnLFxuICAgICAgICB0OiBpIC8gNCxcbiAgICAgICAgc3BlZWQ6IDEuNjUsXG4gICAgICAgIHJhZGl1czogMy40LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IHJlY3QgPSB0aGlzLmNhbnZhcy5wYXJlbnRFbGVtZW50Py5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBjc3NXID0gTWF0aC5tYXgoMzIwLCBNYXRoLnJvdW5kKHJlY3Q/LndpZHRoID8/IHdpbmRvdy5pbm5lcldpZHRoKSk7XG4gICAgY29uc3QgY3NzSCA9IE1hdGgubWF4KDI0MCwgTWF0aC5yb3VuZChyZWN0Py5oZWlnaHQgPz8gd2luZG93LmlubmVySGVpZ2h0KSk7XG4gICAgdGhpcy5kcHIgPSBNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTtcbiAgICB0aGlzLndpZHRoID0gY3NzVztcbiAgICB0aGlzLmhlaWdodCA9IGNzc0g7XG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLnJvdW5kKGNzc1cgKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5yb3VuZChjc3NIICogdGhpcy5kcHIpO1xuICAgIHRoaXMuY2FudmFzLnN0eWxlLndpZHRoID0gYCR7Y3NzV31weGA7XG4gICAgdGhpcy5jYW52YXMuc3R5bGUuaGVpZ2h0ID0gYCR7Y3NzSH1weGA7XG4gIH1cblxuICBmbGFzaFRpZXIodGllckluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGllckluZGV4ID49IDAgJiYgdGllckluZGV4IDwgdGhpcy50YW5rRmxhc2gubGVuZ3RoKSB7XG4gICAgICB0aGlzLnRhbmtGbGFzaFt0aWVySW5kZXhdID0gMS4wO1xuICAgIH1cbiAgfVxuXG4gIHNuYXBGaWxscyhicmVha2Rvd246IFRheEJyZWFrZG93bik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNjsgaSsrKSB7XG4gICAgICB0aGlzLnNtb290aEZpbGxzW2ldID0gYnJlYWtkb3duLnRpZXJzW2ldPy5maWxsUmF0aW8gPz8gMDtcbiAgICB9XG4gIH1cblxuICB0cmlnZ2VyQ2FzY2FkZVJpcHBsZShjb2xvciA9ICcjMmRkNGJmJyk6IHZvaWQge1xuICAgIHRoaXMucmlwcGxlID0ge1xuICAgICAgcHJvZ3Jlc3M6IDAsXG4gICAgICBhY3RpdmU6IHRydWUsXG4gICAgICBpbnRlbnNpdHk6IDEuMCxcbiAgICAgIGNvbG9yLFxuICAgIH07XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCB0aGlzLnRhbmtGbGFzaC5sZW5ndGg7IGkrKykge1xuICAgICAgdGhpcy50YW5rRmxhc2hbaV0gPSBNYXRoLm1heCh0aGlzLnRhbmtGbGFzaFtpXSwgMC44NSk7XG4gICAgfVxuICB9XG5cbiAgc3Bhd25DYWxsb3V0KHRleHQ6IHN0cmluZywgeE5vcm06IG51bWJlciwgeU5vcm06IG51bWJlciwgY29sb3I6IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMuY2FsbG91dHMucHVzaCh7XG4gICAgICB0ZXh0LFxuICAgICAgeE5vcm0sXG4gICAgICB5Tm9ybSxcbiAgICAgIGNvbG9yLFxuICAgICAgYWdlOiAwLFxuICAgICAgbWF4QWdlOiAyLjAsXG4gICAgfSk7XG4gICAgaWYgKHRoaXMuY2FsbG91dHMubGVuZ3RoID4gOCkge1xuICAgICAgdGhpcy5jYWxsb3V0cy5zaGlmdCgpO1xuICAgIH1cbiAgfVxuXG4gIHN0ZXAoZHQ6IG51bWJlciwgc3RhdGU6IEh5ZHJhdWxpY3NSZW5kZXJTdGF0ZSk6IHZvaWQge1xuICAgIHRoaXMudGltZSArPSBkdDtcblxuICAgIC8vIFNtb290aCB0YW5rIGxpcXVpZCBpbnRlcnBvbGF0aW9uXG4gICAgY29uc3QgbGVycFJhdGUgPSBzdGF0ZS5pc1BvdXJpbmcgPyAxMS4wIDogOS4wO1xuICAgIGNvbnN0IGFscGhhID0gMSAtIE1hdGguZXhwKC1sZXJwUmF0ZSAqIGR0KTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDY7IGkrKykge1xuICAgICAgY29uc3QgdGFyZ2V0ID0gc3RhdGUuYnJlYWtkb3duLnRpZXJzW2ldPy5maWxsUmF0aW8gPz8gMDtcbiAgICAgIHRoaXMuc21vb3RoRmlsbHNbaV0gKz0gKHRhcmdldCAtIHRoaXMuc21vb3RoRmlsbHNbaV0pICogYWxwaGE7XG4gICAgICBpZiAoTWF0aC5hYnModGFyZ2V0IC0gdGhpcy5zbW9vdGhGaWxsc1tpXSkgPCAwLjAwMDUpIHtcbiAgICAgICAgdGhpcy5zbW9vdGhGaWxsc1tpXSA9IHRhcmdldDtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnRhbmtGbGFzaFtpXSA+IDApIHtcbiAgICAgICAgdGhpcy50YW5rRmxhc2hbaV0gPSBNYXRoLm1heCgwLCB0aGlzLnRhbmtGbGFzaFtpXSAtIGR0ICogMS45KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBSaXBwbGUgd2F2ZSB1cGRhdGVcbiAgICBpZiAodGhpcy5yaXBwbGUuYWN0aXZlKSB7XG4gICAgICB0aGlzLnJpcHBsZS5wcm9ncmVzcyArPSBkdCAqIDAuOTU7XG4gICAgICB0aGlzLnJpcHBsZS5pbnRlbnNpdHkgPSBNYXRoLm1heCgwLCAxIC0gdGhpcy5yaXBwbGUucHJvZ3Jlc3MgKiAwLjg1KTtcbiAgICAgIGlmICh0aGlzLnJpcHBsZS5wcm9ncmVzcyA+PSAxLjI1KSB7XG4gICAgICAgIHRoaXMucmlwcGxlLmFjdGl2ZSA9IGZhbHNlO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEJ1YmJsZXNcbiAgICBmb3IgKGNvbnN0IGIgb2YgdGhpcy5idWJibGVzKSB7XG4gICAgICBjb25zdCBmaWxsID0gdGhpcy5zbW9vdGhGaWxsc1tiLnRpZXJJbmRleF0gPz8gMDtcbiAgICAgIGlmIChmaWxsID4gMC4wNCkge1xuICAgICAgICBiLnlOb3JtICs9IGIuc3BlZWQgKiBkdCAqIChzdGF0ZS5pc1BvdXJpbmcgPyAxLjggOiAxLjApO1xuICAgICAgICBpZiAoYi55Tm9ybSA+PSBmaWxsKSB7XG4gICAgICAgICAgYi55Tm9ybSA9IDAuMDM7XG4gICAgICAgICAgYi54Tm9ybSA9IDAuMTQgKyBNYXRoLnJhbmRvbSgpICogMC43MjtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEZsb3cgZHJvcGxldHNcbiAgICBjb25zdCBmbG93TXVsdCA9IHN0YXRlLmlzUG91cmluZyA/IDEuNyA6IDEuMDtcbiAgICBmb3IgKGNvbnN0IGQgb2YgdGhpcy5kcm9wbGV0cykge1xuICAgICAgZC50ID0gKGQudCArIGQuc3BlZWQgKiBmbG93TXVsdCAqIGR0KSAlIDE7XG4gICAgfVxuXG4gICAgLy8gQ2FsbG91dHNcbiAgICBmb3IgKGxldCBpID0gdGhpcy5jYWxsb3V0cy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgdGhpcy5jYWxsb3V0c1tpXS5hZ2UgKz0gZHQ7XG4gICAgICBpZiAodGhpcy5jYWxsb3V0c1tpXS5hZ2UgPj0gdGhpcy5jYWxsb3V0c1tpXS5tYXhBZ2UpIHtcbiAgICAgICAgdGhpcy5jYWxsb3V0cy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcmVuZGVyKHN0YXRlOiBIeWRyYXVsaWNzUmVuZGVyU3RhdGUsIGJvdW5kczogU3RhZ2VCb3VuZHMpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zY2FsZSh0aGlzLmRwciwgdGhpcy5kcHIpO1xuXG4gICAgdGhpcy5kcmF3QmFja2Ryb3AoY3R4KTtcblxuICAgIGNvbnN0IHNhZmVMZWZ0ID0gTWF0aC5tYXgoMTIsIGJvdW5kcy5sZWZ0KTtcbiAgICBjb25zdCBzYWZlUmlnaHQgPSBNYXRoLm1pbih0aGlzLndpZHRoIC0gMTIsIGJvdW5kcy5yaWdodCk7XG4gICAgY29uc3Qgc2FmZVRvcCA9IE1hdGgubWF4KDEyLCBib3VuZHMudG9wKTtcbiAgICBjb25zdCBzYWZlQm90dG9tID0gTWF0aC5taW4odGhpcy5oZWlnaHQgLSAxMiwgYm91bmRzLmJvdHRvbSk7XG4gICAgY29uc3Qgc3RhZ2VXID0gTWF0aC5tYXgoMjYwLCBzYWZlUmlnaHQgLSBzYWZlTGVmdCk7XG4gICAgY29uc3Qgc3RhZ2VIID0gTWF0aC5tYXgoMTQwLCBzYWZlQm90dG9tIC0gc2FmZVRvcCk7XG4gICAgY29uc3QgY29tcGFjdCA9IHN0YWdlSCA8IDI0NSB8fCBzdGFnZVcgPCA2NDA7XG5cbiAgICAvLyBMYXlvdXQgNiB0YW5rcyBpbiBhIGRlc2NlbmRpbmcgc3RhaXJjYXNlIGZyb20gbGVmdCB0byByaWdodFxuICAgIGNvbnN0IHRhbmtDb3VudCA9IDY7XG4gICAgY29uc3QgZ2FwID0gTWF0aC5tYXgoOCwgTWF0aC5taW4oMjYsIHN0YWdlVyAqIDAuMDIyKSk7XG4gICAgY29uc3QgbWF4VG90YWxXID0gTWF0aC5taW4oc3RhZ2VXICogMC45NCwgMTE0MCk7XG4gICAgY29uc3QgdGFua1cgPSBNYXRoLm1heCgzOCwgKG1heFRvdGFsVyAtIGdhcCAqICh0YW5rQ291bnQgLSAxKSkgLyB0YW5rQ291bnQpO1xuICAgIGNvbnN0IHRvdGFsVyA9IHRhbmtXICogdGFua0NvdW50ICsgZ2FwICogKHRhbmtDb3VudCAtIDEpO1xuICAgIGNvbnN0IHN0YXJ0WCA9IHNhZmVMZWZ0ICsgKHN0YWdlVyAtIHRvdGFsVykgKiAwLjU7XG5cbiAgICBjb25zdCBoZWFkZXJBbGxvd2FuY2UgPSBjb21wYWN0ID8gMzAgOiA0NDtcbiAgICBjb25zdCBmb290ZXJBbGxvd2FuY2UgPSBjb21wYWN0ID8gNDYgOiA2NDtcbiAgICBjb25zdCB1c2FibGVIID0gTWF0aC5tYXgoNzYsIHN0YWdlSCAtIGhlYWRlckFsbG93YW5jZSAtIGZvb3RlckFsbG93YW5jZSk7XG4gICAgY29uc3Qgc3RhaXJEcm9wVG90YWwgPSBNYXRoLm1pbih1c2FibGVIICogMC4yMiwgY29tcGFjdCA/IDIyIDogNDIpO1xuICAgIGNvbnN0IHRhbmtIID0gTWF0aC5tYXgoNjQsIHVzYWJsZUggLSBzdGFpckRyb3BUb3RhbCk7XG5cbiAgICBjb25zdCByZWN0czogVGFua1JlY3RbXSA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgdGFua0NvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IHggPSBzdGFydFggKyBpICogKHRhbmtXICsgZ2FwKTtcbiAgICAgIGNvbnN0IHkgPSBzYWZlVG9wICsgaGVhZGVyQWxsb3dhbmNlICsgKGkgLyAodGFua0NvdW50IC0gMSkpICogc3RhaXJEcm9wVG90YWw7XG4gICAgICByZWN0cy5wdXNoKHsgeCwgeSwgdzogdGFua1csIGg6IHRhbmtIIH0pO1xuICAgIH1cblxuICAgIGNvbnN0IG1hbmlmb2xkWSA9IHNhZmVCb3R0b20gLSAoY29tcGFjdCA/IDI0IDogMzQpO1xuXG4gICAgLy8gMS4gSW5sZXQgc3BpZ290IHBvdXJpbmcgaW50byBUYW5rIDBcbiAgICB0aGlzLmRyYXdJbmxldFBpcGUoY3R4LCByZWN0c1swXSwgc3RhdGUsIGNvbXBhY3QpO1xuXG4gICAgLy8gMi4gT3ZlcmZsb3cgc3BvdXRzIGJldHdlZW4gYWRqYWNlbnQgdGFua3NcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRhbmtDb3VudCAtIDE7IGkrKykge1xuICAgICAgY29uc3QgdGllclN0YXRlID0gc3RhdGUuYnJlYWtkb3duLnRpZXJzW2ldO1xuICAgICAgY29uc3Qgb3ZlcmZsb3dpbmcgPSAodGllclN0YXRlPy5vdmVyZmxvd091dCA/PyAwKSA+IDE7XG4gICAgICB0aGlzLmRyYXdPdmVyZmxvd1Nwb3V0KFxuICAgICAgICBjdHgsXG4gICAgICAgIHJlY3RzW2ldLFxuICAgICAgICByZWN0c1tpICsgMV0sXG4gICAgICAgIHRpZXJTdGF0ZS50aWVyLmNvbG9yTGlnaHQsXG4gICAgICAgIG92ZXJmbG93aW5nLFxuICAgICAgICBpLFxuICAgICAgKTtcbiAgICB9XG5cbiAgICAvLyAzLiBEdWFsIG91dGZsb3cgcGlwZXMgZnJvbSB0YW5rcyBkb3duIHRvIFRha2UtSG9tZSAmIFRheCBjb2xsZWN0b3IgYmFyXG4gICAgdGhpcy5kcmF3T3V0Zmxvd01hbmlmb2xkcyhjdHgsIHJlY3RzLCBzdGF0ZSwgbWFuaWZvbGRZLCBjb21wYWN0KTtcblxuICAgIC8vIDQuIFRhbmtzIChnbGFzcyB3YWxscywgYW5pbWF0ZWQgd2F0ZXIsIGJ1YmJsZXMsIGJhc2VsaW5lIG1hcmtlcnMsIGxhYmVscylcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRhbmtDb3VudDsgaSsrKSB7XG4gICAgICB0aGlzLmRyYXdUYW5rKGN0eCwgcmVjdHNbaV0sIGksIHN0YXRlLCBjb21wYWN0KTtcbiAgICB9XG5cbiAgICAvLyA1LiBDYXNjYWRlIHJpcHBsZSB3YXZlIGJlYW0gaWYgYWN0aXZlXG4gICAgaWYgKHRoaXMucmlwcGxlLmFjdGl2ZSkge1xuICAgICAgdGhpcy5kcmF3Q2FzY2FkZVJpcHBsZU92ZXJsYXkoY3R4LCByZWN0cyk7XG4gICAgfVxuXG4gICAgLy8gNi4gU3VycHJpc2UgQm9udXMgRHJvcCB2aXN1YWwgc3VyZ2VcbiAgICBpZiAoc3RhdGUuYm9udXNEcm9wRmxhc2ggPiAwLjAxKSB7XG4gICAgICB0aGlzLmRyYXdCb251c0Ryb3BFZmZlY3QoY3R4LCByZWN0c1swXSwgc3RhdGUuYm9udXNEcm9wRmxhc2gsIHN0YXRlLmJvbnVzRHJvcExhYmVsKTtcbiAgICB9XG5cbiAgICAvLyA3LiBGbG9hdGluZyBjYWxsb3V0c1xuICAgIHRoaXMuZHJhd0NhbGxvdXRzKGN0eCwgc2FmZUxlZnQsIHNhZmVUb3AsIHN0YWdlVywgc3RhZ2VIKTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdCYWNrZHJvcChjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCk6IHZvaWQge1xuICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgMCwgMCwgdGhpcy5oZWlnaHQpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMDkxMTIxJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMC41NSwgJyMwZTE5MmUnKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAnIzA5MTExZicpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG5cbiAgICAvLyBTdWJ0bGUgcmFkaWFsIHNwb3RsaWdodCBiZWhpbmQgaHlkcmF1bGljIHRvd2VyXG4gICAgY29uc3QgcmFkaWFsID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KFxuICAgICAgdGhpcy53aWR0aCAqIDAuNSxcbiAgICAgIHRoaXMuaGVpZ2h0ICogMC40NSxcbiAgICAgIDIwLFxuICAgICAgdGhpcy53aWR0aCAqIDAuNSxcbiAgICAgIHRoaXMuaGVpZ2h0ICogMC40OCxcbiAgICAgIE1hdGgubWF4KHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KSAqIDAuNjUsXG4gICAgKTtcbiAgICByYWRpYWwuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4wOCknKTtcbiAgICByYWRpYWwuYWRkQ29sb3JTdG9wKDAuNTUsICdyZ2JhKDE2LCAxODUsIDEyOSwgMC4wMyknKTtcbiAgICByYWRpYWwuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDksIDE3LCAzMywgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gcmFkaWFsO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB0aGlzLndpZHRoLCB0aGlzLmhlaWdodCk7XG5cbiAgICAvLyBDcmlzcCBkcmFmdGluZyBncmlkXG4gICAgY29uc3Qgc3RlcCA9IDM2O1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuMDU1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IHggPSAwOyB4IDwgdGhpcy53aWR0aDsgeCArPSBzdGVwKSB7XG4gICAgICBjdHgubW92ZVRvKHggKyAwLjUsIDApO1xuICAgICAgY3R4LmxpbmVUbyh4ICsgMC41LCB0aGlzLmhlaWdodCk7XG4gICAgfVxuICAgIGZvciAobGV0IHkgPSAwOyB5IDwgdGhpcy5oZWlnaHQ7IHkgKz0gc3RlcCkge1xuICAgICAgY3R4Lm1vdmVUbygwLCB5ICsgMC41KTtcbiAgICAgIGN0eC5saW5lVG8odGhpcy53aWR0aCwgeSArIDAuNSk7XG4gICAgfVxuICAgIGN0eC5zdHJva2UoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0lubGV0UGlwZShcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBmaXJzdFRhbms6IFRhbmtSZWN0LFxuICAgIHN0YXRlOiBIeWRyYXVsaWNzUmVuZGVyU3RhdGUsXG4gICAgY29tcGFjdDogYm9vbGVhbixcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgZW50cnlYID0gZmlyc3RUYW5rLnggKyAxNDtcbiAgICBjb25zdCBwaXBlWSA9IGZpcnN0VGFuay55ICsgMTI7XG4gICAgY29uc3QgcGlwZVN0YXJ0WCA9IE1hdGgubWF4KDgsIGZpcnN0VGFuay54IC0gKGNvbXBhY3QgPyAxOCA6IDM0KSk7XG4gICAgY29uc3QgYWN0aXZlID0gc3RhdGUuYnJlYWtkb3duLmdyb3NzSW5jb21lID4gMDtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgLy8gSG9yaXpvbnRhbCBjaHJvbWUvZ2xhc3MgZmVlZGVyIHBpcGUgZW50ZXJpbmcgdXBwZXItbGVmdCBvZiBUYW5rIDBcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhwaXBlU3RhcnRYLCBwaXBlWSk7XG4gICAgY3R4LmxpbmVUbyhlbnRyeVgsIHBpcGVZKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBhY3RpdmUgPyAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjU1KScgOiAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjI1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IGNvbXBhY3QgPyA4IDogMTE7XG4gICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFZhbHZlIGNvbGxhciBhdCB0YW5rIHdhbGxcbiAgICBjdHguZmlsbFN0eWxlID0gJyMzMzQxNTUnO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuNSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjI7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCBmaXJzdFRhbmsueCAtIDUsIHBpcGVZIC0gNywgMTAsIDE0LCAzKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFBvdXJpbmcgc3RyZWFtIGludG8gdGFuayAwXG4gICAgaWYgKGFjdGl2ZSkge1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhwaXBlU3RhcnRYLCBwaXBlWSk7XG4gICAgICBjdHgubGluZVRvKGVudHJ5WCwgcGlwZVkpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMzNGQzOTknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IGNvbXBhY3QgPyA0IDogNS41O1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjb25zdCBmaWxsWSA9XG4gICAgICAgIGZpcnN0VGFuay55ICsgZmlyc3RUYW5rLmggLSB0aGlzLnNtb290aEZpbGxzWzBdICogKGZpcnN0VGFuay5oIC0gNik7XG4gICAgICBpZiAoZmlsbFkgPiBwaXBlWSkge1xuICAgICAgICBjb25zdCBzdHJlYW1HcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIHBpcGVZLCAwLCBmaWxsWSk7XG4gICAgICAgIHN0cmVhbUdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDUyLCAyMTEsIDE1MywgMC45MiknKTtcbiAgICAgICAgc3RyZWFtR3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMTYsIDE4NSwgMTI5LCAwLjQ1KScpO1xuICAgICAgICBjb25zdCBzdHJlYW1XID0gc3RhdGUuaXNQb3VyaW5nID8gNS41IDogMy41O1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gc3RyZWFtR3JhZDtcbiAgICAgICAgY3R4LmZpbGxSZWN0KGVudHJ5WCAtIHN0cmVhbVcgLyAyLCBwaXBlWSwgc3RyZWFtVywgTWF0aC5tYXgoMCwgZmlsbFkgLSBwaXBlWSkpO1xuXG4gICAgICAgIC8vIEFuaW1hdGVkIGRyb3BsZXRzIGFsb25nIGlubGV0IHN0cmVhbVxuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyNhN2YzZDAnO1xuICAgICAgICBmb3IgKGNvbnN0IGQgb2YgdGhpcy5kcm9wbGV0cykge1xuICAgICAgICAgIGlmIChkLmtpbmQgIT09ICdpbmxldCcpIGNvbnRpbnVlO1xuICAgICAgICAgIGNvbnN0IGR5ID0gcGlwZVkgKyBkLnQgKiBNYXRoLm1heCgxMCwgZmlsbFkgLSBwaXBlWSk7XG4gICAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICAgIGN0eC5hcmMoZW50cnlYLCBkeSwgZC5yYWRpdXMgKiAwLjcsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gU3VidGxlIElOTEVUIGxhYmVsIHRvIHRoZSBsZWZ0IG9mIHRoZSBwaXBlXG4gICAgaWYgKCFjb21wYWN0ICYmIGZpcnN0VGFuay54ID4gNDYpIHtcbiAgICAgIGN0eC5mb250ID0gJzcwMCAxMHB4IFwiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjOTRhM2I4JztcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KCdJTicsIHBpcGVTdGFydFggLSA2LCBwaXBlWSk7XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdPdmVyZmxvd1Nwb3V0KFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIGZyb206IFRhbmtSZWN0LFxuICAgIHRvOiBUYW5rUmVjdCxcbiAgICBjb2xvckxpZ2h0OiBzdHJpbmcsXG4gICAgb3ZlcmZsb3dpbmc6IGJvb2xlYW4sXG4gICAgdGllckluZGV4OiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHN0YXJ0WCA9IGZyb20ueCArIGZyb20udztcbiAgICBjb25zdCBzdGFydFkgPSBmcm9tLnkgKyAxMjtcbiAgICBjb25zdCBlbmRYID0gdG8ueCArIHRvLncgKiAwLjI1O1xuICAgIGNvbnN0IGVuZFkgPSB0by55ICsgNDtcbiAgICBjb25zdCBtaWRYID0gKHN0YXJ0WCArIGVuZFgpICogMC41MjtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgLy8gVHJhbnNsdWNlbnQgZ2xhc3MgcGlwZSB0cmFja1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHN0YXJ0WCAtIDIsIHN0YXJ0WSk7XG4gICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8obWlkWCwgc3RhcnRZIC0gMiwgZW5kWCwgZW5kWSk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3ZlcmZsb3dpbmdcbiAgICAgID8gJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC40NSknXG4gICAgICA6ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuMTYpJztcbiAgICBjdHgubGluZVdpZHRoID0gOTtcbiAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgaWYgKG92ZXJmbG93aW5nKSB7XG4gICAgICAvLyBHbG93aW5nIGxpcXVpZCBhcmNcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oc3RhcnRYIC0gMiwgc3RhcnRZKTtcbiAgICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKG1pZFgsIHN0YXJ0WSAtIDIsIGVuZFgsIGVuZFkpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gY29sb3JMaWdodDtcbiAgICAgIGN0eC5saW5lV2lkdGggPSA0LjU7XG4gICAgICBjdHguc2hhZG93Q29sb3IgPSBjb2xvckxpZ2h0O1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxMDtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gMDtcblxuICAgICAgLy8gVmVydGljYWwgcG91ciBpbnRvIHJlY2VpdmluZyB0YW5rIHN1cmZhY2VcbiAgICAgIGNvbnN0IHRhcmdldEZpbGwgPSB0aGlzLnNtb290aEZpbGxzW3RpZXJJbmRleCArIDFdID8/IDA7XG4gICAgICBjb25zdCBzdXJmYWNlWSA9IHRvLnkgKyB0by5oIC0gdGFyZ2V0RmlsbCAqICh0by5oIC0gNik7XG4gICAgICBpZiAoc3VyZmFjZVkgPiBlbmRZICsgMikge1xuICAgICAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIGVuZFksIDAsIHN1cmZhY2VZKTtcbiAgICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgY29sb3JMaWdodCk7XG4gICAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwyNTUsMjU1LDAuMiknKTtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gZ3JhZDtcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDMuNTtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgubW92ZVRvKGVuZFgsIGVuZFkpO1xuICAgICAgICBjdHgubGluZVRvKGVuZFgsIHN1cmZhY2VZKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuXG4gICAgICAvLyBBbmltYXRlZCBvdmVyZmxvdyBiZWFkc1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZmZmZmJztcbiAgICAgIGZvciAoY29uc3QgZCBvZiB0aGlzLmRyb3BsZXRzKSB7XG4gICAgICAgIGlmIChkLmtpbmQgIT09ICdvdmVyZmxvdycgfHwgZC50aWVySW5kZXggIT09IHRpZXJJbmRleCkgY29udGludWU7XG4gICAgICAgIGNvbnN0IHQgPSBkLnQ7XG4gICAgICAgIGNvbnN0IGJ4ID0gKDEgLSB0KSAqICgxIC0gdCkgKiAoc3RhcnRYIC0gMikgKyAyICogKDEgLSB0KSAqIHQgKiBtaWRYICsgdCAqIHQgKiBlbmRYO1xuICAgICAgICBjb25zdCBieSA9ICgxIC0gdCkgKiAoMSAtIHQpICogc3RhcnRZICsgMiAqICgxIC0gdCkgKiB0ICogKHN0YXJ0WSAtIDIpICsgdCAqIHQgKiBlbmRZO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMoYngsIGJ5LCAyLjIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH1cbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd091dGZsb3dNYW5pZm9sZHMoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgcmVjdHM6IFRhbmtSZWN0W10sXG4gICAgc3RhdGU6IEh5ZHJhdWxpY3NSZW5kZXJTdGF0ZSxcbiAgICBtYW5pZm9sZFk6IG51bWJlcixcbiAgICBjb21wYWN0OiBib29sZWFuLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBsZWZ0WCA9IHJlY3RzWzBdLng7XG4gICAgY29uc3QgcmlnaHRYID0gcmVjdHNbcmVjdHMubGVuZ3RoIC0gMV0ueCArIHJlY3RzW3JlY3RzLmxlbmd0aCAtIDFdLnc7XG4gICAgY29uc3QgdG90YWxXID0gcmlnaHRYIC0gbGVmdFg7XG4gICAgY29uc3QgYmFySCA9IGNvbXBhY3QgPyAxOCA6IDIyO1xuICAgIGNvbnN0IGJhclkgPSBtYW5pZm9sZFkgLSBiYXJIICogMC41O1xuXG4gICAgY3R4LnNhdmUoKTtcblxuICAgIC8vIFZlcnRpY2FsIGRyb3AgcGlwZXMgZnJvbSBlYWNoIHRhbmsgdG8gdGhlIGNvbGxlY3RvciBtYW5pZm9sZFxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgcmVjdHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IHIgPSByZWN0c1tpXTtcbiAgICAgIGNvbnN0IHRpZXJTdGF0ZSA9IHN0YXRlLmJyZWFrZG93bi50aWVyc1tpXTtcbiAgICAgIGNvbnN0IGFjdGl2ZSA9IHRpZXJTdGF0ZS5pc0FjdGl2ZTtcbiAgICAgIGNvbnN0IHRha2VIb21lUmF0aW8gPSAxIC0gdGllclN0YXRlLnRpZXIucmF0ZTtcbiAgICAgIGNvbnN0IHRheFJhdGlvID0gdGllclN0YXRlLnRpZXIucmF0ZTtcblxuICAgICAgY29uc3QgdGhYID0gci54ICsgci53ICogKHRpZXJTdGF0ZS50aWVyLnJhdGUgPT09IDAgPyAwLjUgOiAwLjM0KTtcbiAgICAgIGNvbnN0IHR4WCA9IHIueCArIHIudyAqIDAuNjg7XG4gICAgICBjb25zdCBwaXBlVG9wID0gci55ICsgci5oO1xuICAgICAgY29uc3QgcGlwZUJvdHRvbSA9IGJhclk7XG5cbiAgICAgIC8vIFRha2UtSG9tZSBQaXBlIChFbWVyYWxkL1RlYWwpXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBhY3RpdmUgPyAncmdiYSgxNiwgMTg1LCAxMjksIDAuMyknIDogJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC4xMiknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDQsIDcgKiB0YWtlSG9tZVJhdGlvKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8odGhYLCBwaXBlVG9wKTtcbiAgICAgIGN0eC5saW5lVG8odGhYLCBwaXBlQm90dG9tKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgaWYgKGFjdGl2ZSkge1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzJkZDRiZic7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgyLCAzLjYgKiB0YWtlSG9tZVJhdGlvKTtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgubW92ZVRvKHRoWCwgcGlwZVRvcCk7XG4gICAgICAgIGN0eC5saW5lVG8odGhYLCBwaXBlQm90dG9tKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAgIC8vIERyb3BsZXRzXG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2E3ZjNkMCc7XG4gICAgICAgIGZvciAoY29uc3QgZCBvZiB0aGlzLmRyb3BsZXRzKSB7XG4gICAgICAgICAgaWYgKGQua2luZCAhPT0gJ3Rha2Vob21lJyB8fCBkLnRpZXJJbmRleCAhPT0gaSkgY29udGludWU7XG4gICAgICAgICAgY29uc3QgZHkgPSBwaXBlVG9wICsgZC50ICogTWF0aC5tYXgoOCwgcGlwZUJvdHRvbSAtIHBpcGVUb3ApO1xuICAgICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgICBjdHguYXJjKHRoWCwgZHksIDIuMywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgLy8gVGF4IFBpcGUgKEFtYmVyL0NvcmFsKSAtIG9ubHkgZm9yIHRheGFibGUgYnJhY2tldHMgKGkgPiAwKVxuICAgICAgaWYgKHRheFJhdGlvID4gMCkge1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBhY3RpdmUgPyAncmdiYSgyNDQsIDYzLCA5NCwgMC4yOCknIDogJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC4xKSc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgzLCA4ICogdGF4UmF0aW8gKyAxLjUpO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8odHhYLCBwaXBlVG9wKTtcbiAgICAgICAgY3R4LmxpbmVUbyh0eFgsIHBpcGVCb3R0b20pO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgICAgaWYgKGFjdGl2ZSkge1xuICAgICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmI3MTg1JztcbiAgICAgICAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS44LCA0LjIgKiB0YXhSYXRpbyArIDAuOCk7XG4gICAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICAgIGN0eC5tb3ZlVG8odHhYLCBwaXBlVG9wKTtcbiAgICAgICAgICBjdHgubGluZVRvKHR4WCwgcGlwZUJvdHRvbSk7XG4gICAgICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmVjZGQzJztcbiAgICAgICAgICBmb3IgKGNvbnN0IGQgb2YgdGhpcy5kcm9wbGV0cykge1xuICAgICAgICAgICAgaWYgKGQua2luZCAhPT0gJ3RheCcgfHwgZC50aWVySW5kZXggIT09IGkpIGNvbnRpbnVlO1xuICAgICAgICAgICAgY29uc3QgZHkgPSBwaXBlVG9wICsgZC50ICogTWF0aC5tYXgoOCwgcGlwZUJvdHRvbSAtIHBpcGVUb3ApO1xuICAgICAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICAgICAgY3R4LmFyYyh0eFgsIGR5LCAyLjAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gQm90dG9tIENvbGxlY3RvciBQcm9wb3J0aW9uIEJhciAoVGFrZS1Ib21lIHZzIFRheCBXaXRoaGVsZClcbiAgICBjb25zdCBncm9zcyA9IHN0YXRlLmJyZWFrZG93bi5ncm9zc0luY29tZTtcbiAgICBjb25zdCBrZXB0RnJhYyA9IGdyb3NzID4gMCA/IHN0YXRlLmJyZWFrZG93bi50YWtlSG9tZVBheSAvIGdyb3NzIDogMTtcbiAgICBjb25zdCB0YXhGcmFjID0gZ3Jvc3MgPiAwID8gc3RhdGUuYnJlYWtkb3duLnRvdGFsVGF4IC8gZ3Jvc3MgOiAwO1xuXG4gICAgLy8gT3V0ZXIgZ2xhc3MgdHJvdWdoXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE1LCAyMywgNDIsIDAuOTIpJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxNDgsIDE2MywgMTg0LCAwLjM1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIGxlZnRYLCBiYXJZLCB0b3RhbFcsIGJhckgsIGJhckggKiAwLjUpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgaWYgKGdyb3NzID4gMCkge1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIHRoaXMucm91bmRSZWN0KGN0eCwgbGVmdFggKyAyLCBiYXJZICsgMiwgdG90YWxXIC0gNCwgYmFySCAtIDQsIChiYXJIIC0gNCkgKiAwLjUpO1xuICAgICAgY3R4LmNsaXAoKTtcblxuICAgICAgY29uc3Qga2VwdFcgPSAodG90YWxXIC0gNCkgKiBrZXB0RnJhYztcbiAgICAgIGNvbnN0IHRoR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChsZWZ0WCwgYmFyWSwgbGVmdFggKyBrZXB0VywgYmFyWSk7XG4gICAgICB0aEdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMDU5NjY5Jyk7XG4gICAgICB0aEdyYWQuYWRkQ29sb3JTdG9wKDEsICcjMTRiOGE2Jyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gdGhHcmFkO1xuICAgICAgY3R4LmZpbGxSZWN0KGxlZnRYICsgMiwgYmFyWSArIDIsIGtlcHRXLCBiYXJIIC0gNCk7XG5cbiAgICAgIGlmICh0YXhGcmFjID4gMC4wMDEpIHtcbiAgICAgICAgY29uc3QgdHhHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KGxlZnRYICsgMiArIGtlcHRXLCBiYXJZLCByaWdodFgsIGJhclkpO1xuICAgICAgICB0eEdyYWQuYWRkQ29sb3JTdG9wKDAsICcjZjU5ZTBiJyk7XG4gICAgICAgIHR4R3JhZC5hZGRDb2xvclN0b3AoMSwgJyNmNDNmNWUnKTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IHR4R3JhZDtcbiAgICAgICAgY3R4LmZpbGxSZWN0KGxlZnRYICsgMiArIGtlcHRXLCBiYXJZICsgMiwgdG90YWxXIC0gNCAtIGtlcHRXLCBiYXJIIC0gNCk7XG4gICAgICB9XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIENyaXNwIGNvbGxlY3RvciBiYXIgbGFiZWxzXG4gICAgY3R4LmZvbnQgPSBgNzAwICR7Y29tcGFjdCA/IDExIDogMTJ9cHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZWA7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2Y4ZmFmYyc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICBjb25zdCB0aFRleHQgPVxuICAgICAgZ3Jvc3MgPiAwXG4gICAgICAgID8gYFRBS0UtSE9NRSAke2Zvcm1hdEN1cnJlbmN5KHN0YXRlLmJyZWFrZG93bi50YWtlSG9tZVBheSl9ICgke2Zvcm1hdFBlcmNlbnQoa2VwdEZyYWMsIDEpfSlgXG4gICAgICAgIDogJ1RBS0UtSE9NRSBQQVkgKDAlIFRBWCBPTiBGSVJTVCAkMTQuNkspJztcbiAgICBjdHguZmlsbFRleHQodGhUZXh0LCBsZWZ0WCArIDEyLCBtYW5pZm9sZFkgKyAwLjUpO1xuXG4gICAgaWYgKGdyb3NzID4gMCAmJiB0b3RhbFcgPiAzNjApIHtcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZmMWYyJztcbiAgICAgIGNvbnN0IHR4VGV4dCA9IGBUQVggJHtmb3JtYXRDdXJyZW5jeShzdGF0ZS5icmVha2Rvd24udG90YWxUYXgpfSAoJHtmb3JtYXRQZXJjZW50KHRheEZyYWMsIDEpfSlgO1xuICAgICAgY3R4LmZpbGxUZXh0KHR4VGV4dCwgcmlnaHRYIC0gMTIsIG1hbmlmb2xkWSArIDAuNSk7XG4gICAgfVxuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1RhbmsoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgcmVjdDogVGFua1JlY3QsXG4gICAgaW5kZXg6IG51bWJlcixcbiAgICBzdGF0ZTogSHlkcmF1bGljc1JlbmRlclN0YXRlLFxuICAgIGNvbXBhY3Q6IGJvb2xlYW4sXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHRpZXJTdGF0ZSA9IHN0YXRlLmJyZWFrZG93bi50aWVyc1tpbmRleF07XG4gICAgY29uc3QgdGllciA9IHRpZXJTdGF0ZS50aWVyO1xuICAgIGNvbnN0IGZpbGwgPSB0aGlzLnNtb290aEZpbGxzW2luZGV4XSA/PyAwO1xuICAgIGNvbnN0IGZsYXNoID0gdGhpcy50YW5rRmxhc2hbaW5kZXhdID8/IDA7XG4gICAgY29uc3QgaXNBY3RpdmUgPSB0aWVyU3RhdGUuaXNBY3RpdmU7XG5cbiAgICAvLyBSaXBwbGUgd2F2ZSBleGNpdGF0aW9uIGZvciB0aGlzIHRhbmtcbiAgICBsZXQgcmlwcGxlQm9vc3QgPSAwO1xuICAgIGlmICh0aGlzLnJpcHBsZS5hY3RpdmUpIHtcbiAgICAgIGNvbnN0IHRhbmtQb3MgPSBpbmRleCAvIDU7XG4gICAgICBjb25zdCBkaXN0ID0gTWF0aC5hYnModGhpcy5yaXBwbGUucHJvZ3Jlc3MgLSB0YW5rUG9zKTtcbiAgICAgIGlmIChkaXN0IDwgMC4zKSB7XG4gICAgICAgIHJpcHBsZUJvb3N0ID0gKDEgLSBkaXN0IC8gMC4zKSAqIHRoaXMucmlwcGxlLmludGVuc2l0eTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjdHguc2F2ZSgpO1xuXG4gICAgLy8gQWN0aXZlIGdsb3cgYmVoaW5kIHRhbmtcbiAgICBpZiAoaXNBY3RpdmUgfHwgZmxhc2ggPiAwLjA1IHx8IHJpcHBsZUJvb3N0ID4gMC4wNSkge1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gcmlwcGxlQm9vc3QgPiAwLjIgPyB0aGlzLnJpcHBsZS5jb2xvciA6IHRpZXIuY29sb3JHbG93O1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxMiArIGZsYXNoICogMTYgKyByaXBwbGVCb29zdCAqIDE4O1xuICAgIH1cblxuICAgIC8vIFRhbmsgZ2xhc3MgYmFja2dyb3VuZFxuICAgIGNvbnN0IGJnR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChyZWN0LngsIHJlY3QueSwgcmVjdC54ICsgcmVjdC53LCByZWN0LnkgKyByZWN0LmgpO1xuICAgIGJnR3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMTUsIDIzLCA0MiwgMC44OCknKTtcbiAgICBiZ0dyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDMwLCA0MSwgNTksIDAuNzIpJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGJnR3JhZDtcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIHJlY3QueCwgcmVjdC55LCByZWN0LncsIHJlY3QuaCwgMTApO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuXG4gICAgLy8gTGlxdWlkIGNsaXBwZWQgaW5zaWRlIHRhbmtcbiAgICBpZiAoZmlsbCA+IDAuMDAyKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgdGhpcy5yb3VuZFJlY3QoY3R4LCByZWN0LnggKyAyLCByZWN0LnkgKyAyLCByZWN0LncgLSA0LCByZWN0LmggLSA0LCA4KTtcbiAgICAgIGN0eC5jbGlwKCk7XG5cbiAgICAgIGNvbnN0IGxpcXVpZEggPSBmaWxsICogKHJlY3QuaCAtIDQpO1xuICAgICAgY29uc3Qgc3VyZmFjZVkgPSByZWN0LnkgKyByZWN0LmggLSAyIC0gbGlxdWlkSDtcbiAgICAgIGNvbnN0IHdhdmVBbXAgPSAoc3RhdGUuaXNQb3VyaW5nID8gMy4yIDogMS42KSArIHJpcHBsZUJvb3N0ICogNS41O1xuXG4gICAgICBjb25zdCBsaXFHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHJlY3QueCwgc3VyZmFjZVksIHJlY3QueCwgcmVjdC55ICsgcmVjdC5oKTtcbiAgICAgIGxpcUdyYWQuYWRkQ29sb3JTdG9wKDAsIHRpZXIuY29sb3JMaWdodCk7XG4gICAgICBsaXFHcmFkLmFkZENvbG9yU3RvcCgxLCB0aWVyLmNvbG9yKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBsaXFHcmFkO1xuXG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHJlY3QueCwgcmVjdC55ICsgcmVjdC5oKTtcbiAgICAgIGN0eC5saW5lVG8ocmVjdC54LCBzdXJmYWNlWSk7XG4gICAgICBjb25zdCBzdGVwcyA9IDE2O1xuICAgICAgZm9yIChsZXQgcyA9IDA7IHMgPD0gc3RlcHM7IHMrKykge1xuICAgICAgICBjb25zdCBmcmFjID0gcyAvIHN0ZXBzO1xuICAgICAgICBjb25zdCB3eCA9IHJlY3QueCArIGZyYWMgKiByZWN0Lnc7XG4gICAgICAgIGNvbnN0IHd5ID1cbiAgICAgICAgICBzdXJmYWNlWSArXG4gICAgICAgICAgTWF0aC5zaW4oZnJhYyAqIE1hdGguUEkgKiAyICsgdGhpcy50aW1lICogNC4yICsgaW5kZXggKiAxLjEpICogd2F2ZUFtcCArXG4gICAgICAgICAgTWF0aC5jb3MoZnJhYyAqIE1hdGguUEkgKiA0IC0gdGhpcy50aW1lICogMi44KSAqICh3YXZlQW1wICogMC4zNSk7XG4gICAgICAgIGN0eC5saW5lVG8od3gsIHd5KTtcbiAgICAgIH1cbiAgICAgIGN0eC5saW5lVG8ocmVjdC54ICsgcmVjdC53LCByZWN0LnkgKyByZWN0LmgpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgLy8gSGlnaGxpZ2h0IHJhaXNlIHNsaWNlIGFib3ZlIGJhc2VsaW5lIGluIFB1enpsZSBtb2RlXG4gICAgICBjb25zdCBiYXNlbGluZUZpbGwgPSBzdGF0ZS5iYXNlbGluZUJyZWFrZG93bj8udGllcnNbaW5kZXhdPy5maWxsUmF0aW8gPz8gMDtcbiAgICAgIGlmIChzdGF0ZS5tb2RlID09PSAncHV6emxlJyAmJiBiYXNlbGluZUZpbGwgPCBmaWxsIC0gMC4wMSAmJiBiYXNlbGluZUZpbGwgPj0gMCkge1xuICAgICAgICBjb25zdCBiYXNlWSA9IHJlY3QueSArIHJlY3QuaCAtIDIgLSBiYXNlbGluZUZpbGwgKiAocmVjdC5oIC0gNCk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTUsIDI1NSwgMjU1LCAwLjE2KSc7XG4gICAgICAgIGN0eC5maWxsUmVjdChyZWN0LnggKyAyLCBzdXJmYWNlWSwgcmVjdC53IC0gNCwgTWF0aC5tYXgoMCwgYmFzZVkgLSBzdXJmYWNlWSkpO1xuICAgICAgfVxuXG4gICAgICAvLyBCcmlnaHQgc3VyZmFjZSBtZW5pc2N1cyBsaW5lXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNTUsIDI1NSwgMjU1LCAwLjcpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjg7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBmb3IgKGxldCBzID0gMDsgcyA8PSBzdGVwczsgcysrKSB7XG4gICAgICAgIGNvbnN0IGZyYWMgPSBzIC8gc3RlcHM7XG4gICAgICAgIGNvbnN0IHd4ID0gcmVjdC54ICsgZnJhYyAqIHJlY3QudztcbiAgICAgICAgY29uc3Qgd3kgPVxuICAgICAgICAgIHN1cmZhY2VZICtcbiAgICAgICAgICBNYXRoLnNpbihmcmFjICogTWF0aC5QSSAqIDIgKyB0aGlzLnRpbWUgKiA0LjIgKyBpbmRleCAqIDEuMSkgKiB3YXZlQW1wICtcbiAgICAgICAgICBNYXRoLmNvcyhmcmFjICogTWF0aC5QSSAqIDQgLSB0aGlzLnRpbWUgKiAyLjgpICogKHdhdmVBbXAgKiAwLjM1KTtcbiAgICAgICAgaWYgKHMgPT09IDApIGN0eC5tb3ZlVG8od3gsIHd5KTtcbiAgICAgICAgZWxzZSBjdHgubGluZVRvKHd4LCB3eSk7XG4gICAgICB9XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIEJ1YmJsZXNcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTUsIDI1NSwgMjU1LCAwLjM4KSc7XG4gICAgICBmb3IgKGNvbnN0IGIgb2YgdGhpcy5idWJibGVzKSB7XG4gICAgICAgIGlmIChiLnRpZXJJbmRleCAhPT0gaW5kZXggfHwgYi55Tm9ybSA+IGZpbGwpIGNvbnRpbnVlO1xuICAgICAgICBjb25zdCBieCA9IHJlY3QueCArIGIueE5vcm0gKiByZWN0LncgKyBNYXRoLnNpbih0aGlzLnRpbWUgKiAzICsgYi53b2JibGVQaGFzZSkgKiAyLjU7XG4gICAgICAgIGNvbnN0IGJ5ID0gcmVjdC55ICsgcmVjdC5oIC0gNCAtIGIueU5vcm0gKiAocmVjdC5oIC0gOCk7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhieCwgYnksIGIucmFkaXVzLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICB9XG5cbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gQmFzZWxpbmUgc2FsYXJ5IGRhc2hlZCB3YXRlcm1hcmsgbGluZSBpbiBQdXp6bGUgbW9kZVxuICAgIGNvbnN0IGJhc2VGaWxsID0gc3RhdGUuYmFzZWxpbmVCcmVha2Rvd24/LnRpZXJzW2luZGV4XT8uZmlsbFJhdGlvID8/IDA7XG4gICAgaWYgKHN0YXRlLm1vZGUgPT09ICdwdXp6bGUnICYmIGJhc2VGaWxsID4gMC4wMSAmJiBiYXNlRmlsbCA8IDAuOTk1KSB7XG4gICAgICBjb25zdCBiYXNlWSA9IHJlY3QueSArIHJlY3QuaCAtIDIgLSBiYXNlRmlsbCAqIChyZWN0LmggLSA0KTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNDgsIDI1MCwgMjUyLCAwLjc1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgICAgY3R4LnNldExpbmVEYXNoKFs0LCAzXSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHJlY3QueCArIDQsIGJhc2VZKTtcbiAgICAgIGN0eC5saW5lVG8ocmVjdC54ICsgcmVjdC53IC0gNCwgYmFzZVkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyBHbGFzcyBzcGVjdWxhciByZWZsZWN0aW9uIHN0cmVhayBvbiBsZWZ0IGVkZ2VcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC4wOCknO1xuICAgIHRoaXMucm91bmRSZWN0KGN0eCwgcmVjdC54ICsgNSwgcmVjdC55ICsgOCwgTWF0aC5tYXgoNCwgcmVjdC53ICogMC4xMSksIHJlY3QuaCAtIDE2LCA0KTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gR3JhZHVhdGlvbiB0aWNrcyBvbiByaWdodCBlZGdlXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjAzLCAyMTMsIDIyNSwgMC4yNSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGZvciAobGV0IHQgPSAxOyB0IDw9IDM7IHQrKykge1xuICAgICAgY29uc3QgdHkgPSByZWN0LnkgKyAocmVjdC5oICogdCkgLyA0O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhyZWN0LnggKyByZWN0LncgLSAxMCwgdHkpO1xuICAgICAgY3R4LmxpbmVUbyhyZWN0LnggKyByZWN0LncgLSAzLCB0eSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gVGFuayBib3JkZXJcbiAgICBjdHguc3Ryb2tlU3R5bGUgPVxuICAgICAgcmlwcGxlQm9vc3QgPiAwLjE1XG4gICAgICAgID8gJyM1ZWVhZDQnXG4gICAgICAgIDogaXNBY3RpdmVcbiAgICAgICAgICA/IHRpZXIuY29sb3JMaWdodFxuICAgICAgICAgIDogJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC4zMiknO1xuICAgIGN0eC5saW5lV2lkdGggPSBpc0FjdGl2ZSB8fCBmbGFzaCA+IDAuMSA/IDIuMiA6IDEuNDtcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIHJlY3QueCwgcmVjdC55LCByZWN0LncsIHJlY3QuaCwgMTApO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFRvcCBNYXJnaW5hbCBSYXRlIFBpbGwgQmFkZ2VcbiAgICBjb25zdCBiYWRnZUggPSBjb21wYWN0ID8gMTggOiAyMjtcbiAgICBjb25zdCBiYWRnZVcgPSBNYXRoLm1pbihyZWN0LncgKyA0LCBNYXRoLm1heChyZWN0LncgKiAwLjg4LCBjb21wYWN0ID8gNTIgOiA3NikpO1xuICAgIGNvbnN0IGJhZGdlWCA9IHJlY3QueCArIChyZWN0LncgLSBiYWRnZVcpICogMC41O1xuICAgIGNvbnN0IGJhZGdlWSA9IHJlY3QueSAtIGJhZGdlSCAtIChjb21wYWN0ID8gNCA6IDYpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9IGlzQWN0aXZlID8gdGllci5jb2xvciA6ICdyZ2JhKDMwLCA0MSwgNTksIDAuOTIpJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc0FjdGl2ZSA/ICcjZmZmZmZmJyA6ICdyZ2JhKDE0OCwgMTYzLCAxODQsIDAuMzUpJztcbiAgICBjdHgubGluZVdpZHRoID0gaXNBY3RpdmUgPyAxLjQgOiAxO1xuICAgIHRoaXMucm91bmRSZWN0KGN0eCwgYmFkZ2VYLCBiYWRnZVksIGJhZGdlVywgYmFkZ2VILCBiYWRnZUggKiAwLjUpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgY3R4LmZvbnQgPSBgNzAwICR7Y29tcGFjdCA/IDEwIDogMTJ9cHggXCJDaGFrcmEgUGV0Y2hcIiwgc2Fucy1zZXJpZmA7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGlzQWN0aXZlID8gJyMwOTExMjEnIDogJyNjYmQ1ZTEnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY29uc3QgYmFkZ2VMYWJlbCA9XG4gICAgICBpbmRleCA9PT0gMFxuICAgICAgICA/IHN0YXRlLmJyZWFrZG93bi5ib251c0RlZHVjdGlvbiA+IDBcbiAgICAgICAgICA/ICcwJSArU0hJRUxEJ1xuICAgICAgICAgIDogY29tcGFjdFxuICAgICAgICAgICAgPyAnMCUgREVEJ1xuICAgICAgICAgICAgOiAnMCUgREVEVUNUJ1xuICAgICAgICA6IGAke01hdGgucm91bmQodGllci5yYXRlICogMTAwKX0lIFRBWGA7XG4gICAgY3R4LmZpbGxUZXh0KGJhZGdlTGFiZWwsIHJlY3QueCArIHJlY3QudyAqIDAuNSwgYmFkZ2VZICsgYmFkZ2VIICogMC41ICsgMC41KTtcblxuICAgIC8vIERvbGxhciBhbW91bnQgaW5zaWRlIHRhbmsgKGJhY2tlZCB3aXRoIGEgZGFyayBwaWxsIGZvciByYXpvciBjb250cmFzdClcbiAgICBjb25zdCBwaWxsVyA9IE1hdGgubWluKHJlY3QudyAtIDgsIGNvbXBhY3QgPyA1NCA6IDc4KTtcbiAgICBjb25zdCBwaWxsSCA9IGNvbXBhY3QgPyAyOCA6IDM2O1xuICAgIGNvbnN0IHBpbGxYID0gcmVjdC54ICsgKHJlY3QudyAtIHBpbGxXKSAqIDAuNTtcbiAgICBjb25zdCBwaWxsWSA9IHJlY3QueSArIHJlY3QuaCAqIDAuNSAtIHBpbGxIICogMC41O1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDksIDE3LCAzMywgMC43OCknO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzQWN0aXZlID8gJ3JnYmEoMjU1LDI1NSwyNTUsMC4yMiknIDogJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC4xNCknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIHRoaXMucm91bmRSZWN0KGN0eCwgcGlsbFgsIHBpbGxZLCBwaWxsVywgcGlsbEgsIDcpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC5mb250ID0gYDcwMCAke2NvbXBhY3QgPyAxMCA6IDEzfXB4IFwiU3BhY2UgTW9ub1wiLCBtb25vc3BhY2VgO1xuICAgIGN0eC5maWxsU3R5bGUgPSBpc0FjdGl2ZSA/ICcjZjhmYWZjJyA6ICcjNjQ3NDhiJztcbiAgICBjdHguZmlsbFRleHQoXG4gICAgICB0aWVyU3RhdGUuZG9sbGFyc0luVGllciA+IDAgPyBmb3JtYXRDb21wYWN0Q3VycmVuY3kodGllclN0YXRlLmRvbGxhcnNJblRpZXIpIDogJyQwJyxcbiAgICAgIHJlY3QueCArIHJlY3QudyAqIDAuNSxcbiAgICAgIHBpbGxZICsgKGNvbXBhY3QgPyAxMCA6IDEzKSxcbiAgICApO1xuXG4gICAgY3R4LmZvbnQgPSBgNzAwICR7Y29tcGFjdCA/IDggOiAxMH1weCBcIkNoYWtyYSBQZXRjaFwiLCBzYW5zLXNlcmlmYDtcbiAgICBjdHguZmlsbFN0eWxlID0gaXNBY3RpdmUgPyAnIzk0YTNiOCcgOiAnIzQ3NTU2OSc7XG4gICAgY29uc3QgY2FwTGFiZWwgPVxuICAgICAgdGllclN0YXRlLmNhcGFjaXR5ID09PSBJbmZpbml0eVxuICAgICAgICA/ICdPVkVSRkxPVydcbiAgICAgICAgOiBgLyAke2Zvcm1hdENvbXBhY3RDdXJyZW5jeSh0aWVyU3RhdGUuY2FwYWNpdHkpfWA7XG4gICAgY3R4LmZpbGxUZXh0KGNhcExhYmVsLCByZWN0LnggKyByZWN0LncgKiAwLjUsIHBpbGxZICsgKGNvbXBhY3QgPyAyMSA6IDI3KSk7XG5cbiAgICAvLyBEZWR1Y3Rpb24gSGVscGVyIHNsaWNlIGhpbnQgYWJvdmUgYmFkZ2Ugd2hlbiBhY3RpdmVcbiAgICBpZiAoc3RhdGUuaGVscGVyQWN0aXZlICYmIGlzQWN0aXZlICYmICFjb21wYWN0KSB7XG4gICAgICBjb25zdCBrZWVwUGN0ID0gTWF0aC5yb3VuZCgoMSAtIHRpZXIucmF0ZSkgKiAxMDApO1xuICAgICAgY3R4LmZvbnQgPSAnNzAwIDEwcHggXCJTcGFjZSBNb25vXCIsIG1vbm9zcGFjZSc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyM1ZWVhZDQnO1xuICAgICAgY3R4LmZpbGxUZXh0KGBLRUVQICR7a2VlcFBjdH0lYCwgcmVjdC54ICsgcmVjdC53ICogMC41LCBiYWRnZVkgLSA4KTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q2FzY2FkZVJpcHBsZU92ZXJsYXkoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHJlY3RzOiBUYW5rUmVjdFtdKTogdm9pZCB7XG4gICAgY29uc3QgZmlyc3QgPSByZWN0c1swXTtcbiAgICBjb25zdCBsYXN0ID0gcmVjdHNbcmVjdHMubGVuZ3RoIC0gMV07XG4gICAgY29uc3QgeCA9IGZpcnN0LnggKyAobGFzdC54ICsgbGFzdC53IC0gZmlyc3QueCkgKiBNYXRoLm1pbigxLCB0aGlzLnJpcHBsZS5wcm9ncmVzcyk7XG4gICAgY29uc3QgeSA9IChmaXJzdC55ICsgbGFzdC55ICsgbGFzdC5oKSAqIDAuNTtcbiAgICBjb25zdCByYWRpdXMgPSAzMiArIHRoaXMucmlwcGxlLnByb2dyZXNzICogNzA7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGByZ2JhKDk0LCAyMzQsIDIxMiwgJHt0aGlzLnJpcHBsZS5pbnRlbnNpdHkgKiAwLjd9KWA7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoeCwgeSwgcmFkaXVzLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdCb251c0Ryb3BFZmZlY3QoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgZmlyc3RUYW5rOiBUYW5rUmVjdCxcbiAgICBmbGFzaDogbnVtYmVyLFxuICAgIGxhYmVsOiBzdHJpbmcsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGN4ID0gZmlyc3RUYW5rLnggKyBmaXJzdFRhbmsudyAqIDAuNTtcbiAgICBjb25zdCBjeSA9IGZpcnN0VGFuay55IC0gMTIgKyAoMSAtIGZsYXNoKSAqIDI4O1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4Lmdsb2JhbEFscGhhID0gTWF0aC5taW4oMSwgZmxhc2ggKiAxLjQpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZiYmYyNCc7XG4gICAgY3R4LnNoYWRvd0NvbG9yID0gJyNmNTllMGInO1xuICAgIGN0eC5zaGFkb3dCbHVyID0gMTg7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoY3gsIGN5LCAxMCArICgxIC0gZmxhc2gpICogMTQsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zaGFkb3dCbHVyID0gMDtcblxuICAgIGN0eC5mb250ID0gJzcwMCAxNHB4IFwiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZlZjNjNyc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC5maWxsVGV4dChsYWJlbCwgY3ggKyA0NCwgTWF0aC5tYXgoMjQsIGN5IC0gMTYpKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q2FsbG91dHMoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgbGVmdDogbnVtYmVyLFxuICAgIHRvcDogbnVtYmVyLFxuICAgIHN0YWdlVzogbnVtYmVyLFxuICAgIHN0YWdlSDogbnVtYmVyLFxuICApOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGZvciAoY29uc3QgYyBvZiB0aGlzLmNhbGxvdXRzKSB7XG4gICAgICBjb25zdCBwcm9ncmVzcyA9IGMuYWdlIC8gYy5tYXhBZ2U7XG4gICAgICBjb25zdCBhbHBoYSA9IHByb2dyZXNzIDwgMC4yID8gcHJvZ3Jlc3MgLyAwLjIgOiBNYXRoLm1heCgwLCAxIC0gKHByb2dyZXNzIC0gMC4yKSAvIDAuOCk7XG4gICAgICBjb25zdCB4ID0gbGVmdCArIGMueE5vcm0gKiBzdGFnZVc7XG4gICAgICBjb25zdCB5ID0gdG9wICsgYy55Tm9ybSAqIHN0YWdlSCAtIHByb2dyZXNzICogMjg7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBhbHBoYTtcbiAgICAgIGN0eC5mb250ID0gJzcwMCAxNHB4IFwiQ2hha3JhIFBldGNoXCIsIHNhbnMtc2VyaWYnO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDksIDE3LCAzMywgMC44NSknO1xuICAgICAgY29uc3QgdyA9IGN0eC5tZWFzdXJlVGV4dChjLnRleHQpLndpZHRoICsgMTg7XG4gICAgICB0aGlzLnJvdW5kUmVjdChjdHgsIHggLSB3ICogMC41LCB5IC0gMTMsIHcsIDI0LCAxMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGMuY29sb3I7XG4gICAgICBjdHguZmlsbFRleHQoYy50ZXh0LCB4LCB5ICsgMyk7XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIHJvdW5kUmVjdChcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICB4OiBudW1iZXIsXG4gICAgeTogbnVtYmVyLFxuICAgIHc6IG51bWJlcixcbiAgICBoOiBudW1iZXIsXG4gICAgcjogbnVtYmVyLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCByYWRpdXMgPSBNYXRoLm1pbihyLCB3ICogMC41LCBoICogMC41KTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh4ICsgcmFkaXVzLCB5KTtcbiAgICBjdHguYXJjVG8oeCArIHcsIHksIHggKyB3LCB5ICsgaCwgcmFkaXVzKTtcbiAgICBjdHguYXJjVG8oeCArIHcsIHkgKyBoLCB4LCB5ICsgaCwgcmFkaXVzKTtcbiAgICBjdHguYXJjVG8oeCwgeSArIGgsIHgsIHksIHJhZGl1cyk7XG4gICAgY3R4LmFyY1RvKHgsIHksIHggKyB3LCB5LCByYWRpdXMpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcblxuZXhwb3J0IGNsYXNzIFNvdW5kQ29udHJvbGxlciB7XG4gIHByaXZhdGUgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBsb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG4gIHByaXZhdGUgbGFzdFBvdXJUaWNrTXMgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKGluaXRpYWxNdXRlZCA9IGZhbHNlKSB7XG4gICAgdGhpcy5hdWRpbyA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4yOCxcbiAgICAgIHNmeFZvbHVtZTogMC43MixcbiAgICAgIG11dGVkOiBpbml0aWFsTXV0ZWQsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ3RheF9icmFja2V0X2Nhc2NhZGVfbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiA0NSxcbiAgICB9KTtcbiAgfVxuXG4gIGFzeW5jIGluaXQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKHRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IHRoaXMuYXVkaW8ubG9hZCh7XG4gICAgICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fY2FzY2FkZS5tcDMnLFxuICAgICAgICBwb3VyX3RpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X3BvdXJfdGljay53YXYnLFxuICAgICAgICBicmFja2V0X2NoaW1lOiAnYXNzZXRzL2F1ZGlvL3NmeF9icmFja2V0X2NoaW1lLndhdicsXG4gICAgICAgIHJpcHBsZV93aG9vc2g6ICdhc3NldHMvYXVkaW8vc2Z4X3JpcHBsZV93aG9vc2gud2F2JyxcbiAgICAgICAgcHV6emxlX3dpbjogJ2Fzc2V0cy9hdWRpby9zZnhfcHV6emxlX3dpbi53YXYnLFxuICAgICAgICBwdXp6bGVfbWlzczogJ2Fzc2V0cy9hdWRpby9zZnhfcHV6emxlX21pc3Mud2F2JyxcbiAgICAgICAgYm9udXNfZHJvcDogJ2Fzc2V0cy9hdWRpby9zZnhfYm9udXNfZHJvcC53YXYnLFxuICAgICAgICB1aV9jbGljazogJ2Fzc2V0cy9hdWRpby9zZnhfdWlfY2xpY2sud2F2JyxcbiAgICAgICAgaGVscGVyX2FjdGl2YXRlOiAnYXNzZXRzL2F1ZGlvL3NmeF9oZWxwZXJfYWN0aXZhdGUud2F2JyxcbiAgICAgIH0pO1xuICAgICAgdGhpcy5sb2FkZWQgPSB0cnVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gS2VlcCBydW5uaW5nIGdyYWNlZnVsbHkgZXZlbiBpZiBhdWRpbyBkZWNvZGUgaXMgZGVmZXJyZWRcbiAgICB9XG4gIH1cblxuICB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5iZ21TdGFydGVkICYmIHRoaXMubG9hZGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5hdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfSBlbHNlIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB2b2lkIHRoaXMuaW5pdCgpLnRoZW4oKCkgPT4ge1xuICAgICAgICBpZiAoIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgICAgIHRoaXMuYmdtU3RhcnRlZCA9IHRydWU7XG4gICAgICAgICAgdGhpcy5hdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgICAgIH1cbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgIGlmICghbXV0ZWQgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIH1cbiAgICByZXR1cm4gbXV0ZWQ7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHBsYXlVaUNsaWNrKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3VpX2NsaWNrJywgeyB2b2x1bWU6IDAuNTUsIGppdHRlcjogMC4wNSB9KTtcbiAgfVxuXG4gIHBsYXlQb3VyQnViYmxlKGZpbGxSYXRpbzogbnVtYmVyLCB0aWVySW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICBjb25zdCBub3cgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBpZiAobm93IC0gdGhpcy5sYXN0UG91clRpY2tNcyA8IDc1KSByZXR1cm47XG4gICAgdGhpcy5sYXN0UG91clRpY2tNcyA9IG5vdztcbiAgICBjb25zdCByYXRlID0gMC43OCArIHRpZXJJbmRleCAqIDAuMSArIGZpbGxSYXRpbyAqIDAuMjg7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdwb3VyX3RpY2snLCB7IHZvbHVtZTogMC4zNiwgcmF0ZSwgaml0dGVyOiAwLjA0LCBtaW5HYXBNczogNjUgfSk7XG4gIH1cblxuICBwbGF5QnJhY2tldENoaW1lKHRpZXJJbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIC8vIEFzY2VuZGluZyBwZW50YXRvbmljLWlzaCBwaXRjaCBzdGVwcyBwZXIgdGF4IHRpZXJcbiAgICBjb25zdCByYXRlcyA9IFswLjg0LCAwLjk0LCAxLjA1LCAxLjE4LCAxLjMyLCAxLjVdO1xuICAgIGNvbnN0IHJhdGUgPSByYXRlc1tNYXRoLm1pbih0aWVySW5kZXgsIHJhdGVzLmxlbmd0aCAtIDEpXSA/PyAxLjA7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdicmFja2V0X2NoaW1lJywgeyB2b2x1bWU6IDAuNzIsIHJhdGUsIG1pbkdhcE1zOiA5MCB9KTtcbiAgfVxuXG4gIHBsYXlSaXBwbGVXaG9vc2goKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgncmlwcGxlX3dob29zaCcsIHsgdm9sdW1lOiAwLjggfSk7XG4gIH1cblxuICBwbGF5UHV6emxlV2luKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3B1enpsZV93aW4nLCB7IHZvbHVtZTogMC44NSB9KTtcbiAgfVxuXG4gIHBsYXlQdXp6bGVNaXNzKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3B1enpsZV9taXNzJywgeyB2b2x1bWU6IDAuNyB9KTtcbiAgfVxuXG4gIHBsYXlCb251c0Ryb3AoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnYm9udXNfZHJvcCcsIHsgdm9sdW1lOiAwLjg4IH0pO1xuICB9XG5cbiAgcGxheUhlbHBlckFjdGl2YXRlKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ2hlbHBlcl9hY3RpdmF0ZScsIHsgdm9sdW1lOiAwLjggfSk7XG4gIH1cblxuICBkaXNwb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8uZGlzcG9zZSgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgbG9hZFN0YXRlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IEh5ZHJhdWxpY3NSZW5kZXJlciwgdHlwZSBTdGFnZUJvdW5kcyB9IGZyb20gJy4vaHlkcmF1bGljc0NhbnZhcyc7XG5pbXBvcnQgeyBTb3VuZENvbnRyb2xsZXIgfSBmcm9tICcuL3NvdW5kJztcbmltcG9ydCB7XG4gIGNhbGN1bGF0ZVRheEJyZWFrZG93bixcbiAgZXZhbHVhdGVQcmVkaWN0aW9uLFxuICBmb3JtYXRDb21wYWN0Q3VycmVuY3ksXG4gIGZvcm1hdEN1cnJlbmN5LFxuICBmb3JtYXRQZXJjZW50LFxuICBIRUxQRVJfREVEVUNUSU9OX0JPT1NULFxuICBNQVhfR1JPU1NfSU5DT01FLFxuICBSQUlTRV9QVVpaTEVTLFxufSBmcm9tICcuL3RheE1vZGVsJztcbmltcG9ydCB0eXBlIHtcbiAgR2FtZU1vZGUsXG4gIEdhbWVTY3JlZW4sXG4gIEdhbWVTdGF0ZVNuYXBzaG90LFxuICBQdXp6bGVQaGFzZSxcbiAgU2F2ZWRQcm9ncmVzcyxcbiAgVGF4QnJlYWtkb3duLFxufSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgU1RPUkFHRV9LRVkgPSAndGF4X2JyYWNrZXRfY2FzY2FkZV92MSc7XG5cbmNsYXNzIFRheEJyYWNrZXRDYXNjYWRlQXBwIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIHJlbmRlcmVyOiBIeWRyYXVsaWNzUmVuZGVyZXI7XG4gIHByaXZhdGUgc291bmQ6IFNvdW5kQ29udHJvbGxlcjtcblxuICAvLyBDb3JlIGdhbWUgc3RhdGVcbiAgcHJpdmF0ZSBzY3JlZW46IEdhbWVTY3JlZW4gPSAndGl0bGUnO1xuICBwcml2YXRlIG1vZGU6IEdhbWVNb2RlID0gJ3B1enpsZSc7XG4gIHByaXZhdGUgcGhhc2U6IFB1enpsZVBoYXNlID0gJ3ByZWRpY3RpbmcnO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSBiZXN0U2NvcmUgPSAwO1xuICBwcml2YXRlIHRvdGFsU3RhcnMgPSAwO1xuICBwcml2YXRlIHB1enpsZUluZGV4ID0gMDtcblxuICAvLyBIeWRyYXVsaWMgc2ltdWxhdGlvbiB2YWx1ZXNcbiAgcHJpdmF0ZSB0YXJnZXRHcm9zcyA9IDY4MDAwO1xuICBwcml2YXRlIGRpc3BsYXllZEdyb3NzID0gNjgwMDA7XG4gIHByaXZhdGUgZXhwbG9yZXJHcm9zcyA9IDY4MDAwO1xuICBwcml2YXRlIGV4cGxvcmVyQm9udXNEZWR1Y3Rpb24gPSAwO1xuICBwcml2YXRlIHByZWRpY3RlZFRha2VIb21lID0gNTAwMDA7XG4gIHByaXZhdGUgbGFzdEFjdGl2ZVRpZXJJbmRleCA9IDA7XG5cbiAgLy8gRGVkdWN0aW9uIEhlbHBlciAmIFN1cnByaXNlIEJvbnVzXG4gIHByaXZhdGUgZGVkdWN0aW9uSGVscGVyVW5sb2NrZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBkZWR1Y3Rpb25IZWxwZXJBY3RpdmUgPSBmYWxzZTtcbiAgcHJpdmF0ZSBzdXJwcmlzZUJvbnVzRHJvcHBlZCA9IGZhbHNlO1xuICBwcml2YXRlIHN1cnByaXNlQm9udXNFbGFwc2VkID0gMDtcbiAgcHJpdmF0ZSBzdXJwcmlzZUJvbnVzQ291bnRkb3duID0gMDtcbiAgcHJpdmF0ZSBib251c0Ryb3BGbGFzaCA9IDA7XG4gIHByaXZhdGUgYm9udXNEcm9wTGFiZWwgPSAnJztcbiAgcHJpdmF0ZSB0aXRsZURlbW9UaW1lID0gMDtcblxuICAvLyBMb29wIHRpbWluZ1xuICBwcml2YXRlIHJhZklkOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsYXN0RnJhbWVNcyA9IDA7XG4gIHByaXZhdGUgZ2FtZXBhZENvb2xkb3duID0gMDtcblxuICAvLyBDYWNoZWQgRE9NIHJlZmVyZW5jZXNcbiAgcHJpdmF0ZSBlbEh1ZExheWVyOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFRvcEh1ZDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxCb3R0b21Eb2NrOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFRpdGxlT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxSZXN1bHRPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFZpY3RvcnlPdmVybGF5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbERvY2tQdXp6bGU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsRG9ja0V4cGxvcmVyOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0bk1vZGVQdXp6bGU6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsQnRuTW9kZUV4cGxvcmVyOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0bk11dGU6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsTGJsUHV6emxlQ291bnQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsTGJsU2NvcmU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsVmFsR3Jvc3M6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsVmFsRGVkdWN0aW9uOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFZhbFRheGFibGU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsVmFsVGF4OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFZhbFRha2VIb21lOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFZhbE1hcmdpbmFsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFZhbEVmZmVjdGl2ZTogSFRNTEVsZW1lbnQ7XG5cbiAgLy8gUHV6emxlIGRvY2sgZWxlbWVudHNcbiAgcHJpdmF0ZSBlbFB1enpsZVRhZzogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxQdXp6bGVDb3B5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJvbnVzQWxlcnQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsQm9udXNBbGVydFRleHQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsQm9udXNUaW1lcjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxQcmVkaWN0Q2FwdGlvbjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxQcmVkaWN0VmFsdWU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsU2xpZGVyUHJlZGljdDogSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0bkhlbHBlcjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgZWxCdG5Qb3VyOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICAvLyBFeHBsb3JlciBkb2NrIGVsZW1lbnRzXG4gIHByaXZhdGUgZWxFeHBsb3Jlckluc2lnaHRDb3B5OiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEV4cGxvcmVyR3Jvc3NWYWx1ZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxTbGlkZXJFeHBsb3JlcjogSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0bkV4cERlZHVjdDogSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgLy8gUmVzdWx0ICYgVmljdG9yeSBlbGVtZW50c1xuICBwcml2YXRlIGVsUmVzRXllYnJvdzogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxSZXNTdGFyczogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZWxSZXNQcmVkaWN0ZWQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsUmVzQWN0dWFsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbFJlc015dGhOb3RlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBlbEJ0bk5leHRQdXp6bGU6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGVsVmljU2NvcmU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsVmljU3RhcnM6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGVsVmljU3VtbWFyeTogSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBib3VuZFJlc2l6ZTogKCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBib3VuZEtleURvd246IChlOiBLZXlib2FyZEV2ZW50KSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuY2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhbWUtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gICAgdGhpcy5yZW5kZXJlciA9IG5ldyBIeWRyYXVsaWNzUmVuZGVyZXIodGhpcy5jYW52YXMpO1xuICAgIHRoaXMuc291bmQgPSBuZXcgU291bmRDb250cm9sbGVyKGZhbHNlKTtcblxuICAgIHRoaXMuZWxIdWRMYXllciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtbGF5ZXInKSE7XG4gICAgdGhpcy5lbFRvcEh1ZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0b3AtaHVkJykhO1xuICAgIHRoaXMuZWxCb3R0b21Eb2NrID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2JvdHRvbS1kb2NrJykhO1xuICAgIHRoaXMuZWxUaXRsZU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtb3ZlcmxheScpITtcbiAgICB0aGlzLmVsUmVzdWx0T3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXN1bHQtb3ZlcmxheScpITtcbiAgICB0aGlzLmVsVmljdG9yeU92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmljdG9yeS1vdmVybGF5JykhO1xuICAgIHRoaXMuZWxEb2NrUHV6emxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RvY2stcHV6emxlJykhO1xuICAgIHRoaXMuZWxEb2NrRXhwbG9yZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZG9jay1leHBsb3JlcicpITtcbiAgICB0aGlzLmVsQnRuTW9kZVB1enpsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbW9kZS1wdXp6bGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmVsQnRuTW9kZUV4cGxvcmVyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tb2RlLWV4cGxvcmVyJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5lbEJ0bk11dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmVsTGJsUHV6emxlQ291bnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGJsLXB1enpsZS1jb3VudCcpITtcbiAgICB0aGlzLmVsTGJsU2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGJsLXNjb3JlJykhO1xuXG4gICAgdGhpcy5lbFZhbEdyb3NzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1ncm9zcycpITtcbiAgICB0aGlzLmVsVmFsRGVkdWN0aW9uID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1kZWR1Y3Rpb24nKSE7XG4gICAgdGhpcy5lbFZhbFRheGFibGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmFsLXRheGFibGUnKSE7XG4gICAgdGhpcy5lbFZhbFRheCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtdGF4JykhO1xuICAgIHRoaXMuZWxWYWxUYWtlSG9tZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtdGFrZWhvbWUnKSE7XG4gICAgdGhpcy5lbFZhbE1hcmdpbmFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1tYXJnaW5hbCcpITtcbiAgICB0aGlzLmVsVmFsRWZmZWN0aXZlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1lZmZlY3RpdmUnKSE7XG5cbiAgICB0aGlzLmVsUHV6emxlVGFnID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3B1enpsZS10YWcnKSE7XG4gICAgdGhpcy5lbFB1enpsZUNvcHkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncHV6emxlLWNvcHknKSE7XG4gICAgdGhpcy5lbEJvbnVzQWxlcnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYm9udXMtYWxlcnQnKSE7XG4gICAgdGhpcy5lbEJvbnVzQWxlcnRUZXh0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2JvbnVzLWFsZXJ0LXRleHQnKSE7XG4gICAgdGhpcy5lbEJvbnVzVGltZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYm9udXMtdGltZXInKSE7XG4gICAgdGhpcy5lbFByZWRpY3RDYXB0aW9uID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ByZWRpY3QtY2FwdGlvbicpITtcbiAgICB0aGlzLmVsUHJlZGljdFZhbHVlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ByZWRpY3QtdmFsdWUnKSE7XG4gICAgdGhpcy5lbFNsaWRlclByZWRpY3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2xpZGVyLXByZWRpY3QnKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgIHRoaXMuZWxCdG5IZWxwZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhlbHBlcicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuZWxCdG5Qb3VyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wb3VyJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgICB0aGlzLmVsRXhwbG9yZXJJbnNpZ2h0Q29weSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdleHBsb3Jlci1pbnNpZ2h0LWNvcHknKSE7XG4gICAgdGhpcy5lbEV4cGxvcmVyR3Jvc3NWYWx1ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdleHBsb3Jlci1ncm9zcy12YWx1ZScpITtcbiAgICB0aGlzLmVsU2xpZGVyRXhwbG9yZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2xpZGVyLWV4cGxvcmVyJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgICB0aGlzLmVsQnRuRXhwRGVkdWN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1leHAtZGVkdWN0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgICB0aGlzLmVsUmVzRXllYnJvdyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtZXllYnJvdycpITtcbiAgICB0aGlzLmVsUmVzU3RhcnMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzLXN0YXJzJykhO1xuICAgIHRoaXMuZWxSZXNQcmVkaWN0ZWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzLXByZWRpY3RlZCcpITtcbiAgICB0aGlzLmVsUmVzQWN0dWFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlcy1hY3R1YWwnKSE7XG4gICAgdGhpcy5lbFJlc015dGhOb3RlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlcy1teXRoLW5vdGUnKSE7XG4gICAgdGhpcy5lbEJ0bk5leHRQdXp6bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW5leHQtcHV6emxlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG5cbiAgICB0aGlzLmVsVmljU2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmljLXNjb3JlJykhO1xuICAgIHRoaXMuZWxWaWNTdGFycyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2aWMtc3RhcnMnKSE7XG4gICAgdGhpcy5lbFZpY1N1bW1hcnkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmljLXN1bW1hcnknKSE7XG5cbiAgICB0aGlzLmJvdW5kUmVzaXplID0gKCkgPT4gdGhpcy5yZW5kZXJlci5yZXNpemUoKTtcbiAgICB0aGlzLmJvdW5kS2V5RG93biA9IChlOiBLZXlib2FyZEV2ZW50KSA9PiB0aGlzLmhhbmRsZUtleURvd24oZSk7XG5cbiAgICB0aGlzLmJpbmRFdmVudHMoKTtcbiAgICB0aGlzLmV4cG9zZVdpbmRvd0hhbmRsZSgpO1xuICAgIHZvaWQgdGhpcy5ib290c3RyYXAoKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgYm9vdHN0cmFwKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuc291bmQuaW5pdCgpO1xuICAgIGNvbnN0IHNhdmVkID0gYXdhaXQgbG9hZFN0YXRlPFNhdmVkUHJvZ3Jlc3M+KFNUT1JBR0VfS0VZLCB7XG4gICAgICBiZXN0U2NvcmU6IDAsXG4gICAgICBwdXp6bGVzU29sdmVkOiAwLFxuICAgICAgbXV0ZWQ6IGZhbHNlLFxuICAgIH0pO1xuICAgIHRoaXMuYmVzdFNjb3JlID0gc2F2ZWQuYmVzdFNjb3JlID8/IDA7XG4gICAgdGhpcy51cGRhdGVNdXRlTGFiZWwoKTtcbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgICB0aGlzLnN0YXJ0TG9vcCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRXZlbnRzKCk6IHZvaWQge1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCB0aGlzLmJvdW5kUmVzaXplKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMuYm91bmRLZXlEb3duKTtcblxuICAgIC8vIFRpdGxlIGJ1dHRvbnNcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0LXB1enpsZXMnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLnN0YXJ0UHV6emxlUnVuKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0LWV4cGxvcmVyJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5zd2l0Y2hNb2RlKCdleHBsb3JlcicpO1xuICAgICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgICB0aGlzLmVsVGl0bGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5zeW5jSHVkKCk7XG4gICAgfSk7XG5cbiAgICAvLyBNb2RlIHRvZ2dsZSBwaWxsc1xuICAgIHRoaXMuZWxCdG5Nb2RlUHV6emxlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWlDbGljaygpO1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgIHRoaXMuc3RhcnRQdXp6bGVSdW4oKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuc3dpdGNoTW9kZSgncHV6emxlJyk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmVsQnRuTW9kZUV4cGxvcmVyLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWlDbGljaygpO1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgICB0aGlzLmVsVGl0bGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgfVxuICAgICAgdGhpcy5zd2l0Y2hNb2RlKCdleHBsb3JlcicpO1xuICAgIH0pO1xuXG4gICAgLy8gTXV0ZVxuICAgIHRoaXMuZWxCdG5NdXRlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnVwZGF0ZU11dGVMYWJlbCgpO1xuICAgICAgdGhpcy5wZXJzaXN0UHJvZ3Jlc3MoKTtcbiAgICB9KTtcblxuICAgIC8vIFByZWRpY3Rpb24gc2xpZGVyICYgbnVkZ2UgYnV0dG9uc1xuICAgIHRoaXMuZWxTbGlkZXJQcmVkaWN0LmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zZXRQcmVkaWN0aW9uKE51bWJlcih0aGlzLmVsU2xpZGVyUHJlZGljdC52YWx1ZSkpO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wcmVkLW1pbnVzJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5zZXRQcmVkaWN0aW9uKHRoaXMucHJlZGljdGVkVGFrZUhvbWUgLSA1MDApO1xuICAgIH0pO1xuXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1wcmVkLXBsdXMnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLnNldFByZWRpY3Rpb24odGhpcy5wcmVkaWN0ZWRUYWtlSG9tZSArIDUwMCk7XG4gICAgfSk7XG5cbiAgICAvLyBEZWR1Y3Rpb24gSGVscGVyIHRvZ2dsZVxuICAgIHRoaXMuZWxCdG5IZWxwZXIuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAoIXRoaXMuZGVkdWN0aW9uSGVscGVyVW5sb2NrZWQgfHwgdGhpcy5waGFzZSAhPT0gJ3ByZWRpY3RpbmcnKSByZXR1cm47XG4gICAgICB0aGlzLnNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmRlZHVjdGlvbkhlbHBlckFjdGl2ZSA9ICF0aGlzLmRlZHVjdGlvbkhlbHBlckFjdGl2ZTtcbiAgICAgIGlmICh0aGlzLmRlZHVjdGlvbkhlbHBlckFjdGl2ZSkge1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlIZWxwZXJBY3RpdmF0ZSgpO1xuICAgICAgICB0aGlzLnJlbmRlcmVyLnRyaWdnZXJDYXNjYWRlUmlwcGxlKCcjMzRkMzk5Jyk7XG4gICAgICAgIHRoaXMucmVuZGVyZXIuc3Bhd25DYWxsb3V0KCcrJDQsMDAwIFBSRS1UQVggU0hJRUxEIScsIDAuMjIsIDAuMjUsICcjNWVlYWQ0Jyk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB9XG4gICAgICB0aGlzLnN5bmNIdWQoKTtcbiAgICB9KTtcblxuICAgIC8vIFBvdXIgJiBUZXN0IENUQVxuICAgIHRoaXMuZWxCdG5Qb3VyLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy50cmlnZ2VyUG91cigpO1xuICAgIH0pO1xuXG4gICAgLy8gRXhwbG9yZXIgc2xpZGVyICYgcHJlc2V0c1xuICAgIHRoaXMuZWxTbGlkZXJFeHBsb3Jlci5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuc2V0RXhwbG9yZXJHcm9zcyhOdW1iZXIodGhpcy5lbFNsaWRlckV4cGxvcmVyLnZhbHVlKSk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWV4cC1taW51cycpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuc291bmQucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMuc2V0RXhwbG9yZXJHcm9zcyh0aGlzLmV4cGxvcmVyR3Jvc3MgLSAyMDAwKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZXhwLXBsdXMnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLnNldEV4cGxvcmVyR3Jvc3ModGhpcy5leHBsb3Jlckdyb3NzICsgMjAwMCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLnByZXNldC1idG4nKS5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICAgIGNvbnN0IHZhbCA9IE51bWJlcihidG4uZGF0YXNldC5ncm9zcyA/PyA2NTAwMCk7XG4gICAgICAgIHRoaXMuc2V0RXhwbG9yZXJHcm9zcyh2YWwpO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVsQnRuRXhwRGVkdWN0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgaWYgKHRoaXMuZXhwbG9yZXJCb251c0RlZHVjdGlvbiA9PT0gMCkge1xuICAgICAgICB0aGlzLmV4cGxvcmVyQm9udXNEZWR1Y3Rpb24gPSA1MDAwO1xuICAgICAgICB0aGlzLnNvdW5kLnBsYXlIZWxwZXJBY3RpdmF0ZSgpO1xuICAgICAgICB0aGlzLnJlbmRlcmVyLnRyaWdnZXJDYXNjYWRlUmlwcGxlKCcjMzRkMzk5Jyk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMuZXhwbG9yZXJCb251c0RlZHVjdGlvbiA9PT0gNTAwMCkge1xuICAgICAgICB0aGlzLmV4cGxvcmVyQm9udXNEZWR1Y3Rpb24gPSAxMDAwMDtcbiAgICAgICAgdGhpcy5zb3VuZC5wbGF5SGVscGVyQWN0aXZhdGUoKTtcbiAgICAgICAgdGhpcy5yZW5kZXJlci50cmlnZ2VyQ2FzY2FkZVJpcHBsZSgnIzM0ZDM5OScpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5leHBsb3JlckJvbnVzRGVkdWN0aW9uID0gMDtcbiAgICAgICAgdGhpcy5zb3VuZC5wbGF5VWlDbGljaygpO1xuICAgICAgfVxuICAgICAgdGhpcy5zeW5jSHVkKCk7XG4gICAgfSk7XG5cbiAgICAvLyBSZXN1bHQgbW9kYWwgYnV0dG9uc1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmV0cnktcHV6emxlJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5lbFJlc3VsdE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLmxvYWRQdXp6bGUodGhpcy5wdXp6bGVJbmRleCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVsQnRuTmV4dFB1enpsZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMuZWxSZXN1bHRPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgaWYgKHRoaXMucHV6emxlSW5kZXggKyAxIDwgUkFJU0VfUFVaWkxFUy5sZW5ndGgpIHtcbiAgICAgICAgdGhpcy5sb2FkUHV6emxlKHRoaXMucHV6emxlSW5kZXggKyAxKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuc2hvd1ZpY3RvcnkoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vIFZpY3RvcnkgbW9kYWwgYnV0dG9uc1xuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcGxheS1hZ2FpbicpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMuZWxWaWN0b3J5T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuc3RhcnRQdXp6bGVSdW4oKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZ28tZXhwbG9yZXInKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLmVsVmljdG9yeU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIHRoaXMuc3dpdGNoTW9kZSgnZXhwbG9yZXInKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlS2V5RG93bihlOiBLZXlib2FyZEV2ZW50KTogdm9pZCB7XG4gICAgaWYgKGUua2V5ID09PSAnbScgfHwgZS5rZXkgPT09ICdNJykge1xuICAgICAgdGhpcy5zb3VuZC50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLnVwZGF0ZU11dGVMYWJlbCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJyAmJiAoZS5rZXkgPT09ICdFbnRlcicgfHwgZS5rZXkgPT09ICcgJykpIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuc3RhcnRQdXp6bGVSdW4oKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuXG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ3B1enpsZScpIHtcbiAgICAgIGlmICh0aGlzLnBoYXNlID09PSAncHJlZGljdGluZycpIHtcbiAgICAgICAgaWYgKGUua2V5ID09PSAnQXJyb3dMZWZ0JyB8fCBlLmtleSA9PT0gJ2EnIHx8IGUua2V5ID09PSAnQScpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5zZXRQcmVkaWN0aW9uKHRoaXMucHJlZGljdGVkVGFrZUhvbWUgLSA1MDApO1xuICAgICAgICB9IGVsc2UgaWYgKGUua2V5ID09PSAnQXJyb3dSaWdodCcgfHwgZS5rZXkgPT09ICdkJyB8fCBlLmtleSA9PT0gJ0QnKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHRoaXMuc2V0UHJlZGljdGlvbih0aGlzLnByZWRpY3RlZFRha2VIb21lICsgNTAwKTtcbiAgICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHRoaXMudHJpZ2dlclBvdXIoKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAncmVzdWx0JyAmJiAoZS5rZXkgPT09ICdFbnRlcicgfHwgZS5rZXkgPT09ICcgJykpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLmVsQnRuTmV4dFB1enpsZS5jbGljaygpO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICBpZiAoZS5rZXkgPT09ICdBcnJvd0xlZnQnIHx8IGUua2V5ID09PSAnYScgfHwgZS5rZXkgPT09ICdBJykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuc2V0RXhwbG9yZXJHcm9zcyh0aGlzLmV4cGxvcmVyR3Jvc3MgLSAyMDAwKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdBcnJvd1JpZ2h0JyB8fCBlLmtleSA9PT0gJ2QnIHx8IGUua2V5ID09PSAnRCcpIHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLnNldEV4cGxvcmVyR3Jvc3ModGhpcy5leHBsb3Jlckdyb3NzICsgMjAwMCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBwb2xsR2FtZXBhZChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZ2FtZXBhZENvb2xkb3duID4gMCkge1xuICAgICAgdGhpcy5nYW1lcGFkQ29vbGRvd24gLT0gZHQ7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHBhZHMgPSBuYXZpZ2F0b3IuZ2V0R2FtZXBhZHMgPyBuYXZpZ2F0b3IuZ2V0R2FtZXBhZHMoKSA6IFtdO1xuICAgIGNvbnN0IHBhZCA9IHBhZHNbMF07XG4gICAgaWYgKCFwYWQpIHJldHVybjtcblxuICAgIGNvbnN0IGF4aXNYID0gcGFkLmF4ZXNbMF0gPz8gMDtcbiAgICBjb25zdCBkcGFkTGVmdCA9IHBhZC5idXR0b25zWzE0XT8ucHJlc3NlZDtcbiAgICBjb25zdCBkcGFkUmlnaHQgPSBwYWQuYnV0dG9uc1sxNV0/LnByZXNzZWQ7XG4gICAgY29uc3QgYnRuQSA9IHBhZC5idXR0b25zWzBdPy5wcmVzc2VkO1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIGJ0bkEpIHtcbiAgICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICAgIHRoaXMuc3RhcnRQdXp6bGVSdW4oKTtcbiAgICAgIHRoaXMuZ2FtZXBhZENvb2xkb3duID0gMC4zNTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuXG4gICAgaWYgKGF4aXNYIDwgLTAuNDUgfHwgZHBhZExlZnQpIHtcbiAgICAgIGlmICh0aGlzLm1vZGUgPT09ICdwdXp6bGUnICYmIHRoaXMucGhhc2UgPT09ICdwcmVkaWN0aW5nJykge1xuICAgICAgICB0aGlzLnNldFByZWRpY3Rpb24odGhpcy5wcmVkaWN0ZWRUYWtlSG9tZSAtIDUwMCk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMubW9kZSA9PT0gJ2V4cGxvcmVyJykge1xuICAgICAgICB0aGlzLnNldEV4cGxvcmVyR3Jvc3ModGhpcy5leHBsb3Jlckdyb3NzIC0gMjAwMCk7XG4gICAgICB9XG4gICAgICB0aGlzLmdhbWVwYWRDb29sZG93biA9IDAuMDg7XG4gICAgfSBlbHNlIGlmIChheGlzWCA+IDAuNDUgfHwgZHBhZFJpZ2h0KSB7XG4gICAgICBpZiAodGhpcy5tb2RlID09PSAncHV6emxlJyAmJiB0aGlzLnBoYXNlID09PSAncHJlZGljdGluZycpIHtcbiAgICAgICAgdGhpcy5zZXRQcmVkaWN0aW9uKHRoaXMucHJlZGljdGVkVGFrZUhvbWUgKyA1MDApO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLm1vZGUgPT09ICdleHBsb3JlcicpIHtcbiAgICAgICAgdGhpcy5zZXRFeHBsb3Jlckdyb3NzKHRoaXMuZXhwbG9yZXJHcm9zcyArIDIwMDApO1xuICAgICAgfVxuICAgICAgdGhpcy5nYW1lcGFkQ29vbGRvd24gPSAwLjA4O1xuICAgIH0gZWxzZSBpZiAoYnRuQSkge1xuICAgICAgaWYgKHRoaXMubW9kZSA9PT0gJ3B1enpsZScgJiYgdGhpcy5waGFzZSA9PT0gJ3ByZWRpY3RpbmcnKSB7XG4gICAgICAgIHRoaXMudHJpZ2dlclBvdXIoKTtcbiAgICAgIH0gZWxzZSBpZiAodGhpcy5tb2RlID09PSAncHV6emxlJyAmJiB0aGlzLnBoYXNlID09PSAncmVzdWx0Jykge1xuICAgICAgICB0aGlzLmVsQnRuTmV4dFB1enpsZS5jbGljaygpO1xuICAgICAgfVxuICAgICAgdGhpcy5nYW1lcGFkQ29vbGRvd24gPSAwLjM1O1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzdGFydFB1enpsZVJ1bigpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLm1vZGUgPSAncHV6emxlJztcbiAgICB0aGlzLnNjb3JlID0gMDtcbiAgICB0aGlzLnRvdGFsU3RhcnMgPSAwO1xuICAgIHRoaXMuZGVkdWN0aW9uSGVscGVyVW5sb2NrZWQgPSBmYWxzZTtcbiAgICB0aGlzLmRlZHVjdGlvbkhlbHBlckFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMuZWxUaXRsZU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5lbFJlc3VsdE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5lbFZpY3RvcnlPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMubG9hZFB1enpsZSgwKTtcbiAgfVxuXG4gIHByaXZhdGUgc3dpdGNoTW9kZShuZXdNb2RlOiBHYW1lTW9kZSk6IHZvaWQge1xuICAgIHRoaXMubW9kZSA9IG5ld01vZGU7XG4gICAgdGhpcy5lbFJlc3VsdE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5lbFZpY3RvcnlPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIGlmIChuZXdNb2RlID09PSAncHV6emxlJykge1xuICAgICAgdGhpcy5sb2FkUHV6emxlKHRoaXMucHV6emxlSW5kZXgpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnRhcmdldEdyb3NzID0gdGhpcy5leHBsb3Jlckdyb3NzO1xuICAgICAgdGhpcy5kaXNwbGF5ZWRHcm9zcyA9IHRoaXMuZXhwbG9yZXJHcm9zcztcbiAgICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgbG9hZFB1enpsZShpbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5wdXp6bGVJbmRleCA9IE1hdGgubWF4KDAsIE1hdGgubWluKFJBSVNFX1BVWlpMRVMubGVuZ3RoIC0gMSwgaW5kZXgpKTtcbiAgICBjb25zdCBwdXp6bGUgPSBSQUlTRV9QVVpaTEVTW3RoaXMucHV6emxlSW5kZXhdO1xuICAgIHRoaXMucGhhc2UgPSAncHJlZGljdGluZyc7XG4gICAgdGhpcy5kZWR1Y3Rpb25IZWxwZXJBY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLnN1cnByaXNlQm9udXNEcm9wcGVkID0gZmFsc2U7XG4gICAgdGhpcy5zdXJwcmlzZUJvbnVzRWxhcHNlZCA9IDA7XG4gICAgdGhpcy5zdXJwcmlzZUJvbnVzQ291bnRkb3duID0gcHV6emxlLnN1cnByaXNlQm9udXM/LmFkanVzdFdpbmRvd1NlYyA/PyAwO1xuICAgIHRoaXMuYm9udXNEcm9wRmxhc2ggPSAwO1xuICAgIHRoaXMuYm9udXNEcm9wTGFiZWwgPSAnJztcblxuICAgIC8vIFNob3cgYmFzZWxpbmUgb2xkIHNhbGFyeSBpbiB0aGUgaHlkcmF1bGljIHRhbmtzIHdoaWxlIHByZWRpY3RpbmchXG4gICAgdGhpcy50YXJnZXRHcm9zcyA9IHB1enpsZS5vbGRHcm9zcztcbiAgICB0aGlzLmRpc3BsYXllZEdyb3NzID0gcHV6emxlLm9sZEdyb3NzO1xuICAgIGNvbnN0IG9sZEJyZWFrZG93biA9IGNhbGN1bGF0ZVRheEJyZWFrZG93bihwdXp6bGUub2xkR3Jvc3MsIDApO1xuICAgIHRoaXMubGFzdEFjdGl2ZVRpZXJJbmRleCA9IG9sZEJyZWFrZG93bi5hY3RpdmVUaWVySW5kZXg7XG4gICAgdGhpcy5yZW5kZXJlci5zbmFwRmlsbHMob2xkQnJlYWtkb3duKTtcblxuICAgIC8vIENvbmZpZ3VyZSBwcmVkaWN0aW9uIHNsaWRlciByYW5nZSBhcm91bmQgb2xkICYgbmV3IHRha2UtaG9tZVxuICAgIGNvbnN0IG1heEdyb3NzUG9zc2libGUgPSBwdXp6bGUubmV3R3Jvc3MgKyAocHV6emxlLnN1cnByaXNlQm9udXM/LmFtb3VudCA/PyAwKTtcbiAgICBjb25zdCBtaW5TbGlkZXIgPSBNYXRoLm1heCgxMDAwMCwgTWF0aC5mbG9vcigob2xkQnJlYWtkb3duLnRha2VIb21lUGF5IC0gNjAwMCkgLyA1MDApICogNTAwKTtcbiAgICBjb25zdCBtYXhTbGlkZXIgPSBNYXRoLmNlaWwoKG1heEdyb3NzUG9zc2libGUgKiAwLjk2KSAvIDUwMCkgKiA1MDA7XG4gICAgdGhpcy5lbFNsaWRlclByZWRpY3QubWluID0gU3RyaW5nKG1pblNsaWRlcik7XG4gICAgdGhpcy5lbFNsaWRlclByZWRpY3QubWF4ID0gU3RyaW5nKG1heFNsaWRlcik7XG5cbiAgICAvLyBTdGFydCBwcmVkaWN0aW9uIGF0IG9sZCB0YWtlLWhvbWUgc28gcGxheWVyIHNsaWRlcyBpdCBVUFdBUkRcbiAgICBjb25zdCBzdGFydFByZWQgPSBNYXRoLnJvdW5kKG9sZEJyZWFrZG93bi50YWtlSG9tZVBheSAvIDI1MCkgKiAyNTA7XG4gICAgdGhpcy5wcmVkaWN0ZWRUYWtlSG9tZSA9IHN0YXJ0UHJlZDtcbiAgICB0aGlzLmVsU2xpZGVyUHJlZGljdC52YWx1ZSA9IFN0cmluZyhzdGFydFByZWQpO1xuXG4gICAgdGhpcy5zeW5jSHVkKCk7XG4gIH1cblxuICBwcml2YXRlIGdldEN1cnJlbnRQdXp6bGVFZmZlY3RpdmVHcm9zcygpOiBudW1iZXIge1xuICAgIGNvbnN0IHB1enpsZSA9IFJBSVNFX1BVWlpMRVNbdGhpcy5wdXp6bGVJbmRleF07XG4gICAgcmV0dXJuIHB1enpsZS5uZXdHcm9zcyArICh0aGlzLnN1cnByaXNlQm9udXNEcm9wcGVkICYmIHB1enpsZS5zdXJwcmlzZUJvbnVzID8gcHV6emxlLnN1cnByaXNlQm9udXMuYW1vdW50IDogMCk7XG4gIH1cblxuICBwcml2YXRlIGdldEN1cnJlbnRCb251c0RlZHVjdGlvbigpOiBudW1iZXIge1xuICAgIGlmICh0aGlzLm1vZGUgPT09ICdleHBsb3JlcicpIHJldHVybiB0aGlzLmV4cGxvcmVyQm9udXNEZWR1Y3Rpb247XG4gICAgcmV0dXJuIHRoaXMuZGVkdWN0aW9uSGVscGVyQWN0aXZlID8gSEVMUEVSX0RFRFVDVElPTl9CT09TVCA6IDA7XG4gIH1cblxuICBwdWJsaWMgc2V0UHJlZGljdGlvbihhbW91bnQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IG1pbiA9IE51bWJlcih0aGlzLmVsU2xpZGVyUHJlZGljdC5taW4pO1xuICAgIGNvbnN0IG1heCA9IE51bWJlcih0aGlzLmVsU2xpZGVyUHJlZGljdC5tYXgpO1xuICAgIHRoaXMucHJlZGljdGVkVGFrZUhvbWUgPSBNYXRoLm1heChtaW4sIE1hdGgubWluKG1heCwgTWF0aC5yb3VuZChhbW91bnQgLyAyNTApICogMjUwKSk7XG4gICAgdGhpcy5lbFNsaWRlclByZWRpY3QudmFsdWUgPSBTdHJpbmcodGhpcy5wcmVkaWN0ZWRUYWtlSG9tZSk7XG4gICAgdGhpcy5lbFByZWRpY3RWYWx1ZS50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KHRoaXMucHJlZGljdGVkVGFrZUhvbWUpO1xuICB9XG5cbiAgcHVibGljIHNldEV4cGxvcmVyR3Jvc3MoYW1vdW50OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oTUFYX0dST1NTX0lOQ09NRSwgTWF0aC5yb3VuZChhbW91bnQgLyA1MDApICogNTAwKSk7XG4gICAgdGhpcy5leHBsb3Jlckdyb3NzID0gY2xhbXBlZDtcbiAgICB0aGlzLnRhcmdldEdyb3NzID0gY2xhbXBlZDtcbiAgICB0aGlzLmVsU2xpZGVyRXhwbG9yZXIudmFsdWUgPSBTdHJpbmcoY2xhbXBlZCk7XG5cbiAgICBjb25zdCBwcmV2VGllciA9IHRoaXMubGFzdEFjdGl2ZVRpZXJJbmRleDtcbiAgICBjb25zdCBiZCA9IGNhbGN1bGF0ZVRheEJyZWFrZG93bihjbGFtcGVkLCB0aGlzLmV4cGxvcmVyQm9udXNEZWR1Y3Rpb24pO1xuICAgIGlmIChiZC5hY3RpdmVUaWVySW5kZXggPiBwcmV2VGllcikge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5QnJhY2tldENoaW1lKGJkLmFjdGl2ZVRpZXJJbmRleCk7XG4gICAgICB0aGlzLnJlbmRlcmVyLmZsYXNoVGllcihiZC5hY3RpdmVUaWVySW5kZXgpO1xuICAgICAgdGhpcy5yZW5kZXJlci5zcGF3bkNhbGxvdXQoXG4gICAgICAgIGBFbnRlcmVkICR7TWF0aC5yb3VuZChiZC5tYXJnaW5hbFJhdGUgKiAxMDApfSUgQnJhY2tldCAoT3ZlcmZsb3cgT25seSEpYCxcbiAgICAgICAgMC41LFxuICAgICAgICAwLjIsXG4gICAgICAgICcjZmJiZjI0JyxcbiAgICAgICk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc291bmQucGxheVBvdXJCdWJibGUoYmQudGllcnNbYmQuYWN0aXZlVGllckluZGV4XT8uZmlsbFJhdGlvID8/IDAuNSwgYmQuYWN0aXZlVGllckluZGV4KTtcbiAgICB9XG4gICAgdGhpcy5sYXN0QWN0aXZlVGllckluZGV4ID0gYmQuYWN0aXZlVGllckluZGV4O1xuICAgIHRoaXMuc3luY0h1ZCgpO1xuICB9XG5cbiAgcHVibGljIHRyaWdnZXJQb3VyKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLm1vZGUgIT09ICdwdXp6bGUnIHx8IHRoaXMucGhhc2UgIT09ICdwcmVkaWN0aW5nJykgcmV0dXJuO1xuICAgIHRoaXMuc291bmQucGxheVVpQ2xpY2soKTtcbiAgICB0aGlzLnBoYXNlID0gJ3BvdXJpbmcnO1xuICAgIHRoaXMudGFyZ2V0R3Jvc3MgPSB0aGlzLmdldEN1cnJlbnRQdXp6bGVFZmZlY3RpdmVHcm9zcygpO1xuICAgIHRoaXMuZWxCdG5Qb3VyLmRpc2FibGVkID0gdHJ1ZTtcbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoUG91ckFuZEV2YWx1YXRlKCk6IHZvaWQge1xuICAgIHRoaXMucGhhc2UgPSAncmVzdWx0JztcbiAgICBjb25zdCBwdXp6bGUgPSBSQUlTRV9QVVpaTEVTW3RoaXMucHV6emxlSW5kZXhdO1xuICAgIGNvbnN0IGZpbmFsR3Jvc3MgPSB0aGlzLmdldEN1cnJlbnRQdXp6bGVFZmZlY3RpdmVHcm9zcygpO1xuICAgIGNvbnN0IGFjdHVhbEJyZWFrZG93biA9IGNhbGN1bGF0ZVRheEJyZWFrZG93bihmaW5hbEdyb3NzLCB0aGlzLmdldEN1cnJlbnRCb251c0RlZHVjdGlvbigpKTtcbiAgICBjb25zdCBvbGRCcmVha2Rvd24gPSBjYWxjdWxhdGVUYXhCcmVha2Rvd24ocHV6emxlLm9sZEdyb3NzLCAwKTtcblxuICAgIGNvbnN0IG91dGNvbWUgPSBldmFsdWF0ZVByZWRpY3Rpb24oXG4gICAgICB0aGlzLnByZWRpY3RlZFRha2VIb21lLFxuICAgICAgYWN0dWFsQnJlYWtkb3duLnRha2VIb21lUGF5LFxuICAgICAgcHV6emxlLmlkLFxuICAgICAgdGhpcy5kZWR1Y3Rpb25IZWxwZXJBY3RpdmUsXG4gICAgKTtcblxuICAgIGlmIChvdXRjb21lLnNvbHZlZCkge1xuICAgICAgdGhpcy5zY29yZSArPSBvdXRjb21lLnBvaW50c0Vhcm5lZDtcbiAgICAgIHRoaXMudG90YWxTdGFycyArPSBvdXRjb21lLnN0YXJzO1xuICAgICAgdGhpcy5kZWR1Y3Rpb25IZWxwZXJVbmxvY2tlZCA9IHRydWU7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlQdXp6bGVXaW4oKTtcbiAgICAgIHRoaXMuc291bmQucGxheVJpcHBsZVdob29zaCgpO1xuICAgICAgdGhpcy5yZW5kZXJlci50cmlnZ2VyQ2FzY2FkZVJpcHBsZSgnIzJkZDRiZicpO1xuICAgICAgdGhpcy5yZW5kZXJlci5zcGF3bkNhbGxvdXQoJ0RFRFVDVElPTiBIRUxQRVIgVU5MT0NLRUQhJywgMC41LCAwLjI0LCAnIzVlZWFkNCcpO1xuICAgICAgaWYgKHRoaXMuc2NvcmUgPiB0aGlzLmJlc3RTY29yZSkge1xuICAgICAgICB0aGlzLmJlc3RTY29yZSA9IHRoaXMuc2NvcmU7XG4gICAgICB9XG4gICAgICB0aGlzLnBlcnNpc3RQcm9ncmVzcygpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXlQdXp6bGVNaXNzKCk7XG4gICAgfVxuXG4gICAgY29uc3QgcmFpc2VHYWluID0gTWF0aC5yb3VuZChhY3R1YWxCcmVha2Rvd24udGFrZUhvbWVQYXkgLSBvbGRCcmVha2Rvd24udGFrZUhvbWVQYXkpO1xuICAgIHRoaXMuZWxSZXNFeWVicm93LnRleHRDb250ZW50ID0gb3V0Y29tZS5zb2x2ZWRcbiAgICAgID8gYFBVWlpMRSAke3B1enpsZS5pZH0gU09MVkVEIFx1MDBCNyArJHtvdXRjb21lLnBvaW50c0Vhcm5lZH0gUFRTYFxuICAgICAgOiBgT0ZGIEJZICR7Zm9ybWF0Q3VycmVuY3kob3V0Y29tZS5kaWZmKX0gXHUyMDE0IFRSWSBBR0FJTiFgO1xuICAgIHRoaXMuZWxSZXNTdGFycy50ZXh0Q29udGVudCA9XG4gICAgICBvdXRjb21lLnN0YXJzID09PSAzXG4gICAgICAgID8gJ1x1MjYwNVx1MjYwNVx1MjYwNSdcbiAgICAgICAgOiBvdXRjb21lLnN0YXJzID09PSAyXG4gICAgICAgICAgPyAnXHUyNjA1XHUyNjA1XHUyNjA2J1xuICAgICAgICAgIDogb3V0Y29tZS5zdGFycyA9PT0gMVxuICAgICAgICAgICAgPyAnXHUyNjA1XHUyNjA2XHUyNjA2J1xuICAgICAgICAgICAgOiAnXHUyNjA2XHUyNjA2XHUyNjA2JztcbiAgICB0aGlzLmVsUmVzUHJlZGljdGVkLnRleHRDb250ZW50ID0gZm9ybWF0Q3VycmVuY3kob3V0Y29tZS5wcmVkaWN0ZWRUYWtlSG9tZSk7XG4gICAgdGhpcy5lbFJlc0FjdHVhbC50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KG91dGNvbWUuYWN0dWFsVGFrZUhvbWUpO1xuICAgIHRoaXMuZWxSZXNNeXRoTm90ZS50ZXh0Q29udGVudCA9XG4gICAgICBgVGFrZS1ob21lIHBheSByb3NlIGJ5ICske2Zvcm1hdEN1cnJlbmN5KHJhaXNlR2Fpbil9ISAke3B1enpsZS5teXRoTm90ZX1gICtcbiAgICAgIChvdXRjb21lLnNvbHZlZCAmJiB0aGlzLnB1enpsZUluZGV4ICsgMSA8IFJBSVNFX1BVWlpMRVMubGVuZ3RoXG4gICAgICAgID8gJyBEZWR1Y3Rpb24gSGVscGVyICgrJDRrIHNoaWVsZCkgaXMgcmVhZHkgZm9yIHRoZSBuZXh0IHB1enpsZSEnXG4gICAgICAgIDogJycpO1xuXG4gICAgdGhpcy5lbEJ0bk5leHRQdXp6bGUuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgIW91dGNvbWUuc29sdmVkKTtcbiAgICB0aGlzLmVsQnRuTmV4dFB1enpsZS50ZXh0Q29udGVudCA9XG4gICAgICB0aGlzLnB1enpsZUluZGV4ICsgMSA8IFJBSVNFX1BVWlpMRVMubGVuZ3RoID8gJ05leHQgUHV6emxlJyA6ICdWaWV3IFJlc3VsdHMnO1xuICAgIHRoaXMuZWxSZXN1bHRPdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMuc3luY0h1ZCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzaG93VmljdG9yeSgpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgdGhpcy5lbFZpY1Njb3JlLnRleHRDb250ZW50ID0gYCR7dGhpcy5zY29yZX0gUFRTYDtcbiAgICB0aGlzLmVsVmljU3RhcnMudGV4dENvbnRlbnQgPSBgJHt0aGlzLnRvdGFsU3RhcnN9IC8gJHtSQUlTRV9QVVpaTEVTLmxlbmd0aCAqIDN9YDtcbiAgICB0aGlzLmVsVmljU3VtbWFyeS50ZXh0Q29udGVudCA9IGBZb3UgYnVzdGVkIHRoZSB0YXgtYnJhY2tldCBjbGlmZiBteXRoIGFjcm9zcyBhbGwgJHtSQUlTRV9QVVpaTEVTLmxlbmd0aH0gcmFpc2UgY2FzY2FkZXMhIEJlc3QgU2NvcmU6ICR7dGhpcy5iZXN0U2NvcmV9IFBUUy5gO1xuICAgIHRoaXMuZWxWaWN0b3J5T3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgcGVyc2lzdFByb2dyZXNzKCk6IHZvaWQge1xuICAgIHZvaWQgc2F2ZVN0YXRlPFNhdmVkUHJvZ3Jlc3M+KFNUT1JBR0VfS0VZLCB7XG4gICAgICBiZXN0U2NvcmU6IHRoaXMuYmVzdFNjb3JlLFxuICAgICAgcHV6emxlc1NvbHZlZDogTWF0aC5taW4oUkFJU0VfUFVaWkxFUy5sZW5ndGgsIHRoaXMucHV6emxlSW5kZXggKyAxKSxcbiAgICAgIG11dGVkOiB0aGlzLnNvdW5kLmlzTXV0ZWQoKSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTXV0ZUxhYmVsKCk6IHZvaWQge1xuICAgIHRoaXMuZWxCdG5NdXRlLnRleHRDb250ZW50ID0gdGhpcy5zb3VuZC5pc011dGVkKCkgPyAnTVVURScgOiAnU0ZYJztcbiAgfVxuXG4gIHByaXZhdGUgc3luY0h1ZCgpOiB2b2lkIHtcbiAgICBjb25zdCBtb2RhbE9wZW4gPVxuICAgICAgIXRoaXMuZWxUaXRsZU92ZXJsYXkuY2xhc3NMaXN0LmNvbnRhaW5zKCdoaWRkZW4nKSB8fFxuICAgICAgIXRoaXMuZWxSZXN1bHRPdmVybGF5LmNsYXNzTGlzdC5jb250YWlucygnaGlkZGVuJykgfHxcbiAgICAgICF0aGlzLmVsVmljdG9yeU92ZXJsYXkuY2xhc3NMaXN0LmNvbnRhaW5zKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsSHVkTGF5ZXIuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgbW9kYWxPcGVuKTtcblxuICAgIC8vIE1vZGUgYnV0dG9ucyAmIGRvY2sgdmlzaWJpbGl0eVxuICAgIHRoaXMuZWxCdG5Nb2RlUHV6emxlLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHRoaXMubW9kZSA9PT0gJ3B1enpsZScpO1xuICAgIHRoaXMuZWxCdG5Nb2RlRXhwbG9yZXIuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgdGhpcy5tb2RlID09PSAnZXhwbG9yZXInKTtcbiAgICB0aGlzLmVsRG9ja1B1enpsZS5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCB0aGlzLm1vZGUgIT09ICdwdXp6bGUnKTtcbiAgICB0aGlzLmVsRG9ja0V4cGxvcmVyLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHRoaXMubW9kZSAhPT0gJ2V4cGxvcmVyJyk7XG5cbiAgICAvLyBQcm9ncmVzcyBwaWxsXG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ3B1enpsZScpIHtcbiAgICAgIHRoaXMuZWxMYmxQdXp6bGVDb3VudC50ZXh0Q29udGVudCA9IGBQVVpaTEUgJHt0aGlzLnB1enpsZUluZGV4ICsgMX0vJHtSQUlTRV9QVVpaTEVTLmxlbmd0aH1gO1xuICAgICAgdGhpcy5lbExibFNjb3JlLnRleHRDb250ZW50ID0gYCR7dGhpcy5zY29yZX0gUFRTYDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5lbExibFB1enpsZUNvdW50LnRleHRDb250ZW50ID0gJ0ZSRUUgRVhQTE9SRVInO1xuICAgICAgdGhpcy5lbExibFNjb3JlLnRleHRDb250ZW50ID0gYEJFU1QgJHt0aGlzLmJlc3RTY29yZX1gO1xuICAgIH1cblxuICAgIC8vIExpdmUgdGVsZW1ldHJ5IGZyb20gY3VycmVudGx5IGRpc3BsYXllZCBoeWRyYXVsaWMgbGV2ZWxcbiAgICBjb25zdCBiZCA9IGNhbGN1bGF0ZVRheEJyZWFrZG93bih0aGlzLmRpc3BsYXllZEdyb3NzLCB0aGlzLmdldEN1cnJlbnRCb251c0RlZHVjdGlvbigpKTtcbiAgICB0aGlzLmVsVmFsR3Jvc3MudGV4dENvbnRlbnQgPSBmb3JtYXRDdXJyZW5jeShiZC5ncm9zc0luY29tZSk7XG4gICAgdGhpcy5lbFZhbERlZHVjdGlvbi50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KGJkLnRvdGFsRGVkdWN0aW9uKTtcbiAgICB0aGlzLmVsVmFsVGF4YWJsZS50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KGJkLnRheGFibGVJbmNvbWUpO1xuICAgIHRoaXMuZWxWYWxUYXgudGV4dENvbnRlbnQgPSBmb3JtYXRDdXJyZW5jeShiZC50b3RhbFRheCk7XG4gICAgdGhpcy5lbFZhbFRha2VIb21lLnRleHRDb250ZW50ID0gZm9ybWF0Q3VycmVuY3koYmQudGFrZUhvbWVQYXkpO1xuICAgIHRoaXMuZWxWYWxNYXJnaW5hbC50ZXh0Q29udGVudCA9IGAke01hdGgucm91bmQoYmQubWFyZ2luYWxSYXRlICogMTAwKX0lYDtcbiAgICB0aGlzLmVsVmFsRWZmZWN0aXZlLnRleHRDb250ZW50ID0gZm9ybWF0UGVyY2VudChiZC5lZmZlY3RpdmVSYXRlLCAxKTtcblxuICAgIGlmICh0aGlzLm1vZGUgPT09ICdwdXp6bGUnKSB7XG4gICAgICBjb25zdCBwdXp6bGUgPSBSQUlTRV9QVVpaTEVTW3RoaXMucHV6emxlSW5kZXhdO1xuICAgICAgY29uc3Qgb2xkQmQgPSBjYWxjdWxhdGVUYXhCcmVha2Rvd24ocHV6emxlLm9sZEdyb3NzLCAwKTtcbiAgICAgIGNvbnN0IGVmZkdyb3NzID0gdGhpcy5nZXRDdXJyZW50UHV6emxlRWZmZWN0aXZlR3Jvc3MoKTtcblxuICAgICAgdGhpcy5lbFB1enpsZVRhZy50ZXh0Q29udGVudCA9IGBQVVpaTEUgJHtwdXp6bGUuaWR9IFx1MDBCNyAke3B1enpsZS5jaGFyYWN0ZXJ9YDtcbiAgICAgIHRoaXMuZWxQdXp6bGVDb3B5LnRleHRDb250ZW50ID0gdGhpcy5zdXJwcmlzZUJvbnVzRHJvcHBlZCAmJiBwdXp6bGUuc3VycHJpc2VCb251c1xuICAgICAgICA/IGAke3B1enpsZS5vbGRHcm9zcyAvIDEwMDB9ayBcdTIxOTIgJHtmb3JtYXRDb21wYWN0Q3VycmVuY3koZWZmR3Jvc3MpfSAod2l0aCAke3B1enpsZS5zdXJwcmlzZUJvbnVzLnRpdGxlfSkhIEFkanVzdCAmIHBvdXIhYFxuICAgICAgICA6IHB1enpsZS5wcm9tcHQ7XG5cbiAgICAgIHRoaXMuZWxQcmVkaWN0Q2FwdGlvbi50ZXh0Q29udGVudCA9IGBQcmVkaWN0IE5ldyBUYWtlLUhvbWUgKE9sZDogJHtmb3JtYXRDdXJyZW5jeShvbGRCZC50YWtlSG9tZVBheSl9IFx1MDBCNyBUYXJnZXQgR3Jvc3M6ICR7Zm9ybWF0Q3VycmVuY3koZWZmR3Jvc3MpfSlgO1xuICAgICAgdGhpcy5lbFByZWRpY3RWYWx1ZS50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KHRoaXMucHJlZGljdGVkVGFrZUhvbWUpO1xuICAgICAgdGhpcy5lbEJ0blBvdXIuZGlzYWJsZWQgPSB0aGlzLnBoYXNlICE9PSAncHJlZGljdGluZyc7XG4gICAgICB0aGlzLmVsQnRuUG91ci50ZXh0Q29udGVudCA9IHRoaXMucGhhc2UgPT09ICdwb3VyaW5nJyA/ICdQb3VyaW5nLi4uJyA6ICdQb3VyICYgVGVzdCc7XG5cbiAgICAgIC8vIEJvbnVzIGFsZXJ0IHBpbGxcbiAgICAgIGlmICh0aGlzLnN1cnByaXNlQm9udXNEcm9wcGVkICYmIHB1enpsZS5zdXJwcmlzZUJvbnVzICYmIHRoaXMucGhhc2UgPT09ICdwcmVkaWN0aW5nJykge1xuICAgICAgICB0aGlzLmVsQm9udXNBbGVydC5jbGFzc0xpc3QuYWRkKCd2aXNpYmxlJyk7XG4gICAgICAgIHRoaXMuZWxCb251c0FsZXJ0VGV4dC50ZXh0Q29udGVudCA9IGBTVVJQUklTRSAke3B1enpsZS5zdXJwcmlzZUJvbnVzLnRpdGxlfWA7XG4gICAgICAgIHRoaXMuZWxCb251c1RpbWVyLnRleHRDb250ZW50ID0gYCR7TWF0aC5jZWlsKHRoaXMuc3VycHJpc2VCb251c0NvdW50ZG93bil9c2A7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLmVsQm9udXNBbGVydC5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgICB9XG5cbiAgICAgIC8vIERlZHVjdGlvbiBIZWxwZXIgYnV0dG9uXG4gICAgICBpZiAodGhpcy5kZWR1Y3Rpb25IZWxwZXJVbmxvY2tlZCkge1xuICAgICAgICB0aGlzLmVsQnRuSGVscGVyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgICB0aGlzLmVsQnRuSGVscGVyLmNsYXNzTGlzdC50b2dnbGUoJ2hlbHBlci1hY3RpdmUnLCB0aGlzLmRlZHVjdGlvbkhlbHBlckFjdGl2ZSk7XG4gICAgICAgIHRoaXMuZWxCdG5IZWxwZXIuY2xhc3NMaXN0LnRvZ2dsZSgnaGVscGVyLXJlYWR5JywgIXRoaXMuZGVkdWN0aW9uSGVscGVyQWN0aXZlKTtcbiAgICAgICAgdGhpcy5lbEJ0bkhlbHBlci50ZXh0Q29udGVudCA9IHRoaXMuZGVkdWN0aW9uSGVscGVyQWN0aXZlXG4gICAgICAgICAgPyAnSGVscGVyIEFjdGl2ZSAoKyQ0ayknXG4gICAgICAgICAgOiAnVXNlIERlZHVjdGlvbiBIZWxwZXIgKCskNGspJztcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuZWxCdG5IZWxwZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZWxFeHBsb3Jlckdyb3NzVmFsdWUudGV4dENvbnRlbnQgPSBmb3JtYXRDdXJyZW5jeSh0aGlzLmV4cGxvcmVyR3Jvc3MpO1xuICAgICAgdGhpcy5lbFNsaWRlckV4cGxvcmVyLnZhbHVlID0gU3RyaW5nKHRoaXMuZXhwbG9yZXJHcm9zcyk7XG4gICAgICBjb25zdCBuZXh0S2VlcCA9IE1hdGgucm91bmQoMTAwMCAqICgxIC0gYmQubWFyZ2luYWxSYXRlKSk7XG4gICAgICB0aGlzLmVsRXhwbG9yZXJJbnNpZ2h0Q29weS50ZXh0Q29udGVudCA9IGBBdCAke2Zvcm1hdEN1cnJlbmN5KGJkLmdyb3NzSW5jb21lKX0gZ3Jvc3MgKCR7TWF0aC5yb3VuZChiZC5tYXJnaW5hbFJhdGUgKiAxMDApfSUgbWFyZ2luYWwpLCB5b3VyIG5leHQgKyQxLDAwMCByYWlzZSBhZGRzICske2Zvcm1hdEN1cnJlbmN5KG5leHRLZWVwKX0gdG8gVGFrZS1Ib21lIWA7XG4gICAgICB0aGlzLmVsQnRuRXhwRGVkdWN0LnRleHRDb250ZW50ID1cbiAgICAgICAgdGhpcy5leHBsb3JlckJvbnVzRGVkdWN0aW9uID4gMFxuICAgICAgICAgID8gYDQwMShrKS9IU0EgQm9vc3Q6ICske2Zvcm1hdENvbXBhY3RDdXJyZW5jeSh0aGlzLmV4cGxvcmVyQm9udXNEZWR1Y3Rpb24pfWBcbiAgICAgICAgICA6ICc0MDEoaykvSFNBIEJvb3N0OiBPRkYnO1xuICAgICAgdGhpcy5lbEJ0bkV4cERlZHVjdC5jbGFzc0xpc3QudG9nZ2xlKCdoZWxwZXItYWN0aXZlJywgdGhpcy5leHBsb3JlckJvbnVzRGVkdWN0aW9uID4gMCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBnZXRTdGFnZUJvdW5kcygpOiBTdGFnZUJvdW5kcyB7XG4gICAgaWYgKHRoaXMuZWxIdWRMYXllci5jbGFzc0xpc3QuY29udGFpbnMoJ2hpZGRlbicpKSB7XG4gICAgICByZXR1cm4ge1xuICAgICAgICB0b3A6IDI4LFxuICAgICAgICBib3R0b206IHdpbmRvdy5pbm5lckhlaWdodCAtIDI0LFxuICAgICAgICBsZWZ0OiAyMCxcbiAgICAgICAgcmlnaHQ6IHdpbmRvdy5pbm5lcldpZHRoIC0gMjAsXG4gICAgICB9O1xuICAgIH1cbiAgICBjb25zdCB0b3BSZWN0ID0gdGhpcy5lbFRvcEh1ZC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBjb25zdCBib3R0b21SZWN0ID0gdGhpcy5lbEJvdHRvbURvY2suZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHRvcDogdG9wUmVjdC5ib3R0b20gKyAxMixcbiAgICAgIGJvdHRvbTogYm90dG9tUmVjdC50b3AgLSAxMCxcbiAgICAgIGxlZnQ6IDE0LFxuICAgICAgcmlnaHQ6IHdpbmRvdy5pbm5lcldpZHRoIC0gMTQsXG4gICAgfTtcbiAgfVxuXG4gIHB1YmxpYyBzdGVwKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjbGFtcGVkRHQgPSBNYXRoLm1pbihkdCwgMC4xKTtcbiAgICB0aGlzLnBvbGxHYW1lcGFkKGNsYW1wZWREdCk7XG5cbiAgICBpZiAodGhpcy5ib251c0Ryb3BGbGFzaCA+IDApIHtcbiAgICAgIHRoaXMuYm9udXNEcm9wRmxhc2ggPSBNYXRoLm1heCgwLCB0aGlzLmJvbnVzRHJvcEZsYXNoIC0gY2xhbXBlZER0ICogMC43KTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIC8vIEdlbnRseSBhbmltYXRlIGxpdmUgaHlkcmF1bGljIGNhc2NhZGUgYmVoaW5kIHRpdGxlIHNjcmVlblxuICAgICAgdGhpcy50aXRsZURlbW9UaW1lICs9IGNsYW1wZWREdDtcbiAgICAgIGNvbnN0IGRlbW9Hcm9zcyA9IDg4MDAwICsgTWF0aC5zaW4odGhpcy50aXRsZURlbW9UaW1lICogMC41NSkgKiA2MjAwMDtcbiAgICAgIHRoaXMuZGlzcGxheWVkR3Jvc3MgPSBkZW1vR3Jvc3M7XG4gICAgICB0aGlzLnRhcmdldEdyb3NzID0gZGVtb0dyb3NzO1xuICAgIH0gZWxzZSBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgaWYgKHRoaXMubW9kZSA9PT0gJ3B1enpsZScpIHtcbiAgICAgICAgY29uc3QgcHV6emxlID0gUkFJU0VfUFVaWkxFU1t0aGlzLnB1enpsZUluZGV4XTtcblxuICAgICAgICAvLyBNaWQtcHV6emxlIFN1cnByaXNlIEJvbnVzIERyb3BcbiAgICAgICAgaWYgKHRoaXMucGhhc2UgPT09ICdwcmVkaWN0aW5nJyAmJiBwdXp6bGUuc3VycHJpc2VCb251cykge1xuICAgICAgICAgIGlmICghdGhpcy5zdXJwcmlzZUJvbnVzRHJvcHBlZCkge1xuICAgICAgICAgICAgdGhpcy5zdXJwcmlzZUJvbnVzRWxhcHNlZCArPSBjbGFtcGVkRHQ7XG4gICAgICAgICAgICBpZiAodGhpcy5zdXJwcmlzZUJvbnVzRWxhcHNlZCA+PSBwdXp6bGUuc3VycHJpc2VCb251cy50cmlnZ2VyRGVsYXlTZWMpIHtcbiAgICAgICAgICAgICAgdGhpcy5zdXJwcmlzZUJvbnVzRHJvcHBlZCA9IHRydWU7XG4gICAgICAgICAgICAgIHRoaXMuc3VycHJpc2VCb251c0NvdW50ZG93biA9IHB1enpsZS5zdXJwcmlzZUJvbnVzLmFkanVzdFdpbmRvd1NlYztcbiAgICAgICAgICAgICAgdGhpcy5ib251c0Ryb3BGbGFzaCA9IDEuMDtcbiAgICAgICAgICAgICAgdGhpcy5ib251c0Ryb3BMYWJlbCA9IHB1enpsZS5zdXJwcmlzZUJvbnVzLnRpdGxlO1xuICAgICAgICAgICAgICB0aGlzLnNvdW5kLnBsYXlCb251c0Ryb3AoKTtcbiAgICAgICAgICAgICAgdGhpcy5yZW5kZXJlci5zcGF3bkNhbGxvdXQoXG4gICAgICAgICAgICAgICAgYFNVUlBSSVNFICR7cHV6emxlLnN1cnByaXNlQm9udXMudGl0bGV9YCxcbiAgICAgICAgICAgICAgICAwLjUsXG4gICAgICAgICAgICAgICAgMC4yMixcbiAgICAgICAgICAgICAgICAnI2ZiYmYyNCcsXG4gICAgICAgICAgICAgICk7XG4gICAgICAgICAgICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICB0aGlzLnN1cnByaXNlQm9udXNDb3VudGRvd24gPSBNYXRoLm1heCgwLCB0aGlzLnN1cnByaXNlQm9udXNDb3VudGRvd24gLSBjbGFtcGVkRHQpO1xuICAgICAgICAgICAgdGhpcy5lbEJvbnVzVGltZXIudGV4dENvbnRlbnQgPSBgJHtNYXRoLmNlaWwodGhpcy5zdXJwcmlzZUJvbnVzQ291bnRkb3duKX1zYDtcbiAgICAgICAgICAgIGlmICh0aGlzLnN1cnByaXNlQm9udXNDb3VudGRvd24gPD0gMCkge1xuICAgICAgICAgICAgICB0aGlzLnRyaWdnZXJQb3VyKCk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgLy8gQW5pbWF0ZWQgUG91cmluZyBQaGFzZVxuICAgICAgICBpZiAodGhpcy5waGFzZSA9PT0gJ3BvdXJpbmcnKSB7XG4gICAgICAgICAgY29uc3Qgc3BlZWQgPSBNYXRoLm1heCgxODAwMCwgKHRoaXMudGFyZ2V0R3Jvc3MgLSBwdXp6bGUub2xkR3Jvc3MpICogMC44NSk7XG4gICAgICAgICAgY29uc3QgcHJldkdyb3NzID0gdGhpcy5kaXNwbGF5ZWRHcm9zcztcbiAgICAgICAgICB0aGlzLmRpc3BsYXllZEdyb3NzID0gTWF0aC5taW4odGhpcy50YXJnZXRHcm9zcywgdGhpcy5kaXNwbGF5ZWRHcm9zcyArIHNwZWVkICogY2xhbXBlZER0KTtcblxuICAgICAgICAgIGNvbnN0IHByZXZCZCA9IGNhbGN1bGF0ZVRheEJyZWFrZG93bihwcmV2R3Jvc3MsIHRoaXMuZ2V0Q3VycmVudEJvbnVzRGVkdWN0aW9uKCkpO1xuICAgICAgICAgIGNvbnN0IGN1ckJkID0gY2FsY3VsYXRlVGF4QnJlYWtkb3duKHRoaXMuZGlzcGxheWVkR3Jvc3MsIHRoaXMuZ2V0Q3VycmVudEJvbnVzRGVkdWN0aW9uKCkpO1xuXG4gICAgICAgICAgaWYgKGN1ckJkLmFjdGl2ZVRpZXJJbmRleCA+IHByZXZCZC5hY3RpdmVUaWVySW5kZXgpIHtcbiAgICAgICAgICAgIHRoaXMuc291bmQucGxheUJyYWNrZXRDaGltZShjdXJCZC5hY3RpdmVUaWVySW5kZXgpO1xuICAgICAgICAgICAgdGhpcy5yZW5kZXJlci5mbGFzaFRpZXIoY3VyQmQuYWN0aXZlVGllckluZGV4KTtcbiAgICAgICAgICAgIHRoaXMucmVuZGVyZXIuc3Bhd25DYWxsb3V0KFxuICAgICAgICAgICAgICBgT3ZlcmZsb3cgXHUyMTkyICR7TWF0aC5yb3VuZChjdXJCZC5tYXJnaW5hbFJhdGUgKiAxMDApfSUgVGFua2AsXG4gICAgICAgICAgICAgIDAuNTIsXG4gICAgICAgICAgICAgIDAuMjQsXG4gICAgICAgICAgICAgICcjZmJiZjI0JyxcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIHRoaXMuc291bmQucGxheVBvdXJCdWJibGUoXG4gICAgICAgICAgICAgIGN1ckJkLnRpZXJzW2N1ckJkLmFjdGl2ZVRpZXJJbmRleF0/LmZpbGxSYXRpbyA/PyAwLjUsXG4gICAgICAgICAgICAgIGN1ckJkLmFjdGl2ZVRpZXJJbmRleCxcbiAgICAgICAgICAgICk7XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgdGhpcy5zeW5jSHVkKCk7XG5cbiAgICAgICAgICBpZiAodGhpcy5kaXNwbGF5ZWRHcm9zcyA+PSB0aGlzLnRhcmdldEdyb3NzIC0gMSkge1xuICAgICAgICAgICAgdGhpcy5kaXNwbGF5ZWRHcm9zcyA9IHRoaXMudGFyZ2V0R3Jvc3M7XG4gICAgICAgICAgICB0aGlzLmZpbmlzaFBvdXJBbmRFdmFsdWF0ZSgpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gRXhwbG9yZXIgc21vb3RoIGh5ZHJhdWxpYyBjYXRjaC11cFxuICAgICAgICBjb25zdCBkaWZmID0gdGhpcy50YXJnZXRHcm9zcyAtIHRoaXMuZGlzcGxheWVkR3Jvc3M7XG4gICAgICAgIGlmIChNYXRoLmFicyhkaWZmKSA+IDEwKSB7XG4gICAgICAgICAgdGhpcy5kaXNwbGF5ZWRHcm9zcyArPSBkaWZmICogTWF0aC5taW4oMSwgY2xhbXBlZER0ICogMTIpO1xuICAgICAgICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRoaXMuZGlzcGxheWVkR3Jvc3MgPSB0aGlzLnRhcmdldEdyb3NzO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgYnJlYWtkb3duOiBUYXhCcmVha2Rvd24gPSBjYWxjdWxhdGVUYXhCcmVha2Rvd24oXG4gICAgICB0aGlzLmRpc3BsYXllZEdyb3NzLFxuICAgICAgdGhpcy5nZXRDdXJyZW50Qm9udXNEZWR1Y3Rpb24oKSxcbiAgICApO1xuICAgIGNvbnN0IGJhc2VsaW5lQnJlYWtkb3duID1cbiAgICAgIHRoaXMubW9kZSA9PT0gJ3B1enpsZScgJiYgdGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJ1xuICAgICAgICA/IGNhbGN1bGF0ZVRheEJyZWFrZG93bihSQUlTRV9QVVpaTEVTW3RoaXMucHV6emxlSW5kZXhdLm9sZEdyb3NzLCAwKVxuICAgICAgICA6IG51bGw7XG5cbiAgICBjb25zdCByZW5kZXJTdGF0ZSA9IHtcbiAgICAgIGJyZWFrZG93bixcbiAgICAgIGJhc2VsaW5lQnJlYWtkb3duLFxuICAgICAgbW9kZTogdGhpcy5tb2RlLFxuICAgICAgaXNQb3VyaW5nOiB0aGlzLnBoYXNlID09PSAncG91cmluZycgfHwgdGhpcy5zY3JlZW4gPT09ICd0aXRsZScsXG4gICAgICBoZWxwZXJBY3RpdmU6IHRoaXMuZGVkdWN0aW9uSGVscGVyQWN0aXZlIHx8IHRoaXMuZXhwbG9yZXJCb251c0RlZHVjdGlvbiA+IDAsXG4gICAgICBib251c0Ryb3BGbGFzaDogdGhpcy5ib251c0Ryb3BGbGFzaCxcbiAgICAgIGJvbnVzRHJvcExhYmVsOiB0aGlzLmJvbnVzRHJvcExhYmVsLFxuICAgIH07XG5cbiAgICB0aGlzLnJlbmRlcmVyLnN0ZXAoY2xhbXBlZER0LCByZW5kZXJTdGF0ZSk7XG4gICAgdGhpcy5yZW5kZXJlci5yZW5kZXIocmVuZGVyU3RhdGUsIHRoaXMuZ2V0U3RhZ2VCb3VuZHMoKSk7XG4gIH1cblxuICBwcml2YXRlIHN0YXJ0TG9vcCgpOiB2b2lkIHtcbiAgICB0aGlzLmxhc3RGcmFtZU1zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgY29uc3QgdGljayA9IChub3c6IG51bWJlcikgPT4ge1xuICAgICAgY29uc3QgZHQgPSBNYXRoLm1pbigwLjA1LCBNYXRoLm1heCgwLjAwMSwgKG5vdyAtIHRoaXMubGFzdEZyYW1lTXMpIC8gMTAwMCkpO1xuICAgICAgdGhpcy5sYXN0RnJhbWVNcyA9IG5vdztcbiAgICAgIGlmICghdGhpcy5wYXVzZWQpIHtcbiAgICAgICAgdGhpcy5zdGVwKGR0KTtcbiAgICAgIH1cbiAgICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGljayk7XG4gICAgfTtcbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRpY2spO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRTbmFwc2hvdCgpOiBHYW1lU3RhdGVTbmFwc2hvdCB7XG4gICAgY29uc3QgYmQgPSBjYWxjdWxhdGVUYXhCcmVha2Rvd24odGhpcy5kaXNwbGF5ZWRHcm9zcywgdGhpcy5nZXRDdXJyZW50Qm9udXNEZWR1Y3Rpb24oKSk7XG4gICAgY29uc3QgdGFyZ2V0QmQgPSBjYWxjdWxhdGVUYXhCcmVha2Rvd24oXG4gICAgICB0aGlzLm1vZGUgPT09ICdwdXp6bGUnID8gdGhpcy5nZXRDdXJyZW50UHV6emxlRWZmZWN0aXZlR3Jvc3MoKSA6IHRoaXMuZXhwbG9yZXJHcm9zcyxcbiAgICAgIHRoaXMuZ2V0Q3VycmVudEJvbnVzRGVkdWN0aW9uKCksXG4gICAgKTtcbiAgICByZXR1cm4ge1xuICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgIG1vZGU6IHRoaXMubW9kZSxcbiAgICAgIHBoYXNlOiB0aGlzLnBoYXNlLFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBsaXZlczogMyxcbiAgICAgIHB1enpsZUluZGV4OiB0aGlzLnB1enpsZUluZGV4LFxuICAgICAgdG90YWxQdXp6bGVzOiBSQUlTRV9QVVpaTEVTLmxlbmd0aCxcbiAgICAgIGdyb3NzSW5jb21lOiB0aGlzLm1vZGUgPT09ICdwdXp6bGUnID8gdGhpcy5nZXRDdXJyZW50UHV6emxlRWZmZWN0aXZlR3Jvc3MoKSA6IHRoaXMuZXhwbG9yZXJHcm9zcyxcbiAgICAgIGRpc3BsYXllZEdyb3NzOiBNYXRoLnJvdW5kKHRoaXMuZGlzcGxheWVkR3Jvc3MpLFxuICAgICAgcHJlZGljdGVkVGFrZUhvbWU6IHRoaXMucHJlZGljdGVkVGFrZUhvbWUsXG4gICAgICBhY3R1YWxUYWtlSG9tZTogTWF0aC5yb3VuZCh0YXJnZXRCZC50YWtlSG9tZVBheSksXG4gICAgICBtYXJnaW5hbFJhdGU6IGJkLm1hcmdpbmFsUmF0ZSxcbiAgICAgIGVmZmVjdGl2ZVJhdGU6IGJkLmVmZmVjdGl2ZVJhdGUsXG4gICAgICBkZWR1Y3Rpb25IZWxwZXJVbmxvY2tlZDogdGhpcy5kZWR1Y3Rpb25IZWxwZXJVbmxvY2tlZCxcbiAgICAgIGRlZHVjdGlvbkhlbHBlckFjdGl2ZTogdGhpcy5kZWR1Y3Rpb25IZWxwZXJBY3RpdmUsXG4gICAgICBzdXJwcmlzZUJvbnVzRHJvcHBlZDogdGhpcy5zdXJwcmlzZUJvbnVzRHJvcHBlZCxcbiAgICAgIHBsYXllcjoge1xuICAgICAgICB4OiBNYXRoLnJvdW5kKHRoaXMuZGlzcGxheWVkR3Jvc3MpLFxuICAgICAgICB5OiBNYXRoLnJvdW5kKGJkLnRha2VIb21lUGF5KSxcbiAgICAgICAgc3RhcnM6IHRoaXMudG90YWxTdGFycyxcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgZXhwb3NlV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHNlbGYgPSB0aGlzO1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgZ2V0IHN0YXRlKCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICAgICAgcmV0dXJuIHNlbGYuZ2V0U25hcHNob3QoKTtcbiAgICAgIH0sXG4gICAgICBzaW0oc2Vjb25kczogbnVtYmVyKTogdm9pZCB7XG4gICAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5jZWlsKHNlY29uZHMgLyAoMSAvIDYwKSkpO1xuICAgICAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgICAgc2VsZi5zdGVwKGR0KTtcbiAgICAgICAgfVxuICAgICAgfSxcbiAgICAgIHBhdXNlKCk6IHZvaWQge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCk6IHZvaWQge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIHN0YXJ0UHV6emxlcygpOiB2b2lkIHtcbiAgICAgICAgc2VsZi5zdGFydFB1enpsZVJ1bigpO1xuICAgICAgfSxcbiAgICAgIHN0YXJ0RXhwbG9yZXIoKTogdm9pZCB7XG4gICAgICAgIHNlbGYuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgICBzZWxmLmVsVGl0bGVPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgICBzZWxmLnN3aXRjaE1vZGUoJ2V4cGxvcmVyJyk7XG4gICAgICB9LFxuICAgICAgc2V0R3Jvc3MoYW1vdW50OiBudW1iZXIpOiB2b2lkIHtcbiAgICAgICAgc2VsZi5zZXRFeHBsb3Jlckdyb3NzKGFtb3VudCk7XG4gICAgICB9LFxuICAgICAgc2V0UHJlZGljdGlvbihhbW91bnQ6IG51bWJlcik6IHZvaWQge1xuICAgICAgICBzZWxmLnNldFByZWRpY3Rpb24oYW1vdW50KTtcbiAgICAgIH0sXG4gICAgICB0cmlnZ2VyUG91cigpOiB2b2lkIHtcbiAgICAgICAgc2VsZi50cmlnZ2VyUG91cigpO1xuICAgICAgfSxcbiAgICB9O1xuICB9XG5cbiAgcHVibGljIGRpc3Bvc2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucmFmSWQgIT09IG51bGwpIGNhbmNlbEFuaW1hdGlvbkZyYW1lKHRoaXMucmFmSWQpO1xuICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdyZXNpemUnLCB0aGlzLmJvdW5kUmVzaXplKTtcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIHRoaXMuYm91bmRLZXlEb3duKTtcbiAgICB0aGlzLnNvdW5kLmRpc3Bvc2UoKTtcbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBib290KCk6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZG9jdW1lbnQuZm9udHMgJiYgZG9jdW1lbnQuZm9udHMucmVhZHkpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgZG9jdW1lbnQuZm9udHMucmVhZHk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsYmFjayBzYWZlbHkgaWYgZm9udHMgQVBJIHJlamVjdHNcbiAgICB9XG4gIH1cbiAgbmV3IFRheEJyYWNrZXRDYXNjYWRlQXBwKCk7XG59XG5cbnZvaWQgYm9vdCgpO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7QUE0REEsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQsV0FBUyxnQkFBOEM7QUFDckQsV0FBUSxXQUErQztBQUFBLEVBQ3pEO0FBRUEsV0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixRQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxhQUFPLFFBQVEsT0FBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxJQUMzRDtBQUNBLFdBQU8sSUFBSSxRQUFXLENBQUMsU0FBUyxXQUFXO0FBQ3pDLFVBQUksVUFBVTtBQUNkLFlBQU0sUUFBUSxXQUFXLE1BQU07QUFDN0IsWUFBSSxRQUFTO0FBQ2Isa0JBQVU7QUFDVix5QkFBaUIsSUFBSSxPQUFPO0FBQzVCLGdCQUFRO0FBQUEsVUFDTjtBQUFBLFFBQ0Y7QUFDQSxlQUFPLElBQUksTUFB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
