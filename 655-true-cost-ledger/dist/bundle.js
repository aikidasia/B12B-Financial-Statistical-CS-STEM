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

  // src/scenarios.ts
  var SCENARIOS = {
    sedan: {
      id: "sedan",
      shortLabel: "1. Sedan",
      title: "2025 Commuter Sedan",
      category: "AUTO LOAN",
      imagePath: "assets/img/car_sedan.png",
      assetPrice: 28e3,
      liquidCash: 8500,
      monthlyBudgetCap: 560,
      recommendedBuffer: 1500,
      minDownPct: 5,
      maxDownPct: 28,
      minApr: 4.5,
      maxApr: 11.5,
      termOptions: [36, 48, 60, 72],
      trapTermMonths: 72,
      trapApr: 8.9,
      trapDownPct: 8,
      maxExtraMonthly: 200,
      extraStep: 10,
      presets: [
        { id: "trap", label: "72-mo Trap", downPct: 8, apr: 8.9, termMonths: 72, extraMonthly: 0 },
        { id: "balanced", label: "Balanced", downPct: 16, apr: 6.2, termMonths: 48, extraMonthly: 20 },
        { id: "smart", label: "Low-Cost", downPct: 22, apr: 5.2, termMonths: 48, extraMonthly: 40 }
      ],
      events: [
        {
          id: "sedan-brakes",
          title: "Brake Pads & Rotors Needed",
          description: "At 32,000 miles, a routine inspection flags worn brake pads and warped front rotors. Cover the shop bill without derailing your loan.",
          cost: 680,
          triggerProgress: 0.48
        },
        {
          id: "sedan-tires",
          title: "All-Season Tire Replacement",
          description: "A sidewall nail forces an early replacement of your commuter tires before winter rain arrives.",
          cost: 760,
          triggerProgress: 0.52
        }
      ]
    },
    suv: {
      id: "suv",
      shortLabel: "2. Family SUV",
      title: "Hybrid Family SUV",
      category: "AUTO LOAN",
      imagePath: "assets/img/car_suv.png",
      assetPrice: 38e3,
      liquidCash: 11500,
      monthlyBudgetCap: 710,
      recommendedBuffer: 2e3,
      minDownPct: 5,
      maxDownPct: 28,
      minApr: 4.9,
      maxApr: 12,
      termOptions: [36, 48, 60, 72],
      trapTermMonths: 72,
      trapApr: 9.4,
      trapDownPct: 8,
      maxExtraMonthly: 250,
      extraStep: 10,
      presets: [
        { id: "trap", label: "72-mo Trap", downPct: 8, apr: 9.4, termMonths: 72, extraMonthly: 0 },
        { id: "balanced", label: "Balanced", downPct: 18, apr: 6.4, termMonths: 60, extraMonthly: 40 },
        { id: "smart", label: "Low-Cost", downPct: 22, apr: 5.4, termMonths: 48, extraMonthly: 20 }
      ],
      events: [
        {
          id: "suv-trans",
          title: "Transmission Service & Sensor",
          description: "The hybrid drivetrain throws a transmission pressure fault mid-term. A certified repair keeps your warranty intact.",
          cost: 980,
          triggerProgress: 0.46
        },
        {
          id: "suv-ac",
          title: "AC Compressor Replacement",
          description: "A July heatwave exposes a seized cabin AC compressor. Time to tap your emergency reserve.",
          cost: 1150,
          triggerProgress: 0.54
        }
      ]
    },
    home: {
      id: "home",
      shortLabel: "3. Home",
      title: "Craftsman Starter Home",
      category: "MORTGAGE",
      imagePath: "assets/img/home_house.png",
      assetPrice: 32e4,
      liquidCash: 72e3,
      monthlyBudgetCap: 2100,
      recommendedBuffer: 8e3,
      minDownPct: 5,
      maxDownPct: 21,
      minApr: 5.2,
      maxApr: 8.5,
      termOptions: [180, 240, 360],
      trapTermMonths: 360,
      trapApr: 7.4,
      trapDownPct: 8,
      maxExtraMonthly: 600,
      extraStep: 25,
      presets: [
        { id: "trap", label: "30-yr Trap", downPct: 8, apr: 7.4, termMonths: 360, extraMonthly: 0 },
        { id: "balanced", label: "Balanced", downPct: 16, apr: 6.4, termMonths: 240, extraMonthly: 100 },
        { id: "smart", label: "Low-Cost", downPct: 19, apr: 5.8, termMonths: 180, extraMonthly: 50 }
      ],
      events: [
        {
          id: "home-roof",
          title: "Storm Roof & Flashing Repair",
          description: "A windstorm lifts ridge shingles above the dormer. Fixing the leak immediately prevents costly interior water damage.",
          cost: 3400,
          triggerProgress: 0.44
        },
        {
          id: "home-hvac",
          title: "Water Heater & HVAC Blower",
          description: "Year 6 brings a leaking tank water heater and a worn furnace blower motor in the same month.",
          cost: 2900,
          triggerProgress: 0.5
        }
      ]
    }
  };
  var SCENARIO_ORDER = ["sedan", "suv", "home"];

  // src/amortization.ts
  function calcMonthlyPayment(principal, annualAprPct, termMonths) {
    if (principal <= 0 || termMonths <= 0) return 0;
    const r = annualAprPct / 100 / 12;
    if (r <= 1e-9) return principal / termMonths;
    const factor = Math.pow(1 + r, termMonths);
    return principal * r * factor / (factor - 1);
  }
  function computeAmortization(scenario, inputs) {
    const downPayment = Math.round(scenario.assetPrice * inputs.downPct / 100);
    const loanAmount = Math.max(0, scenario.assetPrice - downPayment);
    const remainingEmergencyFund = Math.max(0, scenario.liquidCash - downPayment);
    const scheduledMonthly = calcMonthlyPayment(loanAmount, inputs.apr, inputs.termMonths);
    const extraMonthly = Math.max(0, inputs.extraMonthly);
    const r = inputs.apr / 100 / 12;
    const rows = [];
    let balance = loanAmount;
    let totalInterest = 0;
    let month = 0;
    while (balance > 0.01 && month < inputs.termMonths) {
      month += 1;
      const interest = balance * r;
      let schedPrincipal = Math.max(0, scheduledMonthly - interest);
      if (schedPrincipal > balance) {
        schedPrincipal = balance;
      }
      let remainingAfterSched = balance - schedPrincipal;
      let extraApplied = 0;
      if (remainingAfterSched > 0.01 && extraMonthly > 0) {
        extraApplied = Math.min(extraMonthly, remainingAfterSched);
        remainingAfterSched -= extraApplied;
      }
      balance = Math.max(0, remainingAfterSched);
      totalInterest += interest;
      rows.push({
        month,
        principal: schedPrincipal,
        extra: extraApplied,
        interest,
        endingBalance: balance
      });
    }
    const payoffMonths = rows.length;
    const monthsSaved = Math.max(0, inputs.termMonths - payoffMonths);
    const totalMonthlyPayment = scheduledMonthly + extraMonthly;
    const trueTotalCost = scenario.assetPrice + totalInterest;
    const trapDown = Math.round(scenario.assetPrice * scenario.trapDownPct / 100);
    const trapPrincipal = Math.max(0, scenario.assetPrice - trapDown);
    const trapMonthly = calcMonthlyPayment(trapPrincipal, scenario.trapApr, scenario.trapTermMonths);
    const trapTotalInterest = Math.max(0, trapMonthly * scenario.trapTermMonths - trapPrincipal);
    const interestSavedVsTrap = trapTotalInterest - totalInterest;
    const budgetDelta = scenario.monthlyBudgetCap - totalMonthlyPayment;
    const withinBudget = totalMonthlyPayment <= scenario.monthlyBudgetCap + 0.5;
    const isMortgage = scenario.category === "MORTGAGE";
    const groupSize = isMortgage ? 12 : inputs.termMonths > 48 ? 3 : 2;
    const buckets = [];
    let cumInt = 0;
    let cumPrin = 0;
    for (let i = 0; i < rows.length; i += groupSize) {
      const slice = rows.slice(i, i + groupSize);
      let p = 0;
      let e = 0;
      let intr = 0;
      for (const row of slice) {
        p += row.principal;
        e += row.extra;
        intr += row.interest;
      }
      cumInt += intr;
      cumPrin += p + e;
      const startM = slice[0].month;
      const endM = slice[slice.length - 1].month;
      const label = isMortgage ? `Yr ${Math.ceil(endM / 12)}` : `M${endM}`;
      buckets.push({
        index: buckets.length,
        label,
        startMonth: startM,
        endMonth: endM,
        principal: p,
        extraPrincipal: e,
        interest: intr,
        endingBalance: slice[slice.length - 1].endingBalance,
        cumulativeInterest: cumInt,
        cumulativePrincipal: cumPrin
      });
    }
    return {
      loanAmount,
      downPayment,
      remainingEmergencyFund,
      scheduledMonthly,
      totalMonthlyPayment,
      totalInterest,
      trueTotalCost,
      payoffMonths,
      originalTermMonths: inputs.termMonths,
      monthsSaved,
      trapTotalInterest,
      interestSavedVsTrap,
      withinBudget,
      budgetDelta,
      buckets
    };
  }
  function formatCurrency(amount) {
    const rounded = Math.round(amount);
    const sign = rounded < 0 ? "-" : "";
    return `${sign}$${Math.abs(rounded).toLocaleString("en-US")}`;
  }
  function formatMonths(months, isMortgage) {
    if (isMortgage) {
      const yrs = Math.floor(months / 12);
      const rem = months % 12;
      return rem === 0 ? `${yrs} yr` : `${yrs}y ${rem}m`;
    }
    return `${months} mo`;
  }
  function computeAuditGrade(result, scenario, usedCreditPenalty) {
    if (usedCreditPenalty) return "C+";
    const savingsRatio = result.trapTotalInterest > 0 ? result.interestSavedVsTrap / result.trapTotalInterest : 0;
    const healthyFund = result.remainingEmergencyFund >= scenario.recommendedBuffer;
    if (savingsRatio >= 0.42 && healthyFund) return "S";
    if (savingsRatio >= 0.28 && healthyFund) return "A+";
    if (savingsRatio >= 0.16) return "A";
    if (savingsRatio >= 0.05) return "B+";
    return "B";
  }

  // src/chartRenderer.ts
  var LedgerChartRenderer = class {
    bgCanvas;
    bgCtx;
    chartCanvas;
    chartCtx;
    tooltipEl;
    dpr = 1;
    bgW = 1;
    bgH = 1;
    chartW = 1;
    chartH = 1;
    time = 0;
    hoveredBucketIndex = -1;
    stampProgress = 0;
    // 0 = none, >0 animating to 1
    stampActive = false;
    particles = [];
    // Cached chart geometry for pointer hit-testing
    plotLeft = 56;
    plotRight = 18;
    plotTop = 26;
    plotBottom = 36;
    currentResult = null;
    currentMode = "bars";
    auditProgress = 0;
    // 0..1 during audit animation
    isAuditing = false;
    isMortgage = false;
    constructor(bgCanvas, chartCanvas, tooltipEl) {
      this.bgCanvas = bgCanvas;
      this.bgCtx = bgCanvas.getContext("2d");
      this.chartCanvas = chartCanvas;
      this.chartCtx = chartCanvas.getContext("2d");
      this.tooltipEl = tooltipEl;
      this.bindPointerEvents();
      this.resize();
    }
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.bgW = Math.max(1, window.innerWidth);
      this.bgH = Math.max(1, window.innerHeight);
      this.bgCanvas.width = Math.round(this.bgW * this.dpr);
      this.bgCanvas.height = Math.round(this.bgH * this.dpr);
      this.bgCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const rect = this.chartCanvas.parentElement?.getBoundingClientRect();
      if (rect && rect.width > 10 && rect.height > 10) {
        this.chartW = Math.round(rect.width);
        this.chartH = Math.round(rect.height);
        this.chartCanvas.width = Math.round(this.chartW * this.dpr);
        this.chartCanvas.height = Math.round(this.chartH * this.dpr);
        this.chartCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      }
    }
    setData(result, mode, isMortgage, auditProgress, isAuditing) {
      this.currentResult = result;
      this.currentMode = mode;
      this.isMortgage = isMortgage;
      this.auditProgress = auditProgress;
      this.isAuditing = isAuditing;
    }
    triggerPaidStamp() {
      this.stampActive = true;
      this.stampProgress = 1e-3;
      this.particles = [];
      const cx = this.chartW * 0.52;
      const cy = this.chartH * 0.46;
      const colors = ["#15803d", "#0f766e", "#10b981", "#d97706", "#13232c"];
      for (let i = 0; i < 36; i++) {
        const angle = Math.PI * 2 * i / 36 + (Math.random() - 0.5) * 0.25;
        const speed = 75 + Math.random() * 190;
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 60,
          y: cy + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          size: 4 + Math.random() * 5,
          color: colors[i % colors.length],
          alpha: 1,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 10,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.55
        });
      }
    }
    clearStamp() {
      this.stampActive = false;
      this.stampProgress = 0;
      this.particles = [];
    }
    update(dt) {
      this.time += dt;
      if (this.stampActive && this.stampProgress < 1) {
        this.stampProgress = Math.min(1, this.stampProgress + dt * 3.6);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.rot += p.vrot * dt;
        p.alpha = 1 - p.life / p.maxLife;
      }
      this.renderBackground();
      this.renderChart();
    }
    renderBackground() {
      const ctx = this.bgCtx;
      const w = this.bgW;
      const h = this.bgH;
      ctx.fillStyle = "#f5f1e6";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(19, 35, 44, 0.045)";
      ctx.lineWidth = 1;
      const lineGap = 32;
      ctx.beginPath();
      for (let y = lineGap; y < h; y += lineGap) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(194, 65, 12, 0.08)";
      ctx.beginPath();
      ctx.moveTo(44.5, 0);
      ctx.lineTo(44.5, h);
      ctx.stroke();
      const drawRibbon = (yBase, amp, speed, color) => {
        ctx.beginPath();
        ctx.moveTo(0, h);
        const steps = 40;
        for (let i = 0; i <= steps; i++) {
          const x = i / steps * w;
          const t = i / steps;
          const wave = Math.sin(t * 4.2 + this.time * speed) * amp + Math.cos(t * 2.5 - this.time * speed * 0.7) * (amp * 0.45);
          ctx.lineTo(x, yBase + wave);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      };
      drawRibbon(h * 0.74, 24, 0.55, "rgba(234, 88, 12, 0.055)");
      drawRibbon(h * 0.82, 20, 0.72, "rgba(15, 118, 110, 0.07)");
    }
    renderChart() {
      const ctx = this.chartCtx;
      const w = this.chartW;
      const h = this.chartH;
      const res = this.currentResult;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#faf7ef";
      ctx.fillRect(0, 0, w, h);
      if (!res || res.buckets.length === 0) return;
      this.plotLeft = w < 420 ? 48 : 58;
      this.plotRight = 16;
      this.plotTop = 24;
      this.plotBottom = 34;
      const plotW = Math.max(40, w - this.plotLeft - this.plotRight);
      const plotH = Math.max(40, h - this.plotTop - this.plotBottom);
      const buckets = res.buckets;
      let maxVal = 1;
      for (const b of buckets) {
        const sum = b.principal + b.extraPrincipal + b.interest;
        if (sum > maxVal) maxVal = sum;
      }
      maxVal *= 1.12;
      const ticks = 4;
      ctx.font = "700 11px SpaceMono, monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (let i = 0; i <= ticks; i++) {
        const ratio = i / ticks;
        const y = this.plotTop + plotH * (1 - ratio);
        const val = maxVal * ratio;
        ctx.strokeStyle = i === 0 ? "rgba(19, 35, 44, 0.25)" : "rgba(19, 35, 44, 0.09)";
        ctx.lineWidth = i === 0 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(this.plotLeft, y);
        ctx.lineTo(this.plotLeft + plotW, y);
        ctx.stroke();
        ctx.fillStyle = "#5a6b75";
        const shortVal = val >= 1e3 ? `$${(val / 1e3).toFixed(val >= 1e4 ? 0 : 1)}k` : `$${Math.round(val)}`;
        ctx.fillText(shortVal, this.plotLeft - 7, y);
      }
      if (this.currentMode === "bars") {
        this.drawStackedBars(ctx, buckets, plotW, plotH, maxVal);
      } else {
        this.drawStackedWaves(ctx, buckets, plotW, plotH, maxVal);
      }
      ctx.font = "700 10px SpaceMono, monospace";
      ctx.fillStyle = "#4d606b";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const maxLabels = Math.max(3, Math.floor(plotW / 54));
      const step = Math.max(1, Math.ceil(buckets.length / maxLabels));
      for (let i = 0; i < buckets.length; i += step) {
        const cx = this.plotLeft + (i + 0.5) / buckets.length * plotW;
        ctx.fillText(buckets[i].label, cx, this.plotTop + plotH + 9);
      }
      const lastIdx = buckets.length - 1;
      if (lastIdx > 0 && lastIdx % step !== 0 && buckets.length > 2) {
        const lastX = this.plotLeft + (lastIdx + 0.5) / buckets.length * plotW;
        const prevShownX = this.plotLeft + (lastIdx - lastIdx % step + 0.5) / buckets.length * plotW;
        if (lastX - prevShownX > 38) {
          ctx.fillText(buckets[lastIdx].label, lastX, this.plotTop + plotH + 9);
        }
      }
      if (this.isAuditing || this.auditProgress > 0) {
        const playX = this.plotLeft + Math.min(1, this.auditProgress) * plotW;
        ctx.fillStyle = "rgba(15, 118, 110, 0.08)";
        ctx.fillRect(this.plotLeft, this.plotTop, playX - this.plotLeft, plotH);
        ctx.strokeStyle = "#13232c";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(playX, this.plotTop - 6);
        ctx.lineTo(playX, this.plotTop + plotH);
        ctx.stroke();
        ctx.setLineDash([]);
        const curMonth = Math.max(1, Math.round(this.auditProgress * res.payoffMonths));
        const pillText = this.isMortgage ? `Yr ${Math.ceil(curMonth / 12)}` : `Mo ${curMonth}`;
        const pillW = 52;
        const pillX = Math.max(this.plotLeft, Math.min(this.plotLeft + plotW - pillW, playX - pillW / 2));
        ctx.fillStyle = "#13232c";
        ctx.beginPath();
        ctx.roundRect(pillX, 3, pillW, 18, 5);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "700 10px SpaceMono, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pillText, pillX + pillW / 2, 12);
      }
      if (this.hoveredBucketIndex >= 0 && this.hoveredBucketIndex < buckets.length && !this.stampActive) {
        const hx = this.plotLeft + (this.hoveredBucketIndex + 0.5) / buckets.length * plotW;
        ctx.strokeStyle = "rgba(19, 35, 44, 0.35)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(hx, this.plotTop);
        ctx.lineTo(hx, this.plotTop + plotH);
        ctx.stroke();
      }
      if (this.stampActive) {
        this.drawPaidStamp(ctx, w, h);
      }
      this.drawParticles(ctx);
    }
    drawStackedBars(ctx, buckets, plotW, plotH, maxVal) {
      const slotW = plotW / buckets.length;
      const barW = Math.max(4, Math.min(34, slotW * 0.72));
      const baseY = this.plotTop + plotH;
      for (let i = 0; i < buckets.length; i++) {
        const b = buckets[i];
        const x = this.plotLeft + i * slotW + (slotW - barW) / 2;
        const isHover = i === this.hoveredBucketIndex;
        const hPrin = b.principal / maxVal * plotH;
        const hExtra = b.extraPrincipal / maxVal * plotH;
        const hInt = b.interest / maxVal * plotH;
        ctx.fillStyle = isHover ? "#0b5c56" : "#0f766e";
        ctx.fillRect(x, baseY - hPrin, barW, hPrin);
        if (hExtra > 0.5) {
          ctx.fillStyle = isHover ? "#059669" : "#10b981";
          ctx.fillRect(x, baseY - hPrin - hExtra, barW, hExtra);
        }
        if (hInt > 0.5) {
          ctx.fillStyle = isHover ? "#c2410c" : "#ea580c";
          ctx.beginPath();
          ctx.roundRect(x, baseY - hPrin - hExtra - hInt, barW, hInt, [3, 3, 0, 0]);
          ctx.fill();
        }
      }
    }
    drawStackedWaves(ctx, buckets, plotW, plotH, maxVal) {
      const baseY = this.plotTop + plotH;
      const getX = (i) => buckets.length === 1 ? this.plotLeft + plotW / 2 : this.plotLeft + i / (buckets.length - 1) * plotW;
      const drawArea = (topFn, botFn, fill, stroke) => {
        ctx.beginPath();
        for (let i = 0; i < buckets.length; i++) {
          const x = getX(i);
          const y = baseY - topFn(buckets[i]) / maxVal * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        for (let i = buckets.length - 1; i >= 0; i--) {
          const x = getX(i);
          const y = baseY - botFn(buckets[i]) / maxVal * plotH;
          ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.beginPath();
        for (let i = 0; i < buckets.length; i++) {
          const x = getX(i);
          const y = baseY - topFn(buckets[i]) / maxVal * plotH;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.stroke();
      };
      drawArea(
        (b) => b.principal + b.extraPrincipal + b.interest,
        (b) => b.principal + b.extraPrincipal,
        "rgba(234, 88, 12, 0.78)",
        "#c2410c"
      );
      if (buckets.some((b) => b.extraPrincipal > 0.5)) {
        drawArea(
          (b) => b.principal + b.extraPrincipal,
          (b) => b.principal,
          "rgba(16, 185, 129, 0.85)",
          "#059669"
        );
      }
      drawArea(
        (b) => b.principal,
        () => 0,
        "rgba(15, 118, 110, 0.86)",
        "#0b5c56"
      );
    }
    drawPaidStamp(ctx, w, h) {
      const p = this.stampProgress;
      const scale = p < 0.7 ? 2.1 - p / 0.7 * 1.18 : 0.92 + Math.sin((p - 0.7) / 0.3 * Math.PI) * 0.1 + (p - 0.7) / 0.3 * 0.08;
      const alpha = Math.min(1, p * 2.4);
      ctx.save();
      ctx.translate(w * 0.52, h * 0.46);
      ctx.rotate(-0.14);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha * 0.92;
      const bw = Math.min(240, w * 0.62);
      const bh = 74;
      ctx.fillStyle = "rgba(255, 253, 248, 0.88)";
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 10);
      ctx.fill();
      ctx.strokeStyle = "#15803d";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 10);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-bw / 2 + 6, -bh / 2 + 6, bw - 12, bh - 12, 6);
      ctx.stroke();
      ctx.fillStyle = "#15803d";
      ctx.font = "700 28px SpaceMono, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PAID IN FULL", 0, -6);
      ctx.font = "700 11px SpaceMono, monospace";
      ctx.fillText("\u2605 AUDIT APPROVED \u2605", 0, 19);
      ctx.restore();
    }
    drawParticles(ctx) {
      for (const p of this.particles) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
        ctx.restore();
      }
    }
    bindPointerEvents() {
      const updateHover = (clientX, clientY) => {
        if (!this.currentResult || this.currentResult.buckets.length === 0 || this.stampActive) {
          this.hideTooltip();
          return;
        }
        const rect = this.chartCanvas.getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        const plotW = Math.max(40, this.chartW - this.plotLeft - this.plotRight);
        if (x < this.plotLeft || x > this.plotLeft + plotW || y < this.plotTop || y > this.chartH - this.plotBottom) {
          this.hideTooltip();
          return;
        }
        const ratio = (x - this.plotLeft) / plotW;
        const idx = Math.max(
          0,
          Math.min(this.currentResult.buckets.length - 1, Math.floor(ratio * this.currentResult.buckets.length))
        );
        this.hoveredBucketIndex = idx;
        const b = this.currentResult.buckets[idx];
        const total = b.principal + b.extraPrincipal + b.interest;
        const intPct = total > 0 ? Math.round(b.interest / total * 100) : 0;
        this.tooltipEl.innerHTML = `
        <div style="font-family:var(--font-mono);font-size:11px;opacity:.8;margin-bottom:3px">${b.label} (Mo ${b.startMonth}\u2013${b.endMonth})</div>
        <div>Principal: <strong style="color:#5eead4">${formatCurrency(b.principal + b.extraPrincipal)}</strong></div>
        <div>Interest: <strong style="color:#fdba74">${formatCurrency(b.interest)}</strong> (${intPct}%)</div>
        <div style="border-top:1px solid rgba(255,255,255,.15);margin-top:4px;padding-top:3px">Balance: <strong>${formatCurrency(b.endingBalance)}</strong></div>
      `;
        this.tooltipEl.hidden = false;
        const tipW = 170;
        const left = x + 14 + tipW > this.chartW ? Math.max(8, x - tipW - 12) : x + 14;
        const top = Math.max(8, Math.min(this.chartH - 108, y - 20));
        this.tooltipEl.style.left = `${left}px`;
        this.tooltipEl.style.top = `${top}px`;
      };
      this.chartCanvas.addEventListener("pointermove", (e) => updateHover(e.clientX, e.clientY));
      this.chartCanvas.addEventListener("pointerdown", (e) => updateHover(e.clientX, e.clientY));
      this.chartCanvas.addEventListener("pointerleave", () => this.hideTooltip());
    }
    hideTooltip() {
      this.hoveredBucketIndex = -1;
      this.tooltipEl.hidden = true;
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
  var LedgerAudio = class {
    audio;
    loaded = false;
    startedBgm = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.65,
        muteStorageKey: "true_cost_ledger_muted",
        defaultSfxMinGapMs: 35
      });
    }
    async unlockAndStart() {
      this.audio.unlock();
      if (!this.loaded) {
        this.loaded = true;
        await this.audio.load({
          bgm: "assets/audio/ledger_bgm.mp3",
          tick: "assets/audio/tick.wav",
          click: "assets/audio/click.wav",
          alert: "assets/audio/alert.wav",
          fund_use: "assets/audio/fund_use.wav",
          stamp: "assets/audio/stamp.wav",
          warn: "assets/audio/warn.wav"
        });
      }
      if (!this.startedBgm) {
        this.startedBgm = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
      }
    }
    playTick() {
      if (!this.loaded) return;
      this.audio.playSfx("tick", { volume: 0.45, jitter: 0.06, minGapMs: 45 });
    }
    playClick() {
      if (!this.loaded) return;
      this.audio.playSfx("click", { volume: 0.55, jitter: 0.04, minGapMs: 40 });
    }
    playAlert() {
      if (!this.loaded) return;
      this.audio.playSfx("alert", { volume: 0.72, minGapMs: 120 });
    }
    playFundUse() {
      if (!this.loaded) return;
      this.audio.playSfx("fund_use", { volume: 0.68, minGapMs: 100 });
    }
    playStamp() {
      if (!this.loaded) return;
      this.audio.playSfx("stamp", { volume: 0.85, minGapMs: 200 });
    }
    playWarn() {
      if (!this.loaded) return;
      this.audio.playSfx("warn", { volume: 0.55, minGapMs: 140 });
    }
    toggleMute() {
      this.audio.toggleMute();
      return this.audio.isMuted();
    }
    isMuted() {
      return this.audio.isMuted();
    }
  };

  // src/main.ts
  var TrueCostLedgerGame = class {
    audio = new LedgerAudio();
    renderer;
    screen = "title";
    paused = false;
    activeScenarioId = "sedan";
    chartMode = "bars";
    phase = "configuring";
    inputsByScenario = {
      sedan: { downPct: 8, apr: 8.9, termMonths: 72, extraMonthly: 0 },
      suv: { downPct: 8, apr: 9.4, termMonths: 72, extraMonthly: 0 },
      home: { downPct: 8, apr: 7.4, termMonths: 360, extraMonthly: 0 }
    };
    completedDeals = {};
    auditProgress = 0;
    stampTimer = 0;
    activeEvent = null;
    eventTriggered = false;
    currentEmergencyFund = 0;
    usedCreditPenalty = false;
    creditPenaltyCost = 0;
    lastFrameTime = 0;
    rafId = 0;
    // Cached DOM references
    titleOverlay = document.getElementById("title-overlay");
    appShell = document.getElementById("app-shell");
    btnStart = document.getElementById("btn-start");
    btnMute = document.getElementById("btn-mute");
    hudTotalSaved = document.getElementById("hud-total-saved");
    scenarioTabsEl = document.getElementById("scenario-tabs");
    assetImage = document.getElementById("asset-image");
    assetCategory = document.getElementById("asset-category");
    assetPrice = document.getElementById("asset-price");
    assetTitle = document.getElementById("asset-title");
    budgetCapVal = document.getElementById("budget-cap-val");
    termButtonsEl = document.getElementById("term-buttons");
    valTerm = document.getElementById("val-term");
    sliderDown = document.getElementById("slider-down");
    valDown = document.getElementById("val-down");
    emergencyCard = document.getElementById("emergency-card");
    valEmergency = document.getElementById("val-emergency");
    emergencyBarFill = document.getElementById("emergency-bar-fill");
    emergencyHint = document.getElementById("emergency-hint");
    sliderApr = document.getElementById("slider-apr");
    valApr = document.getElementById("val-apr");
    sliderExtra = document.getElementById("slider-extra");
    valExtra = document.getElementById("val-extra");
    extraImpact = document.getElementById("extra-impact");
    kpiMonthlyCard = document.getElementById("kpi-monthly-card");
    kpiMonthly = document.getElementById("kpi-monthly");
    kpiMonthlySub = document.getElementById("kpi-monthly-sub");
    kpiInterest = document.getElementById("kpi-interest");
    kpiInterestSub = document.getElementById("kpi-interest-sub");
    kpiTotal = document.getElementById("kpi-total");
    kpiTotalSub = document.getElementById("kpi-total-sub");
    kpiPayoff = document.getElementById("kpi-payoff");
    kpiPayoffSub = document.getElementById("kpi-payoff-sub");
    btnModeBars = document.getElementById("btn-mode-bars");
    btnModeWave = document.getElementById("btn-mode-wave");
    auditVerdict = document.getElementById("audit-verdict");
    verdictText = document.getElementById("verdict-text");
    btnLockDeal = document.getElementById("btn-lock-deal");
    eventModal = document.getElementById("event-modal");
    eventTitle = document.getElementById("event-title");
    eventDesc = document.getElementById("event-desc");
    eventCost = document.getElementById("event-cost");
    eventFund = document.getElementById("event-fund");
    btnUseFund = document.getElementById("btn-use-fund");
    btnUseCredit = document.getElementById("btn-use-credit");
    summaryModal = document.getElementById("summary-modal");
    summaryTitle = document.getElementById("summary-title");
    summarySubtitle = document.getElementById("summary-subtitle");
    summaryGrade = document.getElementById("summary-grade");
    sumSaved = document.getElementById("sum-saved");
    sumTotal = document.getElementById("sum-total");
    sumTime = document.getElementById("sum-time");
    sumFund = document.getElementById("sum-fund");
    summaryTakeaway = document.getElementById("summary-takeaway");
    btnRetryDeal = document.getElementById("btn-retry-deal");
    btnNextDeal = document.getElementById("btn-next-deal");
    constructor() {
      const bgCanvas = document.getElementById("bg-canvas");
      const chartCanvas = document.getElementById("chart-canvas");
      const tooltipEl = document.getElementById("chart-tooltip");
      this.renderer = new LedgerChartRenderer(bgCanvas, chartCanvas, tooltipEl);
      this.bindEvents();
      this.buildScenarioTabs();
      this.loadScenario("sedan", false);
      this.hydrateSavedProgress();
      this.registerWindowHandle();
      window.addEventListener("resize", () => this.renderer.resize());
      document.fonts?.ready.then(() => {
        this.renderer.resize();
        this.refreshUI();
      });
      this.lastFrameTime = performance.now();
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
    async hydrateSavedProgress() {
      try {
        const saved = await loadState(
          "tcl_completed_deals_v1",
          {}
        );
        if (saved && typeof saved === "object") {
          this.completedDeals = saved;
          this.buildScenarioTabs();
          this.updateTotalSavedHud();
        }
      } catch {
      }
    }
    persistProgress() {
      saveState("tcl_completed_deals_v1", this.completedDeals).catch(() => {
      });
    }
    bindEvents() {
      const startGame = () => {
        if (this.screen !== "title") return;
        this.audio.unlockAndStart();
        this.audio.playClick();
        this.screen = "playing";
        this.titleOverlay.hidden = true;
        this.appShell.hidden = false;
        this.appShell.setAttribute("aria-hidden", "false");
        this.renderer.resize();
        this.refreshUI();
      };
      this.btnStart.addEventListener("click", startGame);
      window.addEventListener("keydown", (e) => {
        if (this.screen === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          startGame();
        }
      });
      this.btnMute.addEventListener("click", () => {
        this.audio.unlockAndStart();
        const muted = this.audio.toggleMute();
        this.btnMute.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
      });
      document.querySelectorAll(".preset-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (this.phase !== "configuring") return;
          this.audio.unlockAndStart();
          this.audio.playClick();
          const presetId = btn.dataset.preset;
          const scenario = SCENARIOS[this.activeScenarioId];
          const preset = scenario.presets.find((p) => p.id === presetId);
          if (!preset) return;
          this.inputsByScenario[this.activeScenarioId] = {
            downPct: preset.downPct,
            apr: preset.apr,
            termMonths: preset.termMonths,
            extraMonthly: preset.extraMonthly
          };
          this.syncControlsFromInputs();
          this.refreshUI();
        });
      });
      this.sliderDown.addEventListener("input", () => {
        if (this.phase !== "configuring") return;
        this.audio.unlockAndStart();
        this.audio.playTick();
        this.inputsByScenario[this.activeScenarioId].downPct = Number(this.sliderDown.value);
        this.refreshUI();
      });
      this.sliderApr.addEventListener("input", () => {
        if (this.phase !== "configuring") return;
        this.audio.unlockAndStart();
        this.audio.playTick();
        this.inputsByScenario[this.activeScenarioId].apr = Number(this.sliderApr.value);
        this.refreshUI();
      });
      this.sliderExtra.addEventListener("input", () => {
        if (this.phase !== "configuring") return;
        this.audio.unlockAndStart();
        this.audio.playTick();
        this.inputsByScenario[this.activeScenarioId].extraMonthly = Number(this.sliderExtra.value);
        this.refreshUI();
      });
      this.btnModeBars.addEventListener("click", () => {
        this.audio.unlockAndStart();
        this.audio.playClick();
        this.chartMode = "bars";
        this.btnModeBars.classList.add("active");
        this.btnModeWave.classList.remove("active");
        this.refreshUI();
      });
      this.btnModeWave.addEventListener("click", () => {
        this.audio.unlockAndStart();
        this.audio.playClick();
        this.chartMode = "wave";
        this.btnModeWave.classList.add("active");
        this.btnModeBars.classList.remove("active");
        this.refreshUI();
      });
      this.btnLockDeal.addEventListener("click", () => {
        this.audio.unlockAndStart();
        this.startAuditRun();
      });
      this.btnUseFund.addEventListener("click", () => {
        if (this.phase !== "event" || !this.activeEvent) return;
        this.audio.playFundUse();
        this.currentEmergencyFund = Math.max(0, this.currentEmergencyFund - this.activeEvent.cost);
        this.eventModal.hidden = true;
        this.phase = "auditing";
        this.refreshUI();
      });
      this.btnUseCredit.addEventListener("click", () => {
        if (this.phase !== "event" || !this.activeEvent) return;
        this.audio.playWarn();
        this.usedCreditPenalty = true;
        this.creditPenaltyCost = Math.round(this.activeEvent.cost * 0.22);
        this.eventModal.hidden = true;
        this.phase = "auditing";
        this.refreshUI();
      });
      this.btnRetryDeal.addEventListener("click", () => {
        this.audio.playClick();
        this.summaryModal.hidden = true;
        this.resetPhase();
        this.refreshUI();
      });
      this.btnNextDeal.addEventListener("click", () => {
        this.audio.playClick();
        this.summaryModal.hidden = true;
        const idx = SCENARIO_ORDER.indexOf(this.activeScenarioId);
        const nextId = SCENARIO_ORDER[(idx + 1) % SCENARIO_ORDER.length];
        this.loadScenario(nextId, true);
      });
    }
    buildScenarioTabs() {
      this.scenarioTabsEl.innerHTML = "";
      for (const id of SCENARIO_ORDER) {
        const s = SCENARIOS[id];
        const done = Boolean(this.completedDeals[id]);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `tab-btn${id === this.activeScenarioId ? " active" : ""}${done ? " completed" : ""}`;
        btn.innerHTML = `${done ? '<span class="tab-check">\u2713</span>' : ""}${s.shortLabel}`;
        btn.addEventListener("click", () => {
          this.audio.unlockAndStart();
          this.audio.playClick();
          this.loadScenario(id, true);
        });
        this.scenarioTabsEl.appendChild(btn);
      }
    }
    loadScenario(id, clearModals) {
      this.activeScenarioId = id;
      if (clearModals) {
        this.eventModal.hidden = true;
        this.summaryModal.hidden = true;
      }
      this.resetPhase();
      const scenario = SCENARIOS[id];
      this.assetImage.src = scenario.imagePath;
      this.assetImage.alt = scenario.title;
      this.assetCategory.textContent = scenario.category;
      this.assetPrice.textContent = formatCurrency(scenario.assetPrice);
      this.assetTitle.textContent = scenario.title;
      this.budgetCapVal.textContent = `${formatCurrency(scenario.monthlyBudgetCap)}/mo`;
      document.querySelectorAll(".preset-btn").forEach((btn) => {
        const pId = btn.dataset.preset;
        const p = scenario.presets.find((item) => item.id === pId);
        if (p) btn.textContent = p.label;
      });
      this.sliderDown.min = String(scenario.minDownPct);
      this.sliderDown.max = String(scenario.maxDownPct);
      this.sliderDown.step = "1";
      this.sliderApr.min = String(scenario.minApr);
      this.sliderApr.max = String(scenario.maxApr);
      this.sliderApr.step = "0.1";
      this.sliderExtra.min = "0";
      this.sliderExtra.max = String(scenario.maxExtraMonthly);
      this.sliderExtra.step = String(scenario.extraStep);
      this.termButtonsEl.innerHTML = "";
      const isMortgage = scenario.category === "MORTGAGE";
      for (const term of scenario.termOptions) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `term-btn${term === scenario.trapTermMonths ? " trap-term" : ""}`;
        btn.dataset.term = String(term);
        btn.textContent = isMortgage ? `${term / 12} yr` : `${term} mo`;
        btn.addEventListener("click", () => {
          if (this.phase !== "configuring") return;
          this.audio.unlockAndStart();
          this.audio.playClick();
          this.inputsByScenario[this.activeScenarioId].termMonths = term;
          this.syncControlsFromInputs();
          this.refreshUI();
        });
        this.termButtonsEl.appendChild(btn);
      }
      this.syncControlsFromInputs();
      this.buildScenarioTabs();
      this.refreshUI();
    }
    resetPhase() {
      this.phase = "configuring";
      this.auditProgress = 0;
      this.stampTimer = 0;
      this.activeEvent = null;
      this.eventTriggered = false;
      this.usedCreditPenalty = false;
      this.creditPenaltyCost = 0;
      this.renderer.clearStamp();
      this.setControlsDisabled(false);
    }
    setControlsDisabled(disabled) {
      this.sliderDown.disabled = disabled;
      this.sliderApr.disabled = disabled;
      this.sliderExtra.disabled = disabled;
      this.termButtonsEl.querySelectorAll("button").forEach((b) => {
        b.disabled = disabled;
      });
      document.querySelectorAll(".preset-btn").forEach((b) => {
        b.disabled = disabled;
      });
    }
    syncControlsFromInputs() {
      const inputs = this.inputsByScenario[this.activeScenarioId];
      this.sliderDown.value = String(inputs.downPct);
      this.sliderApr.value = String(inputs.apr);
      this.sliderExtra.value = String(inputs.extraMonthly);
      this.termButtonsEl.querySelectorAll("button").forEach((btn) => {
        btn.classList.toggle("active", Number(btn.dataset.term) === inputs.termMonths);
      });
    }
    refreshUI() {
      const scenario = SCENARIOS[this.activeScenarioId];
      const inputs = this.inputsByScenario[this.activeScenarioId];
      const res = computeAmortization(scenario, inputs);
      const isMortgage = scenario.category === "MORTGAGE";
      if (this.phase === "configuring") {
        this.currentEmergencyFund = res.remainingEmergencyFund;
      }
      this.valTerm.textContent = isMortgage ? `${inputs.termMonths / 12} years (${inputs.termMonths} mo)` : `${inputs.termMonths} months`;
      this.valDown.textContent = `${formatCurrency(res.downPayment)} (${inputs.downPct}%)`;
      this.valApr.textContent = `${inputs.apr.toFixed(1)}%`;
      this.valExtra.textContent = `+${formatCurrency(inputs.extraMonthly)} / mo`;
      if (res.monthsSaved > 0) {
        this.extraImpact.textContent = `Erases ${formatMonths(res.monthsSaved, isMortgage)} of debt early!`;
        this.extraImpact.style.color = "var(--emerald)";
      } else {
        this.extraImpact.textContent = "Add extra principal to erase months & interest early.";
        this.extraImpact.style.color = "var(--ink-muted)";
      }
      const fundPct = Math.max(0, Math.min(100, this.currentEmergencyFund / scenario.liquidCash * 100));
      const isLowFund = this.currentEmergencyFund < scenario.recommendedBuffer;
      this.valEmergency.textContent = formatCurrency(this.currentEmergencyFund);
      this.emergencyBarFill.style.width = `${fundPct}%`;
      this.emergencyCard.classList.toggle("low", isLowFund);
      this.emergencyHint.textContent = isLowFund ? `Low reserve! Keep at least ${formatCurrency(scenario.recommendedBuffer)} for surprise repairs.` : `Healthy cash buffer from ${formatCurrency(scenario.liquidCash)} liquid savings.`;
      this.kpiMonthly.textContent = formatCurrency(res.totalMonthlyPayment);
      this.kpiMonthlyCard.classList.toggle("over-budget", !res.withinBudget);
      this.kpiMonthlyCard.classList.toggle("under-budget", res.withinBudget);
      this.kpiMonthlySub.textContent = res.withinBudget ? `${formatCurrency(res.budgetDelta)} under cap` : `Over cap by ${formatCurrency(-res.budgetDelta)}!`;
      this.kpiInterest.textContent = formatCurrency(res.totalInterest);
      if (res.interestSavedVsTrap > 25) {
        this.kpiInterestSub.textContent = `Saves ${formatCurrency(res.interestSavedVsTrap)} vs trap`;
      } else if (res.interestSavedVsTrap < -25) {
        this.kpiInterestSub.textContent = `+${formatCurrency(-res.interestSavedVsTrap)} more than trap`;
      } else {
        this.kpiInterestSub.textContent = "Trap baseline";
      }
      this.kpiTotal.textContent = formatCurrency(res.trueTotalCost + this.creditPenaltyCost);
      this.kpiTotalSub.textContent = `Loan: ${formatCurrency(res.loanAmount)}`;
      this.kpiPayoff.textContent = formatMonths(res.payoffMonths, isMortgage);
      this.kpiPayoffSub.textContent = res.monthsSaved > 0 ? `${formatMonths(res.monthsSaved, isMortgage)} erased` : `${(res.payoffMonths / 12).toFixed(1)} years`;
      if (!res.withinBudget) {
        this.auditVerdict.className = "verdict-box warn";
        this.verdictText.textContent = `Monthly payment exceeds ${formatCurrency(scenario.monthlyBudgetCap)} cap. Lower APR, trim extra principal, or adjust down payment.`;
        this.btnLockDeal.disabled = true;
        this.btnLockDeal.textContent = "OVER BUDGET CAP";
      } else if (this.phase === "auditing" || this.phase === "event") {
        this.auditVerdict.className = "verdict-box good";
        this.verdictText.textContent = "Running amortization audit timeline...";
        this.btnLockDeal.disabled = true;
        this.btnLockDeal.textContent = "AUDITING...";
      } else if (this.phase === "stamped" || this.phase === "summary") {
        this.auditVerdict.className = "verdict-box good";
        this.verdictText.textContent = "Ledger cleared and stamped PAID IN FULL!";
        this.btnLockDeal.disabled = true;
        this.btnLockDeal.textContent = "PAID IN FULL";
      } else {
        this.btnLockDeal.disabled = false;
        this.btnLockDeal.textContent = "LOCK & RUN AUDIT";
        if (res.interestSavedVsTrap > 500) {
          this.auditVerdict.className = "verdict-box good";
          this.verdictText.textContent = `Smart deal! Saving ${formatCurrency(res.interestSavedVsTrap)} in interest vs. the ${isMortgage ? "30-yr" : "72-mo"} trap.`;
        } else {
          this.auditVerdict.className = "verdict-box";
          this.verdictText.textContent = `Within budget. Try shortening the term or adding extra principal to slash interest!`;
        }
      }
      this.updateTotalSavedHud();
      this.renderer.setData(
        res,
        this.chartMode,
        isMortgage,
        this.auditProgress,
        this.phase === "auditing" || this.phase === "event"
      );
    }
    updateTotalSavedHud() {
      let total = 0;
      for (const key of SCENARIO_ORDER) {
        const rec = this.completedDeals[key];
        if (rec && rec.interestSaved > 0) total += rec.interestSaved;
      }
      this.hudTotalSaved.textContent = formatCurrency(total);
    }
    startAuditRun() {
      if (this.phase !== "configuring") return;
      const scenario = SCENARIOS[this.activeScenarioId];
      const inputs = this.inputsByScenario[this.activeScenarioId];
      const res = computeAmortization(scenario, inputs);
      if (!res.withinBudget) {
        this.audio.playWarn();
        return;
      }
      this.audio.playClick();
      this.phase = "auditing";
      this.auditProgress = 0.01;
      this.eventTriggered = false;
      this.usedCreditPenalty = false;
      this.creditPenaltyCost = 0;
      this.currentEmergencyFund = res.remainingEmergencyFund;
      this.activeEvent = scenario.events[Math.floor(Math.random() * scenario.events.length)];
      this.setControlsDisabled(true);
      this.refreshUI();
    }
    triggerMaintenanceEvent() {
      if (!this.activeEvent) return;
      this.phase = "event";
      this.eventTriggered = true;
      this.audio.playAlert();
      const canCover = this.currentEmergencyFund >= this.activeEvent.cost;
      this.eventTitle.textContent = this.activeEvent.title;
      this.eventDesc.textContent = canCover ? this.activeEvent.description : `${this.activeEvent.description} Your emergency fund is too low to cover this bill in cash!`;
      this.eventCost.textContent = formatCurrency(this.activeEvent.cost);
      this.eventFund.textContent = formatCurrency(this.currentEmergencyFund);
      this.btnUseFund.hidden = !canCover;
      this.btnUseCredit.hidden = canCover;
      this.eventModal.hidden = false;
      this.refreshUI();
    }
    completeAuditWithStamp() {
      this.phase = "stamped";
      this.auditProgress = 1;
      this.stampTimer = 0;
      this.audio.playStamp();
      this.renderer.triggerPaidStamp();
      const scenario = SCENARIOS[this.activeScenarioId];
      const inputs = this.inputsByScenario[this.activeScenarioId];
      const res = computeAmortization(scenario, inputs);
      const grade = computeAuditGrade(
        { ...res, remainingEmergencyFund: this.currentEmergencyFund },
        scenario,
        this.usedCreditPenalty
      );
      const effectiveSaved = Math.round(res.interestSavedVsTrap - this.creditPenaltyCost);
      const prev = this.completedDeals[this.activeScenarioId];
      if (!prev || effectiveSaved >= prev.interestSaved) {
        this.completedDeals[this.activeScenarioId] = {
          scenarioId: this.activeScenarioId,
          interestSaved: Math.max(0, effectiveSaved),
          trueTotalCost: Math.round(res.trueTotalCost + this.creditPenaltyCost),
          monthsSaved: res.monthsSaved,
          grade,
          remainingFund: this.currentEmergencyFund,
          usedCreditPenalty: this.usedCreditPenalty
        };
        this.persistProgress();
      }
      this.buildScenarioTabs();
      this.refreshUI();
    }
    openSummaryModal() {
      this.phase = "summary";
      const scenario = SCENARIOS[this.activeScenarioId];
      const inputs = this.inputsByScenario[this.activeScenarioId];
      const res = computeAmortization(scenario, inputs);
      const isMortgage = scenario.category === "MORTGAGE";
      const grade = computeAuditGrade(
        { ...res, remainingEmergencyFund: this.currentEmergencyFund },
        scenario,
        this.usedCreditPenalty
      );
      const netSaved = Math.round(res.interestSavedVsTrap - this.creditPenaltyCost);
      this.summaryTitle.textContent = scenario.title;
      this.summarySubtitle.textContent = this.usedCreditPenalty ? "Paid Off \u2014 Emergency Reserve Was Too Low" : "Paid Off \u2014 Budget & Cash Flow Protected";
      this.summaryGrade.textContent = grade;
      this.sumSaved.textContent = netSaved >= 0 ? `+${formatCurrency(netSaved)}` : formatCurrency(netSaved);
      this.sumSaved.className = `mono ${netSaved >= 0 ? "text-emerald" : "text-coral"}`;
      this.sumTotal.textContent = formatCurrency(res.trueTotalCost + this.creditPenaltyCost);
      this.sumTime.textContent = res.monthsSaved > 0 ? formatMonths(res.monthsSaved, isMortgage) : "On schedule";
      this.sumFund.textContent = formatCurrency(this.currentEmergencyFund);
      if (this.usedCreditPenalty) {
        this.summaryTakeaway.textContent = `Because the down payment left too little in your Emergency Fund, the surprise repair required a high-interest credit card (+${formatCurrency(this.creditPenaltyCost)} penalty). Balance your down payment with a cash buffer!`;
      } else if (netSaved > 500) {
        this.summaryTakeaway.textContent = `Excellent audit! You dodged the stretched ${isMortgage ? "30-year" : "72-month"} trap, saved ${formatCurrency(netSaved)} in interest, and absorbed the surprise repair smoothly from your Emergency Fund.`;
      } else {
        this.summaryTakeaway.textContent = `You cleared the debt within budget and handled the surprise repair. Try shortening the term or adding extra monthly principal to erase even more interest!`;
      }
      const allDone = SCENARIO_ORDER.every((id) => Boolean(this.completedDeals[id]));
      this.btnNextDeal.textContent = allDone ? "Audit Another Deal \u2192" : "Next Deal \u2192";
      this.summaryModal.hidden = false;
    }
    step(dt) {
      const clamped = Math.min(0.1, Math.max(0, dt));
      if (this.phase === "auditing") {
        this.auditProgress += clamped * 0.42;
        if (!this.eventTriggered && this.activeEvent && this.auditProgress >= this.activeEvent.triggerProgress) {
          this.auditProgress = this.activeEvent.triggerProgress;
          this.triggerMaintenanceEvent();
        } else if (this.auditProgress >= 1) {
          this.completeAuditWithStamp();
        } else {
          const scenario = SCENARIOS[this.activeScenarioId];
          const inputs = this.inputsByScenario[this.activeScenarioId];
          const res = computeAmortization(scenario, inputs);
          this.renderer.setData(res, this.chartMode, scenario.category === "MORTGAGE", this.auditProgress, true);
        }
      } else if (this.phase === "stamped") {
        this.stampTimer += clamped;
        if (this.stampTimer >= 1.15) {
          this.openSummaryModal();
        }
      }
      this.renderer.update(clamped);
    }
    loop(now) {
      const dt = (now - this.lastFrameTime) / 1e3;
      this.lastFrameTime = now;
      if (!this.paused) {
        this.step(dt);
      }
      this.rafId = requestAnimationFrame((t) => this.loop(t));
    }
    getSnapshot() {
      const scenario = SCENARIOS[this.activeScenarioId];
      const inputs = this.inputsByScenario[this.activeScenarioId];
      const res = computeAmortization(scenario, inputs);
      let score = 0;
      let dealsCompleted = 0;
      for (const id of SCENARIO_ORDER) {
        const rec = this.completedDeals[id];
        if (rec) {
          dealsCompleted += 1;
          score += rec.interestSaved;
        }
      }
      return {
        screen: this.screen,
        score,
        lives: 3,
        activeScenario: this.activeScenarioId,
        phase: this.phase,
        chartMode: this.chartMode,
        dealsCompleted,
        withinBudget: res.withinBudget,
        totalInterest: Math.round(res.totalInterest),
        trueTotalCost: Math.round(res.trueTotalCost),
        emergencyFund: this.currentEmergencyFund,
        auditProgress: Number(this.auditProgress.toFixed(3)),
        player: {
          scenarioId: this.activeScenarioId,
          downPct: inputs.downPct,
          apr: inputs.apr,
          termMonths: inputs.termMonths,
          extraMonthly: inputs.extraMonthly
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
          const steps = Math.max(1, Math.ceil(seconds / 0.016));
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
          self.lastFrameTime = performance.now();
        },
        selectScenario(id) {
          self.loadScenario(id, true);
        },
        triggerAudit() {
          self.startAuditRun();
        }
      };
    }
  };
  window.addEventListener("DOMContentLoaded", () => {
    new TrueCostLedgerGame();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi9zcmMvc2NlbmFyaW9zLnRzIiwgIi4uL3NyYy9hbW9ydGl6YXRpb24udHMiLCAiLi4vc3JjL2NoYXJ0UmVuZGVyZXIudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8udHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgImltcG9ydCB7IExvYW5TY2VuYXJpbywgU2NlbmFyaW9JZCB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgU0NFTkFSSU9TOiBSZWNvcmQ8U2NlbmFyaW9JZCwgTG9hblNjZW5hcmlvPiA9IHtcbiAgc2VkYW46IHtcbiAgICBpZDogJ3NlZGFuJyxcbiAgICBzaG9ydExhYmVsOiAnMS4gU2VkYW4nLFxuICAgIHRpdGxlOiAnMjAyNSBDb21tdXRlciBTZWRhbicsXG4gICAgY2F0ZWdvcnk6ICdBVVRPIExPQU4nLFxuICAgIGltYWdlUGF0aDogJ2Fzc2V0cy9pbWcvY2FyX3NlZGFuLnBuZycsXG4gICAgYXNzZXRQcmljZTogMjgwMDAsXG4gICAgbGlxdWlkQ2FzaDogODUwMCxcbiAgICBtb250aGx5QnVkZ2V0Q2FwOiA1NjAsXG4gICAgcmVjb21tZW5kZWRCdWZmZXI6IDE1MDAsXG4gICAgbWluRG93blBjdDogNSxcbiAgICBtYXhEb3duUGN0OiAyOCxcbiAgICBtaW5BcHI6IDQuNSxcbiAgICBtYXhBcHI6IDExLjUsXG4gICAgdGVybU9wdGlvbnM6IFszNiwgNDgsIDYwLCA3Ml0sXG4gICAgdHJhcFRlcm1Nb250aHM6IDcyLFxuICAgIHRyYXBBcHI6IDguOSxcbiAgICB0cmFwRG93blBjdDogOCxcbiAgICBtYXhFeHRyYU1vbnRobHk6IDIwMCxcbiAgICBleHRyYVN0ZXA6IDEwLFxuICAgIHByZXNldHM6IFtcbiAgICAgIHsgaWQ6ICd0cmFwJywgbGFiZWw6ICc3Mi1tbyBUcmFwJywgZG93blBjdDogOCwgYXByOiA4LjksIHRlcm1Nb250aHM6IDcyLCBleHRyYU1vbnRobHk6IDAgfSxcbiAgICAgIHsgaWQ6ICdiYWxhbmNlZCcsIGxhYmVsOiAnQmFsYW5jZWQnLCBkb3duUGN0OiAxNiwgYXByOiA2LjIsIHRlcm1Nb250aHM6IDQ4LCBleHRyYU1vbnRobHk6IDIwIH0sXG4gICAgICB7IGlkOiAnc21hcnQnLCBsYWJlbDogJ0xvdy1Db3N0JywgZG93blBjdDogMjIsIGFwcjogNS4yLCB0ZXJtTW9udGhzOiA0OCwgZXh0cmFNb250aGx5OiA0MCB9LFxuICAgIF0sXG4gICAgZXZlbnRzOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnc2VkYW4tYnJha2VzJyxcbiAgICAgICAgdGl0bGU6ICdCcmFrZSBQYWRzICYgUm90b3JzIE5lZWRlZCcsXG4gICAgICAgIGRlc2NyaXB0aW9uOiAnQXQgMzIsMDAwIG1pbGVzLCBhIHJvdXRpbmUgaW5zcGVjdGlvbiBmbGFncyB3b3JuIGJyYWtlIHBhZHMgYW5kIHdhcnBlZCBmcm9udCByb3RvcnMuIENvdmVyIHRoZSBzaG9wIGJpbGwgd2l0aG91dCBkZXJhaWxpbmcgeW91ciBsb2FuLicsXG4gICAgICAgIGNvc3Q6IDY4MCxcbiAgICAgICAgdHJpZ2dlclByb2dyZXNzOiAwLjQ4LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdzZWRhbi10aXJlcycsXG4gICAgICAgIHRpdGxlOiAnQWxsLVNlYXNvbiBUaXJlIFJlcGxhY2VtZW50JyxcbiAgICAgICAgZGVzY3JpcHRpb246ICdBIHNpZGV3YWxsIG5haWwgZm9yY2VzIGFuIGVhcmx5IHJlcGxhY2VtZW50IG9mIHlvdXIgY29tbXV0ZXIgdGlyZXMgYmVmb3JlIHdpbnRlciByYWluIGFycml2ZXMuJyxcbiAgICAgICAgY29zdDogNzYwLFxuICAgICAgICB0cmlnZ2VyUHJvZ3Jlc3M6IDAuNTIsXG4gICAgICB9LFxuICAgIF0sXG4gIH0sXG4gIHN1djoge1xuICAgIGlkOiAnc3V2JyxcbiAgICBzaG9ydExhYmVsOiAnMi4gRmFtaWx5IFNVVicsXG4gICAgdGl0bGU6ICdIeWJyaWQgRmFtaWx5IFNVVicsXG4gICAgY2F0ZWdvcnk6ICdBVVRPIExPQU4nLFxuICAgIGltYWdlUGF0aDogJ2Fzc2V0cy9pbWcvY2FyX3N1di5wbmcnLFxuICAgIGFzc2V0UHJpY2U6IDM4MDAwLFxuICAgIGxpcXVpZENhc2g6IDExNTAwLFxuICAgIG1vbnRobHlCdWRnZXRDYXA6IDcxMCxcbiAgICByZWNvbW1lbmRlZEJ1ZmZlcjogMjAwMCxcbiAgICBtaW5Eb3duUGN0OiA1LFxuICAgIG1heERvd25QY3Q6IDI4LFxuICAgIG1pbkFwcjogNC45LFxuICAgIG1heEFwcjogMTIuMCxcbiAgICB0ZXJtT3B0aW9uczogWzM2LCA0OCwgNjAsIDcyXSxcbiAgICB0cmFwVGVybU1vbnRoczogNzIsXG4gICAgdHJhcEFwcjogOS40LFxuICAgIHRyYXBEb3duUGN0OiA4LFxuICAgIG1heEV4dHJhTW9udGhseTogMjUwLFxuICAgIGV4dHJhU3RlcDogMTAsXG4gICAgcHJlc2V0czogW1xuICAgICAgeyBpZDogJ3RyYXAnLCBsYWJlbDogJzcyLW1vIFRyYXAnLCBkb3duUGN0OiA4LCBhcHI6IDkuNCwgdGVybU1vbnRoczogNzIsIGV4dHJhTW9udGhseTogMCB9LFxuICAgICAgeyBpZDogJ2JhbGFuY2VkJywgbGFiZWw6ICdCYWxhbmNlZCcsIGRvd25QY3Q6IDE4LCBhcHI6IDYuNCwgdGVybU1vbnRoczogNjAsIGV4dHJhTW9udGhseTogNDAgfSxcbiAgICAgIHsgaWQ6ICdzbWFydCcsIGxhYmVsOiAnTG93LUNvc3QnLCBkb3duUGN0OiAyMiwgYXByOiA1LjQsIHRlcm1Nb250aHM6IDQ4LCBleHRyYU1vbnRobHk6IDIwIH0sXG4gICAgXSxcbiAgICBldmVudHM6IFtcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdzdXYtdHJhbnMnLFxuICAgICAgICB0aXRsZTogJ1RyYW5zbWlzc2lvbiBTZXJ2aWNlICYgU2Vuc29yJyxcbiAgICAgICAgZGVzY3JpcHRpb246ICdUaGUgaHlicmlkIGRyaXZldHJhaW4gdGhyb3dzIGEgdHJhbnNtaXNzaW9uIHByZXNzdXJlIGZhdWx0IG1pZC10ZXJtLiBBIGNlcnRpZmllZCByZXBhaXIga2VlcHMgeW91ciB3YXJyYW50eSBpbnRhY3QuJyxcbiAgICAgICAgY29zdDogOTgwLFxuICAgICAgICB0cmlnZ2VyUHJvZ3Jlc3M6IDAuNDYsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ3N1di1hYycsXG4gICAgICAgIHRpdGxlOiAnQUMgQ29tcHJlc3NvciBSZXBsYWNlbWVudCcsXG4gICAgICAgIGRlc2NyaXB0aW9uOiAnQSBKdWx5IGhlYXR3YXZlIGV4cG9zZXMgYSBzZWl6ZWQgY2FiaW4gQUMgY29tcHJlc3Nvci4gVGltZSB0byB0YXAgeW91ciBlbWVyZ2VuY3kgcmVzZXJ2ZS4nLFxuICAgICAgICBjb3N0OiAxMTUwLFxuICAgICAgICB0cmlnZ2VyUHJvZ3Jlc3M6IDAuNTQsXG4gICAgICB9LFxuICAgIF0sXG4gIH0sXG4gIGhvbWU6IHtcbiAgICBpZDogJ2hvbWUnLFxuICAgIHNob3J0TGFiZWw6ICczLiBIb21lJyxcbiAgICB0aXRsZTogJ0NyYWZ0c21hbiBTdGFydGVyIEhvbWUnLFxuICAgIGNhdGVnb3J5OiAnTU9SVEdBR0UnLFxuICAgIGltYWdlUGF0aDogJ2Fzc2V0cy9pbWcvaG9tZV9ob3VzZS5wbmcnLFxuICAgIGFzc2V0UHJpY2U6IDMyMDAwMCxcbiAgICBsaXF1aWRDYXNoOiA3MjAwMCxcbiAgICBtb250aGx5QnVkZ2V0Q2FwOiAyMTAwLFxuICAgIHJlY29tbWVuZGVkQnVmZmVyOiA4MDAwLFxuICAgIG1pbkRvd25QY3Q6IDUsXG4gICAgbWF4RG93blBjdDogMjEsXG4gICAgbWluQXByOiA1LjIsXG4gICAgbWF4QXByOiA4LjUsXG4gICAgdGVybU9wdGlvbnM6IFsxODAsIDI0MCwgMzYwXSxcbiAgICB0cmFwVGVybU1vbnRoczogMzYwLFxuICAgIHRyYXBBcHI6IDcuNCxcbiAgICB0cmFwRG93blBjdDogOCxcbiAgICBtYXhFeHRyYU1vbnRobHk6IDYwMCxcbiAgICBleHRyYVN0ZXA6IDI1LFxuICAgIHByZXNldHM6IFtcbiAgICAgIHsgaWQ6ICd0cmFwJywgbGFiZWw6ICczMC15ciBUcmFwJywgZG93blBjdDogOCwgYXByOiA3LjQsIHRlcm1Nb250aHM6IDM2MCwgZXh0cmFNb250aGx5OiAwIH0sXG4gICAgICB7IGlkOiAnYmFsYW5jZWQnLCBsYWJlbDogJ0JhbGFuY2VkJywgZG93blBjdDogMTYsIGFwcjogNi40LCB0ZXJtTW9udGhzOiAyNDAsIGV4dHJhTW9udGhseTogMTAwIH0sXG4gICAgICB7IGlkOiAnc21hcnQnLCBsYWJlbDogJ0xvdy1Db3N0JywgZG93blBjdDogMTksIGFwcjogNS44LCB0ZXJtTW9udGhzOiAxODAsIGV4dHJhTW9udGhseTogNTAgfSxcbiAgICBdLFxuICAgIGV2ZW50czogW1xuICAgICAge1xuICAgICAgICBpZDogJ2hvbWUtcm9vZicsXG4gICAgICAgIHRpdGxlOiAnU3Rvcm0gUm9vZiAmIEZsYXNoaW5nIFJlcGFpcicsXG4gICAgICAgIGRlc2NyaXB0aW9uOiAnQSB3aW5kc3Rvcm0gbGlmdHMgcmlkZ2Ugc2hpbmdsZXMgYWJvdmUgdGhlIGRvcm1lci4gRml4aW5nIHRoZSBsZWFrIGltbWVkaWF0ZWx5IHByZXZlbnRzIGNvc3RseSBpbnRlcmlvciB3YXRlciBkYW1hZ2UuJyxcbiAgICAgICAgY29zdDogMzQwMCxcbiAgICAgICAgdHJpZ2dlclByb2dyZXNzOiAwLjQ0LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdob21lLWh2YWMnLFxuICAgICAgICB0aXRsZTogJ1dhdGVyIEhlYXRlciAmIEhWQUMgQmxvd2VyJyxcbiAgICAgICAgZGVzY3JpcHRpb246ICdZZWFyIDYgYnJpbmdzIGEgbGVha2luZyB0YW5rIHdhdGVyIGhlYXRlciBhbmQgYSB3b3JuIGZ1cm5hY2UgYmxvd2VyIG1vdG9yIGluIHRoZSBzYW1lIG1vbnRoLicsXG4gICAgICAgIGNvc3Q6IDI5MDAsXG4gICAgICAgIHRyaWdnZXJQcm9ncmVzczogMC41MCxcbiAgICAgIH0sXG4gICAgXSxcbiAgfSxcbn07XG5cbmV4cG9ydCBjb25zdCBTQ0VOQVJJT19PUkRFUjogU2NlbmFyaW9JZFtdID0gWydzZWRhbicsICdzdXYnLCAnaG9tZSddO1xuIiwgImltcG9ydCB7IEFtb3J0aXphdGlvbkJ1Y2tldCwgQW1vcnRpemF0aW9uUmVzdWx0LCBMb2FuSW5wdXRzLCBMb2FuU2NlbmFyaW8gfSBmcm9tICcuL3R5cGVzJztcblxuLyoqXG4gKiBDb21wdXRlcyBzdGFuZGFyZCBmaXhlZC1yYXRlIG1vbnRobHkgcGF5bWVudC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNhbGNNb250aGx5UGF5bWVudChwcmluY2lwYWw6IG51bWJlciwgYW5udWFsQXByUGN0OiBudW1iZXIsIHRlcm1Nb250aHM6IG51bWJlcik6IG51bWJlciB7XG4gIGlmIChwcmluY2lwYWwgPD0gMCB8fCB0ZXJtTW9udGhzIDw9IDApIHJldHVybiAwO1xuICBjb25zdCByID0gYW5udWFsQXByUGN0IC8gMTAwIC8gMTI7XG4gIGlmIChyIDw9IDFlLTkpIHJldHVybiBwcmluY2lwYWwgLyB0ZXJtTW9udGhzO1xuICBjb25zdCBmYWN0b3IgPSBNYXRoLnBvdygxICsgciwgdGVybU1vbnRocyk7XG4gIHJldHVybiAocHJpbmNpcGFsICogciAqIGZhY3RvcikgLyAoZmFjdG9yIC0gMSk7XG59XG5cbi8qKlxuICogUnVucyBleGFjdCBtb250aC1ieS1tb250aCBhbW9ydGl6YXRpb24gYW5kIGFnZ3JlZ2F0ZXMgaW50byBjbGVhbiB2aXN1YWwgYnVja2V0cy5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXB1dGVBbW9ydGl6YXRpb24oc2NlbmFyaW86IExvYW5TY2VuYXJpbywgaW5wdXRzOiBMb2FuSW5wdXRzKTogQW1vcnRpemF0aW9uUmVzdWx0IHtcbiAgY29uc3QgZG93blBheW1lbnQgPSBNYXRoLnJvdW5kKChzY2VuYXJpby5hc3NldFByaWNlICogaW5wdXRzLmRvd25QY3QpIC8gMTAwKTtcbiAgY29uc3QgbG9hbkFtb3VudCA9IE1hdGgubWF4KDAsIHNjZW5hcmlvLmFzc2V0UHJpY2UgLSBkb3duUGF5bWVudCk7XG4gIGNvbnN0IHJlbWFpbmluZ0VtZXJnZW5jeUZ1bmQgPSBNYXRoLm1heCgwLCBzY2VuYXJpby5saXF1aWRDYXNoIC0gZG93blBheW1lbnQpO1xuICBjb25zdCBzY2hlZHVsZWRNb250aGx5ID0gY2FsY01vbnRobHlQYXltZW50KGxvYW5BbW91bnQsIGlucHV0cy5hcHIsIGlucHV0cy50ZXJtTW9udGhzKTtcbiAgY29uc3QgZXh0cmFNb250aGx5ID0gTWF0aC5tYXgoMCwgaW5wdXRzLmV4dHJhTW9udGhseSk7XG4gIGNvbnN0IHIgPSBpbnB1dHMuYXByIC8gMTAwIC8gMTI7XG5cbiAgaW50ZXJmYWNlIE1vbnRoUm93IHtcbiAgICBtb250aDogbnVtYmVyO1xuICAgIHByaW5jaXBhbDogbnVtYmVyO1xuICAgIGV4dHJhOiBudW1iZXI7XG4gICAgaW50ZXJlc3Q6IG51bWJlcjtcbiAgICBlbmRpbmdCYWxhbmNlOiBudW1iZXI7XG4gIH1cblxuICBjb25zdCByb3dzOiBNb250aFJvd1tdID0gW107XG4gIGxldCBiYWxhbmNlID0gbG9hbkFtb3VudDtcbiAgbGV0IHRvdGFsSW50ZXJlc3QgPSAwO1xuICBsZXQgbW9udGggPSAwO1xuXG4gIHdoaWxlIChiYWxhbmNlID4gMC4wMSAmJiBtb250aCA8IGlucHV0cy50ZXJtTW9udGhzKSB7XG4gICAgbW9udGggKz0gMTtcbiAgICBjb25zdCBpbnRlcmVzdCA9IGJhbGFuY2UgKiByO1xuICAgIGxldCBzY2hlZFByaW5jaXBhbCA9IE1hdGgubWF4KDAsIHNjaGVkdWxlZE1vbnRobHkgLSBpbnRlcmVzdCk7XG4gICAgaWYgKHNjaGVkUHJpbmNpcGFsID4gYmFsYW5jZSkge1xuICAgICAgc2NoZWRQcmluY2lwYWwgPSBiYWxhbmNlO1xuICAgIH1cbiAgICBsZXQgcmVtYWluaW5nQWZ0ZXJTY2hlZCA9IGJhbGFuY2UgLSBzY2hlZFByaW5jaXBhbDtcbiAgICBsZXQgZXh0cmFBcHBsaWVkID0gMDtcbiAgICBpZiAocmVtYWluaW5nQWZ0ZXJTY2hlZCA+IDAuMDEgJiYgZXh0cmFNb250aGx5ID4gMCkge1xuICAgICAgZXh0cmFBcHBsaWVkID0gTWF0aC5taW4oZXh0cmFNb250aGx5LCByZW1haW5pbmdBZnRlclNjaGVkKTtcbiAgICAgIHJlbWFpbmluZ0FmdGVyU2NoZWQgLT0gZXh0cmFBcHBsaWVkO1xuICAgIH1cbiAgICBiYWxhbmNlID0gTWF0aC5tYXgoMCwgcmVtYWluaW5nQWZ0ZXJTY2hlZCk7XG4gICAgdG90YWxJbnRlcmVzdCArPSBpbnRlcmVzdDtcblxuICAgIHJvd3MucHVzaCh7XG4gICAgICBtb250aCxcbiAgICAgIHByaW5jaXBhbDogc2NoZWRQcmluY2lwYWwsXG4gICAgICBleHRyYTogZXh0cmFBcHBsaWVkLFxuICAgICAgaW50ZXJlc3QsXG4gICAgICBlbmRpbmdCYWxhbmNlOiBiYWxhbmNlLFxuICAgIH0pO1xuICB9XG5cbiAgY29uc3QgcGF5b2ZmTW9udGhzID0gcm93cy5sZW5ndGg7XG4gIGNvbnN0IG1vbnRoc1NhdmVkID0gTWF0aC5tYXgoMCwgaW5wdXRzLnRlcm1Nb250aHMgLSBwYXlvZmZNb250aHMpO1xuICBjb25zdCB0b3RhbE1vbnRobHlQYXltZW50ID0gc2NoZWR1bGVkTW9udGhseSArIGV4dHJhTW9udGhseTtcbiAgY29uc3QgdHJ1ZVRvdGFsQ29zdCA9IHNjZW5hcmlvLmFzc2V0UHJpY2UgKyB0b3RhbEludGVyZXN0O1xuXG4gIC8vIENvbXB1dGUgdHJhcCBiYXNlbGluZSBpbnRlcmVzdCAobm8gZXh0cmEgcGF5bWVudCwgdHJhcCB0ZXJtICYgQVBSICYgZG93biUpXG4gIGNvbnN0IHRyYXBEb3duID0gTWF0aC5yb3VuZCgoc2NlbmFyaW8uYXNzZXRQcmljZSAqIHNjZW5hcmlvLnRyYXBEb3duUGN0KSAvIDEwMCk7XG4gIGNvbnN0IHRyYXBQcmluY2lwYWwgPSBNYXRoLm1heCgwLCBzY2VuYXJpby5hc3NldFByaWNlIC0gdHJhcERvd24pO1xuICBjb25zdCB0cmFwTW9udGhseSA9IGNhbGNNb250aGx5UGF5bWVudCh0cmFwUHJpbmNpcGFsLCBzY2VuYXJpby50cmFwQXByLCBzY2VuYXJpby50cmFwVGVybU1vbnRocyk7XG4gIGNvbnN0IHRyYXBUb3RhbEludGVyZXN0ID0gTWF0aC5tYXgoMCwgdHJhcE1vbnRobHkgKiBzY2VuYXJpby50cmFwVGVybU1vbnRocyAtIHRyYXBQcmluY2lwYWwpO1xuICBjb25zdCBpbnRlcmVzdFNhdmVkVnNUcmFwID0gdHJhcFRvdGFsSW50ZXJlc3QgLSB0b3RhbEludGVyZXN0O1xuXG4gIGNvbnN0IGJ1ZGdldERlbHRhID0gc2NlbmFyaW8ubW9udGhseUJ1ZGdldENhcCAtIHRvdGFsTW9udGhseVBheW1lbnQ7XG4gIGNvbnN0IHdpdGhpbkJ1ZGdldCA9IHRvdGFsTW9udGhseVBheW1lbnQgPD0gc2NlbmFyaW8ubW9udGhseUJ1ZGdldENhcCArIDAuNTtcblxuICAvLyBHcm91cCByb3dzIGludG8gfjEyIHRvIDI0IGNsZWFuIGJhcnMgZm9yIGNyaXNwIHJlbmRlcmluZ1xuICBjb25zdCBpc01vcnRnYWdlID0gc2NlbmFyaW8uY2F0ZWdvcnkgPT09ICdNT1JUR0FHRSc7XG4gIGNvbnN0IGdyb3VwU2l6ZSA9IGlzTW9ydGdhZ2UgPyAxMiA6IGlucHV0cy50ZXJtTW9udGhzID4gNDggPyAzIDogMjtcbiAgY29uc3QgYnVja2V0czogQW1vcnRpemF0aW9uQnVja2V0W10gPSBbXTtcblxuICBsZXQgY3VtSW50ID0gMDtcbiAgbGV0IGN1bVByaW4gPSAwO1xuXG4gIGZvciAobGV0IGkgPSAwOyBpIDwgcm93cy5sZW5ndGg7IGkgKz0gZ3JvdXBTaXplKSB7XG4gICAgY29uc3Qgc2xpY2UgPSByb3dzLnNsaWNlKGksIGkgKyBncm91cFNpemUpO1xuICAgIGxldCBwID0gMDtcbiAgICBsZXQgZSA9IDA7XG4gICAgbGV0IGludHIgPSAwO1xuICAgIGZvciAoY29uc3Qgcm93IG9mIHNsaWNlKSB7XG4gICAgICBwICs9IHJvdy5wcmluY2lwYWw7XG4gICAgICBlICs9IHJvdy5leHRyYTtcbiAgICAgIGludHIgKz0gcm93LmludGVyZXN0O1xuICAgIH1cbiAgICBjdW1JbnQgKz0gaW50cjtcbiAgICBjdW1QcmluICs9IHAgKyBlO1xuICAgIGNvbnN0IHN0YXJ0TSA9IHNsaWNlWzBdLm1vbnRoO1xuICAgIGNvbnN0IGVuZE0gPSBzbGljZVtzbGljZS5sZW5ndGggLSAxXS5tb250aDtcbiAgICBjb25zdCBsYWJlbCA9IGlzTW9ydGdhZ2VcbiAgICAgID8gYFlyICR7TWF0aC5jZWlsKGVuZE0gLyAxMil9YFxuICAgICAgOiBgTSR7ZW5kTX1gO1xuXG4gICAgYnVja2V0cy5wdXNoKHtcbiAgICAgIGluZGV4OiBidWNrZXRzLmxlbmd0aCxcbiAgICAgIGxhYmVsLFxuICAgICAgc3RhcnRNb250aDogc3RhcnRNLFxuICAgICAgZW5kTW9udGg6IGVuZE0sXG4gICAgICBwcmluY2lwYWw6IHAsXG4gICAgICBleHRyYVByaW5jaXBhbDogZSxcbiAgICAgIGludGVyZXN0OiBpbnRyLFxuICAgICAgZW5kaW5nQmFsYW5jZTogc2xpY2Vbc2xpY2UubGVuZ3RoIC0gMV0uZW5kaW5nQmFsYW5jZSxcbiAgICAgIGN1bXVsYXRpdmVJbnRlcmVzdDogY3VtSW50LFxuICAgICAgY3VtdWxhdGl2ZVByaW5jaXBhbDogY3VtUHJpbixcbiAgICB9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgbG9hbkFtb3VudCxcbiAgICBkb3duUGF5bWVudCxcbiAgICByZW1haW5pbmdFbWVyZ2VuY3lGdW5kLFxuICAgIHNjaGVkdWxlZE1vbnRobHksXG4gICAgdG90YWxNb250aGx5UGF5bWVudCxcbiAgICB0b3RhbEludGVyZXN0LFxuICAgIHRydWVUb3RhbENvc3QsXG4gICAgcGF5b2ZmTW9udGhzLFxuICAgIG9yaWdpbmFsVGVybU1vbnRoczogaW5wdXRzLnRlcm1Nb250aHMsXG4gICAgbW9udGhzU2F2ZWQsXG4gICAgdHJhcFRvdGFsSW50ZXJlc3QsXG4gICAgaW50ZXJlc3RTYXZlZFZzVHJhcCxcbiAgICB3aXRoaW5CdWRnZXQsXG4gICAgYnVkZ2V0RGVsdGEsXG4gICAgYnVja2V0cyxcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGZvcm1hdEN1cnJlbmN5KGFtb3VudDogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3Qgcm91bmRlZCA9IE1hdGgucm91bmQoYW1vdW50KTtcbiAgY29uc3Qgc2lnbiA9IHJvdW5kZWQgPCAwID8gJy0nIDogJyc7XG4gIHJldHVybiBgJHtzaWdufSQke01hdGguYWJzKHJvdW5kZWQpLnRvTG9jYWxlU3RyaW5nKCdlbi1VUycpfWA7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBmb3JtYXRNb250aHMobW9udGhzOiBudW1iZXIsIGlzTW9ydGdhZ2U6IGJvb2xlYW4pOiBzdHJpbmcge1xuICBpZiAoaXNNb3J0Z2FnZSkge1xuICAgIGNvbnN0IHlycyA9IE1hdGguZmxvb3IobW9udGhzIC8gMTIpO1xuICAgIGNvbnN0IHJlbSA9IG1vbnRocyAlIDEyO1xuICAgIHJldHVybiByZW0gPT09IDAgPyBgJHt5cnN9IHlyYCA6IGAke3lyc315ICR7cmVtfW1gO1xuICB9XG4gIHJldHVybiBgJHttb250aHN9IG1vYDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNvbXB1dGVBdWRpdEdyYWRlKFxuICByZXN1bHQ6IEFtb3J0aXphdGlvblJlc3VsdCxcbiAgc2NlbmFyaW86IExvYW5TY2VuYXJpbyxcbiAgdXNlZENyZWRpdFBlbmFsdHk6IGJvb2xlYW5cbik6IHN0cmluZyB7XG4gIGlmICh1c2VkQ3JlZGl0UGVuYWx0eSkgcmV0dXJuICdDKyc7XG4gIGNvbnN0IHNhdmluZ3NSYXRpbyA9IHJlc3VsdC50cmFwVG90YWxJbnRlcmVzdCA+IDBcbiAgICA/IHJlc3VsdC5pbnRlcmVzdFNhdmVkVnNUcmFwIC8gcmVzdWx0LnRyYXBUb3RhbEludGVyZXN0XG4gICAgOiAwO1xuICBjb25zdCBoZWFsdGh5RnVuZCA9IHJlc3VsdC5yZW1haW5pbmdFbWVyZ2VuY3lGdW5kID49IHNjZW5hcmlvLnJlY29tbWVuZGVkQnVmZmVyO1xuXG4gIGlmIChzYXZpbmdzUmF0aW8gPj0gMC40MiAmJiBoZWFsdGh5RnVuZCkgcmV0dXJuICdTJztcbiAgaWYgKHNhdmluZ3NSYXRpbyA+PSAwLjI4ICYmIGhlYWx0aHlGdW5kKSByZXR1cm4gJ0ErJztcbiAgaWYgKHNhdmluZ3NSYXRpbyA+PSAwLjE2KSByZXR1cm4gJ0EnO1xuICBpZiAoc2F2aW5nc1JhdGlvID49IDAuMDUpIHJldHVybiAnQisnO1xuICByZXR1cm4gJ0InO1xufVxuIiwgImltcG9ydCB7IEFtb3J0aXphdGlvbkJ1Y2tldCwgQW1vcnRpemF0aW9uUmVzdWx0LCBDaGFydE1vZGUgfSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IGZvcm1hdEN1cnJlbmN5IH0gZnJvbSAnLi9hbW9ydGl6YXRpb24nO1xuXG5pbnRlcmZhY2UgUGFydGljbGUge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgc2l6ZTogbnVtYmVyO1xuICBjb2xvcjogc3RyaW5nO1xuICBhbHBoYTogbnVtYmVyO1xuICByb3Q6IG51bWJlcjtcbiAgdnJvdDogbnVtYmVyO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbn1cblxuZXhwb3J0IGNsYXNzIExlZGdlckNoYXJ0UmVuZGVyZXIge1xuICBwcml2YXRlIGJnQ2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBiZ0N0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIGNoYXJ0Q2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjaGFydEN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIHRvb2x0aXBFbDogSFRNTEVsZW1lbnQ7XG5cbiAgcHJpdmF0ZSBkcHIgPSAxO1xuICBwcml2YXRlIGJnVyA9IDE7XG4gIHByaXZhdGUgYmdIID0gMTtcbiAgcHJpdmF0ZSBjaGFydFcgPSAxO1xuICBwcml2YXRlIGNoYXJ0SCA9IDE7XG5cbiAgcHJpdmF0ZSB0aW1lID0gMDtcbiAgcHJpdmF0ZSBob3ZlcmVkQnVja2V0SW5kZXggPSAtMTtcbiAgcHJpdmF0ZSBzdGFtcFByb2dyZXNzID0gMDsgLy8gMCA9IG5vbmUsID4wIGFuaW1hdGluZyB0byAxXG4gIHByaXZhdGUgc3RhbXBBY3RpdmUgPSBmYWxzZTtcbiAgcHJpdmF0ZSBwYXJ0aWNsZXM6IFBhcnRpY2xlW10gPSBbXTtcblxuICAvLyBDYWNoZWQgY2hhcnQgZ2VvbWV0cnkgZm9yIHBvaW50ZXIgaGl0LXRlc3RpbmdcbiAgcHJpdmF0ZSBwbG90TGVmdCA9IDU2O1xuICBwcml2YXRlIHBsb3RSaWdodCA9IDE4O1xuICBwcml2YXRlIHBsb3RUb3AgPSAyNjtcbiAgcHJpdmF0ZSBwbG90Qm90dG9tID0gMzY7XG4gIHByaXZhdGUgY3VycmVudFJlc3VsdDogQW1vcnRpemF0aW9uUmVzdWx0IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgY3VycmVudE1vZGU6IENoYXJ0TW9kZSA9ICdiYXJzJztcbiAgcHJpdmF0ZSBhdWRpdFByb2dyZXNzID0gMDsgLy8gMC4uMSBkdXJpbmcgYXVkaXQgYW5pbWF0aW9uXG4gIHByaXZhdGUgaXNBdWRpdGluZyA9IGZhbHNlO1xuICBwcml2YXRlIGlzTW9ydGdhZ2UgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcihcbiAgICBiZ0NhbnZhczogSFRNTENhbnZhc0VsZW1lbnQsXG4gICAgY2hhcnRDYW52YXM6IEhUTUxDYW52YXNFbGVtZW50LFxuICAgIHRvb2x0aXBFbDogSFRNTEVsZW1lbnRcbiAgKSB7XG4gICAgdGhpcy5iZ0NhbnZhcyA9IGJnQ2FudmFzO1xuICAgIHRoaXMuYmdDdHggPSBiZ0NhbnZhcy5nZXRDb250ZXh0KCcyZCcpITtcbiAgICB0aGlzLmNoYXJ0Q2FudmFzID0gY2hhcnRDYW52YXM7XG4gICAgdGhpcy5jaGFydEN0eCA9IGNoYXJ0Q2FudmFzLmdldENvbnRleHQoJzJkJykhO1xuICAgIHRoaXMudG9vbHRpcEVsID0gdG9vbHRpcEVsO1xuXG4gICAgdGhpcy5iaW5kUG9pbnRlckV2ZW50cygpO1xuICAgIHRoaXMucmVzaXplKCk7XG4gIH1cblxuICBwdWJsaWMgcmVzaXplKCk6IHZvaWQge1xuICAgIHRoaXMuZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG5cbiAgICB0aGlzLmJnVyA9IE1hdGgubWF4KDEsIHdpbmRvdy5pbm5lcldpZHRoKTtcbiAgICB0aGlzLmJnSCA9IE1hdGgubWF4KDEsIHdpbmRvdy5pbm5lckhlaWdodCk7XG4gICAgdGhpcy5iZ0NhbnZhcy53aWR0aCA9IE1hdGgucm91bmQodGhpcy5iZ1cgKiB0aGlzLmRwcik7XG4gICAgdGhpcy5iZ0NhbnZhcy5oZWlnaHQgPSBNYXRoLnJvdW5kKHRoaXMuYmdIICogdGhpcy5kcHIpO1xuICAgIHRoaXMuYmdDdHguc2V0VHJhbnNmb3JtKHRoaXMuZHByLCAwLCAwLCB0aGlzLmRwciwgMCwgMCk7XG5cbiAgICBjb25zdCByZWN0ID0gdGhpcy5jaGFydENhbnZhcy5wYXJlbnRFbGVtZW50Py5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICBpZiAocmVjdCAmJiByZWN0LndpZHRoID4gMTAgJiYgcmVjdC5oZWlnaHQgPiAxMCkge1xuICAgICAgdGhpcy5jaGFydFcgPSBNYXRoLnJvdW5kKHJlY3Qud2lkdGgpO1xuICAgICAgdGhpcy5jaGFydEggPSBNYXRoLnJvdW5kKHJlY3QuaGVpZ2h0KTtcbiAgICAgIHRoaXMuY2hhcnRDYW52YXMud2lkdGggPSBNYXRoLnJvdW5kKHRoaXMuY2hhcnRXICogdGhpcy5kcHIpO1xuICAgICAgdGhpcy5jaGFydENhbnZhcy5oZWlnaHQgPSBNYXRoLnJvdW5kKHRoaXMuY2hhcnRIICogdGhpcy5kcHIpO1xuICAgICAgdGhpcy5jaGFydEN0eC5zZXRUcmFuc2Zvcm0odGhpcy5kcHIsIDAsIDAsIHRoaXMuZHByLCAwLCAwKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc2V0RGF0YShcbiAgICByZXN1bHQ6IEFtb3J0aXphdGlvblJlc3VsdCxcbiAgICBtb2RlOiBDaGFydE1vZGUsXG4gICAgaXNNb3J0Z2FnZTogYm9vbGVhbixcbiAgICBhdWRpdFByb2dyZXNzOiBudW1iZXIsXG4gICAgaXNBdWRpdGluZzogYm9vbGVhblxuICApOiB2b2lkIHtcbiAgICB0aGlzLmN1cnJlbnRSZXN1bHQgPSByZXN1bHQ7XG4gICAgdGhpcy5jdXJyZW50TW9kZSA9IG1vZGU7XG4gICAgdGhpcy5pc01vcnRnYWdlID0gaXNNb3J0Z2FnZTtcbiAgICB0aGlzLmF1ZGl0UHJvZ3Jlc3MgPSBhdWRpdFByb2dyZXNzO1xuICAgIHRoaXMuaXNBdWRpdGluZyA9IGlzQXVkaXRpbmc7XG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlclBhaWRTdGFtcCgpOiB2b2lkIHtcbiAgICB0aGlzLnN0YW1wQWN0aXZlID0gdHJ1ZTtcbiAgICB0aGlzLnN0YW1wUHJvZ3Jlc3MgPSAwLjAwMTtcbiAgICB0aGlzLnBhcnRpY2xlcyA9IFtdO1xuICAgIGNvbnN0IGN4ID0gdGhpcy5jaGFydFcgKiAwLjUyO1xuICAgIGNvbnN0IGN5ID0gdGhpcy5jaGFydEggKiAwLjQ2O1xuICAgIGNvbnN0IGNvbG9ycyA9IFsnIzE1ODAzZCcsICcjMGY3NjZlJywgJyMxMGI5ODEnLCAnI2Q5NzcwNicsICcjMTMyMzJjJ107XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzNjsgaSsrKSB7XG4gICAgICBjb25zdCBhbmdsZSA9IChNYXRoLlBJICogMiAqIGkpIC8gMzYgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjI1O1xuICAgICAgY29uc3Qgc3BlZWQgPSA3NSArIE1hdGgucmFuZG9tKCkgKiAxOTA7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgeDogY3ggKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA2MCxcbiAgICAgICAgeTogY3kgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAyNCxcbiAgICAgICAgdng6IE1hdGguY29zKGFuZ2xlKSAqIHNwZWVkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nbGUpICogc3BlZWQgLSA0MCxcbiAgICAgICAgc2l6ZTogNCArIE1hdGgucmFuZG9tKCkgKiA1LFxuICAgICAgICBjb2xvcjogY29sb3JzW2kgJSBjb2xvcnMubGVuZ3RoXSxcbiAgICAgICAgYWxwaGE6IDEsXG4gICAgICAgIHJvdDogTWF0aC5yYW5kb20oKSAqIE1hdGguUEksXG4gICAgICAgIHZyb3Q6IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDEwLFxuICAgICAgICBsaWZlOiAwLFxuICAgICAgICBtYXhMaWZlOiAwLjc1ICsgTWF0aC5yYW5kb20oKSAqIDAuNTUsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgY2xlYXJTdGFtcCgpOiB2b2lkIHtcbiAgICB0aGlzLnN0YW1wQWN0aXZlID0gZmFsc2U7XG4gICAgdGhpcy5zdGFtcFByb2dyZXNzID0gMDtcbiAgICB0aGlzLnBhcnRpY2xlcyA9IFtdO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy50aW1lICs9IGR0O1xuXG4gICAgaWYgKHRoaXMuc3RhbXBBY3RpdmUgJiYgdGhpcy5zdGFtcFByb2dyZXNzIDwgMSkge1xuICAgICAgdGhpcy5zdGFtcFByb2dyZXNzID0gTWF0aC5taW4oMSwgdGhpcy5zdGFtcFByb2dyZXNzICsgZHQgKiAzLjYpO1xuICAgIH1cblxuICAgIGZvciAobGV0IGkgPSB0aGlzLnBhcnRpY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcCA9IHRoaXMucGFydGljbGVzW2ldO1xuICAgICAgcC5saWZlICs9IGR0O1xuICAgICAgaWYgKHAubGlmZSA+PSBwLm1heExpZmUpIHtcbiAgICAgICAgdGhpcy5wYXJ0aWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIHAueCArPSBwLnZ4ICogZHQ7XG4gICAgICBwLnkgKz0gcC52eSAqIGR0O1xuICAgICAgcC52eSArPSAzMjAgKiBkdDsgLy8gZ3Jhdml0eVxuICAgICAgcC5yb3QgKz0gcC52cm90ICogZHQ7XG4gICAgICBwLmFscGhhID0gMSAtIHAubGlmZSAvIHAubWF4TGlmZTtcbiAgICB9XG5cbiAgICB0aGlzLnJlbmRlckJhY2tncm91bmQoKTtcbiAgICB0aGlzLnJlbmRlckNoYXJ0KCk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckJhY2tncm91bmQoKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5iZ0N0eDtcbiAgICBjb25zdCB3ID0gdGhpcy5iZ1c7XG4gICAgY29uc3QgaCA9IHRoaXMuYmdIO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjZjVmMWU2JztcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdywgaCk7XG5cbiAgICAvLyBTdWJ0bGUgaG9yaXpvbnRhbCBsZWRnZXIgbGluZXNcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxOSwgMzUsIDQ0LCAwLjA0NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGNvbnN0IGxpbmVHYXAgPSAzMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgeSA9IGxpbmVHYXA7IHkgPCBoOyB5ICs9IGxpbmVHYXApIHtcbiAgICAgIGN0eC5tb3ZlVG8oMCwgeSArIDAuNSk7XG4gICAgICBjdHgubGluZVRvKHcsIHkgKyAwLjUpO1xuICAgIH1cbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBTdWJ0bGUgdmVydGljYWwgbWFyZ2luIHJ1bGVcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgxOTQsIDY1LCAxMiwgMC4wOCknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKDQ0LjUsIDApO1xuICAgIGN0eC5saW5lVG8oNDQuNSwgaCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQW5pbWF0ZWQgYW1iaWVudCBhbW9ydGl6YXRpb24gd2F2ZSByaWJib25zIGJlaGluZCB0aXRsZSAvIGRhc2hib2FyZFxuICAgIGNvbnN0IGRyYXdSaWJib24gPSAoeUJhc2U6IG51bWJlciwgYW1wOiBudW1iZXIsIHNwZWVkOiBudW1iZXIsIGNvbG9yOiBzdHJpbmcpID0+IHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oMCwgaCk7XG4gICAgICBjb25zdCBzdGVwcyA9IDQwO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPD0gc3RlcHM7IGkrKykge1xuICAgICAgICBjb25zdCB4ID0gKGkgLyBzdGVwcykgKiB3O1xuICAgICAgICBjb25zdCB0ID0gaSAvIHN0ZXBzO1xuICAgICAgICBjb25zdCB3YXZlID1cbiAgICAgICAgICBNYXRoLnNpbih0ICogNC4yICsgdGhpcy50aW1lICogc3BlZWQpICogYW1wICtcbiAgICAgICAgICBNYXRoLmNvcyh0ICogMi41IC0gdGhpcy50aW1lICogc3BlZWQgKiAwLjcpICogKGFtcCAqIDAuNDUpO1xuICAgICAgICBjdHgubGluZVRvKHgsIHlCYXNlICsgd2F2ZSk7XG4gICAgICB9XG4gICAgICBjdHgubGluZVRvKHcsIGgpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGNvbG9yO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9O1xuXG4gICAgZHJhd1JpYmJvbihoICogMC43NCwgMjQsIDAuNTUsICdyZ2JhKDIzNCwgODgsIDEyLCAwLjA1NSknKTtcbiAgICBkcmF3UmliYm9uKGggKiAwLjgyLCAyMCwgMC43MiwgJ3JnYmEoMTUsIDExOCwgMTEwLCAwLjA3KScpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJDaGFydCgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmNoYXJ0Q3R4O1xuICAgIGNvbnN0IHcgPSB0aGlzLmNoYXJ0VztcbiAgICBjb25zdCBoID0gdGhpcy5jaGFydEg7XG4gICAgY29uc3QgcmVzID0gdGhpcy5jdXJyZW50UmVzdWx0O1xuXG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCB3LCBoKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyNmYWY3ZWYnO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCB3LCBoKTtcblxuICAgIGlmICghcmVzIHx8IHJlcy5idWNrZXRzLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXG4gICAgdGhpcy5wbG90TGVmdCA9IHcgPCA0MjAgPyA0OCA6IDU4O1xuICAgIHRoaXMucGxvdFJpZ2h0ID0gMTY7XG4gICAgdGhpcy5wbG90VG9wID0gMjQ7XG4gICAgdGhpcy5wbG90Qm90dG9tID0gMzQ7XG5cbiAgICBjb25zdCBwbG90VyA9IE1hdGgubWF4KDQwLCB3IC0gdGhpcy5wbG90TGVmdCAtIHRoaXMucGxvdFJpZ2h0KTtcbiAgICBjb25zdCBwbG90SCA9IE1hdGgubWF4KDQwLCBoIC0gdGhpcy5wbG90VG9wIC0gdGhpcy5wbG90Qm90dG9tKTtcbiAgICBjb25zdCBidWNrZXRzID0gcmVzLmJ1Y2tldHM7XG5cbiAgICAvLyBNYXggc3RhY2tlZCBoZWlnaHQgcGVyIGJ1Y2tldFxuICAgIGxldCBtYXhWYWwgPSAxO1xuICAgIGZvciAoY29uc3QgYiBvZiBidWNrZXRzKSB7XG4gICAgICBjb25zdCBzdW0gPSBiLnByaW5jaXBhbCArIGIuZXh0cmFQcmluY2lwYWwgKyBiLmludGVyZXN0O1xuICAgICAgaWYgKHN1bSA+IG1heFZhbCkgbWF4VmFsID0gc3VtO1xuICAgIH1cbiAgICBtYXhWYWwgKj0gMS4xMjtcblxuICAgIC8vIEhvcml6b250YWwgZ3JpZCBsaW5lcyAmIFkgYXhpcyBsYWJlbHNcbiAgICBjb25zdCB0aWNrcyA9IDQ7XG4gICAgY3R4LmZvbnQgPSAnNzAwIDExcHggU3BhY2VNb25vLCBtb25vc3BhY2UnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAncmlnaHQnO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDw9IHRpY2tzOyBpKyspIHtcbiAgICAgIGNvbnN0IHJhdGlvID0gaSAvIHRpY2tzO1xuICAgICAgY29uc3QgeSA9IHRoaXMucGxvdFRvcCArIHBsb3RIICogKDEgLSByYXRpbyk7XG4gICAgICBjb25zdCB2YWwgPSBtYXhWYWwgKiByYXRpbztcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaSA9PT0gMCA/ICdyZ2JhKDE5LCAzNSwgNDQsIDAuMjUpJyA6ICdyZ2JhKDE5LCAzNSwgNDQsIDAuMDkpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBpID09PSAwID8gMS41IDogMTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8odGhpcy5wbG90TGVmdCwgeSk7XG4gICAgICBjdHgubGluZVRvKHRoaXMucGxvdExlZnQgKyBwbG90VywgeSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzVhNmI3NSc7XG4gICAgICBjb25zdCBzaG9ydFZhbCA9IHZhbCA+PSAxMDAwID8gYCQkeyh2YWwgLyAxMDAwKS50b0ZpeGVkKHZhbCA+PSAxMDAwMCA/IDAgOiAxKX1rYCA6IGAkJHtNYXRoLnJvdW5kKHZhbCl9YDtcbiAgICAgIGN0eC5maWxsVGV4dChzaG9ydFZhbCwgdGhpcy5wbG90TGVmdCAtIDcsIHkpO1xuICAgIH1cblxuICAgIGlmICh0aGlzLmN1cnJlbnRNb2RlID09PSAnYmFycycpIHtcbiAgICAgIHRoaXMuZHJhd1N0YWNrZWRCYXJzKGN0eCwgYnVja2V0cywgcGxvdFcsIHBsb3RILCBtYXhWYWwpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmRyYXdTdGFja2VkV2F2ZXMoY3R4LCBidWNrZXRzLCBwbG90VywgcGxvdEgsIG1heFZhbCk7XG4gICAgfVxuXG4gICAgLy8gWC1heGlzIGxhYmVscyAoaW50ZWxsaWdlbnRseSBzcGFjZWQgc28gemVybyBvdmVybGFwKVxuICAgIGN0eC5mb250ID0gJzcwMCAxMHB4IFNwYWNlTW9ubywgbW9ub3NwYWNlJztcbiAgICBjdHguZmlsbFN0eWxlID0gJyM0ZDYwNmInO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgY29uc3QgbWF4TGFiZWxzID0gTWF0aC5tYXgoMywgTWF0aC5mbG9vcihwbG90VyAvIDU0KSk7XG4gICAgY29uc3Qgc3RlcCA9IE1hdGgubWF4KDEsIE1hdGguY2VpbChidWNrZXRzLmxlbmd0aCAvIG1heExhYmVscykpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYnVja2V0cy5sZW5ndGg7IGkgKz0gc3RlcCkge1xuICAgICAgY29uc3QgY3ggPSB0aGlzLnBsb3RMZWZ0ICsgKChpICsgMC41KSAvIGJ1Y2tldHMubGVuZ3RoKSAqIHBsb3RXO1xuICAgICAgY3R4LmZpbGxUZXh0KGJ1Y2tldHNbaV0ubGFiZWwsIGN4LCB0aGlzLnBsb3RUb3AgKyBwbG90SCArIDkpO1xuICAgIH1cbiAgICAvLyBBbHdheXMgc2hvdyBmaW5hbCBwYXlvZmYgbGFiZWwgaWYgcm9vbVxuICAgIGNvbnN0IGxhc3RJZHggPSBidWNrZXRzLmxlbmd0aCAtIDE7XG4gICAgaWYgKGxhc3RJZHggPiAwICYmIGxhc3RJZHggJSBzdGVwICE9PSAwICYmIGJ1Y2tldHMubGVuZ3RoID4gMikge1xuICAgICAgY29uc3QgbGFzdFggPSB0aGlzLnBsb3RMZWZ0ICsgKChsYXN0SWR4ICsgMC41KSAvIGJ1Y2tldHMubGVuZ3RoKSAqIHBsb3RXO1xuICAgICAgY29uc3QgcHJldlNob3duWCA9IHRoaXMucGxvdExlZnQgKyAoKGxhc3RJZHggLSAobGFzdElkeCAlIHN0ZXApICsgMC41KSAvIGJ1Y2tldHMubGVuZ3RoKSAqIHBsb3RXO1xuICAgICAgaWYgKGxhc3RYIC0gcHJldlNob3duWCA+IDM4KSB7XG4gICAgICAgIGN0eC5maWxsVGV4dChidWNrZXRzW2xhc3RJZHhdLmxhYmVsLCBsYXN0WCwgdGhpcy5wbG90VG9wICsgcGxvdEggKyA5KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBBdWRpdCBwbGF5aGVhZCBzd2VlcCBsaW5lXG4gICAgaWYgKHRoaXMuaXNBdWRpdGluZyB8fCB0aGlzLmF1ZGl0UHJvZ3Jlc3MgPiAwKSB7XG4gICAgICBjb25zdCBwbGF5WCA9IHRoaXMucGxvdExlZnQgKyBNYXRoLm1pbigxLCB0aGlzLmF1ZGl0UHJvZ3Jlc3MpICogcGxvdFc7XG4gICAgICAvLyBTdWJ0bGUgY2xlYXJlZCBvdmVybGF5XG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTUsIDExOCwgMTEwLCAwLjA4KSc7XG4gICAgICBjdHguZmlsbFJlY3QodGhpcy5wbG90TGVmdCwgdGhpcy5wbG90VG9wLCBwbGF5WCAtIHRoaXMucGxvdExlZnQsIHBsb3RIKTtcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyMxMzIzMmMnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNTtcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbNSwgNF0pO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhwbGF5WCwgdGhpcy5wbG90VG9wIC0gNik7XG4gICAgICBjdHgubGluZVRvKHBsYXlYLCB0aGlzLnBsb3RUb3AgKyBwbG90SCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguc2V0TGluZURhc2goW10pO1xuXG4gICAgICAvLyBQbGF5aGVhZCBwaWxsXG4gICAgICBjb25zdCBjdXJNb250aCA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQodGhpcy5hdWRpdFByb2dyZXNzICogcmVzLnBheW9mZk1vbnRocykpO1xuICAgICAgY29uc3QgcGlsbFRleHQgPSB0aGlzLmlzTW9ydGdhZ2VcbiAgICAgICAgPyBgWXIgJHtNYXRoLmNlaWwoY3VyTW9udGggLyAxMil9YFxuICAgICAgICA6IGBNbyAke2N1ck1vbnRofWA7XG4gICAgICBjb25zdCBwaWxsVyA9IDUyO1xuICAgICAgY29uc3QgcGlsbFggPSBNYXRoLm1heCh0aGlzLnBsb3RMZWZ0LCBNYXRoLm1pbih0aGlzLnBsb3RMZWZ0ICsgcGxvdFcgLSBwaWxsVywgcGxheVggLSBwaWxsVyAvIDIpKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzEzMjMyYyc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgucm91bmRSZWN0KHBpbGxYLCAzLCBwaWxsVywgMTgsIDUpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmZic7XG4gICAgICBjdHguZm9udCA9ICc3MDAgMTBweCBTcGFjZU1vbm8sIG1vbm9zcGFjZSc7XG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICBjdHguZmlsbFRleHQocGlsbFRleHQsIHBpbGxYICsgcGlsbFcgLyAyLCAxMik7XG4gICAgfVxuXG4gICAgLy8gSG92ZXIgaGlnaGxpZ2h0IGd1aWRlXG4gICAgaWYgKHRoaXMuaG92ZXJlZEJ1Y2tldEluZGV4ID49IDAgJiYgdGhpcy5ob3ZlcmVkQnVja2V0SW5kZXggPCBidWNrZXRzLmxlbmd0aCAmJiAhdGhpcy5zdGFtcEFjdGl2ZSkge1xuICAgICAgY29uc3QgaHggPSB0aGlzLnBsb3RMZWZ0ICsgKCh0aGlzLmhvdmVyZWRCdWNrZXRJbmRleCArIDAuNSkgLyBidWNrZXRzLmxlbmd0aCkgKiBwbG90VztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE5LCAzNSwgNDQsIDAuMzUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGh4LCB0aGlzLnBsb3RUb3ApO1xuICAgICAgY3R4LmxpbmVUbyhoeCwgdGhpcy5wbG90VG9wICsgcGxvdEgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIFBhaWQgU3RhbXAgJiBDb25mZXR0aSBQYXJ0aWNsZXNcbiAgICBpZiAodGhpcy5zdGFtcEFjdGl2ZSkge1xuICAgICAgdGhpcy5kcmF3UGFpZFN0YW1wKGN0eCwgdywgaCk7XG4gICAgfVxuICAgIHRoaXMuZHJhd1BhcnRpY2xlcyhjdHgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U3RhY2tlZEJhcnMoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgYnVja2V0czogQW1vcnRpemF0aW9uQnVja2V0W10sXG4gICAgcGxvdFc6IG51bWJlcixcbiAgICBwbG90SDogbnVtYmVyLFxuICAgIG1heFZhbDogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHNsb3RXID0gcGxvdFcgLyBidWNrZXRzLmxlbmd0aDtcbiAgICBjb25zdCBiYXJXID0gTWF0aC5tYXgoNCwgTWF0aC5taW4oMzQsIHNsb3RXICogMC43MikpO1xuICAgIGNvbnN0IGJhc2VZID0gdGhpcy5wbG90VG9wICsgcGxvdEg7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGJ1Y2tldHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IGIgPSBidWNrZXRzW2ldO1xuICAgICAgY29uc3QgeCA9IHRoaXMucGxvdExlZnQgKyBpICogc2xvdFcgKyAoc2xvdFcgLSBiYXJXKSAvIDI7XG4gICAgICBjb25zdCBpc0hvdmVyID0gaSA9PT0gdGhpcy5ob3ZlcmVkQnVja2V0SW5kZXg7XG5cbiAgICAgIGNvbnN0IGhQcmluID0gKGIucHJpbmNpcGFsIC8gbWF4VmFsKSAqIHBsb3RIO1xuICAgICAgY29uc3QgaEV4dHJhID0gKGIuZXh0cmFQcmluY2lwYWwgLyBtYXhWYWwpICogcGxvdEg7XG4gICAgICBjb25zdCBoSW50ID0gKGIuaW50ZXJlc3QgLyBtYXhWYWwpICogcGxvdEg7XG5cbiAgICAgIC8vIFByaW5jaXBhbCAoYm90dG9tKVxuICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzSG92ZXIgPyAnIzBiNWM1NicgOiAnIzBmNzY2ZSc7XG4gICAgICBjdHguZmlsbFJlY3QoeCwgYmFzZVkgLSBoUHJpbiwgYmFyVywgaFByaW4pO1xuXG4gICAgICAvLyBFeHRyYSBwcmluY2lwYWwgKG1pZGRsZSlcbiAgICAgIGlmIChoRXh0cmEgPiAwLjUpIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzSG92ZXIgPyAnIzA1OTY2OScgOiAnIzEwYjk4MSc7XG4gICAgICAgIGN0eC5maWxsUmVjdCh4LCBiYXNlWSAtIGhQcmluIC0gaEV4dHJhLCBiYXJXLCBoRXh0cmEpO1xuICAgICAgfVxuXG4gICAgICAvLyBJbnRlcmVzdCAodG9wIFx1MjAxNCB2aXN1YWxseSBleHBvc2VzIGhvdyBmcm9udC1sb2FkZWQgaW50ZXJlc3QgaXMhKVxuICAgICAgaWYgKGhJbnQgPiAwLjUpIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzSG92ZXIgPyAnI2MyNDEwYycgOiAnI2VhNTgwYyc7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LnJvdW5kUmVjdCh4LCBiYXNlWSAtIGhQcmluIC0gaEV4dHJhIC0gaEludCwgYmFyVywgaEludCwgWzMsIDMsIDAsIDBdKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdTdGFja2VkV2F2ZXMoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgYnVja2V0czogQW1vcnRpemF0aW9uQnVja2V0W10sXG4gICAgcGxvdFc6IG51bWJlcixcbiAgICBwbG90SDogbnVtYmVyLFxuICAgIG1heFZhbDogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGJhc2VZID0gdGhpcy5wbG90VG9wICsgcGxvdEg7XG4gICAgY29uc3QgZ2V0WCA9IChpOiBudW1iZXIpID0+XG4gICAgICBidWNrZXRzLmxlbmd0aCA9PT0gMVxuICAgICAgICA/IHRoaXMucGxvdExlZnQgKyBwbG90VyAvIDJcbiAgICAgICAgOiB0aGlzLnBsb3RMZWZ0ICsgKGkgLyAoYnVja2V0cy5sZW5ndGggLSAxKSkgKiBwbG90VztcblxuICAgIGNvbnN0IGRyYXdBcmVhID0gKFxuICAgICAgdG9wRm46IChiOiBBbW9ydGl6YXRpb25CdWNrZXQpID0+IG51bWJlcixcbiAgICAgIGJvdEZuOiAoYjogQW1vcnRpemF0aW9uQnVja2V0KSA9PiBudW1iZXIsXG4gICAgICBmaWxsOiBzdHJpbmcsXG4gICAgICBzdHJva2U6IHN0cmluZ1xuICAgICkgPT4ge1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBidWNrZXRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHggPSBnZXRYKGkpO1xuICAgICAgICBjb25zdCB5ID0gYmFzZVkgLSAodG9wRm4oYnVja2V0c1tpXSkgLyBtYXhWYWwpICogcGxvdEg7XG4gICAgICAgIGlmIChpID09PSAwKSBjdHgubW92ZVRvKHgsIHkpO1xuICAgICAgICBlbHNlIGN0eC5saW5lVG8oeCwgeSk7XG4gICAgICB9XG4gICAgICBmb3IgKGxldCBpID0gYnVja2V0cy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgICBjb25zdCB4ID0gZ2V0WChpKTtcbiAgICAgICAgY29uc3QgeSA9IGJhc2VZIC0gKGJvdEZuKGJ1Y2tldHNbaV0pIC8gbWF4VmFsKSAqIHBsb3RIO1xuICAgICAgICBjdHgubGluZVRvKHgsIHkpO1xuICAgICAgfVxuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGZpbGw7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICAvLyBUb3AgY3Jpc3AgY29udG91clxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBidWNrZXRzLmxlbmd0aDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHggPSBnZXRYKGkpO1xuICAgICAgICBjb25zdCB5ID0gYmFzZVkgLSAodG9wRm4oYnVja2V0c1tpXSkgLyBtYXhWYWwpICogcGxvdEg7XG4gICAgICAgIGlmIChpID09PSAwKSBjdHgubW92ZVRvKHgsIHkpO1xuICAgICAgICBlbHNlIGN0eC5saW5lVG8oeCwgeSk7XG4gICAgICB9XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBzdHJva2U7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9O1xuXG4gICAgLy8gSW50ZXJlc3QgbGF5ZXIgb24gdG9wXG4gICAgZHJhd0FyZWEoXG4gICAgICAoYikgPT4gYi5wcmluY2lwYWwgKyBiLmV4dHJhUHJpbmNpcGFsICsgYi5pbnRlcmVzdCxcbiAgICAgIChiKSA9PiBiLnByaW5jaXBhbCArIGIuZXh0cmFQcmluY2lwYWwsXG4gICAgICAncmdiYSgyMzQsIDg4LCAxMiwgMC43OCknLFxuICAgICAgJyNjMjQxMGMnXG4gICAgKTtcbiAgICAvLyBFeHRyYSBwcmluY2lwYWwgbGF5ZXJcbiAgICBpZiAoYnVja2V0cy5zb21lKChiKSA9PiBiLmV4dHJhUHJpbmNpcGFsID4gMC41KSkge1xuICAgICAgZHJhd0FyZWEoXG4gICAgICAgIChiKSA9PiBiLnByaW5jaXBhbCArIGIuZXh0cmFQcmluY2lwYWwsXG4gICAgICAgIChiKSA9PiBiLnByaW5jaXBhbCxcbiAgICAgICAgJ3JnYmEoMTYsIDE4NSwgMTI5LCAwLjg1KScsXG4gICAgICAgICcjMDU5NjY5J1xuICAgICAgKTtcbiAgICB9XG4gICAgLy8gUHJpbmNpcGFsIGxheWVyIG9uIGJvdHRvbVxuICAgIGRyYXdBcmVhKFxuICAgICAgKGIpID0+IGIucHJpbmNpcGFsLFxuICAgICAgKCkgPT4gMCxcbiAgICAgICdyZ2JhKDE1LCAxMTgsIDExMCwgMC44NiknLFxuICAgICAgJyMwYjVjNTYnXG4gICAgKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BhaWRTdGFtcChjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgdzogbnVtYmVyLCBoOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBwID0gdGhpcy5zdGFtcFByb2dyZXNzO1xuICAgIC8vIEVsYXN0aWMgc2xhbSBlYXNpbmdcbiAgICBjb25zdCBzY2FsZSA9IHAgPCAwLjcgPyAyLjEgLSAocCAvIDAuNykgKiAxLjE4IDogMC45MiArIE1hdGguc2luKCgocCAtIDAuNykgLyAwLjMpICogTWF0aC5QSSkgKiAwLjEgKyAoKHAgLSAwLjcpIC8gMC4zKSAqIDAuMDg7XG4gICAgY29uc3QgYWxwaGEgPSBNYXRoLm1pbigxLCBwICogMi40KTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZSh3ICogMC41MiwgaCAqIDAuNDYpO1xuICAgIGN0eC5yb3RhdGUoLTAuMTQpO1xuICAgIGN0eC5zY2FsZShzY2FsZSwgc2NhbGUpO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IGFscGhhICogMC45MjtcblxuICAgIGNvbnN0IGJ3ID0gTWF0aC5taW4oMjQwLCB3ICogMC42Mik7XG4gICAgY29uc3QgYmggPSA3NDtcblxuICAgIC8vIFNsaWdodCBwYXBlciBiYWNraW5nIHNvIHN0YW1wIHBvcHMgY3Jpc3BseSBvdmVyIGJhcnNcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjU1LCAyNTMsIDI0OCwgMC44OCknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KC1idyAvIDIsIC1iaCAvIDIsIGJ3LCBiaCwgMTApO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBPdXRlciBkb3VibGUgcnViYmVyLXN0YW1wIGJvcmRlclxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMTU4MDNkJztcbiAgICBjdHgubGluZVdpZHRoID0gNC41O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgucm91bmRSZWN0KC1idyAvIDIsIC1iaCAvIDIsIGJ3LCBiaCwgMTApO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5yb3VuZFJlY3QoLWJ3IC8gMiArIDYsIC1iaCAvIDIgKyA2LCBidyAtIDEyLCBiaCAtIDEyLCA2KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBTdGFtcCB0ZXh0XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMTU4MDNkJztcbiAgICBjdHguZm9udCA9ICc3MDAgMjhweCBTcGFjZU1vbm8sIG1vbm9zcGFjZSc7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICBjdHguZmlsbFRleHQoJ1BBSUQgSU4gRlVMTCcsIDAsIC02KTtcblxuICAgIGN0eC5mb250ID0gJzcwMCAxMXB4IFNwYWNlTW9ubywgbW9ub3NwYWNlJztcbiAgICBjdHguZmlsbFRleHQoJ1x1MjYwNSBBVURJVCBBUFBST1ZFRCBcdTI2MDUnLCAwLCAxOSk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UGFydGljbGVzKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGFydGljbGVzKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnRyYW5zbGF0ZShwLngsIHAueSk7XG4gICAgICBjdHgucm90YXRlKHAucm90KTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IHAuYWxwaGE7XG4gICAgICBjdHguZmlsbFN0eWxlID0gcC5jb2xvcjtcbiAgICAgIGN0eC5maWxsUmVjdCgtcC5zaXplIC8gMiwgLXAuc2l6ZSAvIDIsIHAuc2l6ZSwgcC5zaXplICogMC42NSk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYmluZFBvaW50ZXJFdmVudHMoKTogdm9pZCB7XG4gICAgY29uc3QgdXBkYXRlSG92ZXIgPSAoY2xpZW50WDogbnVtYmVyLCBjbGllbnRZOiBudW1iZXIpID0+IHtcbiAgICAgIGlmICghdGhpcy5jdXJyZW50UmVzdWx0IHx8IHRoaXMuY3VycmVudFJlc3VsdC5idWNrZXRzLmxlbmd0aCA9PT0gMCB8fCB0aGlzLnN0YW1wQWN0aXZlKSB7XG4gICAgICAgIHRoaXMuaGlkZVRvb2x0aXAoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3QgcmVjdCA9IHRoaXMuY2hhcnRDYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCB4ID0gY2xpZW50WCAtIHJlY3QubGVmdDtcbiAgICAgIGNvbnN0IHkgPSBjbGllbnRZIC0gcmVjdC50b3A7XG4gICAgICBjb25zdCBwbG90VyA9IE1hdGgubWF4KDQwLCB0aGlzLmNoYXJ0VyAtIHRoaXMucGxvdExlZnQgLSB0aGlzLnBsb3RSaWdodCk7XG5cbiAgICAgIGlmICh4IDwgdGhpcy5wbG90TGVmdCB8fCB4ID4gdGhpcy5wbG90TGVmdCArIHBsb3RXIHx8IHkgPCB0aGlzLnBsb3RUb3AgfHwgeSA+IHRoaXMuY2hhcnRIIC0gdGhpcy5wbG90Qm90dG9tKSB7XG4gICAgICAgIHRoaXMuaGlkZVRvb2x0aXAoKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICBjb25zdCByYXRpbyA9ICh4IC0gdGhpcy5wbG90TGVmdCkgLyBwbG90VztcbiAgICAgIGNvbnN0IGlkeCA9IE1hdGgubWF4KFxuICAgICAgICAwLFxuICAgICAgICBNYXRoLm1pbih0aGlzLmN1cnJlbnRSZXN1bHQuYnVja2V0cy5sZW5ndGggLSAxLCBNYXRoLmZsb29yKHJhdGlvICogdGhpcy5jdXJyZW50UmVzdWx0LmJ1Y2tldHMubGVuZ3RoKSlcbiAgICAgICk7XG4gICAgICB0aGlzLmhvdmVyZWRCdWNrZXRJbmRleCA9IGlkeDtcbiAgICAgIGNvbnN0IGIgPSB0aGlzLmN1cnJlbnRSZXN1bHQuYnVja2V0c1tpZHhdO1xuICAgICAgY29uc3QgdG90YWwgPSBiLnByaW5jaXBhbCArIGIuZXh0cmFQcmluY2lwYWwgKyBiLmludGVyZXN0O1xuICAgICAgY29uc3QgaW50UGN0ID0gdG90YWwgPiAwID8gTWF0aC5yb3VuZCgoYi5pbnRlcmVzdCAvIHRvdGFsKSAqIDEwMCkgOiAwO1xuXG4gICAgICB0aGlzLnRvb2x0aXBFbC5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXYgc3R5bGU9XCJmb250LWZhbWlseTp2YXIoLS1mb250LW1vbm8pO2ZvbnQtc2l6ZToxMXB4O29wYWNpdHk6Ljg7bWFyZ2luLWJvdHRvbTozcHhcIj4ke2IubGFiZWx9IChNbyAke2Iuc3RhcnRNb250aH1cdTIwMTMke2IuZW5kTW9udGh9KTwvZGl2PlxuICAgICAgICA8ZGl2PlByaW5jaXBhbDogPHN0cm9uZyBzdHlsZT1cImNvbG9yOiM1ZWVhZDRcIj4ke2Zvcm1hdEN1cnJlbmN5KGIucHJpbmNpcGFsICsgYi5leHRyYVByaW5jaXBhbCl9PC9zdHJvbmc+PC9kaXY+XG4gICAgICAgIDxkaXY+SW50ZXJlc3Q6IDxzdHJvbmcgc3R5bGU9XCJjb2xvcjojZmRiYTc0XCI+JHtmb3JtYXRDdXJyZW5jeShiLmludGVyZXN0KX08L3N0cm9uZz4gKCR7aW50UGN0fSUpPC9kaXY+XG4gICAgICAgIDxkaXYgc3R5bGU9XCJib3JkZXItdG9wOjFweCBzb2xpZCByZ2JhKDI1NSwyNTUsMjU1LC4xNSk7bWFyZ2luLXRvcDo0cHg7cGFkZGluZy10b3A6M3B4XCI+QmFsYW5jZTogPHN0cm9uZz4ke2Zvcm1hdEN1cnJlbmN5KGIuZW5kaW5nQmFsYW5jZSl9PC9zdHJvbmc+PC9kaXY+XG4gICAgICBgO1xuICAgICAgdGhpcy50b29sdGlwRWwuaGlkZGVuID0gZmFsc2U7XG5cbiAgICAgIGNvbnN0IHRpcFcgPSAxNzA7XG4gICAgICBjb25zdCBsZWZ0ID0geCArIDE0ICsgdGlwVyA+IHRoaXMuY2hhcnRXID8gTWF0aC5tYXgoOCwgeCAtIHRpcFcgLSAxMikgOiB4ICsgMTQ7XG4gICAgICBjb25zdCB0b3AgPSBNYXRoLm1heCg4LCBNYXRoLm1pbih0aGlzLmNoYXJ0SCAtIDEwOCwgeSAtIDIwKSk7XG4gICAgICB0aGlzLnRvb2x0aXBFbC5zdHlsZS5sZWZ0ID0gYCR7bGVmdH1weGA7XG4gICAgICB0aGlzLnRvb2x0aXBFbC5zdHlsZS50b3AgPSBgJHt0b3B9cHhgO1xuICAgIH07XG5cbiAgICB0aGlzLmNoYXJ0Q2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHVwZGF0ZUhvdmVyKGUuY2xpZW50WCwgZS5jbGllbnRZKSk7XG4gICAgdGhpcy5jaGFydENhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB1cGRhdGVIb3ZlcihlLmNsaWVudFgsIGUuY2xpZW50WSkpO1xuICAgIHRoaXMuY2hhcnRDYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmxlYXZlJywgKCkgPT4gdGhpcy5oaWRlVG9vbHRpcCgpKTtcbiAgfVxuXG4gIHByaXZhdGUgaGlkZVRvb2x0aXAoKTogdm9pZCB7XG4gICAgdGhpcy5ob3ZlcmVkQnVja2V0SW5kZXggPSAtMTtcbiAgICB0aGlzLnRvb2x0aXBFbC5oaWRkZW4gPSB0cnVlO1xuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5leHBvcnQgY2xhc3MgTGVkZ2VyQXVkaW8ge1xuICBwcml2YXRlIGF1ZGlvOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgc3RhcnRlZEJnbSA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAuMjgsXG4gICAgICBzZnhWb2x1bWU6IDAuNjUsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ3RydWVfY29zdF9sZWRnZXJfbXV0ZWQnLFxuICAgICAgZGVmYXVsdFNmeE1pbkdhcE1zOiAzNSxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBhc3luYyB1bmxvY2tBbmRTdGFydCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHtcbiAgICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICAgIGF3YWl0IHRoaXMuYXVkaW8ubG9hZCh7XG4gICAgICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9sZWRnZXJfYmdtLm1wMycsXG4gICAgICAgIHRpY2s6ICdhc3NldHMvYXVkaW8vdGljay53YXYnLFxuICAgICAgICBjbGljazogJ2Fzc2V0cy9hdWRpby9jbGljay53YXYnLFxuICAgICAgICBhbGVydDogJ2Fzc2V0cy9hdWRpby9hbGVydC53YXYnLFxuICAgICAgICBmdW5kX3VzZTogJ2Fzc2V0cy9hdWRpby9mdW5kX3VzZS53YXYnLFxuICAgICAgICBzdGFtcDogJ2Fzc2V0cy9hdWRpby9zdGFtcC53YXYnLFxuICAgICAgICB3YXJuOiAnYXNzZXRzL2F1ZGlvL3dhcm4ud2F2JyxcbiAgICAgIH0pO1xuICAgIH1cbiAgICBpZiAoIXRoaXMuc3RhcnRlZEJnbSkge1xuICAgICAgdGhpcy5zdGFydGVkQmdtID0gdHJ1ZTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMjgsIGZhZGVNczogNjAwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBwbGF5VGljaygpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCd0aWNrJywgeyB2b2x1bWU6IDAuNDUsIGppdHRlcjogMC4wNiwgbWluR2FwTXM6IDQ1IH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlDbGljaygpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdjbGljaycsIHsgdm9sdW1lOiAwLjU1LCBqaXR0ZXI6IDAuMDQsIG1pbkdhcE1zOiA0MCB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5QWxlcnQoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMuYXVkaW8ucGxheVNmeCgnYWxlcnQnLCB7IHZvbHVtZTogMC43MiwgbWluR2FwTXM6IDEyMCB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5RnVuZFVzZSgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdmdW5kX3VzZScsIHsgdm9sdW1lOiAwLjY4LCBtaW5HYXBNczogMTAwIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlTdGFtcCgpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMubG9hZGVkKSByZXR1cm47XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KCdzdGFtcCcsIHsgdm9sdW1lOiAwLjg1LCBtaW5HYXBNczogMjAwIH0pO1xuICB9XG5cbiAgcHVibGljIHBsYXlXYXJuKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmF1ZGlvLnBsYXlTZngoJ3dhcm4nLCB7IHZvbHVtZTogMC41NSwgbWluR2FwTXM6IDE0MCB9KTtcbiAgfVxuXG4gIHB1YmxpYyB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHB1YmxpYyBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxufVxuIiwgImltcG9ydCB7IGxvYWRTdGF0ZSwgc2F2ZVN0YXRlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQge1xuICBBdWRpdFBoYXNlLFxuICBDaGFydE1vZGUsXG4gIENvbXBsZXRlZERlYWxSZWNvcmQsXG4gIEdhbWVTdGF0ZVNuYXBzaG90LFxuICBMb2FuSW5wdXRzLFxuICBNYWludGVuYW5jZUV2ZW50LFxuICBTY2VuYXJpb0lkLFxufSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IFNDRU5BUklPX09SREVSLCBTQ0VOQVJJT1MgfSBmcm9tICcuL3NjZW5hcmlvcyc7XG5pbXBvcnQge1xuICBjb21wdXRlQW1vcnRpemF0aW9uLFxuICBjb21wdXRlQXVkaXRHcmFkZSxcbiAgZm9ybWF0Q3VycmVuY3ksXG4gIGZvcm1hdE1vbnRocyxcbn0gZnJvbSAnLi9hbW9ydGl6YXRpb24nO1xuaW1wb3J0IHsgTGVkZ2VyQ2hhcnRSZW5kZXJlciB9IGZyb20gJy4vY2hhcnRSZW5kZXJlcic7XG5pbXBvcnQgeyBMZWRnZXJBdWRpbyB9IGZyb20gJy4vYXVkaW8nO1xuXG5jbGFzcyBUcnVlQ29zdExlZGdlckdhbWUge1xuICBwcml2YXRlIGF1ZGlvID0gbmV3IExlZGdlckF1ZGlvKCk7XG4gIHByaXZhdGUgcmVuZGVyZXI6IExlZGdlckNoYXJ0UmVuZGVyZXI7XG5cbiAgcHJpdmF0ZSBzY3JlZW46ICd0aXRsZScgfCAncGxheWluZycgfCAnZ2FtZW92ZXInID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBhY3RpdmVTY2VuYXJpb0lkOiBTY2VuYXJpb0lkID0gJ3NlZGFuJztcbiAgcHJpdmF0ZSBjaGFydE1vZGU6IENoYXJ0TW9kZSA9ICdiYXJzJztcbiAgcHJpdmF0ZSBwaGFzZTogQXVkaXRQaGFzZSA9ICdjb25maWd1cmluZyc7XG5cbiAgcHJpdmF0ZSBpbnB1dHNCeVNjZW5hcmlvOiBSZWNvcmQ8U2NlbmFyaW9JZCwgTG9hbklucHV0cz4gPSB7XG4gICAgc2VkYW46IHsgZG93blBjdDogOCwgYXByOiA4LjksIHRlcm1Nb250aHM6IDcyLCBleHRyYU1vbnRobHk6IDAgfSxcbiAgICBzdXY6IHsgZG93blBjdDogOCwgYXByOiA5LjQsIHRlcm1Nb250aHM6IDcyLCBleHRyYU1vbnRobHk6IDAgfSxcbiAgICBob21lOiB7IGRvd25QY3Q6IDgsIGFwcjogNy40LCB0ZXJtTW9udGhzOiAzNjAsIGV4dHJhTW9udGhseTogMCB9LFxuICB9O1xuXG4gIHByaXZhdGUgY29tcGxldGVkRGVhbHM6IFBhcnRpYWw8UmVjb3JkPFNjZW5hcmlvSWQsIENvbXBsZXRlZERlYWxSZWNvcmQ+PiA9IHt9O1xuICBwcml2YXRlIGF1ZGl0UHJvZ3Jlc3MgPSAwO1xuICBwcml2YXRlIHN0YW1wVGltZXIgPSAwO1xuICBwcml2YXRlIGFjdGl2ZUV2ZW50OiBNYWludGVuYW5jZUV2ZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZXZlbnRUcmlnZ2VyZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBjdXJyZW50RW1lcmdlbmN5RnVuZCA9IDA7XG4gIHByaXZhdGUgdXNlZENyZWRpdFBlbmFsdHkgPSBmYWxzZTtcbiAgcHJpdmF0ZSBjcmVkaXRQZW5hbHR5Q29zdCA9IDA7XG5cbiAgcHJpdmF0ZSBsYXN0RnJhbWVUaW1lID0gMDtcbiAgcHJpdmF0ZSByYWZJZCA9IDA7XG5cbiAgLy8gQ2FjaGVkIERPTSByZWZlcmVuY2VzXG4gIHByaXZhdGUgdGl0bGVPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLW92ZXJsYXknKSE7XG4gIHByaXZhdGUgYXBwU2hlbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYXBwLXNoZWxsJykhO1xuICBwcml2YXRlIGJ0blN0YXJ0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0bk11dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRUb3RhbFNhdmVkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC10b3RhbC1zYXZlZCcpITtcbiAgcHJpdmF0ZSBzY2VuYXJpb1RhYnNFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzY2VuYXJpby10YWJzJykhO1xuXG4gIHByaXZhdGUgYXNzZXRJbWFnZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhc3NldC1pbWFnZScpIGFzIEhUTUxJbWFnZUVsZW1lbnQ7XG4gIHByaXZhdGUgYXNzZXRDYXRlZ29yeSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhc3NldC1jYXRlZ29yeScpITtcbiAgcHJpdmF0ZSBhc3NldFByaWNlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Fzc2V0LXByaWNlJykhO1xuICBwcml2YXRlIGFzc2V0VGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYXNzZXQtdGl0bGUnKSE7XG4gIHByaXZhdGUgYnVkZ2V0Q2FwVmFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J1ZGdldC1jYXAtdmFsJykhO1xuXG4gIHByaXZhdGUgdGVybUJ1dHRvbnNFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0ZXJtLWJ1dHRvbnMnKSE7XG4gIHByaXZhdGUgdmFsVGVybSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtdGVybScpITtcbiAgcHJpdmF0ZSBzbGlkZXJEb3duID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NsaWRlci1kb3duJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSB2YWxEb3duID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1kb3duJykhO1xuICBwcml2YXRlIGVtZXJnZW5jeUNhcmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZW1lcmdlbmN5LWNhcmQnKSE7XG4gIHByaXZhdGUgdmFsRW1lcmdlbmN5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1lbWVyZ2VuY3knKSE7XG4gIHByaXZhdGUgZW1lcmdlbmN5QmFyRmlsbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbWVyZ2VuY3ktYmFyLWZpbGwnKSE7XG4gIHByaXZhdGUgZW1lcmdlbmN5SGludCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbWVyZ2VuY3ktaGludCcpITtcbiAgcHJpdmF0ZSBzbGlkZXJBcHIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2xpZGVyLWFwcicpIGFzIEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgdmFsQXByID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZhbC1hcHInKSE7XG4gIHByaXZhdGUgc2xpZGVyRXh0cmEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2xpZGVyLWV4dHJhJykgYXMgSFRNTElucHV0RWxlbWVudDtcbiAgcHJpdmF0ZSB2YWxFeHRyYSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2YWwtZXh0cmEnKSE7XG4gIHByaXZhdGUgZXh0cmFJbXBhY3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXh0cmEtaW1wYWN0JykhO1xuXG4gIHByaXZhdGUga3BpTW9udGhseUNhcmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna3BpLW1vbnRobHktY2FyZCcpITtcbiAgcHJpdmF0ZSBrcGlNb250aGx5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1tb250aGx5JykhO1xuICBwcml2YXRlIGtwaU1vbnRobHlTdWIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna3BpLW1vbnRobHktc3ViJykhO1xuICBwcml2YXRlIGtwaUludGVyZXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS1pbnRlcmVzdCcpITtcbiAgcHJpdmF0ZSBrcGlJbnRlcmVzdFN1YiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdrcGktaW50ZXJlc3Qtc3ViJykhO1xuICBwcml2YXRlIGtwaVRvdGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2twaS10b3RhbCcpITtcbiAgcHJpdmF0ZSBrcGlUb3RhbFN1YiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdrcGktdG90YWwtc3ViJykhO1xuICBwcml2YXRlIGtwaVBheW9mZiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdrcGktcGF5b2ZmJykhO1xuICBwcml2YXRlIGtwaVBheW9mZlN1YiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdrcGktcGF5b2ZmLXN1YicpITtcblxuICBwcml2YXRlIGJ0bk1vZGVCYXJzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tb2RlLWJhcnMnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5Nb2RlV2F2ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbW9kZS13YXZlJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYXVkaXRWZXJkaWN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2F1ZGl0LXZlcmRpY3QnKSE7XG4gIHByaXZhdGUgdmVyZGljdFRleHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndmVyZGljdC10ZXh0JykhO1xuICBwcml2YXRlIGJ0bkxvY2tEZWFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1sb2NrLWRlYWwnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBwcml2YXRlIGV2ZW50TW9kYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXZlbnQtbW9kYWwnKSE7XG4gIHByaXZhdGUgZXZlbnRUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdldmVudC10aXRsZScpITtcbiAgcHJpdmF0ZSBldmVudERlc2MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXZlbnQtZGVzYycpITtcbiAgcHJpdmF0ZSBldmVudENvc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXZlbnQtY29zdCcpITtcbiAgcHJpdmF0ZSBldmVudEZ1bmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXZlbnQtZnVuZCcpITtcbiAgcHJpdmF0ZSBidG5Vc2VGdW5kID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi11c2UtZnVuZCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0blVzZUNyZWRpdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdXNlLWNyZWRpdCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIHByaXZhdGUgc3VtbWFyeU1vZGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktbW9kYWwnKSE7XG4gIHByaXZhdGUgc3VtbWFyeVRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktdGl0bGUnKSE7XG4gIHByaXZhdGUgc3VtbWFyeVN1YnRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktc3VidGl0bGUnKSE7XG4gIHByaXZhdGUgc3VtbWFyeUdyYWRlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktZ3JhZGUnKSE7XG4gIHByaXZhdGUgc3VtU2F2ZWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLXNhdmVkJykhO1xuICBwcml2YXRlIHN1bVRvdGFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS10b3RhbCcpITtcbiAgcHJpdmF0ZSBzdW1UaW1lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bS10aW1lJykhO1xuICBwcml2YXRlIHN1bUZ1bmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3VtLWZ1bmQnKSE7XG4gIHByaXZhdGUgc3VtbWFyeVRha2Vhd2F5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1bW1hcnktdGFrZWF3YXknKSE7XG4gIHByaXZhdGUgYnRuUmV0cnlEZWFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXRyeS1kZWFsJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTmV4dERlYWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW5leHQtZGVhbCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIGNvbnN0IGJnQ2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2JnLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50O1xuICAgIGNvbnN0IGNoYXJ0Q2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NoYXJ0LWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50O1xuICAgIGNvbnN0IHRvb2x0aXBFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjaGFydC10b29sdGlwJykhO1xuICAgIHRoaXMucmVuZGVyZXIgPSBuZXcgTGVkZ2VyQ2hhcnRSZW5kZXJlcihiZ0NhbnZhcywgY2hhcnRDYW52YXMsIHRvb2x0aXBFbCk7XG5cbiAgICB0aGlzLmJpbmRFdmVudHMoKTtcbiAgICB0aGlzLmJ1aWxkU2NlbmFyaW9UYWJzKCk7XG4gICAgdGhpcy5sb2FkU2NlbmFyaW8oJ3NlZGFuJywgZmFsc2UpO1xuICAgIHRoaXMuaHlkcmF0ZVNhdmVkUHJvZ3Jlc3MoKTtcbiAgICB0aGlzLnJlZ2lzdGVyV2luZG93SGFuZGxlKCk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgKCkgPT4gdGhpcy5yZW5kZXJlci5yZXNpemUoKSk7XG4gICAgZG9jdW1lbnQuZm9udHM/LnJlYWR5LnRoZW4oKCkgPT4ge1xuICAgICAgdGhpcy5yZW5kZXJlci5yZXNpemUoKTtcbiAgICAgIHRoaXMucmVmcmVzaFVJKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmxhc3RGcmFtZVRpbWUgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCh0KSA9PiB0aGlzLmxvb3AodCkpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBoeWRyYXRlU2F2ZWRQcm9ncmVzcygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0cnkge1xuICAgICAgY29uc3Qgc2F2ZWQgPSBhd2FpdCBsb2FkU3RhdGU8UGFydGlhbDxSZWNvcmQ8U2NlbmFyaW9JZCwgQ29tcGxldGVkRGVhbFJlY29yZD4+PihcbiAgICAgICAgJ3RjbF9jb21wbGV0ZWRfZGVhbHNfdjEnLFxuICAgICAgICB7fVxuICAgICAgKTtcbiAgICAgIGlmIChzYXZlZCAmJiB0eXBlb2Ygc2F2ZWQgPT09ICdvYmplY3QnKSB7XG4gICAgICAgIHRoaXMuY29tcGxldGVkRGVhbHMgPSBzYXZlZDtcbiAgICAgICAgdGhpcy5idWlsZFNjZW5hcmlvVGFicygpO1xuICAgICAgICB0aGlzLnVwZGF0ZVRvdGFsU2F2ZWRIdWQoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIElnbm9yZSBzdG9yYWdlIGVycm9ycyBncmFjZWZ1bGx5XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBwZXJzaXN0UHJvZ3Jlc3MoKTogdm9pZCB7XG4gICAgc2F2ZVN0YXRlKCd0Y2xfY29tcGxldGVkX2RlYWxzX3YxJywgdGhpcy5jb21wbGV0ZWREZWFscykuY2F0Y2goKCkgPT4ge30pO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kRXZlbnRzKCk6IHZvaWQge1xuICAgIGNvbnN0IHN0YXJ0R2FtZSA9ICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3RpdGxlJykgcmV0dXJuO1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgdGhpcy50aXRsZU92ZXJsYXkuaGlkZGVuID0gdHJ1ZTtcbiAgICAgIHRoaXMuYXBwU2hlbGwuaGlkZGVuID0gZmFsc2U7XG4gICAgICB0aGlzLmFwcFNoZWxsLnNldEF0dHJpYnV0ZSgnYXJpYS1oaWRkZW4nLCAnZmFsc2UnKTtcbiAgICAgIHRoaXMucmVuZGVyZXIucmVzaXplKCk7XG4gICAgICB0aGlzLnJlZnJlc2hVSSgpO1xuICAgIH07XG5cbiAgICB0aGlzLmJ0blN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgc3RhcnRHYW1lKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScgJiYgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgc3RhcnRHYW1lKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy5idG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnXHVEODNEXHVERDA3JyA6ICdcdUQ4M0RcdUREMEEnO1xuICAgIH0pO1xuXG4gICAgLy8gUHJlc2V0c1xuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcucHJlc2V0LWJ0bicpLmZvckVhY2goKGJ0bikgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICBpZiAodGhpcy5waGFzZSAhPT0gJ2NvbmZpZ3VyaW5nJykgcmV0dXJuO1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICAgIGNvbnN0IHByZXNldElkID0gYnRuLmRhdGFzZXQucHJlc2V0IGFzICd0cmFwJyB8ICdiYWxhbmNlZCcgfCAnc21hcnQnO1xuICAgICAgICBjb25zdCBzY2VuYXJpbyA9IFNDRU5BUklPU1t0aGlzLmFjdGl2ZVNjZW5hcmlvSWRdO1xuICAgICAgICBjb25zdCBwcmVzZXQgPSBzY2VuYXJpby5wcmVzZXRzLmZpbmQoKHApID0+IHAuaWQgPT09IHByZXNldElkKTtcbiAgICAgICAgaWYgKCFwcmVzZXQpIHJldHVybjtcbiAgICAgICAgdGhpcy5pbnB1dHNCeVNjZW5hcmlvW3RoaXMuYWN0aXZlU2NlbmFyaW9JZF0gPSB7XG4gICAgICAgICAgZG93blBjdDogcHJlc2V0LmRvd25QY3QsXG4gICAgICAgICAgYXByOiBwcmVzZXQuYXByLFxuICAgICAgICAgIHRlcm1Nb250aHM6IHByZXNldC50ZXJtTW9udGhzLFxuICAgICAgICAgIGV4dHJhTW9udGhseTogcHJlc2V0LmV4dHJhTW9udGhseSxcbiAgICAgICAgfTtcbiAgICAgICAgdGhpcy5zeW5jQ29udHJvbHNGcm9tSW5wdXRzKCk7XG4gICAgICAgIHRoaXMucmVmcmVzaFVJKCk7XG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIC8vIFNsaWRlcnNcbiAgICB0aGlzLnNsaWRlckRvd24uYWRkRXZlbnRMaXN0ZW5lcignaW5wdXQnLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5waGFzZSAhPT0gJ2NvbmZpZ3VyaW5nJykgcmV0dXJuO1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5VGljaygpO1xuICAgICAgdGhpcy5pbnB1dHNCeVNjZW5hcmlvW3RoaXMuYWN0aXZlU2NlbmFyaW9JZF0uZG93blBjdCA9IE51bWJlcih0aGlzLnNsaWRlckRvd24udmFsdWUpO1xuICAgICAgdGhpcy5yZWZyZXNoVUkoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuc2xpZGVyQXByLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMucGhhc2UgIT09ICdjb25maWd1cmluZycpIHJldHVybjtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVRpY2soKTtcbiAgICAgIHRoaXMuaW5wdXRzQnlTY2VuYXJpb1t0aGlzLmFjdGl2ZVNjZW5hcmlvSWRdLmFwciA9IE51bWJlcih0aGlzLnNsaWRlckFwci52YWx1ZSk7XG4gICAgICB0aGlzLnJlZnJlc2hVSSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5zbGlkZXJFeHRyYS5hZGRFdmVudExpc3RlbmVyKCdpbnB1dCcsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnBoYXNlICE9PSAnY29uZmlndXJpbmcnKSByZXR1cm47XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlUaWNrKCk7XG4gICAgICB0aGlzLmlucHV0c0J5U2NlbmFyaW9bdGhpcy5hY3RpdmVTY2VuYXJpb0lkXS5leHRyYU1vbnRobHkgPSBOdW1iZXIodGhpcy5zbGlkZXJFeHRyYS52YWx1ZSk7XG4gICAgICB0aGlzLnJlZnJlc2hVSSgpO1xuICAgIH0pO1xuXG4gICAgLy8gQ2hhcnQgbW9kZSB0b2dnbGVcbiAgICB0aGlzLmJ0bk1vZGVCYXJzLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMuY2hhcnRNb2RlID0gJ2JhcnMnO1xuICAgICAgdGhpcy5idG5Nb2RlQmFycy5jbGFzc0xpc3QuYWRkKCdhY3RpdmUnKTtcbiAgICAgIHRoaXMuYnRuTW9kZVdhdmUuY2xhc3NMaXN0LnJlbW92ZSgnYWN0aXZlJyk7XG4gICAgICB0aGlzLnJlZnJlc2hVSSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5Nb2RlV2F2ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnQoKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICB0aGlzLmNoYXJ0TW9kZSA9ICd3YXZlJztcbiAgICAgIHRoaXMuYnRuTW9kZVdhdmUuY2xhc3NMaXN0LmFkZCgnYWN0aXZlJyk7XG4gICAgICB0aGlzLmJ0bk1vZGVCYXJzLmNsYXNzTGlzdC5yZW1vdmUoJ2FjdGl2ZScpO1xuICAgICAgdGhpcy5yZWZyZXNoVUkoKTtcbiAgICB9KTtcblxuICAgIC8vIExvY2sgJiBSdW4gQXVkaXRcbiAgICB0aGlzLmJ0bkxvY2tEZWFsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgdGhpcy5zdGFydEF1ZGl0UnVuKCk7XG4gICAgfSk7XG5cbiAgICAvLyBNYWludGVuYW5jZSBFdmVudCBjaG9pY2VzXG4gICAgdGhpcy5idG5Vc2VGdW5kLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMucGhhc2UgIT09ICdldmVudCcgfHwgIXRoaXMuYWN0aXZlRXZlbnQpIHJldHVybjtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUZ1bmRVc2UoKTtcbiAgICAgIHRoaXMuY3VycmVudEVtZXJnZW5jeUZ1bmQgPSBNYXRoLm1heCgwLCB0aGlzLmN1cnJlbnRFbWVyZ2VuY3lGdW5kIC0gdGhpcy5hY3RpdmVFdmVudC5jb3N0KTtcbiAgICAgIHRoaXMuZXZlbnRNb2RhbC5oaWRkZW4gPSB0cnVlO1xuICAgICAgdGhpcy5waGFzZSA9ICdhdWRpdGluZyc7XG4gICAgICB0aGlzLnJlZnJlc2hVSSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5Vc2VDcmVkaXQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5waGFzZSAhPT0gJ2V2ZW50JyB8fCAhdGhpcy5hY3RpdmVFdmVudCkgcmV0dXJuO1xuICAgICAgdGhpcy5hdWRpby5wbGF5V2FybigpO1xuICAgICAgdGhpcy51c2VkQ3JlZGl0UGVuYWx0eSA9IHRydWU7XG4gICAgICB0aGlzLmNyZWRpdFBlbmFsdHlDb3N0ID0gTWF0aC5yb3VuZCh0aGlzLmFjdGl2ZUV2ZW50LmNvc3QgKiAwLjIyKTtcbiAgICAgIHRoaXMuZXZlbnRNb2RhbC5oaWRkZW4gPSB0cnVlO1xuICAgICAgdGhpcy5waGFzZSA9ICdhdWRpdGluZyc7XG4gICAgICB0aGlzLnJlZnJlc2hVSSgpO1xuICAgIH0pO1xuXG4gICAgLy8gU3VtbWFyeSBhY3Rpb25zXG4gICAgdGhpcy5idG5SZXRyeURlYWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5zdW1tYXJ5TW9kYWwuaGlkZGVuID0gdHJ1ZTtcbiAgICAgIHRoaXMucmVzZXRQaGFzZSgpO1xuICAgICAgdGhpcy5yZWZyZXNoVUkoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuTmV4dERlYWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5zdW1tYXJ5TW9kYWwuaGlkZGVuID0gdHJ1ZTtcbiAgICAgIGNvbnN0IGlkeCA9IFNDRU5BUklPX09SREVSLmluZGV4T2YodGhpcy5hY3RpdmVTY2VuYXJpb0lkKTtcbiAgICAgIGNvbnN0IG5leHRJZCA9IFNDRU5BUklPX09SREVSWyhpZHggKyAxKSAlIFNDRU5BUklPX09SREVSLmxlbmd0aF07XG4gICAgICB0aGlzLmxvYWRTY2VuYXJpbyhuZXh0SWQsIHRydWUpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZFNjZW5hcmlvVGFicygpOiB2b2lkIHtcbiAgICB0aGlzLnNjZW5hcmlvVGFic0VsLmlubmVySFRNTCA9ICcnO1xuICAgIGZvciAoY29uc3QgaWQgb2YgU0NFTkFSSU9fT1JERVIpIHtcbiAgICAgIGNvbnN0IHMgPSBTQ0VOQVJJT1NbaWRdO1xuICAgICAgY29uc3QgZG9uZSA9IEJvb2xlYW4odGhpcy5jb21wbGV0ZWREZWFsc1tpZF0pO1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4udHlwZSA9ICdidXR0b24nO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9IGB0YWItYnRuJHtpZCA9PT0gdGhpcy5hY3RpdmVTY2VuYXJpb0lkID8gJyBhY3RpdmUnIDogJyd9JHtkb25lID8gJyBjb21wbGV0ZWQnIDogJyd9YDtcbiAgICAgIGJ0bi5pbm5lckhUTUwgPSBgJHtkb25lID8gJzxzcGFuIGNsYXNzPVwidGFiLWNoZWNrXCI+XHUyNzEzPC9zcGFuPicgOiAnJ30ke3Muc2hvcnRMYWJlbH1gO1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0KCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgICAgIHRoaXMubG9hZFNjZW5hcmlvKGlkLCB0cnVlKTtcbiAgICAgIH0pO1xuICAgICAgdGhpcy5zY2VuYXJpb1RhYnNFbC5hcHBlbmRDaGlsZChidG4pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBsb2FkU2NlbmFyaW8oaWQ6IFNjZW5hcmlvSWQsIGNsZWFyTW9kYWxzOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5hY3RpdmVTY2VuYXJpb0lkID0gaWQ7XG4gICAgaWYgKGNsZWFyTW9kYWxzKSB7XG4gICAgICB0aGlzLmV2ZW50TW9kYWwuaGlkZGVuID0gdHJ1ZTtcbiAgICAgIHRoaXMuc3VtbWFyeU1vZGFsLmhpZGRlbiA9IHRydWU7XG4gICAgfVxuICAgIHRoaXMucmVzZXRQaGFzZSgpO1xuXG4gICAgY29uc3Qgc2NlbmFyaW8gPSBTQ0VOQVJJT1NbaWRdO1xuICAgIHRoaXMuYXNzZXRJbWFnZS5zcmMgPSBzY2VuYXJpby5pbWFnZVBhdGg7XG4gICAgdGhpcy5hc3NldEltYWdlLmFsdCA9IHNjZW5hcmlvLnRpdGxlO1xuICAgIHRoaXMuYXNzZXRDYXRlZ29yeS50ZXh0Q29udGVudCA9IHNjZW5hcmlvLmNhdGVnb3J5O1xuICAgIHRoaXMuYXNzZXRQcmljZS50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KHNjZW5hcmlvLmFzc2V0UHJpY2UpO1xuICAgIHRoaXMuYXNzZXRUaXRsZS50ZXh0Q29udGVudCA9IHNjZW5hcmlvLnRpdGxlO1xuICAgIHRoaXMuYnVkZ2V0Q2FwVmFsLnRleHRDb250ZW50ID0gYCR7Zm9ybWF0Q3VycmVuY3koc2NlbmFyaW8ubW9udGhseUJ1ZGdldENhcCl9L21vYDtcblxuICAgIC8vIFVwZGF0ZSBwcmVzZXQgbGFiZWxzXG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy5wcmVzZXQtYnRuJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBjb25zdCBwSWQgPSBidG4uZGF0YXNldC5wcmVzZXQgYXMgJ3RyYXAnIHwgJ2JhbGFuY2VkJyB8ICdzbWFydCc7XG4gICAgICBjb25zdCBwID0gc2NlbmFyaW8ucHJlc2V0cy5maW5kKChpdGVtKSA9PiBpdGVtLmlkID09PSBwSWQpO1xuICAgICAgaWYgKHApIGJ0bi50ZXh0Q29udGVudCA9IHAubGFiZWw7XG4gICAgfSk7XG5cbiAgICAvLyBDb25maWd1cmUgc2xpZGVyIGJvdW5kc1xuICAgIHRoaXMuc2xpZGVyRG93bi5taW4gPSBTdHJpbmcoc2NlbmFyaW8ubWluRG93blBjdCk7XG4gICAgdGhpcy5zbGlkZXJEb3duLm1heCA9IFN0cmluZyhzY2VuYXJpby5tYXhEb3duUGN0KTtcbiAgICB0aGlzLnNsaWRlckRvd24uc3RlcCA9ICcxJztcblxuICAgIHRoaXMuc2xpZGVyQXByLm1pbiA9IFN0cmluZyhzY2VuYXJpby5taW5BcHIpO1xuICAgIHRoaXMuc2xpZGVyQXByLm1heCA9IFN0cmluZyhzY2VuYXJpby5tYXhBcHIpO1xuICAgIHRoaXMuc2xpZGVyQXByLnN0ZXAgPSAnMC4xJztcblxuICAgIHRoaXMuc2xpZGVyRXh0cmEubWluID0gJzAnO1xuICAgIHRoaXMuc2xpZGVyRXh0cmEubWF4ID0gU3RyaW5nKHNjZW5hcmlvLm1heEV4dHJhTW9udGhseSk7XG4gICAgdGhpcy5zbGlkZXJFeHRyYS5zdGVwID0gU3RyaW5nKHNjZW5hcmlvLmV4dHJhU3RlcCk7XG5cbiAgICAvLyBCdWlsZCB0ZXJtIGJ1dHRvbnNcbiAgICB0aGlzLnRlcm1CdXR0b25zRWwuaW5uZXJIVE1MID0gJyc7XG4gICAgY29uc3QgaXNNb3J0Z2FnZSA9IHNjZW5hcmlvLmNhdGVnb3J5ID09PSAnTU9SVEdBR0UnO1xuICAgIGZvciAoY29uc3QgdGVybSBvZiBzY2VuYXJpby50ZXJtT3B0aW9ucykge1xuICAgICAgY29uc3QgYnRuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidG4udHlwZSA9ICdidXR0b24nO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9IGB0ZXJtLWJ0biR7dGVybSA9PT0gc2NlbmFyaW8udHJhcFRlcm1Nb250aHMgPyAnIHRyYXAtdGVybScgOiAnJ31gO1xuICAgICAgYnRuLmRhdGFzZXQudGVybSA9IFN0cmluZyh0ZXJtKTtcbiAgICAgIGJ0bi50ZXh0Q29udGVudCA9IGlzTW9ydGdhZ2UgPyBgJHt0ZXJtIC8gMTJ9IHlyYCA6IGAke3Rlcm19IG1vYDtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgaWYgKHRoaXMucGhhc2UgIT09ICdjb25maWd1cmluZycpIHJldHVybjtcbiAgICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydCgpO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgICB0aGlzLmlucHV0c0J5U2NlbmFyaW9bdGhpcy5hY3RpdmVTY2VuYXJpb0lkXS50ZXJtTW9udGhzID0gdGVybTtcbiAgICAgICAgdGhpcy5zeW5jQ29udHJvbHNGcm9tSW5wdXRzKCk7XG4gICAgICAgIHRoaXMucmVmcmVzaFVJKCk7XG4gICAgICB9KTtcbiAgICAgIHRoaXMudGVybUJ1dHRvbnNFbC5hcHBlbmRDaGlsZChidG4pO1xuICAgIH1cblxuICAgIHRoaXMuc3luY0NvbnRyb2xzRnJvbUlucHV0cygpO1xuICAgIHRoaXMuYnVpbGRTY2VuYXJpb1RhYnMoKTtcbiAgICB0aGlzLnJlZnJlc2hVSSgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZXNldFBoYXNlKCk6IHZvaWQge1xuICAgIHRoaXMucGhhc2UgPSAnY29uZmlndXJpbmcnO1xuICAgIHRoaXMuYXVkaXRQcm9ncmVzcyA9IDA7XG4gICAgdGhpcy5zdGFtcFRpbWVyID0gMDtcbiAgICB0aGlzLmFjdGl2ZUV2ZW50ID0gbnVsbDtcbiAgICB0aGlzLmV2ZW50VHJpZ2dlcmVkID0gZmFsc2U7XG4gICAgdGhpcy51c2VkQ3JlZGl0UGVuYWx0eSA9IGZhbHNlO1xuICAgIHRoaXMuY3JlZGl0UGVuYWx0eUNvc3QgPSAwO1xuICAgIHRoaXMucmVuZGVyZXIuY2xlYXJTdGFtcCgpO1xuICAgIHRoaXMuc2V0Q29udHJvbHNEaXNhYmxlZChmYWxzZSk7XG4gIH1cblxuICBwcml2YXRlIHNldENvbnRyb2xzRGlzYWJsZWQoZGlzYWJsZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLnNsaWRlckRvd24uZGlzYWJsZWQgPSBkaXNhYmxlZDtcbiAgICB0aGlzLnNsaWRlckFwci5kaXNhYmxlZCA9IGRpc2FibGVkO1xuICAgIHRoaXMuc2xpZGVyRXh0cmEuZGlzYWJsZWQgPSBkaXNhYmxlZDtcbiAgICB0aGlzLnRlcm1CdXR0b25zRWwucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J1dHRvbicpLmZvckVhY2goKGIpID0+IHtcbiAgICAgIGIuZGlzYWJsZWQgPSBkaXNhYmxlZDtcbiAgICB9KTtcbiAgICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignLnByZXNldC1idG4nKS5mb3JFYWNoKChiKSA9PiB7XG4gICAgICBiLmRpc2FibGVkID0gZGlzYWJsZWQ7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNDb250cm9sc0Zyb21JbnB1dHMoKTogdm9pZCB7XG4gICAgY29uc3QgaW5wdXRzID0gdGhpcy5pbnB1dHNCeVNjZW5hcmlvW3RoaXMuYWN0aXZlU2NlbmFyaW9JZF07XG4gICAgdGhpcy5zbGlkZXJEb3duLnZhbHVlID0gU3RyaW5nKGlucHV0cy5kb3duUGN0KTtcbiAgICB0aGlzLnNsaWRlckFwci52YWx1ZSA9IFN0cmluZyhpbnB1dHMuYXByKTtcbiAgICB0aGlzLnNsaWRlckV4dHJhLnZhbHVlID0gU3RyaW5nKGlucHV0cy5leHRyYU1vbnRobHkpO1xuICAgIHRoaXMudGVybUJ1dHRvbnNFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxCdXR0b25FbGVtZW50PignYnV0dG9uJykuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgTnVtYmVyKGJ0bi5kYXRhc2V0LnRlcm0pID09PSBpbnB1dHMudGVybU1vbnRocyk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlZnJlc2hVSSgpOiB2b2lkIHtcbiAgICBjb25zdCBzY2VuYXJpbyA9IFNDRU5BUklPU1t0aGlzLmFjdGl2ZVNjZW5hcmlvSWRdO1xuICAgIGNvbnN0IGlucHV0cyA9IHRoaXMuaW5wdXRzQnlTY2VuYXJpb1t0aGlzLmFjdGl2ZVNjZW5hcmlvSWRdO1xuICAgIGNvbnN0IHJlcyA9IGNvbXB1dGVBbW9ydGl6YXRpb24oc2NlbmFyaW8sIGlucHV0cyk7XG4gICAgY29uc3QgaXNNb3J0Z2FnZSA9IHNjZW5hcmlvLmNhdGVnb3J5ID09PSAnTU9SVEdBR0UnO1xuXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdjb25maWd1cmluZycpIHtcbiAgICAgIHRoaXMuY3VycmVudEVtZXJnZW5jeUZ1bmQgPSByZXMucmVtYWluaW5nRW1lcmdlbmN5RnVuZDtcbiAgICB9XG5cbiAgICAvLyBDb250cm9sIHJlYWRvdXRzXG4gICAgdGhpcy52YWxUZXJtLnRleHRDb250ZW50ID0gaXNNb3J0Z2FnZVxuICAgICAgPyBgJHtpbnB1dHMudGVybU1vbnRocyAvIDEyfSB5ZWFycyAoJHtpbnB1dHMudGVybU1vbnRoc30gbW8pYFxuICAgICAgOiBgJHtpbnB1dHMudGVybU1vbnRoc30gbW9udGhzYDtcbiAgICB0aGlzLnZhbERvd24udGV4dENvbnRlbnQgPSBgJHtmb3JtYXRDdXJyZW5jeShyZXMuZG93blBheW1lbnQpfSAoJHtpbnB1dHMuZG93blBjdH0lKWA7XG4gICAgdGhpcy52YWxBcHIudGV4dENvbnRlbnQgPSBgJHtpbnB1dHMuYXByLnRvRml4ZWQoMSl9JWA7XG4gICAgdGhpcy52YWxFeHRyYS50ZXh0Q29udGVudCA9IGArJHtmb3JtYXRDdXJyZW5jeShpbnB1dHMuZXh0cmFNb250aGx5KX0gLyBtb2A7XG5cbiAgICBpZiAocmVzLm1vbnRoc1NhdmVkID4gMCkge1xuICAgICAgdGhpcy5leHRyYUltcGFjdC50ZXh0Q29udGVudCA9IGBFcmFzZXMgJHtmb3JtYXRNb250aHMocmVzLm1vbnRoc1NhdmVkLCBpc01vcnRnYWdlKX0gb2YgZGVidCBlYXJseSFgO1xuICAgICAgdGhpcy5leHRyYUltcGFjdC5zdHlsZS5jb2xvciA9ICd2YXIoLS1lbWVyYWxkKSc7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZXh0cmFJbXBhY3QudGV4dENvbnRlbnQgPSAnQWRkIGV4dHJhIHByaW5jaXBhbCB0byBlcmFzZSBtb250aHMgJiBpbnRlcmVzdCBlYXJseS4nO1xuICAgICAgdGhpcy5leHRyYUltcGFjdC5zdHlsZS5jb2xvciA9ICd2YXIoLS1pbmstbXV0ZWQpJztcbiAgICB9XG5cbiAgICAvLyBFbWVyZ2VuY3kgZnVuZCBiYXJcbiAgICBjb25zdCBmdW5kUGN0ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMTAwLCAodGhpcy5jdXJyZW50RW1lcmdlbmN5RnVuZCAvIHNjZW5hcmlvLmxpcXVpZENhc2gpICogMTAwKSk7XG4gICAgY29uc3QgaXNMb3dGdW5kID0gdGhpcy5jdXJyZW50RW1lcmdlbmN5RnVuZCA8IHNjZW5hcmlvLnJlY29tbWVuZGVkQnVmZmVyO1xuICAgIHRoaXMudmFsRW1lcmdlbmN5LnRleHRDb250ZW50ID0gZm9ybWF0Q3VycmVuY3kodGhpcy5jdXJyZW50RW1lcmdlbmN5RnVuZCk7XG4gICAgdGhpcy5lbWVyZ2VuY3lCYXJGaWxsLnN0eWxlLndpZHRoID0gYCR7ZnVuZFBjdH0lYDtcbiAgICB0aGlzLmVtZXJnZW5jeUNhcmQuY2xhc3NMaXN0LnRvZ2dsZSgnbG93JywgaXNMb3dGdW5kKTtcbiAgICB0aGlzLmVtZXJnZW5jeUhpbnQudGV4dENvbnRlbnQgPSBpc0xvd0Z1bmRcbiAgICAgID8gYExvdyByZXNlcnZlISBLZWVwIGF0IGxlYXN0ICR7Zm9ybWF0Q3VycmVuY3koc2NlbmFyaW8ucmVjb21tZW5kZWRCdWZmZXIpfSBmb3Igc3VycHJpc2UgcmVwYWlycy5gXG4gICAgICA6IGBIZWFsdGh5IGNhc2ggYnVmZmVyIGZyb20gJHtmb3JtYXRDdXJyZW5jeShzY2VuYXJpby5saXF1aWRDYXNoKX0gbGlxdWlkIHNhdmluZ3MuYDtcblxuICAgIC8vIEtQSSBDYXJkc1xuICAgIHRoaXMua3BpTW9udGhseS50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KHJlcy50b3RhbE1vbnRobHlQYXltZW50KTtcbiAgICB0aGlzLmtwaU1vbnRobHlDYXJkLmNsYXNzTGlzdC50b2dnbGUoJ292ZXItYnVkZ2V0JywgIXJlcy53aXRoaW5CdWRnZXQpO1xuICAgIHRoaXMua3BpTW9udGhseUNhcmQuY2xhc3NMaXN0LnRvZ2dsZSgndW5kZXItYnVkZ2V0JywgcmVzLndpdGhpbkJ1ZGdldCk7XG4gICAgdGhpcy5rcGlNb250aGx5U3ViLnRleHRDb250ZW50ID0gcmVzLndpdGhpbkJ1ZGdldFxuICAgICAgPyBgJHtmb3JtYXRDdXJyZW5jeShyZXMuYnVkZ2V0RGVsdGEpfSB1bmRlciBjYXBgXG4gICAgICA6IGBPdmVyIGNhcCBieSAke2Zvcm1hdEN1cnJlbmN5KC1yZXMuYnVkZ2V0RGVsdGEpfSFgO1xuXG4gICAgdGhpcy5rcGlJbnRlcmVzdC50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KHJlcy50b3RhbEludGVyZXN0KTtcbiAgICBpZiAocmVzLmludGVyZXN0U2F2ZWRWc1RyYXAgPiAyNSkge1xuICAgICAgdGhpcy5rcGlJbnRlcmVzdFN1Yi50ZXh0Q29udGVudCA9IGBTYXZlcyAke2Zvcm1hdEN1cnJlbmN5KHJlcy5pbnRlcmVzdFNhdmVkVnNUcmFwKX0gdnMgdHJhcGA7XG4gICAgfSBlbHNlIGlmIChyZXMuaW50ZXJlc3RTYXZlZFZzVHJhcCA8IC0yNSkge1xuICAgICAgdGhpcy5rcGlJbnRlcmVzdFN1Yi50ZXh0Q29udGVudCA9IGArJHtmb3JtYXRDdXJyZW5jeSgtcmVzLmludGVyZXN0U2F2ZWRWc1RyYXApfSBtb3JlIHRoYW4gdHJhcGA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMua3BpSW50ZXJlc3RTdWIudGV4dENvbnRlbnQgPSAnVHJhcCBiYXNlbGluZSc7XG4gICAgfVxuXG4gICAgdGhpcy5rcGlUb3RhbC50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KHJlcy50cnVlVG90YWxDb3N0ICsgdGhpcy5jcmVkaXRQZW5hbHR5Q29zdCk7XG4gICAgdGhpcy5rcGlUb3RhbFN1Yi50ZXh0Q29udGVudCA9IGBMb2FuOiAke2Zvcm1hdEN1cnJlbmN5KHJlcy5sb2FuQW1vdW50KX1gO1xuXG4gICAgdGhpcy5rcGlQYXlvZmYudGV4dENvbnRlbnQgPSBmb3JtYXRNb250aHMocmVzLnBheW9mZk1vbnRocywgaXNNb3J0Z2FnZSk7XG4gICAgdGhpcy5rcGlQYXlvZmZTdWIudGV4dENvbnRlbnQgPVxuICAgICAgcmVzLm1vbnRoc1NhdmVkID4gMFxuICAgICAgICA/IGAke2Zvcm1hdE1vbnRocyhyZXMubW9udGhzU2F2ZWQsIGlzTW9ydGdhZ2UpfSBlcmFzZWRgXG4gICAgICAgIDogYCR7KHJlcy5wYXlvZmZNb250aHMgLyAxMikudG9GaXhlZCgxKX0geWVhcnNgO1xuXG4gICAgLy8gQXVkaXQgVmVyZGljdCAmIENUQSBidXR0b25cbiAgICBpZiAoIXJlcy53aXRoaW5CdWRnZXQpIHtcbiAgICAgIHRoaXMuYXVkaXRWZXJkaWN0LmNsYXNzTmFtZSA9ICd2ZXJkaWN0LWJveCB3YXJuJztcbiAgICAgIHRoaXMudmVyZGljdFRleHQudGV4dENvbnRlbnQgPSBgTW9udGhseSBwYXltZW50IGV4Y2VlZHMgJHtmb3JtYXRDdXJyZW5jeShzY2VuYXJpby5tb250aGx5QnVkZ2V0Q2FwKX0gY2FwLiBMb3dlciBBUFIsIHRyaW0gZXh0cmEgcHJpbmNpcGFsLCBvciBhZGp1c3QgZG93biBwYXltZW50LmA7XG4gICAgICB0aGlzLmJ0bkxvY2tEZWFsLmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuYnRuTG9ja0RlYWwudGV4dENvbnRlbnQgPSAnT1ZFUiBCVURHRVQgQ0FQJztcbiAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdhdWRpdGluZycgfHwgdGhpcy5waGFzZSA9PT0gJ2V2ZW50Jykge1xuICAgICAgdGhpcy5hdWRpdFZlcmRpY3QuY2xhc3NOYW1lID0gJ3ZlcmRpY3QtYm94IGdvb2QnO1xuICAgICAgdGhpcy52ZXJkaWN0VGV4dC50ZXh0Q29udGVudCA9ICdSdW5uaW5nIGFtb3J0aXphdGlvbiBhdWRpdCB0aW1lbGluZS4uLic7XG4gICAgICB0aGlzLmJ0bkxvY2tEZWFsLmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuYnRuTG9ja0RlYWwudGV4dENvbnRlbnQgPSAnQVVESVRJTkcuLi4nO1xuICAgIH0gZWxzZSBpZiAodGhpcy5waGFzZSA9PT0gJ3N0YW1wZWQnIHx8IHRoaXMucGhhc2UgPT09ICdzdW1tYXJ5Jykge1xuICAgICAgdGhpcy5hdWRpdFZlcmRpY3QuY2xhc3NOYW1lID0gJ3ZlcmRpY3QtYm94IGdvb2QnO1xuICAgICAgdGhpcy52ZXJkaWN0VGV4dC50ZXh0Q29udGVudCA9ICdMZWRnZXIgY2xlYXJlZCBhbmQgc3RhbXBlZCBQQUlEIElOIEZVTEwhJztcbiAgICAgIHRoaXMuYnRuTG9ja0RlYWwuZGlzYWJsZWQgPSB0cnVlO1xuICAgICAgdGhpcy5idG5Mb2NrRGVhbC50ZXh0Q29udGVudCA9ICdQQUlEIElOIEZVTEwnO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmJ0bkxvY2tEZWFsLmRpc2FibGVkID0gZmFsc2U7XG4gICAgICB0aGlzLmJ0bkxvY2tEZWFsLnRleHRDb250ZW50ID0gJ0xPQ0sgJiBSVU4gQVVESVQnO1xuICAgICAgaWYgKHJlcy5pbnRlcmVzdFNhdmVkVnNUcmFwID4gNTAwKSB7XG4gICAgICAgIHRoaXMuYXVkaXRWZXJkaWN0LmNsYXNzTmFtZSA9ICd2ZXJkaWN0LWJveCBnb29kJztcbiAgICAgICAgdGhpcy52ZXJkaWN0VGV4dC50ZXh0Q29udGVudCA9IGBTbWFydCBkZWFsISBTYXZpbmcgJHtmb3JtYXRDdXJyZW5jeShyZXMuaW50ZXJlc3RTYXZlZFZzVHJhcCl9IGluIGludGVyZXN0IHZzLiB0aGUgJHtpc01vcnRnYWdlID8gJzMwLXlyJyA6ICc3Mi1tbyd9IHRyYXAuYDtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuYXVkaXRWZXJkaWN0LmNsYXNzTmFtZSA9ICd2ZXJkaWN0LWJveCc7XG4gICAgICAgIHRoaXMudmVyZGljdFRleHQudGV4dENvbnRlbnQgPSBgV2l0aGluIGJ1ZGdldC4gVHJ5IHNob3J0ZW5pbmcgdGhlIHRlcm0gb3IgYWRkaW5nIGV4dHJhIHByaW5jaXBhbCB0byBzbGFzaCBpbnRlcmVzdCFgO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMudXBkYXRlVG90YWxTYXZlZEh1ZCgpO1xuXG4gICAgLy8gRmVlZCByZW5kZXJlclxuICAgIHRoaXMucmVuZGVyZXIuc2V0RGF0YShcbiAgICAgIHJlcyxcbiAgICAgIHRoaXMuY2hhcnRNb2RlLFxuICAgICAgaXNNb3J0Z2FnZSxcbiAgICAgIHRoaXMuYXVkaXRQcm9ncmVzcyxcbiAgICAgIHRoaXMucGhhc2UgPT09ICdhdWRpdGluZycgfHwgdGhpcy5waGFzZSA9PT0gJ2V2ZW50J1xuICAgICk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVRvdGFsU2F2ZWRIdWQoKTogdm9pZCB7XG4gICAgbGV0IHRvdGFsID0gMDtcbiAgICBmb3IgKGNvbnN0IGtleSBvZiBTQ0VOQVJJT19PUkRFUikge1xuICAgICAgY29uc3QgcmVjID0gdGhpcy5jb21wbGV0ZWREZWFsc1trZXldO1xuICAgICAgaWYgKHJlYyAmJiByZWMuaW50ZXJlc3RTYXZlZCA+IDApIHRvdGFsICs9IHJlYy5pbnRlcmVzdFNhdmVkO1xuICAgIH1cbiAgICB0aGlzLmh1ZFRvdGFsU2F2ZWQudGV4dENvbnRlbnQgPSBmb3JtYXRDdXJyZW5jeSh0b3RhbCk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnRBdWRpdFJ1bigpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ2NvbmZpZ3VyaW5nJykgcmV0dXJuO1xuICAgIGNvbnN0IHNjZW5hcmlvID0gU0NFTkFSSU9TW3RoaXMuYWN0aXZlU2NlbmFyaW9JZF07XG4gICAgY29uc3QgaW5wdXRzID0gdGhpcy5pbnB1dHNCeVNjZW5hcmlvW3RoaXMuYWN0aXZlU2NlbmFyaW9JZF07XG4gICAgY29uc3QgcmVzID0gY29tcHV0ZUFtb3J0aXphdGlvbihzY2VuYXJpbywgaW5wdXRzKTtcblxuICAgIGlmICghcmVzLndpdGhpbkJ1ZGdldCkge1xuICAgICAgdGhpcy5hdWRpby5wbGF5V2FybigpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIHRoaXMuYXVkaW8ucGxheUNsaWNrKCk7XG4gICAgdGhpcy5waGFzZSA9ICdhdWRpdGluZyc7XG4gICAgdGhpcy5hdWRpdFByb2dyZXNzID0gMC4wMTtcbiAgICB0aGlzLmV2ZW50VHJpZ2dlcmVkID0gZmFsc2U7XG4gICAgdGhpcy51c2VkQ3JlZGl0UGVuYWx0eSA9IGZhbHNlO1xuICAgIHRoaXMuY3JlZGl0UGVuYWx0eUNvc3QgPSAwO1xuICAgIHRoaXMuY3VycmVudEVtZXJnZW5jeUZ1bmQgPSByZXMucmVtYWluaW5nRW1lcmdlbmN5RnVuZDtcbiAgICB0aGlzLmFjdGl2ZUV2ZW50ID0gc2NlbmFyaW8uZXZlbnRzW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIHNjZW5hcmlvLmV2ZW50cy5sZW5ndGgpXTtcbiAgICB0aGlzLnNldENvbnRyb2xzRGlzYWJsZWQodHJ1ZSk7XG4gICAgdGhpcy5yZWZyZXNoVUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgdHJpZ2dlck1haW50ZW5hbmNlRXZlbnQoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmFjdGl2ZUV2ZW50KSByZXR1cm47XG4gICAgdGhpcy5waGFzZSA9ICdldmVudCc7XG4gICAgdGhpcy5ldmVudFRyaWdnZXJlZCA9IHRydWU7XG4gICAgdGhpcy5hdWRpby5wbGF5QWxlcnQoKTtcblxuICAgIGNvbnN0IGNhbkNvdmVyID0gdGhpcy5jdXJyZW50RW1lcmdlbmN5RnVuZCA+PSB0aGlzLmFjdGl2ZUV2ZW50LmNvc3Q7XG4gICAgdGhpcy5ldmVudFRpdGxlLnRleHRDb250ZW50ID0gdGhpcy5hY3RpdmVFdmVudC50aXRsZTtcbiAgICB0aGlzLmV2ZW50RGVzYy50ZXh0Q29udGVudCA9IGNhbkNvdmVyXG4gICAgICA/IHRoaXMuYWN0aXZlRXZlbnQuZGVzY3JpcHRpb25cbiAgICAgIDogYCR7dGhpcy5hY3RpdmVFdmVudC5kZXNjcmlwdGlvbn0gWW91ciBlbWVyZ2VuY3kgZnVuZCBpcyB0b28gbG93IHRvIGNvdmVyIHRoaXMgYmlsbCBpbiBjYXNoIWA7XG4gICAgdGhpcy5ldmVudENvc3QudGV4dENvbnRlbnQgPSBmb3JtYXRDdXJyZW5jeSh0aGlzLmFjdGl2ZUV2ZW50LmNvc3QpO1xuICAgIHRoaXMuZXZlbnRGdW5kLnRleHRDb250ZW50ID0gZm9ybWF0Q3VycmVuY3kodGhpcy5jdXJyZW50RW1lcmdlbmN5RnVuZCk7XG5cbiAgICB0aGlzLmJ0blVzZUZ1bmQuaGlkZGVuID0gIWNhbkNvdmVyO1xuICAgIHRoaXMuYnRuVXNlQ3JlZGl0LmhpZGRlbiA9IGNhbkNvdmVyO1xuICAgIHRoaXMuZXZlbnRNb2RhbC5oaWRkZW4gPSBmYWxzZTtcbiAgICB0aGlzLnJlZnJlc2hVSSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjb21wbGV0ZUF1ZGl0V2l0aFN0YW1wKCk6IHZvaWQge1xuICAgIHRoaXMucGhhc2UgPSAnc3RhbXBlZCc7XG4gICAgdGhpcy5hdWRpdFByb2dyZXNzID0gMTtcbiAgICB0aGlzLnN0YW1wVGltZXIgPSAwO1xuICAgIHRoaXMuYXVkaW8ucGxheVN0YW1wKCk7XG4gICAgdGhpcy5yZW5kZXJlci50cmlnZ2VyUGFpZFN0YW1wKCk7XG5cbiAgICBjb25zdCBzY2VuYXJpbyA9IFNDRU5BUklPU1t0aGlzLmFjdGl2ZVNjZW5hcmlvSWRdO1xuICAgIGNvbnN0IGlucHV0cyA9IHRoaXMuaW5wdXRzQnlTY2VuYXJpb1t0aGlzLmFjdGl2ZVNjZW5hcmlvSWRdO1xuICAgIGNvbnN0IHJlcyA9IGNvbXB1dGVBbW9ydGl6YXRpb24oc2NlbmFyaW8sIGlucHV0cyk7XG4gICAgY29uc3QgZ3JhZGUgPSBjb21wdXRlQXVkaXRHcmFkZShcbiAgICAgIHsgLi4ucmVzLCByZW1haW5pbmdFbWVyZ2VuY3lGdW5kOiB0aGlzLmN1cnJlbnRFbWVyZ2VuY3lGdW5kIH0sXG4gICAgICBzY2VuYXJpbyxcbiAgICAgIHRoaXMudXNlZENyZWRpdFBlbmFsdHlcbiAgICApO1xuXG4gICAgY29uc3QgZWZmZWN0aXZlU2F2ZWQgPSBNYXRoLnJvdW5kKHJlcy5pbnRlcmVzdFNhdmVkVnNUcmFwIC0gdGhpcy5jcmVkaXRQZW5hbHR5Q29zdCk7XG4gICAgY29uc3QgcHJldiA9IHRoaXMuY29tcGxldGVkRGVhbHNbdGhpcy5hY3RpdmVTY2VuYXJpb0lkXTtcbiAgICBpZiAoIXByZXYgfHwgZWZmZWN0aXZlU2F2ZWQgPj0gcHJldi5pbnRlcmVzdFNhdmVkKSB7XG4gICAgICB0aGlzLmNvbXBsZXRlZERlYWxzW3RoaXMuYWN0aXZlU2NlbmFyaW9JZF0gPSB7XG4gICAgICAgIHNjZW5hcmlvSWQ6IHRoaXMuYWN0aXZlU2NlbmFyaW9JZCxcbiAgICAgICAgaW50ZXJlc3RTYXZlZDogTWF0aC5tYXgoMCwgZWZmZWN0aXZlU2F2ZWQpLFxuICAgICAgICB0cnVlVG90YWxDb3N0OiBNYXRoLnJvdW5kKHJlcy50cnVlVG90YWxDb3N0ICsgdGhpcy5jcmVkaXRQZW5hbHR5Q29zdCksXG4gICAgICAgIG1vbnRoc1NhdmVkOiByZXMubW9udGhzU2F2ZWQsXG4gICAgICAgIGdyYWRlLFxuICAgICAgICByZW1haW5pbmdGdW5kOiB0aGlzLmN1cnJlbnRFbWVyZ2VuY3lGdW5kLFxuICAgICAgICB1c2VkQ3JlZGl0UGVuYWx0eTogdGhpcy51c2VkQ3JlZGl0UGVuYWx0eSxcbiAgICAgIH07XG4gICAgICB0aGlzLnBlcnNpc3RQcm9ncmVzcygpO1xuICAgIH1cblxuICAgIHRoaXMuYnVpbGRTY2VuYXJpb1RhYnMoKTtcbiAgICB0aGlzLnJlZnJlc2hVSSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBvcGVuU3VtbWFyeU1vZGFsKCk6IHZvaWQge1xuICAgIHRoaXMucGhhc2UgPSAnc3VtbWFyeSc7XG4gICAgY29uc3Qgc2NlbmFyaW8gPSBTQ0VOQVJJT1NbdGhpcy5hY3RpdmVTY2VuYXJpb0lkXTtcbiAgICBjb25zdCBpbnB1dHMgPSB0aGlzLmlucHV0c0J5U2NlbmFyaW9bdGhpcy5hY3RpdmVTY2VuYXJpb0lkXTtcbiAgICBjb25zdCByZXMgPSBjb21wdXRlQW1vcnRpemF0aW9uKHNjZW5hcmlvLCBpbnB1dHMpO1xuICAgIGNvbnN0IGlzTW9ydGdhZ2UgPSBzY2VuYXJpby5jYXRlZ29yeSA9PT0gJ01PUlRHQUdFJztcbiAgICBjb25zdCBncmFkZSA9IGNvbXB1dGVBdWRpdEdyYWRlKFxuICAgICAgeyAuLi5yZXMsIHJlbWFpbmluZ0VtZXJnZW5jeUZ1bmQ6IHRoaXMuY3VycmVudEVtZXJnZW5jeUZ1bmQgfSxcbiAgICAgIHNjZW5hcmlvLFxuICAgICAgdGhpcy51c2VkQ3JlZGl0UGVuYWx0eVxuICAgICk7XG4gICAgY29uc3QgbmV0U2F2ZWQgPSBNYXRoLnJvdW5kKHJlcy5pbnRlcmVzdFNhdmVkVnNUcmFwIC0gdGhpcy5jcmVkaXRQZW5hbHR5Q29zdCk7XG5cbiAgICB0aGlzLnN1bW1hcnlUaXRsZS50ZXh0Q29udGVudCA9IHNjZW5hcmlvLnRpdGxlO1xuICAgIHRoaXMuc3VtbWFyeVN1YnRpdGxlLnRleHRDb250ZW50ID0gdGhpcy51c2VkQ3JlZGl0UGVuYWx0eVxuICAgICAgPyAnUGFpZCBPZmYgXHUyMDE0IEVtZXJnZW5jeSBSZXNlcnZlIFdhcyBUb28gTG93J1xuICAgICAgOiAnUGFpZCBPZmYgXHUyMDE0IEJ1ZGdldCAmIENhc2ggRmxvdyBQcm90ZWN0ZWQnO1xuICAgIHRoaXMuc3VtbWFyeUdyYWRlLnRleHRDb250ZW50ID0gZ3JhZGU7XG4gICAgdGhpcy5zdW1TYXZlZC50ZXh0Q29udGVudCA9IG5ldFNhdmVkID49IDAgPyBgKyR7Zm9ybWF0Q3VycmVuY3kobmV0U2F2ZWQpfWAgOiBmb3JtYXRDdXJyZW5jeShuZXRTYXZlZCk7XG4gICAgdGhpcy5zdW1TYXZlZC5jbGFzc05hbWUgPSBgbW9ubyAke25ldFNhdmVkID49IDAgPyAndGV4dC1lbWVyYWxkJyA6ICd0ZXh0LWNvcmFsJ31gO1xuICAgIHRoaXMuc3VtVG90YWwudGV4dENvbnRlbnQgPSBmb3JtYXRDdXJyZW5jeShyZXMudHJ1ZVRvdGFsQ29zdCArIHRoaXMuY3JlZGl0UGVuYWx0eUNvc3QpO1xuICAgIHRoaXMuc3VtVGltZS50ZXh0Q29udGVudCA9XG4gICAgICByZXMubW9udGhzU2F2ZWQgPiAwID8gZm9ybWF0TW9udGhzKHJlcy5tb250aHNTYXZlZCwgaXNNb3J0Z2FnZSkgOiAnT24gc2NoZWR1bGUnO1xuICAgIHRoaXMuc3VtRnVuZC50ZXh0Q29udGVudCA9IGZvcm1hdEN1cnJlbmN5KHRoaXMuY3VycmVudEVtZXJnZW5jeUZ1bmQpO1xuXG4gICAgaWYgKHRoaXMudXNlZENyZWRpdFBlbmFsdHkpIHtcbiAgICAgIHRoaXMuc3VtbWFyeVRha2Vhd2F5LnRleHRDb250ZW50ID0gYEJlY2F1c2UgdGhlIGRvd24gcGF5bWVudCBsZWZ0IHRvbyBsaXR0bGUgaW4geW91ciBFbWVyZ2VuY3kgRnVuZCwgdGhlIHN1cnByaXNlIHJlcGFpciByZXF1aXJlZCBhIGhpZ2gtaW50ZXJlc3QgY3JlZGl0IGNhcmQgKCske2Zvcm1hdEN1cnJlbmN5KHRoaXMuY3JlZGl0UGVuYWx0eUNvc3QpfSBwZW5hbHR5KS4gQmFsYW5jZSB5b3VyIGRvd24gcGF5bWVudCB3aXRoIGEgY2FzaCBidWZmZXIhYDtcbiAgICB9IGVsc2UgaWYgKG5ldFNhdmVkID4gNTAwKSB7XG4gICAgICB0aGlzLnN1bW1hcnlUYWtlYXdheS50ZXh0Q29udGVudCA9IGBFeGNlbGxlbnQgYXVkaXQhIFlvdSBkb2RnZWQgdGhlIHN0cmV0Y2hlZCAke2lzTW9ydGdhZ2UgPyAnMzAteWVhcicgOiAnNzItbW9udGgnfSB0cmFwLCBzYXZlZCAke2Zvcm1hdEN1cnJlbmN5KG5ldFNhdmVkKX0gaW4gaW50ZXJlc3QsIGFuZCBhYnNvcmJlZCB0aGUgc3VycHJpc2UgcmVwYWlyIHNtb290aGx5IGZyb20geW91ciBFbWVyZ2VuY3kgRnVuZC5gO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnN1bW1hcnlUYWtlYXdheS50ZXh0Q29udGVudCA9IGBZb3UgY2xlYXJlZCB0aGUgZGVidCB3aXRoaW4gYnVkZ2V0IGFuZCBoYW5kbGVkIHRoZSBzdXJwcmlzZSByZXBhaXIuIFRyeSBzaG9ydGVuaW5nIHRoZSB0ZXJtIG9yIGFkZGluZyBleHRyYSBtb250aGx5IHByaW5jaXBhbCB0byBlcmFzZSBldmVuIG1vcmUgaW50ZXJlc3QhYDtcbiAgICB9XG5cbiAgICBjb25zdCBhbGxEb25lID0gU0NFTkFSSU9fT1JERVIuZXZlcnkoKGlkKSA9PiBCb29sZWFuKHRoaXMuY29tcGxldGVkRGVhbHNbaWRdKSk7XG4gICAgdGhpcy5idG5OZXh0RGVhbC50ZXh0Q29udGVudCA9IGFsbERvbmUgPyAnQXVkaXQgQW5vdGhlciBEZWFsIFx1MjE5MicgOiAnTmV4dCBEZWFsIFx1MjE5Mic7XG4gICAgdGhpcy5zdW1tYXJ5TW9kYWwuaGlkZGVuID0gZmFsc2U7XG4gIH1cblxuICBwdWJsaWMgc3RlcChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWluKDAuMSwgTWF0aC5tYXgoMCwgZHQpKTtcblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnYXVkaXRpbmcnKSB7XG4gICAgICB0aGlzLmF1ZGl0UHJvZ3Jlc3MgKz0gY2xhbXBlZCAqIDAuNDI7IC8vIH4yLjRzIGZ1bGwgdGltZWxpbmUgc3dlZXBcbiAgICAgIGlmICghdGhpcy5ldmVudFRyaWdnZXJlZCAmJiB0aGlzLmFjdGl2ZUV2ZW50ICYmIHRoaXMuYXVkaXRQcm9ncmVzcyA+PSB0aGlzLmFjdGl2ZUV2ZW50LnRyaWdnZXJQcm9ncmVzcykge1xuICAgICAgICB0aGlzLmF1ZGl0UHJvZ3Jlc3MgPSB0aGlzLmFjdGl2ZUV2ZW50LnRyaWdnZXJQcm9ncmVzcztcbiAgICAgICAgdGhpcy50cmlnZ2VyTWFpbnRlbmFuY2VFdmVudCgpO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLmF1ZGl0UHJvZ3Jlc3MgPj0gMSkge1xuICAgICAgICB0aGlzLmNvbXBsZXRlQXVkaXRXaXRoU3RhbXAoKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IHNjZW5hcmlvID0gU0NFTkFSSU9TW3RoaXMuYWN0aXZlU2NlbmFyaW9JZF07XG4gICAgICAgIGNvbnN0IGlucHV0cyA9IHRoaXMuaW5wdXRzQnlTY2VuYXJpb1t0aGlzLmFjdGl2ZVNjZW5hcmlvSWRdO1xuICAgICAgICBjb25zdCByZXMgPSBjb21wdXRlQW1vcnRpemF0aW9uKHNjZW5hcmlvLCBpbnB1dHMpO1xuICAgICAgICB0aGlzLnJlbmRlcmVyLnNldERhdGEocmVzLCB0aGlzLmNoYXJ0TW9kZSwgc2NlbmFyaW8uY2F0ZWdvcnkgPT09ICdNT1JUR0FHRScsIHRoaXMuYXVkaXRQcm9ncmVzcywgdHJ1ZSk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAnc3RhbXBlZCcpIHtcbiAgICAgIHRoaXMuc3RhbXBUaW1lciArPSBjbGFtcGVkO1xuICAgICAgaWYgKHRoaXMuc3RhbXBUaW1lciA+PSAxLjE1KSB7XG4gICAgICAgIHRoaXMub3BlblN1bW1hcnlNb2RhbCgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMucmVuZGVyZXIudXBkYXRlKGNsYW1wZWQpO1xuICB9XG5cbiAgcHJpdmF0ZSBsb29wKG5vdzogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHQgPSAobm93IC0gdGhpcy5sYXN0RnJhbWVUaW1lKSAvIDEwMDA7XG4gICAgdGhpcy5sYXN0RnJhbWVUaW1lID0gbm93O1xuICAgIGlmICghdGhpcy5wYXVzZWQpIHtcbiAgICAgIHRoaXMuc3RlcChkdCk7XG4gICAgfVxuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKHQpID0+IHRoaXMubG9vcCh0KSk7XG4gIH1cblxuICBwcml2YXRlIGdldFNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICBjb25zdCBzY2VuYXJpbyA9IFNDRU5BUklPU1t0aGlzLmFjdGl2ZVNjZW5hcmlvSWRdO1xuICAgIGNvbnN0IGlucHV0cyA9IHRoaXMuaW5wdXRzQnlTY2VuYXJpb1t0aGlzLmFjdGl2ZVNjZW5hcmlvSWRdO1xuICAgIGNvbnN0IHJlcyA9IGNvbXB1dGVBbW9ydGl6YXRpb24oc2NlbmFyaW8sIGlucHV0cyk7XG4gICAgbGV0IHNjb3JlID0gMDtcbiAgICBsZXQgZGVhbHNDb21wbGV0ZWQgPSAwO1xuICAgIGZvciAoY29uc3QgaWQgb2YgU0NFTkFSSU9fT1JERVIpIHtcbiAgICAgIGNvbnN0IHJlYyA9IHRoaXMuY29tcGxldGVkRGVhbHNbaWRdO1xuICAgICAgaWYgKHJlYykge1xuICAgICAgICBkZWFsc0NvbXBsZXRlZCArPSAxO1xuICAgICAgICBzY29yZSArPSByZWMuaW50ZXJlc3RTYXZlZDtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBzY29yZSxcbiAgICAgIGxpdmVzOiAzLFxuICAgICAgYWN0aXZlU2NlbmFyaW86IHRoaXMuYWN0aXZlU2NlbmFyaW9JZCxcbiAgICAgIHBoYXNlOiB0aGlzLnBoYXNlLFxuICAgICAgY2hhcnRNb2RlOiB0aGlzLmNoYXJ0TW9kZSxcbiAgICAgIGRlYWxzQ29tcGxldGVkLFxuICAgICAgd2l0aGluQnVkZ2V0OiByZXMud2l0aGluQnVkZ2V0LFxuICAgICAgdG90YWxJbnRlcmVzdDogTWF0aC5yb3VuZChyZXMudG90YWxJbnRlcmVzdCksXG4gICAgICB0cnVlVG90YWxDb3N0OiBNYXRoLnJvdW5kKHJlcy50cnVlVG90YWxDb3N0KSxcbiAgICAgIGVtZXJnZW5jeUZ1bmQ6IHRoaXMuY3VycmVudEVtZXJnZW5jeUZ1bmQsXG4gICAgICBhdWRpdFByb2dyZXNzOiBOdW1iZXIodGhpcy5hdWRpdFByb2dyZXNzLnRvRml4ZWQoMykpLFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHNjZW5hcmlvSWQ6IHRoaXMuYWN0aXZlU2NlbmFyaW9JZCxcbiAgICAgICAgZG93blBjdDogaW5wdXRzLmRvd25QY3QsXG4gICAgICAgIGFwcjogaW5wdXRzLmFwcixcbiAgICAgICAgdGVybU1vbnRoczogaW5wdXRzLnRlcm1Nb250aHMsXG4gICAgICAgIGV4dHJhTW9udGhseTogaW5wdXRzLmV4dHJhTW9udGhseSxcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgcmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTogdm9pZCB7XG4gICAgY29uc3Qgc2VsZiA9IHRoaXM7XG4gICAgd2luZG93LmdhbWUgPSB7XG4gICAgICBnZXQgc3RhdGUoKSB7XG4gICAgICAgIHJldHVybiBzZWxmLmdldFNuYXBzaG90KCk7XG4gICAgICB9LFxuICAgICAgc2ltKHNlY29uZHM6IG51bWJlcikge1xuICAgICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGguY2VpbChzZWNvbmRzIC8gMC4wMTYpKTtcbiAgICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHNlbGYuc3RlcChkdCk7XG4gICAgICAgIH1cbiAgICAgIH0sXG4gICAgICBwYXVzZSgpIHtcbiAgICAgICAgc2VsZi5wYXVzZWQgPSB0cnVlO1xuICAgICAgfSxcbiAgICAgIHJlc3VtZSgpIHtcbiAgICAgICAgc2VsZi5wYXVzZWQgPSBmYWxzZTtcbiAgICAgICAgc2VsZi5sYXN0RnJhbWVUaW1lID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgICB9LFxuICAgICAgc2VsZWN0U2NlbmFyaW8oaWQ6IFNjZW5hcmlvSWQpIHtcbiAgICAgICAgc2VsZi5sb2FkU2NlbmFyaW8oaWQsIHRydWUpO1xuICAgICAgfSxcbiAgICAgIHRyaWdnZXJBdWRpdCgpIHtcbiAgICAgICAgc2VsZi5zdGFydEF1ZGl0UnVuKCk7XG4gICAgICB9LFxuICAgIH07XG4gIH1cbn1cblxud2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCAoKSA9PiB7XG4gIG5ldyBUcnVlQ29zdExlZGdlckdhbWUoKTtcbn0pO1xuIl0sCiAgIm1hcHBpbmdzIjogIjs7QUE0REEsTUFBTSwwQkFBMEI7QUFHaEMsTUFBTSxtQkFBbUIsb0JBQUksUUFBMkI7QUFFeEQsV0FBUyxnQkFBOEM7QUFDckQsV0FBUSxXQUErQztBQUFBLEVBQ3pEO0FBRUEsV0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixRQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxhQUFPLFFBQVEsT0FBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxJQUMzRDtBQUNBLFdBQU8sSUFBSSxRQUFXLENBQUMsU0FBUyxXQUFXO0FBQ3pDLFVBQUksVUFBVTtBQUNkLFlBQU0sUUFBUSxXQUFXLE1BQU07QUFDN0IsWUFBSSxRQUFTO0FBQ2Isa0JBQVU7QUFDVix5QkFBaUIsSUFBSSxPQUFPO0FBQzVCLGdCQUFRO0FBQUEsVUFDTjtBQUFBLFFBQ0Y7QUFDQSxlQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLE1BQzVDLEdBQUcsdUJBQXVCO0FBRTFCLGNBQVEsUUFBUSxFQUNiLEtBQUssRUFBRSxFQUNQO0FBQUEsUUFDQyxDQUFDLFVBQVU7QUFDVCx1QkFBYSxLQUFLO0FBQ2xCLGNBQUksQ0FBQyxTQUFTO0FBQ1osc0JBQVU7QUFDVixvQkFBUSxLQUFLO0FBQUEsVUFDZjtBQUFBLFFBQ0Y7QUFBQSxRQUNBLENBQUMsUUFBUTtBQUNQLHVCQUFhLEtBQUs7QUFDbEIsY0FBSSxDQUFDLFNBQVM7QUFDWixzQkFBVTtBQUNWLG1CQUFPLEdBQUc7QUFBQSxVQUNaO0FBQUEsUUFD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
