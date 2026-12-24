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

  // src/charts.ts
  var PALETTE = ["#06B6D4", "#10B981", "#F59E0B", "#8B5CF6", "#38BDF8", "#EC4899"];
  function renderInteractiveChart(container, rows, config) {
    const items = rows.map((row, idx) => ({
      label: String(row[config.labelColumn] ?? `Item ${idx + 1}`),
      value: Number(row[config.valueColumn] ?? 0),
      color: PALETTE[idx % PALETTE.length]
    }));
    const total = items.reduce((sum, item) => sum + item.value, 0) || 1;
    const maxVal = Math.max(...items.map((i) => i.value), 1);
    container.innerHTML = "";
    const header = document.createElement("div");
    header.className = "chart-header";
    header.innerHTML = `
    <div>
      <div class="chart-title">${config.title}</div>
      <div class="chart-subtitle">${config.subtitle}</div>
    </div>
    <div class="chart-active-readout" id="chart-readout">
      Select a segment to inspect
    </div>
  `;
    container.appendChild(header);
    const readoutEl = header.querySelector("#chart-readout");
    const setActiveReadout = (label, value, color) => {
      const pct = Math.round(value / total * 1e3) / 10;
      readoutEl.innerHTML = `<span class="readout-dot" style="background:${color}"></span><strong>${label}</strong>: ${value} ${config.unit} (${pct}%)`;
    };
    if (items.length > 0) {
      setActiveReadout(items[0].label, items[0].value, items[0].color);
    }
    if (config.type === "bar") {
      const barWrap = document.createElement("div");
      barWrap.className = "chart-bars";
      items.forEach((item, idx) => {
        const pctWidth = Math.max(8, Math.round(item.value / maxVal * 100));
        const sharePct = Math.round(item.value / total * 100);
        const rowEl = document.createElement("button");
        rowEl.type = "button";
        rowEl.className = `chart-bar-row${idx === 0 ? " is-active" : ""}`;
        rowEl.innerHTML = `
        <span class="chart-bar-label">${item.label}</span>
        <span class="chart-bar-track">
          <span class="chart-bar-fill" style="width:${pctWidth}%; background: linear-gradient(90deg, ${item.color}, ${item.color}cc); box-shadow: 0 0 12px ${item.color}55;"></span>
        </span>
        <span class="chart-bar-val">${item.value} <small>(${sharePct}%)</small></span>
      `;
        const activate = () => {
          barWrap.querySelectorAll(".chart-bar-row").forEach((el) => el.classList.remove("is-active"));
          rowEl.classList.add("is-active");
          setActiveReadout(item.label, item.value, item.color);
        };
        rowEl.addEventListener("mouseenter", activate);
        rowEl.addEventListener("click", activate);
        barWrap.appendChild(rowEl);
      });
      container.appendChild(barWrap);
    } else {
      const donutLayout = document.createElement("div");
      donutLayout.className = "chart-donut-layout";
      const svgNS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNS, "svg");
      svg.setAttribute("viewBox", "0 0 160 160");
      svg.setAttribute("class", "chart-donut-svg");
      const cx = 80;
      const cy = 80;
      const radius = 56;
      const circumference = 2 * Math.PI * radius;
      let cumulative = 0;
      const centerVal = document.createElementNS(svgNS, "text");
      centerVal.setAttribute("x", "80");
      centerVal.setAttribute("y", "77");
      centerVal.setAttribute("text-anchor", "middle");
      centerVal.setAttribute("class", "donut-center-num");
      centerVal.textContent = String(total);
      const centerSub = document.createElementNS(svgNS, "text");
      centerSub.setAttribute("x", "80");
      centerSub.setAttribute("y", "95");
      centerSub.setAttribute("text-anchor", "middle");
      centerSub.setAttribute("class", "donut-center-sub");
      centerSub.textContent = "TOTAL";
      const legend = document.createElement("div");
      legend.className = "chart-donut-legend";
      items.forEach((item, idx) => {
        const fraction = item.value / total;
        const dashLen = Math.max(4, fraction * circumference - 3);
        const dashOffset = -cumulative * circumference;
        cumulative += fraction;
        const circle = document.createElementNS(svgNS, "circle");
        circle.setAttribute("cx", String(cx));
        circle.setAttribute("cy", String(cy));
        circle.setAttribute("r", String(radius));
        circle.setAttribute("fill", "none");
        circle.setAttribute("stroke", item.color);
        circle.setAttribute("stroke-width", idx === 0 ? "20" : "16");
        circle.setAttribute("stroke-dasharray", `${dashLen} ${circumference}`);
        circle.setAttribute("stroke-dashoffset", String(dashOffset));
        circle.setAttribute("transform", "rotate(-90 80 80)");
        circle.setAttribute("class", "donut-segment");
        const legendBtn = document.createElement("button");
        legendBtn.type = "button";
        legendBtn.className = `donut-legend-item${idx === 0 ? " is-active" : ""}`;
        const pct = Math.round(fraction * 100);
        legendBtn.innerHTML = `
        <span class="readout-dot" style="background:${item.color}"></span>
        <span class="donut-legend-name">${item.label}</span>
        <span class="donut-legend-val">${item.value} (${pct}%)</span>
      `;
        const activate = () => {
          svg.querySelectorAll(".donut-segment").forEach((s) => s.setAttribute("stroke-width", "16"));
          circle.setAttribute("stroke-width", "21");
          legend.querySelectorAll(".donut-legend-item").forEach((l) => l.classList.remove("is-active"));
          legendBtn.classList.add("is-active");
          centerVal.textContent = String(item.value);
          centerSub.textContent = item.label.toUpperCase().slice(0, 10);
          setActiveReadout(item.label, item.value, item.color);
        };
        circle.addEventListener("mouseenter", activate);
        circle.addEventListener("click", activate);
        legendBtn.addEventListener("mouseenter", activate);
        legendBtn.addEventListener("click", activate);
        svg.appendChild(circle);
        legend.appendChild(legendBtn);
      });
      svg.appendChild(centerVal);
      svg.appendChild(centerSub);
      donutLayout.appendChild(svg);
      donutLayout.appendChild(legend);
      container.appendChild(donutLayout);
    }
    const insight = document.createElement("div");
    insight.className = "chart-insight";
    insight.textContent = config.insight;
    container.appendChild(insight);
  }

  // src/data.ts
  var TABLES = {
    species_sightings: {
      id: "species_sightings",
      title: "Species Sightings",
      shortName: "sightings",
      accentColor: "#06B6D4",
      primaryKey: "sighting_id",
      foreignKey: "park_id",
      columns: ["sighting_id", "species", "park_id", "status", "count", "predator_flag"],
      rows: [
        { sighting_id: "S-01", species: "Snow Leopard", park_id: "P-01", status: "Endangered", count: 6, predator_flag: true },
        { sighting_id: "S-02", species: "Red Wolf", park_id: "P-02", status: "Endangered", count: 9, predator_flag: true },
        { sighting_id: "S-03", species: "River Otter", park_id: "P-02", status: "Vulnerable", count: 14, predator_flag: false },
        { sighting_id: "S-04", species: "Desert Tortoise", park_id: "P-03", status: "Endangered", count: 4, predator_flag: false },
        { sighting_id: "S-05", species: "Golden Eagle", park_id: "P-01", status: "Vulnerable", count: 7, predator_flag: true },
        { sighting_id: "S-06", species: "Grizzly Bear", park_id: "P-04", status: "Endangered", count: 11, predator_flag: true },
        { sighting_id: "S-07", species: "Marsh Crane", park_id: "P-05", status: "Endangered", count: 8, predator_flag: false },
        { sighting_id: "S-08", species: "Kit Fox", park_id: "P-03", status: "Stable", count: 12, predator_flag: true },
        { sighting_id: "S-09", species: "Mountain Lynx", park_id: "P-04", status: "Vulnerable", count: 5, predator_flag: true },
        { sighting_id: "S-10", species: "Mule Deer", park_id: "P-01", status: "Stable", count: 19, predator_flag: false }
      ]
    },
    parks_boundaries: {
      id: "parks_boundaries",
      title: "Parks & Boundaries",
      shortName: "parks",
      accentColor: "#10B981",
      primaryKey: "park_id",
      columns: ["park_id", "park_name", "biome", "area_km2", "protected_level"],
      rows: [
        { park_id: "P-01", park_name: "Alpine Crest", biome: "Alpine", area_km2: 1420, protected_level: "Strict" },
        { park_id: "P-02", park_name: "Cedar Valley", biome: "Forest", area_km2: 980, protected_level: "Strict" },
        { park_id: "P-03", park_name: "Red Mesa", biome: "Desert", area_km2: 1650, protected_level: "Buffer" },
        { park_id: "P-04", park_name: "Timber Ridge", biome: "Forest", area_km2: 1210, protected_level: "Strict" },
        { park_id: "P-05", park_name: "Willow Marsh", biome: "Wetland", area_km2: 640, protected_level: "Core" }
      ]
    },
    predator_logs: {
      id: "predator_logs",
      title: "Predator Tracking Logs",
      shortName: "predator_logs",
      accentColor: "#F59E0B",
      primaryKey: "log_id",
      foreignKey: "park_id",
      columns: ["log_id", "park_id", "zone_sector", "conflict_risk", "incidents"],
      rows: [
        { log_id: "L-101", park_id: "P-01", zone_sector: "North Pass", conflict_risk: "High", incidents: 5 },
        { log_id: "L-102", park_id: "P-02", zone_sector: "East Border", conflict_risk: "High", incidents: 8 },
        { log_id: "L-103", park_id: "P-03", zone_sector: "South Dune", conflict_risk: "Low", incidents: 1 },
        { log_id: "L-104", park_id: "P-04", zone_sector: "West Creek", conflict_risk: "High", incidents: 11 },
        { log_id: "L-105", park_id: "P-05", zone_sector: "Delta Rim", conflict_risk: "Low", incidents: 2 }
      ]
    }
  };
  function hasExactRows(rows, expected, checkOrder = false) {
    if (rows.length !== expected.length) return false;
    const serialize = (r) => Object.keys(r).sort().map((k) => `${k}:${String(r[k])}`).join("|");
    const actualList = rows.map((r) => {
      const picked = {};
      for (const key of Object.keys(expected[0] ?? {})) {
        picked[key] = r[key];
      }
      return serialize(picked);
    });
    const expectedList = expected.map(serialize);
    if (checkOrder) {
      return actualList.every((v, i) => v === expectedList[i]);
    }
    const aSorted = [...actualList].sort();
    const eSorted = [...expectedList].sort();
    return aSorted.every((v, i) => v === eSorted[i]);
  }
  var CHALLENGES = [
    {
      id: "c1-endangered-watch",
      number: 1,
      title: "Endangered Watch",
      badge: "Filter & Sort",
      question: "Find all Endangered species sightings with count >= 5, sorted from highest to lowest count, displaying species, status, and count.",
      objectiveSummary: "WHERE status = Endangered AND count >= 5 -> ORDER BY count DESC -> SELECT species, status, count",
      baseTable: "species_sightings",
      availableTables: ["species_sightings", "parks_boundaries"],
      blocks: [
        {
          id: "c1_where_endangered",
          category: "WHERE",
          label: "WHERE status = 'Endangered'",
          sublabel: "Keep Endangered rows",
          combinator: "WHERE",
          column: "status",
          operator: "=",
          value: "Endangered"
        },
        {
          id: "c1_and_count5",
          category: "WHERE",
          label: "AND count >= 5",
          sublabel: "Minimum cluster of 5",
          combinator: "AND",
          column: "count",
          operator: ">=",
          value: 5
        },
        {
          id: "c1_order_desc",
          category: "ORDER",
          label: "ORDER BY count DESC",
          sublabel: "Highest sightings first",
          orderByColumn: "count",
          orderDir: "DESC"
        },
        {
          id: "c1_select_cols",
          category: "SELECT",
          label: "SELECT species, status, count",
          sublabel: "Project 3 report columns",
          selectColumns: ["species", "status", "count"]
        },
        {
          id: "c1_distractor_stable",
          category: "WHERE",
          label: "WHERE status = 'Stable'",
          sublabel: "Keep Stable rows",
          combinator: "WHERE",
          column: "status",
          operator: "=",
          value: "Stable",
          isDistractor: true
        }
      ],
      requiredCategories: ["WHERE", "ORDER", "SELECT"],
      targetColumns: ["species", "status", "count"],
      targetRowCount: 4,
      validateResult: (rows, columns) => {
        if (columns.length !== 3) return false;
        if (!columns.includes("species") || !columns.includes("status") || !columns.includes("count")) {
          return false;
        }
        return hasExactRows(
          rows,
          [
            { species: "Grizzly Bear", status: "Endangered", count: 11 },
            { species: "Red Wolf", status: "Endangered", count: 9 },
            { species: "Marsh Crane", status: "Endangered", count: 8 },
            { species: "Snow Leopard", status: "Endangered", count: 6 }
          ],
          true
        );
      },
      chart: {
        type: "bar",
        title: "Priority Endangered Clusters",
        subtitle: "Verified sightings with 5+ individuals",
        labelColumn: "species",
        valueColumn: "count",
        unit: "individuals",
        insight: "Grizzly Bear (11) and Red Wolf (9) represent the largest priority clusters requiring immediate ranger patrol coverage."
      },
      stampLabel: "VERIFIED",
      conservationNote: "Field census confirmed 34 individuals across 4 high-priority endangered populations."
    },
    {
      id: "c2-biome-sanctuary",
      number: 2,
      title: "Biome Sanctuary Audit",
      badge: "JOIN & NOT Logic",
      question: "Join Species Sightings with Parks & Boundaries on park_id, exclude Desert parks (biome != Desert), and sum total sightings per park_name.",
      objectiveSummary: "JOIN parks ON park_id -> WHERE NOT biome = Desert -> GROUP BY park_name (SUM count)",
      baseTable: "species_sightings",
      availableTables: ["species_sightings", "parks_boundaries"],
      blocks: [
        {
          id: "c2_join_parks",
          category: "JOIN",
          label: "JOIN parks ON park_id",
          sublabel: "Bridge Sightings + Parks",
          joinTable: "parks_boundaries",
          joinKey: "park_id"
        },
        {
          id: "c2_where_not_desert",
          category: "WHERE",
          label: "WHERE NOT biome = 'Desert'",
          sublabel: "Exclude arid desert parks",
          combinator: "WHERE",
          negate: true,
          column: "biome",
          operator: "=",
          value: "Desert",
          requiredTable: "parks_boundaries"
        },
        {
          id: "c2_group_park",
          category: "GROUP",
          label: "GROUP BY park_name",
          sublabel: "SUM(count) as total_count",
          groupByColumn: "park_name",
          aggFunc: "SUM",
          aggColumn: "count",
          aggAlias: "total_count",
          requiredTable: "parks_boundaries"
        },
        {
          id: "c2_order_total",
          category: "ORDER",
          label: "ORDER BY total_count DESC",
          sublabel: "Top sanctuaries first",
          orderByColumn: "total_count",
          orderDir: "DESC"
        },
        {
          id: "c2_distractor_desert",
          category: "WHERE",
          label: "WHERE biome = 'Desert'",
          sublabel: "Only desert parks",
          combinator: "WHERE",
          column: "biome",
          operator: "=",
          value: "Desert",
          requiredTable: "parks_boundaries",
          isDistractor: true
        }
      ],
      requiredCategories: ["JOIN", "WHERE", "GROUP"],
      targetColumns: ["park_name", "total_count"],
      targetRowCount: 4,
      validateResult: (rows, columns, joinedTables) => {
        if (!joinedTables.includes("parks_boundaries")) return false;
        if (!columns.includes("park_name") || !columns.includes("total_count")) return false;
        return hasExactRows(
          rows,
          [
            { park_name: "Alpine Crest", total_count: 32 },
            { park_name: "Cedar Valley", total_count: 23 },
            { park_name: "Timber Ridge", total_count: 16 },
            { park_name: "Willow Marsh", total_count: 8 }
          ],
          false
        );
      },
      chart: {
        type: "bar",
        title: "Non-Desert Sanctuary Sightings",
        subtitle: "Total wildlife individuals aggregated by park",
        labelColumn: "park_name",
        valueColumn: "total_count",
        unit: "sightings",
        insight: "Alpine Crest leads non-desert reserves with 32 recorded sightings, followed by Cedar Valley (23)."
      },
      stampLabel: "APPROVED",
      conservationNote: "Table join cleanly mapped park boundaries to 79 sightings across 4 temperate and wetland reserves."
    },
    {
      id: "c3-at-risk-corridors",
      number: 3,
      title: "At-Risk Wildlife Corridors",
      badge: "OR Logic & Biome Grouping",
      question: "Join Sightings with Parks, keep rows that are Endangered OR Vulnerable, group by biome (SUM count), and sort by total_count DESC.",
      objectiveSummary: "JOIN parks -> WHERE status = Endangered OR status = Vulnerable -> GROUP BY biome -> ORDER BY total_count DESC",
      baseTable: "species_sightings",
      availableTables: ["species_sightings", "parks_boundaries"],
      blocks: [
        {
          id: "c3_join_parks",
          category: "JOIN",
          label: "JOIN parks ON park_id",
          sublabel: "Link biome metadata",
          joinTable: "parks_boundaries",
          joinKey: "park_id"
        },
        {
          id: "c3_where_endangered",
          category: "WHERE",
          label: "WHERE status = 'Endangered'",
          sublabel: "Match Endangered species",
          combinator: "WHERE",
          column: "status",
          operator: "=",
          value: "Endangered"
        },
        {
          id: "c3_or_vulnerable",
          category: "WHERE",
          label: "OR status = 'Vulnerable'",
          sublabel: "Union with Vulnerable",
          combinator: "OR",
          column: "status",
          operator: "=",
          value: "Vulnerable"
        },
        {
          id: "c3_group_biome",
          category: "GROUP",
          label: "GROUP BY biome",
          sublabel: "SUM(count) as total_count",
          groupByColumn: "biome",
          aggFunc: "SUM",
          aggColumn: "count",
          aggAlias: "total_count",
          requiredTable: "parks_boundaries"
        },
        {
          id: "c3_order_desc",
          category: "ORDER",
          label: "ORDER BY total_count DESC",
          sublabel: "Highest risk biome first",
          orderByColumn: "total_count",
          orderDir: "DESC"
        },
        {
          id: "c3_distractor_and",
          category: "WHERE",
          label: "AND status = 'Vulnerable'",
          sublabel: "Impossible intersection",
          combinator: "AND",
          column: "status",
          operator: "=",
          value: "Vulnerable",
          isDistractor: true
        }
      ],
      requiredCategories: ["JOIN", "WHERE", "GROUP", "ORDER"],
      targetColumns: ["biome", "total_count"],
      targetRowCount: 4,
      validateResult: (rows, columns, joinedTables) => {
        if (!joinedTables.includes("parks_boundaries")) return false;
        if (!columns.includes("biome") || !columns.includes("total_count")) return false;
        return hasExactRows(
          rows,
          [
            { biome: "Forest", total_count: 39 },
            { biome: "Alpine", total_count: 13 },
            { biome: "Wetland", total_count: 8 },
            { biome: "Desert", total_count: 4 }
          ],
          true
        );
      },
      chart: {
        type: "donut",
        title: "At-Risk Wildlife by Biome",
        subtitle: "Endangered + Vulnerable population share",
        labelColumn: "biome",
        valueColumn: "total_count",
        unit: "individuals",
        insight: "Forest corridors hold 60.9% (39 of 64) of all at-risk wildlife sightings, making forest connectivity top priority."
      },
      stampLabel: "VERIFIED",
      conservationNote: "OR-predicate corridor analysis pinpointed 64 at-risk animals across 4 distinct biomes."
    },
    {
      id: "c4-predator-conflicts",
      number: 4,
      title: "Predator Territory Conflicts",
      badge: "3-Table JOIN Finale",
      question: "Join Parks & Boundaries and Predator Tracking Logs on park_id, filter for predator_flag = true AND conflict_risk = High, group by park_name (SUM incidents), and sort highest first.",
      objectiveSummary: "JOIN parks -> JOIN predator_logs -> WHERE predator_flag = true AND conflict_risk = High -> GROUP BY park_name -> ORDER BY total_incidents DESC",
      baseTable: "species_sightings",
      availableTables: ["species_sightings", "parks_boundaries", "predator_logs"],
      blocks: [
        {
          id: "c4_join_parks",
          category: "JOIN",
          label: "JOIN parks ON park_id",
          sublabel: "Merge park boundaries",
          joinTable: "parks_boundaries",
          joinKey: "park_id"
        },
        {
          id: "c4_join_predators",
          category: "JOIN",
          label: "JOIN predator_logs ON park_id",
          sublabel: "Merge tracking incidents",
          joinTable: "predator_logs",
          joinKey: "park_id"
        },
        {
          id: "c4_where_predator",
          category: "WHERE",
          label: "WHERE predator_flag = true",
          sublabel: "Apex predators only",
          combinator: "WHERE",
          column: "predator_flag",
          operator: "=",
          value: true
        },
        {
          id: "c4_and_high_risk",
          category: "WHERE",
          label: "AND conflict_risk = 'High'",
          sublabel: "High-alert boundary zones",
          combinator: "AND",
          column: "conflict_risk",
          operator: "=",
          value: "High",
          requiredTable: "predator_logs"
        },
        {
          id: "c4_group_park_incidents",
          category: "GROUP",
          label: "GROUP BY park_name",
          sublabel: "SUM(incidents) as total_incidents",
          groupByColumn: "park_name",
          aggFunc: "SUM",
          aggColumn: "incidents",
          aggAlias: "total_incidents",
          requiredTable: "parks_boundaries"
        },
        {
          id: "c4_order_incidents",
          category: "ORDER",
          label: "ORDER BY total_incidents DESC",
          sublabel: "Most critical zones first",
          orderByColumn: "total_incidents",
          orderDir: "DESC"
        },
        {
          id: "c4_distractor_low",
          category: "WHERE",
          label: "AND conflict_risk = 'Low'",
          sublabel: "Low-risk buffer zones",
          combinator: "AND",
          column: "conflict_risk",
          operator: "=",
          value: "Low",
          requiredTable: "predator_logs",
          isDistractor: true
        }
      ],
      requiredCategories: ["JOIN", "WHERE", "GROUP", "ORDER"],
      targetColumns: ["park_name", "total_incidents"],
      targetRowCount: 3,
      validateResult: (rows, columns, joinedTables) => {
        if (!joinedTables.includes("parks_boundaries") || !joinedTables.includes("predator_logs")) {
          return false;
        }
        if (!columns.includes("park_name") || !columns.includes("total_incidents")) return false;
        return hasExactRows(
          rows,
          [
            { park_name: "Timber Ridge", total_incidents: 22 },
            { park_name: "Alpine Crest", total_incidents: 10 },
            { park_name: "Cedar Valley", total_incidents: 8 }
          ],
          true
        );
      },
      chart: {
        type: "bar",
        title: "Predator Territory Conflict Hotspots",
        subtitle: "High-risk boundary incident load by park",
        labelColumn: "park_name",
        valueColumn: "total_incidents",
        unit: "incident-links",
        insight: "Timber Ridge (22) shows the highest predator-boundary overlap, triggering immediate wildlife crossing deployment."
      },
      stampLabel: "APPROVED",
      conservationNote: "Multi-table conflict audit complete! Ranger corridors & boundary beacons dispatched to 3 hotspot reserves."
    }
  ];

  // src/pipelineCanvas.ts
  var PipelineCanvasRenderer = class {
    canvas;
    ctx;
    fxCanvas;
    fxCtx;
    width = 1280;
    height = 720;
    dpr = 1;
    time = 0;
    packets = [];
    bursts = [];
    links = {
      joinRibbons: [],
      pipelineStart: null,
      pipelineEnd: null,
      gatePoints: [],
      isPausedByError: false,
      isSolved: false,
      activeRowRatio: 1
    };
    constructor(canvas, fxCanvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Could not initialize 2D context for pipeline canvas");
      }
      this.ctx = ctx;
      this.fxCanvas = fxCanvas ?? null;
      this.fxCtx = this.fxCanvas ? this.fxCanvas.getContext("2d") : null;
      this.seedPackets();
      this.resize();
    }
    seedPackets() {
      const colors = ["#22D3EE", "#34D399", "#FBBF24", "#A78BFA"];
      this.packets = [];
      for (let i = 0; i < 24; i++) {
        this.packets.push({
          t: i / 24 % 1,
          speed: 0.16 + i % 5 * 0.025,
          laneOffset: (i % 3 - 1) * 7,
          size: 2.5 + i % 3 * 0.9,
          color: colors[i % colors.length]
        });
      }
    }
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      if (this.fxCanvas && this.fxCtx) {
        this.fxCanvas.width = this.canvas.width;
        this.fxCanvas.height = this.canvas.height;
        this.fxCanvas.style.width = `${this.width}px`;
        this.fxCanvas.style.height = `${this.height}px`;
        this.fxCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      }
    }
    setLinks(links) {
      this.links = links;
    }
    spawnBurst(x, y, color, count = 16) {
      for (let i = 0; i < count; i++) {
        const angle = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.35;
        const speed = 55 + Math.random() * 115;
        this.bursts.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.25,
          color,
          radius: 2 + Math.random() * 2.5
        });
      }
    }
    update(dt) {
      const safeDt = Math.min(Math.max(dt, 0), 0.1);
      this.time += safeDt;
      if (!this.links.isPausedByError) {
        const speedMult = this.links.isSolved ? 1.45 : 1;
        for (const p of this.packets) {
          p.t = (p.t + p.speed * speedMult * safeDt) % 1;
        }
      }
      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i];
        b.life += safeDt;
        b.x += b.vx * safeDt;
        b.y += b.vy * safeDt;
        b.vx *= 0.94;
        b.vy *= 0.94;
        if (b.life >= b.maxLife) {
          this.bursts.splice(i, 1);
        }
      }
    }
    render() {
      const ctx = this.ctx;
      const fx = this.fxCtx ?? this.ctx;
      const w = this.width;
      const h = this.height;
      if (this.fxCtx) {
        this.fxCtx.clearRect(0, 0, w, h);
      }
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, "#0B1220");
      bgGrad.addColorStop(0.5, "#0F172A");
      bgGrad.addColorStop(1, "#111C33");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);
      const cyanGlow = ctx.createRadialGradient(w * 0.18, h * 0.25, 10, w * 0.18, h * 0.25, w * 0.42);
      cyanGlow.addColorStop(0, "rgba(6, 182, 212, 0.08)");
      cyanGlow.addColorStop(1, "rgba(6, 182, 212, 0)");
      ctx.fillStyle = cyanGlow;
      ctx.fillRect(0, 0, w, h);
      const emeraldGlow = ctx.createRadialGradient(w * 0.84, h * 0.72, 10, w * 0.84, h * 0.72, w * 0.38);
      emeraldGlow.addColorStop(0, "rgba(16, 185, 129, 0.075)");
      emeraldGlow.addColorStop(1, "rgba(16, 185, 129, 0)");
      ctx.fillStyle = emeraldGlow;
      ctx.fillRect(0, 0, w, h);
      const gridSize = 36;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.055)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = gridSize; x < w; x += gridSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = gridSize; y < h; y += gridSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      const scanY = this.time * 28 % (h + 120) - 60;
      const scanGrad = ctx.createLinearGradient(0, scanY - 40, 0, scanY + 40);
      scanGrad.addColorStop(0, "rgba(34, 211, 238, 0)");
      scanGrad.addColorStop(0.5, "rgba(34, 211, 238, 0.035)");
      scanGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, scanY - 40, w, 80);
      if (!this.links.pipelineStart || !this.links.pipelineEnd) {
        this.renderAmbientTitleRibbons(ctx, w, h);
      } else {
        this.renderPipelineConveyor(ctx);
        for (const ribbon of this.links.joinRibbons) {
          this.renderJoinRibbon(fx, ribbon);
        }
      }
      for (const b of this.bursts) {
        const alpha = Math.max(0, 1 - b.life / b.maxLife);
        fx.save();
        fx.globalAlpha = alpha;
        fx.fillStyle = b.color;
        fx.shadowColor = b.color;
        fx.shadowBlur = 10;
        fx.beginPath();
        fx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        fx.fill();
        fx.restore();
      }
    }
    renderAmbientTitleRibbons(ctx, w, h) {
      const ribbons = [
        { y1: h * 0.28, y2: h * 0.56, c1: "#06B6D4", c2: "#10B981", phase: 0 },
        { y1: h * 0.72, y2: h * 0.44, c1: "#8B5CF6", c2: "#06B6D4", phase: 2.1 },
        { y1: h * 0.52, y2: h * 0.65, c1: "#F59E0B", c2: "#10B981", phase: 4.2 }
      ];
      for (const r of ribbons) {
        const grad = ctx.createLinearGradient(0, r.y1, w, r.y2);
        grad.addColorStop(0, r.c1);
        grad.addColorStop(1, r.c2);
        const cp1y = r.y1 + Math.sin(this.time * 0.9 + r.phase) * 55;
        const cp2y = r.y2 + Math.cos(this.time * 0.8 + r.phase) * 55;
        ctx.save();
        ctx.strokeStyle = grad;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 6;
        ctx.shadowColor = r.c1;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(-20, r.y1);
        ctx.bezierCurveTo(w * 0.35, cp1y, w * 0.65, cp2y, w + 20, r.y2);
        ctx.stroke();
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 16]);
        ctx.lineDashOffset = -this.time * 60;
        ctx.stroke();
        ctx.restore();
      }
    }
    renderPipelineConveyor(ctx) {
      const start = this.links.pipelineStart;
      const end = this.links.pipelineEnd;
      if (!start || !end) return;
      const pulse = 0.7 + 0.3 * Math.sin(this.time * 4.5);
      const baseColor = this.links.isPausedByError ? "#F43F5E" : this.links.isSolved ? "#10B981" : "#06B6D4";
      ctx.save();
      ctx.strokeStyle = baseColor;
      ctx.globalAlpha = 0.22 * pulse;
      ctx.lineWidth = 10;
      ctx.shadowColor = baseColor;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 10]);
      ctx.lineDashOffset = this.links.isPausedByError ? 0 : -this.time * 48;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      ctx.restore();
      const activeCount = Math.max(4, Math.round(this.packets.length * Math.max(0.25, this.links.activeRowRatio)));
      for (let i = 0; i < activeCount; i++) {
        const p = this.packets[i];
        const px = start.x + (end.x - start.x) * p.t;
        const py = start.y + (end.y - start.y) * p.t + p.laneOffset;
        const packetColor = this.links.isPausedByError ? "#FB7185" : this.links.isSolved ? "#34D399" : p.color;
        ctx.save();
        ctx.fillStyle = packetColor;
        ctx.shadowColor = packetColor;
        ctx.shadowBlur = 9;
        ctx.globalAlpha = this.links.isPausedByError ? 0.45 + 0.35 * Math.sin(this.time * 8) : 0.85;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (const gate of this.links.gatePoints) {
        if (!gate.isError) continue;
        const ringProgress = this.time * 1.4 % 1;
        const radius = 18 + ringProgress * 32;
        ctx.save();
        ctx.strokeStyle = "#F43F5E";
        ctx.globalAlpha = (1 - ringProgress) * 0.75;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(gate.x, gate.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    renderJoinRibbon(ctx, ribbon) {
      const { from, to, colorA, colorB } = ribbon;
      const midX = (from.x + to.x) * 0.5;
      const midY = (from.y + to.y) * 0.5;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const dist = Math.hypot(dx, dy) || 1;
      const curveOffset = Math.min(44, Math.max(18, dist * 0.22));
      const nx = -dy / dist;
      const ny = dx / dist;
      const cpx = midX + nx * curveOffset;
      const cpy = midY + ny * curveOffset;
      const grad = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
      grad.addColorStop(0, colorA);
      grad.addColorStop(0.5, "#38BDF8");
      grad.addColorStop(1, colorB);
      const pulse = 0.72 + 0.28 * Math.sin(this.time * 5.2);
      ctx.save();
      ctx.strokeStyle = grad;
      ctx.globalAlpha = 0.32 * pulse;
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.shadowColor = "#22D3EE";
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(cpx, cpy, to.x, to.y);
      ctx.stroke();
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(cpx, cpy, to.x, to.y);
      ctx.stroke();
      ctx.strokeStyle = "#E0F2FE";
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 13]);
      ctx.lineDashOffset = -this.time * 68;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(cpx, cpy, to.x, to.y);
      ctx.stroke();
      for (let k = 0; k < 2; k++) {
        const t = (this.time * 0.55 + k * 0.5) % 1;
        const omt = 1 - t;
        const ox = omt * omt * from.x + 2 * omt * t * cpx + t * t * to.x;
        const oy = omt * omt * from.y + 2 * omt * t * cpy + t * t * to.y;
        ctx.fillStyle = "#F0F9FF";
        ctx.shadowColor = "#22D3EE";
        ctx.shadowBlur = 14;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(ox, oy, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const pt of [from, to]) {
        ctx.fillStyle = "#22D3EE";
        ctx.shadowColor = "#22D3EE";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  // src/queryEngine.ts
  function compareValues(actual, op, target) {
    if (actual === void 0) return false;
    switch (op) {
      case "=":
        return actual === target;
      case "!=":
        return actual !== target;
      case ">=":
        return Number(actual) >= Number(target);
      case "<=":
        return Number(actual) <= Number(target);
      case ">":
        return Number(actual) > Number(target);
      case "<":
        return Number(actual) < Number(target);
    }
  }
  function testPredicate(row, block) {
    if (!block.column || !block.operator || block.value === void 0) return true;
    const raw = compareValues(row[block.column], block.operator, block.value);
    return block.negate ? !raw : raw;
  }
  function buildSuggestedOrder(blocks) {
    const rank = (b) => {
      if (b.category === "JOIN") return 1;
      if (b.category === "WHERE") return b.combinator === "WHERE" ? 2 : 3;
      if (b.category === "GROUP") return 4;
      if (b.category === "ORDER") return 5;
      if (b.category === "SELECT") return 6;
      return 7;
    };
    const sorted = [...blocks].sort((a, b) => rank(a) - rank(b));
    const same = sorted.every((b, i) => b.id === blocks[i].id);
    return same ? void 0 : sorted.map((b) => b.id);
  }
  function evaluatePipeline(challenge, blocks) {
    const baseTable = TABLES[challenge.baseTable];
    let currentRows = baseTable.rows.map((r) => ({ ...r }));
    let currentColumns = [...baseTable.columns];
    const joinedTables = [challenge.baseTable];
    const steps = [];
    let error = null;
    let hasGrouped = false;
    let hasProjected = false;
    let preWhereRows = null;
    let activeWhereChain = [];
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      const inputCount = currentRows.length;
      if (block.category !== "WHERE") {
        preWhereRows = null;
        activeWhereChain = [];
      }
      if (block.category === "JOIN") {
        const targetId = block.joinTable;
        const key = block.joinKey ?? "park_id";
        if (!targetId) continue;
        if (hasGrouped) {
          error = {
            blockIndex: i,
            blockId: block.id,
            title: "Join After Grouping",
            message: `Cannot run "${block.label}" after GROUP BY because individual join keys were already aggregated.`,
            fixHint: "Move JOIN blocks to the start of the pipeline before GROUP BY.",
            canAutoReorder: true,
            suggestedOrder: buildSuggestedOrder(blocks)
          };
          steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
          break;
        }
        if (joinedTables.includes(targetId)) {
          error = {
            blockIndex: i,
            blockId: block.id,
            title: "Duplicate Table Join",
            message: `Table "${TABLES[targetId].title}" is already joined in this pipeline.`,
            fixHint: "Remove the duplicate JOIN block."
          };
          steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
          break;
        }
        if (!currentColumns.includes(key)) {
          error = {
            blockIndex: i,
            blockId: block.id,
            title: "Missing Join Key",
            message: `Column "${key}" is missing because an earlier SELECT block removed it.`,
            fixHint: "Place SELECT at the end of the pipeline so join keys remain available.",
            canAutoReorder: true,
            suggestedOrder: buildSuggestedOrder(blocks)
          };
          steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
          break;
        }
        const rightTable = TABLES[targetId];
        const mergedRows = [];
        for (const leftRow of currentRows) {
          for (const rightRow of rightTable.rows) {
            if (leftRow[key] === rightRow[key]) {
              mergedRows.push({ ...leftRow, ...rightRow });
            }
          }
        }
        currentRows = mergedRows;
        for (const col of rightTable.columns) {
          if (!currentColumns.includes(col)) {
            currentColumns.push(col);
          }
        }
        joinedTables.push(targetId);
        steps.push({ block, inputCount, outputCount: currentRows.length, columns: [...currentColumns] });
        continue;
      }
      if (block.category === "WHERE") {
        const col = block.column ?? "";
        if (block.requiredTable && !joinedTables.includes(block.requiredTable)) {
          const needed = TABLES[block.requiredTable];
          error = {
            blockIndex: i,
            blockId: block.id,
            title: `Unjoined Column: ${col}`,
            message: `Column "${col}" belongs to "${needed.title}", which hasn't been joined yet!`,
            fixHint: `Snap "JOIN ${needed.shortName} ON park_id" before "${block.label}".`,
            canAutoReorder: blocks.some((b) => b.category === "JOIN" && b.joinTable === block.requiredTable),
            suggestedOrder: buildSuggestedOrder(blocks)
          };
          steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
          break;
        }
        if (!currentColumns.includes(col)) {
          error = {
            blockIndex: i,
            blockId: block.id,
            title: `Column Not Available: ${col}`,
            message: hasGrouped ? `Column "${col}" was collapsed by GROUP BY. Row filters must run before grouping.` : hasProjected ? `Column "${col}" was dropped by an earlier SELECT block.` : `Column "${col}" does not exist in the active table stream.`,
            fixHint: "Move WHERE filters before GROUP BY and SELECT.",
            canAutoReorder: true,
            suggestedOrder: buildSuggestedOrder(blocks)
          };
          steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
          break;
        }
        if ((block.combinator === "AND" || block.combinator === "OR") && activeWhereChain.length === 0) {
          error = {
            blockIndex: i,
            blockId: block.id,
            title: `${block.combinator} Without Base Filter`,
            message: `"${block.label}" combines with a preceding WHERE filter, but no WHERE block came before it.`,
            fixHint: "Place a WHERE block first, then snap AND / OR right after it.",
            canAutoReorder: blocks.some((b) => b.category === "WHERE" && b.combinator === "WHERE"),
            suggestedOrder: buildSuggestedOrder(blocks)
          };
          steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
          break;
        }
        if (preWhereRows === null) {
          preWhereRows = currentRows;
        }
        activeWhereChain.push(block);
        currentRows = preWhereRows.filter((row) => {
          let acc = testPredicate(row, activeWhereChain[0]);
          for (let w = 1; w < activeWhereChain.length; w++) {
            const wb = activeWhereChain[w];
            const res = testPredicate(row, wb);
            if (wb.combinator === "OR") {
              acc = acc || res;
            } else {
              acc = acc && res;
            }
          }
          return acc;
        });
        if (currentRows.length === 0 && activeWhereChain.length >= 2) {
          error = {
            blockIndex: i,
            blockId: block.id,
            title: "Zero Rows Matched (Contradictory Filter)",
            message: `"${block.label}" narrowed the dataset to 0 rows. Check if you need OR instead of AND, or a different value!`,
            fixHint: "Undo this filter block and try a compatible predicate."
          };
          steps.push({ block, inputCount, outputCount: 0, columns: [...currentColumns], error });
          break;
        }
        steps.push({ block, inputCount, outputCount: currentRows.length, columns: [...currentColumns] });
        continue;
      }
      if (block.category === "GROUP") {
        const groupCol = block.groupByColumn ?? "";
        const aggCol = block.aggColumn ?? "count";
        const aggAlias = block.aggAlias ?? "total_count";
        if (hasGrouped) {
          error = {
            blockIndex: i,
            blockId: block.id,
            title: "Duplicate GROUP BY",
            message: "This pipeline already grouped the data stream once.",
            fixHint: "Keep only one GROUP BY block per query."
          };
          steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
          break;
        }
        if (block.requiredTable && !joinedTables.includes(block.requiredTable)) {
          const needed = TABLES[block.requiredTable];
          error = {
            blockIndex: i,
            blockId: block.id,
            title: `Unjoined Group Column: ${groupCol}`,
            message: `Cannot group by "${groupCol}" before joining "${needed.title}".`,
            fixHint: `Snap "JOIN ${needed.shortName} ON park_id" first.`,
            canAutoReorder: blocks.some((b) => b.category === "JOIN" && b.joinTable === block.requiredTable),
            suggestedOrder: buildSuggestedOrder(blocks)
          };
          steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
          break;
        }
        if (!currentColumns.includes(groupCol) || block.aggFunc === "SUM" && !currentColumns.includes(aggCol)) {
          const missing = !currentColumns.includes(groupCol) ? groupCol : aggCol;
          error = {
            blockIndex: i,
            blockId: block.id,
            title: `Missing Column: ${missing}`,
            message: `GROUP BY requires "${missing}", which isn't present in the stream yet.`,
            fixHint: "Ensure the required table is joined before GROUP BY.",
            canAutoReorder: true,
            suggestedOrder: buildSuggestedOrder(blocks)
          };
          steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
          break;
        }
        const buckets = /* @__PURE__ */ new Map();
        for (const row of currentRows) {
          const keyVal = row[groupCol];
          const mapKey = String(keyVal);
          const existing = buckets.get(mapKey);
          const addVal = block.aggFunc === "COUNT" ? 1 : Number(row[aggCol] ?? 0);
          if (existing) {
            existing.acc += addVal;
            existing.rows += 1;
          } else {
            buckets.set(mapKey, { keyVal, acc: addVal, rows: 1 });
          }
        }
        currentRows = Array.from(buckets.values()).map((entry) => ({
          [groupCol]: entry.keyVal,
          [aggAlias]: entry.acc
        }));
        currentColumns = [groupCol, aggAlias];
        hasGrouped = true;
        steps.push({ block, inputCount, outputCount: currentRows.length, columns: [...currentColumns] });
        continue;
      }
      if (block.category === "ORDER") {
        const sortCol = block.orderByColumn ?? "";
        if (!currentColumns.includes(sortCol)) {
          error = {
            blockIndex: i,
            blockId: block.id,
            title: `Cannot Sort by "${sortCol}" Yet`,
            message: `"${sortCol}" doesn't exist yet at this stage of the pipeline.`,
            fixHint: sortCol.startsWith("total_") ? "Snap GROUP BY before ORDER BY so the aggregated total column is created first." : "Make sure the column is joined and not removed before sorting.",
            canAutoReorder: true,
            suggestedOrder: buildSuggestedOrder(blocks)
          };
          steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
          break;
        }
        const dir = block.orderDir === "ASC" ? 1 : -1;
        currentRows = [...currentRows].sort((a, b) => {
          const av = a[sortCol];
          const bv = b[sortCol];
          if (typeof av === "number" && typeof bv === "number") {
            return (av - bv) * dir;
          }
          return String(av).localeCompare(String(bv)) * dir;
        });
        steps.push({ block, inputCount, outputCount: currentRows.length, columns: [...currentColumns] });
        continue;
      }
      if (block.category === "SELECT") {
        const cols = block.selectColumns ?? [];
        const missingCol = cols.find((c) => !currentColumns.includes(c));
        if (missingCol) {
          error = {
            blockIndex: i,
            blockId: block.id,
            title: `Missing Select Column: ${missingCol}`,
            message: `SELECT cannot project "${missingCol}" because it is not in the active stream.`,
            fixHint: "Place SELECT at the end of the pipeline after JOIN / GROUP BY.",
            canAutoReorder: true,
            suggestedOrder: buildSuggestedOrder(blocks)
          };
          steps.push({ block, inputCount, outputCount: inputCount, columns: [...currentColumns], error });
          break;
        }
        currentRows = currentRows.map((row) => {
          const projected = {};
          for (const col of cols) {
            projected[col] = row[col];
          }
          return projected;
        });
        currentColumns = [...cols];
        hasProjected = true;
        steps.push({ block, inputCount, outputCount: currentRows.length, columns: [...currentColumns] });
        continue;
      }
    }
    const matchesTarget = error === null && blocks.length > 0 && challenge.validateResult(currentRows, currentColumns, joinedTables);
    let progressHint = "Drag or click query blocks below to build your pipeline.";
    if (error) {
      progressHint = `Pipeline paused: ${error.title}`;
    } else if (matchesTarget) {
      progressHint = "Target query verified! Open your Conservation Report Card.";
    } else if (blocks.length > 0) {
      const missingCats = challenge.requiredCategories.filter(
        (cat) => !blocks.some((b) => b.category === cat)
      );
      if (missingCats.length > 0) {
        progressHint = `Pipeline active (${currentRows.length} rows) \u2014 still need: ${missingCats.join(", ")}`;
      } else {
        progressHint = `Pipeline active (${currentRows.length} rows) \u2014 check filter values or sort order against the goal.`;
      }
    }
    return {
      rows: currentRows,
      columns: currentColumns,
      joinedTables,
      steps,
      error,
      totalSourceRows: baseTable.rows.length,
      matchesTarget,
      progressHint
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

  // src/sound.ts
  var SoundController = class {
    audio;
    loaded = false;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.28,
        sfxVolume: 0.72,
        muteStorageKey: "ecoquery_muted_v1",
        defaultSfxMinGapMs: 45
      });
    }
    async preload() {
      if (this.loaded) return;
      this.loaded = true;
      await this.audio.load({
        bgm: "assets/audio/bgm_pipeline.mp3",
        snap: "assets/audio/sfx_snap.wav",
        join: "assets/audio/sfx_join.wav",
        filter: "assets/audio/sfx_filter.wav",
        error: "assets/audio/sfx_error.wav",
        undo: "assets/audio/sfx_undo.wav",
        stamp: "assets/audio/sfx_stamp.wav",
        click: "assets/audio/sfx_click.wav"
      });
    }
    unlockAndStartBgm() {
      this.audio.unlock();
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 600 });
      }
    }
    play(key) {
      this.audio.unlock();
      const rateJitter = key === "snap" || key === "filter" || key === "click" ? 0.04 : 0;
      this.audio.playSfx(key, { jitter: rateJitter });
    }
    toggleMute() {
      this.audio.unlock();
      const nextMuted = this.audio.toggleMute();
      if (!nextMuted && !this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.28, fadeMs: 400 });
      }
      return nextMuted;
    }
    isMuted() {
      return this.audio.isMuted();
    }
    dispose() {
      this.audio.dispose();
    }
  };

  // src/main.ts
  var SAVE_KEY = "ecoquery_progress_v1";
  var DEFAULT_SAVE = {
    schemaVersion: 1,
    completedChallengeIds: [],
    currentChallengeIndex: 0,
    score: 0
  };
  var CATEGORY_COLORS = {
    JOIN: "#22D3EE",
    WHERE: "#F59E0B",
    GROUP: "#A78BFA",
    ORDER: "#34D399",
    SELECT: "#38BDF8"
  };
  var EcoQueryApp = class {
    renderer;
    sound;
    screen = "title";
    challengeIndex = 0;
    completedIds = /* @__PURE__ */ new Set();
    score = 0;
    pipelineBlockIds = [];
    historyStack = [];
    evaluation;
    paused = false;
    rafId = 0;
    lastTimestamp = 0;
    wasSolved = false;
    unsubscribeAutoSave = null;
    // Drag state
    draggingBlock = null;
    dragGhost = null;
    dragStartX = 0;
    dragStartY = 0;
    dragMoved = false;
    // DOM references
    titleOverlay;
    appRoot;
    startBtn;
    challengeTabsEl;
    scoreBadgeEl;
    muteBtn;
    objectiveTagEl;
    objectiveQuestionEl;
    verifyBtn;
    sourceTablesCol;
    pipelineDropzone;
    safetyNetBanner;
    blockDock;
    dockHintEl;
    metricRowsEl;
    metricTablesEl;
    metricStatusEl;
    outputCardEl;
    outputColsBadgeEl;
    outputTableWrap;
    statusFooterEl;
    undoBtn;
    clearBtn;
    reportModal;
    reportKickerEl;
    reportTitleEl;
    reportNoteEl;
    reportStampEl;
    reportChartEl;
    reportCloseBtn;
    reportNextBtn;
    constructor() {
      const canvas = document.getElementById("pipeline-canvas");
      const fxCanvas = document.getElementById("fx-canvas");
      this.renderer = new PipelineCanvasRenderer(canvas, fxCanvas);
      this.sound = new SoundController();
      this.titleOverlay = this.mustEl("title-overlay");
      this.appRoot = this.mustEl("app-root");
      this.startBtn = this.mustEl("start-btn");
      this.challengeTabsEl = this.mustEl("challenge-tabs");
      this.scoreBadgeEl = this.mustEl("score-badge");
      this.muteBtn = this.mustEl("mute-btn");
      this.objectiveTagEl = this.mustEl("objective-tag");
      this.objectiveQuestionEl = this.mustEl("objective-question");
      this.verifyBtn = this.mustEl("verify-btn");
      this.sourceTablesCol = this.mustEl("source-tables-col");
      this.pipelineDropzone = this.mustEl("pipeline-dropzone");
      this.safetyNetBanner = this.mustEl("safety-net-banner");
      this.blockDock = this.mustEl("block-dock");
      this.dockHintEl = this.mustEl("dock-hint");
      this.metricRowsEl = this.mustEl("metric-rows");
      this.metricTablesEl = this.mustEl("metric-tables");
      this.metricStatusEl = this.mustEl("metric-status");
      this.outputCardEl = this.mustEl("output-card");
      this.outputColsBadgeEl = this.mustEl("output-cols-badge");
      this.outputTableWrap = this.mustEl("output-table-wrap");
      this.statusFooterEl = this.mustEl("status-footer");
      this.undoBtn = this.mustEl("undo-btn");
      this.clearBtn = this.mustEl("clear-btn");
      this.reportModal = this.mustEl("report-modal");
      this.reportKickerEl = this.mustEl("report-kicker");
      this.reportTitleEl = this.mustEl("report-title");
      this.reportNoteEl = this.mustEl("report-note");
      this.reportStampEl = this.mustEl("report-stamp");
      this.reportChartEl = this.mustEl("report-chart");
      this.reportCloseBtn = this.mustEl("report-close-btn");
      this.reportNextBtn = this.mustEl("report-next-btn");
      this.evaluation = evaluatePipeline(this.getCurrentChallenge(), []);
      this.bindEvents();
      this.registerWindowHandle();
      this.updateDockHint();
      this.startRenderLoop();
      void this.initAsync();
    }
    mustEl(id) {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing required element #${id}`);
      return el;
    }
    async initAsync() {
      await this.sound.preload();
      this.updateMuteButton();
      try {
        const saved = await loadState(SAVE_KEY, DEFAULT_SAVE);
        if (saved && typeof saved === "object") {
          if (Array.isArray(saved.completedChallengeIds)) {
            for (const id of saved.completedChallengeIds) {
              if (CHALLENGES.some((c) => c.id === id)) {
                this.completedIds.add(id);
              }
            }
          }
          if (Number.isFinite(saved.currentChallengeIndex)) {
            this.challengeIndex = Math.max(0, Math.min(CHALLENGES.length - 1, saved.currentChallengeIndex));
          }
          if (Number.isFinite(saved.score) && saved.score >= 0) {
            this.score = saved.score;
          }
        }
      } catch {
      }
      this.unsubscribeAutoSave = registerAutoSave(
        () => ({
          [SAVE_KEY]: this.buildSaveSnapshot()
        }),
        { intervalMs: 12e3 }
      );
      if (this.screen !== "title") {
        this.recomputeAndRender();
      }
    }
    buildSaveSnapshot() {
      return {
        schemaVersion: 1,
        completedChallengeIds: Array.from(this.completedIds),
        currentChallengeIndex: this.challengeIndex,
        score: this.score
      };
    }
    persistNow() {
      void saveState(SAVE_KEY, this.buildSaveSnapshot());
    }
    getCurrentChallenge() {
      return CHALLENGES[this.challengeIndex] ?? CHALLENGES[0];
    }
    getPipelineBlocks() {
      const challenge = this.getCurrentChallenge();
      const map = new Map(challenge.blocks.map((b) => [b.id, b]));
      return this.pipelineBlockIds.map((id) => map.get(id)).filter((b) => Boolean(b));
    }
    updateDockHint() {
      const isTouch = window.matchMedia?.("(pointer: coarse)").matches;
      this.dockHintEl.textContent = isTouch ? "Tap or Drag to Snap" : "Drag or Click to Snap";
    }
    bindEvents() {
      this.startBtn.addEventListener("click", () => this.startGame());
      this.titleOverlay.addEventListener("click", (e) => {
        if (e.target === this.titleOverlay) {
          this.startGame();
        }
      });
      this.muteBtn.addEventListener("click", () => {
        this.sound.toggleMute();
        this.updateMuteButton();
      });
      this.undoBtn.addEventListener("click", () => this.undo());
      this.clearBtn.addEventListener("click", () => this.clearPipeline());
      this.verifyBtn.addEventListener("click", () => this.openReportCard());
      this.reportCloseBtn.addEventListener("click", () => this.closeReportCard());
      this.reportNextBtn.addEventListener("click", () => this.advanceFromReport());
      window.addEventListener("resize", () => {
        this.renderer.resize();
        this.syncCanvasLinks();
      });
      window.addEventListener("pointermove", (e) => this.onPointerMove(e));
      window.addEventListener("pointerup", (e) => this.onPointerUp(e));
      window.addEventListener("pointercancel", () => this.cancelDrag());
      window.addEventListener("keydown", (e) => {
        if (this.screen === "title" && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          this.startGame();
          return;
        }
        if (this.screen === "playing") {
          if ((e.key === "z" || e.key === "Z") && (e.ctrlKey || e.metaKey || !e.altKey)) {
            if (this.pipelineBlockIds.length > 0) {
              this.undo();
            }
          } else if (e.key === "c" || e.key === "C") {
            if (this.pipelineBlockIds.length > 0) {
              this.clearPipeline();
            }
          } else if (e.key === "Enter" && this.evaluation.matchesTarget) {
            this.openReportCard();
          } else if (e.key === "m" || e.key === "M") {
            this.sound.toggleMute();
            this.updateMuteButton();
          }
        } else if (this.screen === "report" && e.key === "Enter") {
          this.advanceFromReport();
        }
      });
      window.addEventListener("beforeunload", () => {
        this.unsubscribeAutoSave?.();
      });
    }
    startGame() {
      if (this.screen !== "title") return;
      this.screen = "playing";
      this.sound.unlockAndStartBgm();
      this.sound.play("click");
      this.titleOverlay.classList.add("hidden");
      this.appRoot.classList.remove("hidden");
      this.recomputeAndRender();
      this.renderer.spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.45, "#22D3EE", 22);
    }
    updateMuteButton() {
      const muted = this.sound.isMuted();
      this.muteBtn.textContent = muted ? "AUDIO OFF" : "AUDIO ON";
    }
    pushHistory() {
      this.historyStack.push([...this.pipelineBlockIds]);
      if (this.historyStack.length > 30) {
        this.historyStack.shift();
      }
    }
    selectChallenge(index) {
      const clamped = Math.max(0, Math.min(CHALLENGES.length - 1, index));
      this.challengeIndex = clamped;
      this.pipelineBlockIds = [];
      this.historyStack = [];
      this.wasSolved = false;
      this.reportModal.classList.add("hidden");
      if (this.screen === "report") {
        this.screen = "playing";
      }
      this.sound.play("click");
      this.recomputeAndRender();
      this.persistNow();
    }
    snapBlock(blockId) {
      const challenge = this.getCurrentChallenge();
      const block = challenge.blocks.find((b) => b.id === blockId);
      if (!block) return false;
      if (this.pipelineBlockIds.includes(blockId)) return false;
      this.pushHistory();
      this.pipelineBlockIds.push(blockId);
      this.recomputeAndRender();
      const dropRect = this.pipelineDropzone.getBoundingClientRect();
      const cx = dropRect.left + dropRect.width * 0.5;
      const cy = dropRect.top + dropRect.height * 0.5;
      if (this.evaluation.error) {
        this.sound.play("error");
        this.renderer.spawnBurst(cx, cy, "#F43F5E", 14);
      } else if (block.category === "JOIN") {
        this.sound.play("join");
        this.renderer.spawnBurst(cx, cy, "#22D3EE", 22);
      } else if (block.category === "WHERE") {
        this.sound.play("filter");
        this.renderer.spawnBurst(cx, cy, "#F59E0B", 14);
      } else {
        this.sound.play("snap");
        this.renderer.spawnBurst(cx, cy, CATEGORY_COLORS[block.category] ?? "#22D3EE", 14);
      }
      if (this.evaluation.matchesTarget && !this.wasSolved) {
        this.wasSolved = true;
        const outRect = this.outputCardEl.getBoundingClientRect();
        this.renderer.spawnBurst(outRect.left + outRect.width * 0.5, outRect.top + 60, "#34D399", 26);
      } else if (!this.evaluation.matchesTarget) {
        this.wasSolved = false;
      }
      return true;
    }
    removeBlockAt(index) {
      if (index < 0 || index >= this.pipelineBlockIds.length) return;
      this.pushHistory();
      this.pipelineBlockIds.splice(index, 1);
      this.wasSolved = false;
      this.sound.play("undo");
      this.recomputeAndRender();
    }
    undo() {
      if (this.historyStack.length > 0) {
        this.pipelineBlockIds = this.historyStack.pop() ?? [];
      } else if (this.pipelineBlockIds.length > 0) {
        this.pipelineBlockIds.pop();
      } else {
        return;
      }
      this.wasSolved = false;
      this.sound.play("undo");
      this.recomputeAndRender();
    }
    clearPipeline() {
      if (this.pipelineBlockIds.length === 0) return;
      this.pushHistory();
      this.pipelineBlockIds = [];
      this.wasSolved = false;
      this.sound.play("undo");
      this.recomputeAndRender();
    }
    autoFixOrder(suggestedIds) {
      this.pushHistory();
      this.pipelineBlockIds = [...suggestedIds];
      this.sound.play("join");
      this.recomputeAndRender();
    }
    openReportCard() {
      if (!this.evaluation.matchesTarget) return false;
      const challenge = this.getCurrentChallenge();
      if (!this.completedIds.has(challenge.id)) {
        this.completedIds.add(challenge.id);
        this.score += 250;
        this.persistNow();
      }
      this.screen = "report";
      this.sound.play("stamp");
      this.renderer.spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.35, "#34D399", 30);
      this.reportKickerEl.textContent = `Conservation Report Card \xB7 Challenge ${challenge.number} of ${CHALLENGES.length}`;
      this.reportTitleEl.textContent = challenge.title;
      this.reportNoteEl.textContent = challenge.conservationNote;
      this.reportStampEl.textContent = challenge.stampLabel;
      this.reportStampEl.style.animation = "none";
      void this.reportStampEl.offsetWidth;
      this.reportStampEl.style.animation = "";
      renderInteractiveChart(this.reportChartEl, this.evaluation.rows, challenge.chart);
      const isLast = this.challengeIndex >= CHALLENGES.length - 1;
      this.reportNextBtn.textContent = isLast ? "Replay Challenge 1" : `Next: Challenge ${challenge.number + 1}`;
      this.reportModal.classList.remove("hidden");
      this.renderHud();
      return true;
    }
    closeReportCard() {
      this.sound.play("click");
      this.reportModal.classList.add("hidden");
      this.screen = "playing";
    }
    advanceFromReport() {
      const nextIdx = (this.challengeIndex + 1) % CHALLENGES.length;
      this.selectChallenge(nextIdx);
    }
    recomputeAndRender() {
      const challenge = this.getCurrentChallenge();
      const blocks = this.getPipelineBlocks();
      this.evaluation = evaluatePipeline(challenge, blocks);
      this.renderHud();
      this.renderSourceTables();
      this.renderPipeline();
      this.renderBlockDock();
      this.renderOutputPanel();
      requestAnimationFrame(() => this.syncCanvasLinks());
    }
    renderHud() {
      const challenge = this.getCurrentChallenge();
      this.scoreBadgeEl.textContent = `SCORE ${this.score}`;
      this.objectiveTagEl.textContent = `CH ${challenge.number} \xB7 ${challenge.badge}`;
      this.objectiveQuestionEl.textContent = challenge.question;
      this.verifyBtn.classList.toggle("hidden", !this.evaluation.matchesTarget);
      this.challengeTabsEl.innerHTML = "";
      CHALLENGES.forEach((ch, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        const isDone = this.completedIds.has(ch.id);
        btn.className = `challenge-tab${idx === this.challengeIndex ? " active" : ""}${isDone ? " completed" : ""}`;
        btn.textContent = `${isDone ? "\u2713 " : ""}C${ch.number}: ${ch.title}`;
        btn.addEventListener("click", () => this.selectChallenge(idx));
        this.challengeTabsEl.appendChild(btn);
      });
    }
    renderSourceTables() {
      const challenge = this.getCurrentChallenge();
      this.sourceTablesCol.innerHTML = "";
      for (const tableId of challenge.availableTables) {
        const table = TABLES[tableId];
        const isBase = tableId === challenge.baseTable;
        const isJoined = !isBase && this.evaluation.joinedTables.includes(tableId);
        const card = document.createElement("section");
        card.className = `card source-table-card${isJoined ? " is-joined" : ""}`;
        card.dataset.tableId = tableId;
        const badgeText = isBase ? `BASE \xB7 ${table.rows.length} rows` : isJoined ? "JOINED" : `${table.rows.length} rows`;
        card.innerHTML = `
        <div class="card-header">
          <div class="card-title-group">
            <span class="table-dot" style="background:${table.accentColor}"></span>
            <h2 class="card-title">${table.title}</h2>
          </div>
          <span class="card-badge${isJoined ? " joined" : ""}">${badgeText}</span>
        </div>
        <div class="table-scroll"></div>
      `;
        const scrollWrap = card.querySelector(".table-scroll");
        scrollWrap.appendChild(this.buildTableElement(table.columns, table.rows, table.primaryKey, table.foreignKey));
        this.sourceTablesCol.appendChild(card);
      }
    }
    renderPipeline() {
      const blocks = this.getPipelineBlocks();
      this.pipelineDropzone.innerHTML = "";
      this.pipelineDropzone.classList.toggle("has-error", Boolean(this.evaluation.error));
      if (blocks.length === 0) {
        const empty = document.createElement("div");
        empty.className = "pipeline-empty";
        empty.innerHTML = `
        <strong>Pipeline Ready (${this.evaluation.totalSourceRows} source rows)</strong><br />
        Drag or click query blocks from the dock below to filter, join, group, and sort data.
      `;
        this.pipelineDropzone.appendChild(empty);
      } else {
        blocks.forEach((block, idx) => {
          const step = this.evaluation.steps[idx];
          const isErr = this.evaluation.error?.blockIndex === idx;
          const item = document.createElement("div");
          item.className = `pipeline-gate-item cat-${block.category}${isErr ? " is-error" : ""}`;
          item.dataset.gateIndex = String(idx);
          const flowText = step ? isErr ? "PAUSED" : `${step.inputCount} \u2192 ${step.outputCount}` : "WAITING";
          item.innerHTML = `
          <div class="gate-left">
            <span class="gate-step-num">${idx + 1}</span>
            <span class="gate-code">${block.label}</span>
          </div>
          <div class="gate-right">
            <span class="gate-flow-badge">${flowText}</span>
            <button type="button" class="gate-remove-btn" aria-label="Remove ${block.label}">\xD7</button>
          </div>
        `;
          const removeBtn = item.querySelector(".gate-remove-btn");
          removeBtn.addEventListener("click", () => this.removeBlockAt(idx));
          this.pipelineDropzone.appendChild(item);
        });
      }
      if (this.evaluation.error) {
        const err = this.evaluation.error;
        this.safetyNetBanner.classList.remove("hidden");
        this.safetyNetBanner.innerHTML = `
        <div class="safety-net-title">\u26A0 Safety Net Paused Pipeline \u2014 ${err.title}</div>
        <div class="safety-net-msg">${err.message} <strong>Tip:</strong> ${err.fixHint}</div>
        <div class="safety-net-actions">
          <button type="button" class="safety-btn" id="sn-undo-btn">Undo Broken Block</button>
          ${err.canAutoReorder && err.suggestedOrder ? '<button type="button" class="safety-btn autofix" id="sn-fix-btn">Auto-Fix Order</button>' : ""}
        </div>
      `;
        const snUndo = this.safetyNetBanner.querySelector("#sn-undo-btn");
        snUndo.addEventListener("click", () => this.removeBlockAt(err.blockIndex));
        const snFix = this.safetyNetBanner.querySelector("#sn-fix-btn");
        if (snFix && err.suggestedOrder) {
          const order = err.suggestedOrder;
          snFix.addEventListener("click", () => this.autoFixOrder(order));
        }
      } else {
        this.safetyNetBanner.classList.add("hidden");
        this.safetyNetBanner.innerHTML = "";
      }
    }
    renderBlockDock() {
      const challenge = this.getCurrentChallenge();
      this.blockDock.innerHTML = "";
      for (const block of challenge.blocks) {
        const isUsed = this.pipelineBlockIds.includes(block.id);
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = `query-block-chip cat-${block.category}${isUsed ? " used" : ""}`;
        chip.disabled = isUsed;
        chip.dataset.blockId = block.id;
        chip.innerHTML = `
        <span class="chip-cat">${block.category}</span>
        <span class="chip-label">${block.label}</span>
        <span class="chip-sub">${block.sublabel}</span>
      `;
        if (!isUsed) {
          chip.addEventListener("pointerdown", (e) => this.onBlockPointerDown(e, block));
        }
        this.blockDock.appendChild(chip);
      }
    }
    renderOutputPanel() {
      const ev = this.evaluation;
      this.metricRowsEl.textContent = String(ev.rows.length);
      this.metricRowsEl.className = `metric-val${ev.matchesTarget ? " solved" : ev.error ? " error" : ""}`;
      this.metricTablesEl.textContent = String(ev.joinedTables.length);
      this.metricStatusEl.textContent = ev.error ? "PAUSED" : ev.matchesTarget ? "MATCH" : "LIVE";
      this.metricStatusEl.className = `metric-val${ev.matchesTarget ? " solved" : ev.error ? " error" : ""}`;
      this.outputCardEl.classList.toggle("is-solved", ev.matchesTarget);
      this.outputColsBadgeEl.textContent = `${ev.columns.length} cols`;
      this.outputTableWrap.innerHTML = "";
      if (ev.rows.length === 0) {
        const empty = document.createElement("div");
        empty.className = "pipeline-empty";
        empty.textContent = "0 rows matched current pipeline filters.";
        this.outputTableWrap.appendChild(empty);
      } else {
        this.outputTableWrap.appendChild(this.buildTableElement(ev.columns, ev.rows, "park_id"));
      }
      this.statusFooterEl.textContent = ev.progressHint;
      this.statusFooterEl.className = `status-footer${ev.matchesTarget ? " solved" : ev.error ? " error" : ""}`;
    }
    buildTableElement(columns, rows, primaryKey, foreignKey) {
      const table = document.createElement("table");
      table.className = "data-table";
      const thead = document.createElement("thead");
      const headRow = document.createElement("tr");
      for (const col of columns) {
        const th = document.createElement("th");
        th.textContent = col;
        if (col === primaryKey || col === foreignKey || col === "park_id") {
          th.className = "key-col";
        }
        headRow.appendChild(th);
      }
      thead.appendChild(headRow);
      table.appendChild(thead);
      const tbody = document.createElement("tbody");
      for (const row of rows) {
        const tr = document.createElement("tr");
        for (const col of columns) {
          const td = document.createElement("td");
          const val = row[col];
          td.appendChild(this.formatCell(col, val));
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      return table;
    }
    formatCell(col, val) {
      if (val === void 0) return document.createTextNode("\u2014");
      if (col === "status" || col === "conflict_risk") {
        const span = document.createElement("span");
        span.className = `cell-pill ${String(val).toLowerCase()}`;
        span.textContent = String(val);
        return span;
      }
      if (typeof val === "boolean") {
        return document.createTextNode(val ? "true" : "false");
      }
      return document.createTextNode(String(val));
    }
    // ===== POINTER DRAG & CLICK-TO-SNAP =====
    onBlockPointerDown(e, block) {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      this.sound.unlockAndStartBgm();
      this.draggingBlock = block;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.dragMoved = false;
    }
    onPointerMove(e) {
      if (!this.draggingBlock) return;
      const dist = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
      if (!this.dragMoved && dist > 7) {
        this.dragMoved = true;
        this.dragGhost = document.createElement("div");
        this.dragGhost.className = "drag-ghost";
        this.dragGhost.textContent = this.draggingBlock.label;
        document.body.appendChild(this.dragGhost);
      }
      if (this.dragGhost) {
        this.dragGhost.style.left = `${e.clientX}px`;
        this.dragGhost.style.top = `${e.clientY}px`;
        const overDrop = this.isPointInsideElement(e.clientX, e.clientY, this.pipelineDropzone);
        this.pipelineDropzone.classList.toggle("drag-over", overDrop);
      }
    }
    onPointerUp(e) {
      if (!this.draggingBlock) return;
      const block = this.draggingBlock;
      const wasMoved = this.dragMoved;
      this.cancelDrag();
      if (!wasMoved) {
        this.snapBlock(block.id);
      } else if (this.isPointInsideElement(e.clientX, e.clientY, this.pipelineDropzone)) {
        this.snapBlock(block.id);
      }
    }
    cancelDrag() {
      this.draggingBlock = null;
      this.dragMoved = false;
      this.pipelineDropzone.classList.remove("drag-over");
      if (this.dragGhost) {
        this.dragGhost.remove();
        this.dragGhost = null;
      }
    }
    isPointInsideElement(x, y, el) {
      const r = el.getBoundingClientRect();
      return x >= r.left - 18 && x <= r.right + 18 && y >= r.top - 18 && y <= r.bottom + 18;
    }
    // ===== CANVAS ENERGY RIBBON & CONVEYOR SYNC =====
    syncCanvasLinks() {
      if (this.screen === "title") {
        this.renderer.setLinks({
          joinRibbons: [],
          pipelineStart: null,
          pipelineEnd: null,
          gatePoints: [],
          isPausedByError: false,
          isSolved: false,
          activeRowRatio: 1
        });
        return;
      }
      const challenge = this.getCurrentChallenge();
      const baseCard = this.sourceTablesCol.querySelector(`[data-table-id="${challenge.baseTable}"]`);
      const dropRect = this.pipelineDropzone.getBoundingClientRect();
      const outRect = this.outputCardEl.getBoundingClientRect();
      const joinRibbons = [];
      if (baseCard) {
        const baseRect = baseCard.getBoundingClientRect();
        for (const joinedId of this.evaluation.joinedTables) {
          if (joinedId === challenge.baseTable) continue;
          const targetCard = this.sourceTablesCol.querySelector(`[data-table-id="${joinedId}"]`);
          if (!targetCard) continue;
          const targetRect = targetCard.getBoundingClientRect();
          joinRibbons.push({
            from: { x: baseRect.right - 2, y: baseRect.top + baseRect.height * 0.55 },
            to: { x: targetRect.right - 2, y: targetRect.top + targetRect.height * 0.45 },
            colorA: TABLES[challenge.baseTable].accentColor,
            colorB: TABLES[joinedId].accentColor,
            label: "park_id"
          });
        }
      }
      const gatePoints = [];
      const gateEls = this.pipelineDropzone.querySelectorAll(".pipeline-gate-item");
      gateEls.forEach((el, idx) => {
        const r = el.getBoundingClientRect();
        gatePoints.push({
          x: r.left + r.width * 0.5,
          y: r.top + r.height * 0.5,
          color: "#22D3EE",
          isError: this.evaluation.error?.blockIndex === idx
        });
      });
      const sourceRight = baseCard ? baseCard.getBoundingClientRect().right : dropRect.left - 16;
      const ratio = this.evaluation.totalSourceRows > 0 ? this.evaluation.rows.length / this.evaluation.totalSourceRows : 1;
      this.renderer.setLinks({
        joinRibbons,
        pipelineStart: { x: sourceRight, y: dropRect.top + dropRect.height * 0.5 },
        pipelineEnd: { x: outRect.left, y: dropRect.top + dropRect.height * 0.5 },
        gatePoints,
        isPausedByError: Boolean(this.evaluation.error),
        isSolved: this.evaluation.matchesTarget,
        activeRowRatio: ratio
      });
    }
    startRenderLoop() {
      const tick = (now) => {
        const dt = this.lastTimestamp === 0 ? 0.016 : (now - this.lastTimestamp) / 1e3;
        this.lastTimestamp = now;
        if (!this.paused) {
          this.renderer.update(dt);
        }
        this.renderer.render();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }
    getSnapshot() {
      const challenge = this.getCurrentChallenge();
      return {
        screen: this.screen,
        score: this.score,
        lives: 3,
        challengeIndex: this.challengeIndex,
        challengeId: challenge.id,
        completedCount: this.completedIds.size,
        pipelineBlockIds: [...this.pipelineBlockIds],
        resultRowCount: this.evaluation.rows.length,
        hasError: Boolean(this.evaluation.error),
        isSolved: this.evaluation.matchesTarget,
        muted: this.sound.isMuted(),
        player: { x: this.challengeIndex, y: this.pipelineBlockIds.length }
      };
    }
    registerWindowHandle() {
      const self = this;
      window.game = {
        get state() {
          return self.getSnapshot();
        },
        sim(seconds) {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            self.renderer.update(dt);
          }
          self.renderer.render();
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
        },
        snapBlock(blockId) {
          if (self.screen === "title") {
            self.startGame();
          }
          return self.snapBlock(blockId);
        },
        removeBlockAt(index) {
          self.removeBlockAt(index);
        },
        undo() {
          self.undo();
        },
        clearPipeline() {
          self.clearPipeline();
        },
        selectChallenge(index) {
          if (self.screen === "title") {
            self.startGame();
          }
          self.selectChallenge(index);
        },
        submitReport() {
          return self.openReportCard();
        }
      };
    }
  };
  document.addEventListener("DOMContentLoaded", () => {
    void document.fonts?.ready.catch(() => void 0);
    new EcoQueryApp();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi9zcmMvY2hhcnRzLnRzIiwgIi4uL3NyYy9kYXRhLnRzIiwgIi4uL3NyYy9waXBlbGluZUNhbnZhcy50cyIsICIuLi9zcmMvcXVlcnlFbmdpbmUudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvc291bmQudHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgQ2hhbGxlbmdlQ2hhcnRDb25maWcsIERhdGFSb3cgfSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgUEFMRVRURSA9IFsnIzA2QjZENCcsICcjMTBCOTgxJywgJyNGNTlFMEInLCAnIzhCNUNGNicsICcjMzhCREY4JywgJyNFQzQ4OTknXTtcblxuZXhwb3J0IGZ1bmN0aW9uIHJlbmRlckludGVyYWN0aXZlQ2hhcnQoXG4gIGNvbnRhaW5lcjogSFRNTEVsZW1lbnQsXG4gIHJvd3M6IERhdGFSb3dbXSxcbiAgY29uZmlnOiBDaGFsbGVuZ2VDaGFydENvbmZpZ1xuKTogdm9pZCB7XG4gIGNvbnN0IGl0ZW1zID0gcm93cy5tYXAoKHJvdywgaWR4KSA9PiAoe1xuICAgIGxhYmVsOiBTdHJpbmcocm93W2NvbmZpZy5sYWJlbENvbHVtbl0gPz8gYEl0ZW0gJHtpZHggKyAxfWApLFxuICAgIHZhbHVlOiBOdW1iZXIocm93W2NvbmZpZy52YWx1ZUNvbHVtbl0gPz8gMCksXG4gICAgY29sb3I6IFBBTEVUVEVbaWR4ICUgUEFMRVRURS5sZW5ndGhdLFxuICB9KSk7XG5cbiAgY29uc3QgdG90YWwgPSBpdGVtcy5yZWR1Y2UoKHN1bSwgaXRlbSkgPT4gc3VtICsgaXRlbS52YWx1ZSwgMCkgfHwgMTtcbiAgY29uc3QgbWF4VmFsID0gTWF0aC5tYXgoLi4uaXRlbXMubWFwKChpKSA9PiBpLnZhbHVlKSwgMSk7XG5cbiAgY29udGFpbmVyLmlubmVySFRNTCA9ICcnO1xuXG4gIGNvbnN0IGhlYWRlciA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICBoZWFkZXIuY2xhc3NOYW1lID0gJ2NoYXJ0LWhlYWRlcic7XG4gIGhlYWRlci5pbm5lckhUTUwgPSBgXG4gICAgPGRpdj5cbiAgICAgIDxkaXYgY2xhc3M9XCJjaGFydC10aXRsZVwiPiR7Y29uZmlnLnRpdGxlfTwvZGl2PlxuICAgICAgPGRpdiBjbGFzcz1cImNoYXJ0LXN1YnRpdGxlXCI+JHtjb25maWcuc3VidGl0bGV9PC9kaXY+XG4gICAgPC9kaXY+XG4gICAgPGRpdiBjbGFzcz1cImNoYXJ0LWFjdGl2ZS1yZWFkb3V0XCIgaWQ9XCJjaGFydC1yZWFkb3V0XCI+XG4gICAgICBTZWxlY3QgYSBzZWdtZW50IHRvIGluc3BlY3RcbiAgICA8L2Rpdj5cbiAgYDtcbiAgY29udGFpbmVyLmFwcGVuZENoaWxkKGhlYWRlcik7XG5cbiAgY29uc3QgcmVhZG91dEVsID0gaGVhZGVyLnF1ZXJ5U2VsZWN0b3IoJyNjaGFydC1yZWFkb3V0JykgYXMgSFRNTEVsZW1lbnQ7XG5cbiAgY29uc3Qgc2V0QWN0aXZlUmVhZG91dCA9IChsYWJlbDogc3RyaW5nLCB2YWx1ZTogbnVtYmVyLCBjb2xvcjogc3RyaW5nKSA9PiB7XG4gICAgY29uc3QgcGN0ID0gTWF0aC5yb3VuZCgodmFsdWUgLyB0b3RhbCkgKiAxMDAwKSAvIDEwO1xuICAgIHJlYWRvdXRFbC5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJyZWFkb3V0LWRvdFwiIHN0eWxlPVwiYmFja2dyb3VuZDoke2NvbG9yfVwiPjwvc3Bhbj48c3Ryb25nPiR7bGFiZWx9PC9zdHJvbmc+OiAke3ZhbHVlfSAke2NvbmZpZy51bml0fSAoJHtwY3R9JSlgO1xuICB9O1xuXG4gIGlmIChpdGVtcy5sZW5ndGggPiAwKSB7XG4gICAgc2V0QWN0aXZlUmVhZG91dChpdGVtc1swXS5sYWJlbCwgaXRlbXNbMF0udmFsdWUsIGl0ZW1zWzBdLmNvbG9yKTtcbiAgfVxuXG4gIGlmIChjb25maWcudHlwZSA9PT0gJ2JhcicpIHtcbiAgICBjb25zdCBiYXJXcmFwID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgYmFyV3JhcC5jbGFzc05hbWUgPSAnY2hhcnQtYmFycyc7XG4gICAgaXRlbXMuZm9yRWFjaCgoaXRlbSwgaWR4KSA9PiB7XG4gICAgICBjb25zdCBwY3RXaWR0aCA9IE1hdGgubWF4KDgsIE1hdGgucm91bmQoKGl0ZW0udmFsdWUgLyBtYXhWYWwpICogMTAwKSk7XG4gICAgICBjb25zdCBzaGFyZVBjdCA9IE1hdGgucm91bmQoKGl0ZW0udmFsdWUgLyB0b3RhbCkgKiAxMDApO1xuICAgICAgY29uc3Qgcm93RWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIHJvd0VsLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgIHJvd0VsLmNsYXNzTmFtZSA9IGBjaGFydC1iYXItcm93JHtpZHggPT09IDAgPyAnIGlzLWFjdGl2ZScgOiAnJ31gO1xuICAgICAgcm93RWwuaW5uZXJIVE1MID0gYFxuICAgICAgICA8c3BhbiBjbGFzcz1cImNoYXJ0LWJhci1sYWJlbFwiPiR7aXRlbS5sYWJlbH08L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiY2hhcnQtYmFyLXRyYWNrXCI+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJjaGFydC1iYXItZmlsbFwiIHN0eWxlPVwid2lkdGg6JHtwY3RXaWR0aH0lOyBiYWNrZ3JvdW5kOiBsaW5lYXItZ3JhZGllbnQoOTBkZWcsICR7aXRlbS5jb2xvcn0sICR7aXRlbS5jb2xvcn1jYyk7IGJveC1zaGFkb3c6IDAgMCAxMnB4ICR7aXRlbS5jb2xvcn01NTtcIj48L3NwYW4+XG4gICAgICAgIDwvc3Bhbj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJjaGFydC1iYXItdmFsXCI+JHtpdGVtLnZhbHVlfSA8c21hbGw+KCR7c2hhcmVQY3R9JSk8L3NtYWxsPjwvc3Bhbj5cbiAgICAgIGA7XG4gICAgICBjb25zdCBhY3RpdmF0ZSA9ICgpID0+IHtcbiAgICAgICAgYmFyV3JhcC5xdWVyeVNlbGVjdG9yQWxsKCcuY2hhcnQtYmFyLXJvdycpLmZvckVhY2goKGVsKSA9PiBlbC5jbGFzc0xpc3QucmVtb3ZlKCdpcy1hY3RpdmUnKSk7XG4gICAgICAgIHJvd0VsLmNsYXNzTGlzdC5hZGQoJ2lzLWFjdGl2ZScpO1xuICAgICAgICBzZXRBY3RpdmVSZWFkb3V0KGl0ZW0ubGFiZWwsIGl0ZW0udmFsdWUsIGl0ZW0uY29sb3IpO1xuICAgICAgfTtcbiAgICAgIHJvd0VsLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCBhY3RpdmF0ZSk7XG4gICAgICByb3dFbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIGFjdGl2YXRlKTtcbiAgICAgIGJhcldyYXAuYXBwZW5kQ2hpbGQocm93RWwpO1xuICAgIH0pO1xuICAgIGNvbnRhaW5lci5hcHBlbmRDaGlsZChiYXJXcmFwKTtcbiAgfSBlbHNlIHtcbiAgICAvLyBJbnRlcmFjdGl2ZSBTVkcgRG9udXQgQ2hhcnRcbiAgICBjb25zdCBkb251dExheW91dCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGRvbnV0TGF5b3V0LmNsYXNzTmFtZSA9ICdjaGFydC1kb251dC1sYXlvdXQnO1xuXG4gICAgY29uc3Qgc3ZnTlMgPSAnaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnO1xuICAgIGNvbnN0IHN2ZyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnROUyhzdmdOUywgJ3N2ZycpO1xuICAgIHN2Zy5zZXRBdHRyaWJ1dGUoJ3ZpZXdCb3gnLCAnMCAwIDE2MCAxNjAnKTtcbiAgICBzdmcuc2V0QXR0cmlidXRlKCdjbGFzcycsICdjaGFydC1kb251dC1zdmcnKTtcblxuICAgIGNvbnN0IGN4ID0gODA7XG4gICAgY29uc3QgY3kgPSA4MDtcbiAgICBjb25zdCByYWRpdXMgPSA1NjtcbiAgICBjb25zdCBjaXJjdW1mZXJlbmNlID0gMiAqIE1hdGguUEkgKiByYWRpdXM7XG4gICAgbGV0IGN1bXVsYXRpdmUgPSAwO1xuXG4gICAgY29uc3QgY2VudGVyVmFsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudE5TKHN2Z05TLCAndGV4dCcpO1xuICAgIGNlbnRlclZhbC5zZXRBdHRyaWJ1dGUoJ3gnLCAnODAnKTtcbiAgICBjZW50ZXJWYWwuc2V0QXR0cmlidXRlKCd5JywgJzc3Jyk7XG4gICAgY2VudGVyVmFsLnNldEF0dHJpYnV0ZSgndGV4dC1hbmNob3InLCAnbWlkZGxlJyk7XG4gICAgY2VudGVyVmFsLnNldEF0dHJpYnV0ZSgnY2xhc3MnLCAnZG9udXQtY2VudGVyLW51bScpO1xuICAgIGNlbnRlclZhbC50ZXh0Q29udGVudCA9IFN0cmluZyh0b3RhbCk7XG5cbiAgICBjb25zdCBjZW50ZXJTdWIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50TlMoc3ZnTlMsICd0ZXh0Jyk7XG4gICAgY2VudGVyU3ViLnNldEF0dHJpYnV0ZSgneCcsICc4MCcpO1xuICAgIGNlbnRlclN1Yi5zZXRBdHRyaWJ1dGUoJ3knLCAnOTUnKTtcbiAgICBjZW50ZXJTdWIuc2V0QXR0cmlidXRlKCd0ZXh0LWFuY2hvcicsICdtaWRkbGUnKTtcbiAgICBjZW50ZXJTdWIuc2V0QXR0cmlidXRlKCdjbGFzcycsICdkb251dC1jZW50ZXItc3ViJyk7XG4gICAgY2VudGVyU3ViLnRleHRDb250ZW50ID0gJ1RPVEFMJztcblxuICAgIGNvbnN0IGxlZ2VuZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGxlZ2VuZC5jbGFzc05hbWUgPSAnY2hhcnQtZG9udXQtbGVnZW5kJztcblxuICAgIGl0ZW1zLmZvckVhY2goKGl0ZW0sIGlkeCkgPT4ge1xuICAgICAgY29uc3QgZnJhY3Rpb24gPSBpdGVtLnZhbHVlIC8gdG90YWw7XG4gICAgICBjb25zdCBkYXNoTGVuID0gTWF0aC5tYXgoNCwgZnJhY3Rpb24gKiBjaXJjdW1mZXJlbmNlIC0gMyk7XG4gICAgICBjb25zdCBkYXNoT2Zmc2V0ID0gLWN1bXVsYXRpdmUgKiBjaXJjdW1mZXJlbmNlO1xuICAgICAgY3VtdWxhdGl2ZSArPSBmcmFjdGlvbjtcblxuICAgICAgY29uc3QgY2lyY2xlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudE5TKHN2Z05TLCAnY2lyY2xlJyk7XG4gICAgICBjaXJjbGUuc2V0QXR0cmlidXRlKCdjeCcsIFN0cmluZyhjeCkpO1xuICAgICAgY2lyY2xlLnNldEF0dHJpYnV0ZSgnY3knLCBTdHJpbmcoY3kpKTtcbiAgICAgIGNpcmNsZS5zZXRBdHRyaWJ1dGUoJ3InLCBTdHJpbmcocmFkaXVzKSk7XG4gICAgICBjaXJjbGUuc2V0QXR0cmlidXRlKCdmaWxsJywgJ25vbmUnKTtcbiAgICAgIGNpcmNsZS5zZXRBdHRyaWJ1dGUoJ3N0cm9rZScsIGl0ZW0uY29sb3IpO1xuICAgICAgY2lyY2xlLnNldEF0dHJpYnV0ZSgnc3Ryb2tlLXdpZHRoJywgaWR4ID09PSAwID8gJzIwJyA6ICcxNicpO1xuICAgICAgY2lyY2xlLnNldEF0dHJpYnV0ZSgnc3Ryb2tlLWRhc2hhcnJheScsIGAke2Rhc2hMZW59ICR7Y2lyY3VtZmVyZW5jZX1gKTtcbiAgICAgIGNpcmNsZS5zZXRBdHRyaWJ1dGUoJ3N0cm9rZS1kYXNob2Zmc2V0JywgU3RyaW5nKGRhc2hPZmZzZXQpKTtcbiAgICAgIGNpcmNsZS5zZXRBdHRyaWJ1dGUoJ3RyYW5zZm9ybScsICdyb3RhdGUoLTkwIDgwIDgwKScpO1xuICAgICAgY2lyY2xlLnNldEF0dHJpYnV0ZSgnY2xhc3MnLCAnZG9udXQtc2VnbWVudCcpO1xuXG4gICAgICBjb25zdCBsZWdlbmRCdG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGxlZ2VuZEJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBsZWdlbmRCdG4uY2xhc3NOYW1lID0gYGRvbnV0LWxlZ2VuZC1pdGVtJHtpZHggPT09IDAgPyAnIGlzLWFjdGl2ZScgOiAnJ31gO1xuICAgICAgY29uc3QgcGN0ID0gTWF0aC5yb3VuZChmcmFjdGlvbiAqIDEwMCk7XG4gICAgICBsZWdlbmRCdG4uaW5uZXJIVE1MID0gYFxuICAgICAgICA8c3BhbiBjbGFzcz1cInJlYWRvdXQtZG90XCIgc3R5bGU9XCJiYWNrZ3JvdW5kOiR7aXRlbS5jb2xvcn1cIj48L3NwYW4+XG4gICAgICAgIDxzcGFuIGNsYXNzPVwiZG9udXQtbGVnZW5kLW5hbWVcIj4ke2l0ZW0ubGFiZWx9PC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImRvbnV0LWxlZ2VuZC12YWxcIj4ke2l0ZW0udmFsdWV9ICgke3BjdH0lKTwvc3Bhbj5cbiAgICAgIGA7XG5cbiAgICAgIGNvbnN0IGFjdGl2YXRlID0gKCkgPT4ge1xuICAgICAgICBzdmcucXVlcnlTZWxlY3RvckFsbCgnLmRvbnV0LXNlZ21lbnQnKS5mb3JFYWNoKChzKSA9PiBzLnNldEF0dHJpYnV0ZSgnc3Ryb2tlLXdpZHRoJywgJzE2JykpO1xuICAgICAgICBjaXJjbGUuc2V0QXR0cmlidXRlKCdzdHJva2Utd2lkdGgnLCAnMjEnKTtcbiAgICAgICAgbGVnZW5kLnF1ZXJ5U2VsZWN0b3JBbGwoJy5kb251dC1sZWdlbmQtaXRlbScpLmZvckVhY2goKGwpID0+IGwuY2xhc3NMaXN0LnJlbW92ZSgnaXMtYWN0aXZlJykpO1xuICAgICAgICBsZWdlbmRCdG4uY2xhc3NMaXN0LmFkZCgnaXMtYWN0aXZlJyk7XG4gICAgICAgIGNlbnRlclZhbC50ZXh0Q29udGVudCA9IFN0cmluZyhpdGVtLnZhbHVlKTtcbiAgICAgICAgY2VudGVyU3ViLnRleHRDb250ZW50ID0gaXRlbS5sYWJlbC50b1VwcGVyQ2FzZSgpLnNsaWNlKDAsIDEwKTtcbiAgICAgICAgc2V0QWN0aXZlUmVhZG91dChpdGVtLmxhYmVsLCBpdGVtLnZhbHVlLCBpdGVtLmNvbG9yKTtcbiAgICAgIH07XG5cbiAgICAgIGNpcmNsZS5hZGRFdmVudExpc3RlbmVyKCdtb3VzZWVudGVyJywgYWN0aXZhdGUpO1xuICAgICAgY2lyY2xlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgYWN0aXZhdGUpO1xuICAgICAgbGVnZW5kQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ21vdXNlZW50ZXInLCBhY3RpdmF0ZSk7XG4gICAgICBsZWdlbmRCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBhY3RpdmF0ZSk7XG5cbiAgICAgIHN2Zy5hcHBlbmRDaGlsZChjaXJjbGUpO1xuICAgICAgbGVnZW5kLmFwcGVuZENoaWxkKGxlZ2VuZEJ0bik7XG4gICAgfSk7XG5cbiAgICBzdmcuYXBwZW5kQ2hpbGQoY2VudGVyVmFsKTtcbiAgICBzdmcuYXBwZW5kQ2hpbGQoY2VudGVyU3ViKTtcbiAgICBkb251dExheW91dC5hcHBlbmRDaGlsZChzdmcpO1xuICAgIGRvbnV0TGF5b3V0LmFwcGVuZENoaWxkKGxlZ2VuZCk7XG4gICAgY29udGFpbmVyLmFwcGVuZENoaWxkKGRvbnV0TGF5b3V0KTtcbiAgfVxuXG4gIGNvbnN0IGluc2lnaHQgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgaW5zaWdodC5jbGFzc05hbWUgPSAnY2hhcnQtaW5zaWdodCc7XG4gIGluc2lnaHQudGV4dENvbnRlbnQgPSBjb25maWcuaW5zaWdodDtcbiAgY29udGFpbmVyLmFwcGVuZENoaWxkKGluc2lnaHQpO1xufVxuIiwgImltcG9ydCB0eXBlIHsgQ2hhbGxlbmdlLCBEYXRhUm93LCBEYXRhVGFibGUsIFRhYmxlSWQgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IFRBQkxFUzogUmVjb3JkPFRhYmxlSWQsIERhdGFUYWJsZT4gPSB7XG4gIHNwZWNpZXNfc2lnaHRpbmdzOiB7XG4gICAgaWQ6ICdzcGVjaWVzX3NpZ2h0aW5ncycsXG4gICAgdGl0bGU6ICdTcGVjaWVzIFNpZ2h0aW5ncycsXG4gICAgc2hvcnROYW1lOiAnc2lnaHRpbmdzJyxcbiAgICBhY2NlbnRDb2xvcjogJyMwNkI2RDQnLFxuICAgIHByaW1hcnlLZXk6ICdzaWdodGluZ19pZCcsXG4gICAgZm9yZWlnbktleTogJ3BhcmtfaWQnLFxuICAgIGNvbHVtbnM6IFsnc2lnaHRpbmdfaWQnLCAnc3BlY2llcycsICdwYXJrX2lkJywgJ3N0YXR1cycsICdjb3VudCcsICdwcmVkYXRvcl9mbGFnJ10sXG4gICAgcm93czogW1xuICAgICAgeyBzaWdodGluZ19pZDogJ1MtMDEnLCBzcGVjaWVzOiAnU25vdyBMZW9wYXJkJywgcGFya19pZDogJ1AtMDEnLCBzdGF0dXM6ICdFbmRhbmdlcmVkJywgY291bnQ6IDYsIHByZWRhdG9yX2ZsYWc6IHRydWUgfSxcbiAgICAgIHsgc2lnaHRpbmdfaWQ6ICdTLTAyJywgc3BlY2llczogJ1JlZCBXb2xmJywgcGFya19pZDogJ1AtMDInLCBzdGF0dXM6ICdFbmRhbmdlcmVkJywgY291bnQ6IDksIHByZWRhdG9yX2ZsYWc6IHRydWUgfSxcbiAgICAgIHsgc2lnaHRpbmdfaWQ6ICdTLTAzJywgc3BlY2llczogJ1JpdmVyIE90dGVyJywgcGFya19pZDogJ1AtMDInLCBzdGF0dXM6ICdWdWxuZXJhYmxlJywgY291bnQ6IDE0LCBwcmVkYXRvcl9mbGFnOiBmYWxzZSB9LFxuICAgICAgeyBzaWdodGluZ19pZDogJ1MtMDQnLCBzcGVjaWVzOiAnRGVzZXJ0IFRvcnRvaXNlJywgcGFya19pZDogJ1AtMDMnLCBzdGF0dXM6ICdFbmRhbmdlcmVkJywgY291bnQ6IDQsIHByZWRhdG9yX2ZsYWc6IGZhbHNlIH0sXG4gICAgICB7IHNpZ2h0aW5nX2lkOiAnUy0wNScsIHNwZWNpZXM6ICdHb2xkZW4gRWFnbGUnLCBwYXJrX2lkOiAnUC0wMScsIHN0YXR1czogJ1Z1bG5lcmFibGUnLCBjb3VudDogNywgcHJlZGF0b3JfZmxhZzogdHJ1ZSB9LFxuICAgICAgeyBzaWdodGluZ19pZDogJ1MtMDYnLCBzcGVjaWVzOiAnR3JpenpseSBCZWFyJywgcGFya19pZDogJ1AtMDQnLCBzdGF0dXM6ICdFbmRhbmdlcmVkJywgY291bnQ6IDExLCBwcmVkYXRvcl9mbGFnOiB0cnVlIH0sXG4gICAgICB7IHNpZ2h0aW5nX2lkOiAnUy0wNycsIHNwZWNpZXM6ICdNYXJzaCBDcmFuZScsIHBhcmtfaWQ6ICdQLTA1Jywgc3RhdHVzOiAnRW5kYW5nZXJlZCcsIGNvdW50OiA4LCBwcmVkYXRvcl9mbGFnOiBmYWxzZSB9LFxuICAgICAgeyBzaWdodGluZ19pZDogJ1MtMDgnLCBzcGVjaWVzOiAnS2l0IEZveCcsIHBhcmtfaWQ6ICdQLTAzJywgc3RhdHVzOiAnU3RhYmxlJywgY291bnQ6IDEyLCBwcmVkYXRvcl9mbGFnOiB0cnVlIH0sXG4gICAgICB7IHNpZ2h0aW5nX2lkOiAnUy0wOScsIHNwZWNpZXM6ICdNb3VudGFpbiBMeW54JywgcGFya19pZDogJ1AtMDQnLCBzdGF0dXM6ICdWdWxuZXJhYmxlJywgY291bnQ6IDUsIHByZWRhdG9yX2ZsYWc6IHRydWUgfSxcbiAgICAgIHsgc2lnaHRpbmdfaWQ6ICdTLTEwJywgc3BlY2llczogJ011bGUgRGVlcicsIHBhcmtfaWQ6ICdQLTAxJywgc3RhdHVzOiAnU3RhYmxlJywgY291bnQ6IDE5LCBwcmVkYXRvcl9mbGFnOiBmYWxzZSB9LFxuICAgIF0sXG4gIH0sXG4gIHBhcmtzX2JvdW5kYXJpZXM6IHtcbiAgICBpZDogJ3BhcmtzX2JvdW5kYXJpZXMnLFxuICAgIHRpdGxlOiAnUGFya3MgJiBCb3VuZGFyaWVzJyxcbiAgICBzaG9ydE5hbWU6ICdwYXJrcycsXG4gICAgYWNjZW50Q29sb3I6ICcjMTBCOTgxJyxcbiAgICBwcmltYXJ5S2V5OiAncGFya19pZCcsXG4gICAgY29sdW1uczogWydwYXJrX2lkJywgJ3BhcmtfbmFtZScsICdiaW9tZScsICdhcmVhX2ttMicsICdwcm90ZWN0ZWRfbGV2ZWwnXSxcbiAgICByb3dzOiBbXG4gICAgICB7IHBhcmtfaWQ6ICdQLTAxJywgcGFya19uYW1lOiAnQWxwaW5lIENyZXN0JywgYmlvbWU6ICdBbHBpbmUnLCBhcmVhX2ttMjogMTQyMCwgcHJvdGVjdGVkX2xldmVsOiAnU3RyaWN0JyB9LFxuICAgICAgeyBwYXJrX2lkOiAnUC0wMicsIHBhcmtfbmFtZTogJ0NlZGFyIFZhbGxleScsIGJpb21lOiAnRm9yZXN0JywgYXJlYV9rbTI6IDk4MCwgcHJvdGVjdGVkX2xldmVsOiAnU3RyaWN0JyB9LFxuICAgICAgeyBwYXJrX2lkOiAnUC0wMycsIHBhcmtfbmFtZTogJ1JlZCBNZXNhJywgYmlvbWU6ICdEZXNlcnQnLCBhcmVhX2ttMjogMTY1MCwgcHJvdGVjdGVkX2xldmVsOiAnQnVmZmVyJyB9LFxuICAgICAgeyBwYXJrX2lkOiAnUC0wNCcsIHBhcmtfbmFtZTogJ1RpbWJlciBSaWRnZScsIGJpb21lOiAnRm9yZXN0JywgYXJlYV9rbTI6IDEyMTAsIHByb3RlY3RlZF9sZXZlbDogJ1N0cmljdCcgfSxcbiAgICAgIHsgcGFya19pZDogJ1AtMDUnLCBwYXJrX25hbWU6ICdXaWxsb3cgTWFyc2gnLCBiaW9tZTogJ1dldGxhbmQnLCBhcmVhX2ttMjogNjQwLCBwcm90ZWN0ZWRfbGV2ZWw6ICdDb3JlJyB9LFxuICAgIF0sXG4gIH0sXG4gIHByZWRhdG9yX2xvZ3M6IHtcbiAgICBpZDogJ3ByZWRhdG9yX2xvZ3MnLFxuICAgIHRpdGxlOiAnUHJlZGF0b3IgVHJhY2tpbmcgTG9ncycsXG4gICAgc2hvcnROYW1lOiAncHJlZGF0b3JfbG9ncycsXG4gICAgYWNjZW50Q29sb3I6ICcjRjU5RTBCJyxcbiAgICBwcmltYXJ5S2V5OiAnbG9nX2lkJyxcbiAgICBmb3JlaWduS2V5OiAncGFya19pZCcsXG4gICAgY29sdW1uczogWydsb2dfaWQnLCAncGFya19pZCcsICd6b25lX3NlY3RvcicsICdjb25mbGljdF9yaXNrJywgJ2luY2lkZW50cyddLFxuICAgIHJvd3M6IFtcbiAgICAgIHsgbG9nX2lkOiAnTC0xMDEnLCBwYXJrX2lkOiAnUC0wMScsIHpvbmVfc2VjdG9yOiAnTm9ydGggUGFzcycsIGNvbmZsaWN0X3Jpc2s6ICdIaWdoJywgaW5jaWRlbnRzOiA1IH0sXG4gICAgICB7IGxvZ19pZDogJ0wtMTAyJywgcGFya19pZDogJ1AtMDInLCB6b25lX3NlY3RvcjogJ0Vhc3QgQm9yZGVyJywgY29uZmxpY3RfcmlzazogJ0hpZ2gnLCBpbmNpZGVudHM6IDggfSxcbiAgICAgIHsgbG9nX2lkOiAnTC0xMDMnLCBwYXJrX2lkOiAnUC0wMycsIHpvbmVfc2VjdG9yOiAnU291dGggRHVuZScsIGNvbmZsaWN0X3Jpc2s6ICdMb3cnLCBpbmNpZGVudHM6IDEgfSxcbiAgICAgIHsgbG9nX2lkOiAnTC0xMDQnLCBwYXJrX2lkOiAnUC0wNCcsIHpvbmVfc2VjdG9yOiAnV2VzdCBDcmVlaycsIGNvbmZsaWN0X3Jpc2s6ICdIaWdoJywgaW5jaWRlbnRzOiAxMSB9LFxuICAgICAgeyBsb2dfaWQ6ICdMLTEwNScsIHBhcmtfaWQ6ICdQLTA1Jywgem9uZV9zZWN0b3I6ICdEZWx0YSBSaW0nLCBjb25mbGljdF9yaXNrOiAnTG93JywgaW5jaWRlbnRzOiAyIH0sXG4gICAgXSxcbiAgfSxcbn07XG5cbmZ1bmN0aW9uIGhhc0V4YWN0Um93cyhcbiAgcm93czogRGF0YVJvd1tdLFxuICBleHBlY3RlZDogQXJyYXk8UmVjb3JkPHN0cmluZywgc3RyaW5nIHwgbnVtYmVyIHwgYm9vbGVhbj4+LFxuICBjaGVja09yZGVyID0gZmFsc2Vcbik6IGJvb2xlYW4ge1xuICBpZiAocm93cy5sZW5ndGggIT09IGV4cGVjdGVkLmxlbmd0aCkgcmV0dXJuIGZhbHNlO1xuICBjb25zdCBzZXJpYWxpemUgPSAocjogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgbnVtYmVyIHwgYm9vbGVhbj4pID0+XG4gICAgT2JqZWN0LmtleXMocilcbiAgICAgIC5zb3J0KClcbiAgICAgIC5tYXAoKGspID0+IGAke2t9OiR7U3RyaW5nKHJba10pfWApXG4gICAgICAuam9pbignfCcpO1xuICBjb25zdCBhY3R1YWxMaXN0ID0gcm93cy5tYXAoKHIpID0+IHtcbiAgICBjb25zdCBwaWNrZWQ6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IG51bWJlciB8IGJvb2xlYW4+ID0ge307XG4gICAgZm9yIChjb25zdCBrZXkgb2YgT2JqZWN0LmtleXMoZXhwZWN0ZWRbMF0gPz8ge30pKSB7XG4gICAgICBwaWNrZWRba2V5XSA9IHJba2V5XTtcbiAgICB9XG4gICAgcmV0dXJuIHNlcmlhbGl6ZShwaWNrZWQpO1xuICB9KTtcbiAgY29uc3QgZXhwZWN0ZWRMaXN0ID0gZXhwZWN0ZWQubWFwKHNlcmlhbGl6ZSk7XG4gIGlmIChjaGVja09yZGVyKSB7XG4gICAgcmV0dXJuIGFjdHVhbExpc3QuZXZlcnkoKHYsIGkpID0+IHYgPT09IGV4cGVjdGVkTGlzdFtpXSk7XG4gIH1cbiAgY29uc3QgYVNvcnRlZCA9IFsuLi5hY3R1YWxMaXN0XS5zb3J0KCk7XG4gIGNvbnN0IGVTb3J0ZWQgPSBbLi4uZXhwZWN0ZWRMaXN0XS5zb3J0KCk7XG4gIHJldHVybiBhU29ydGVkLmV2ZXJ5KCh2LCBpKSA9PiB2ID09PSBlU29ydGVkW2ldKTtcbn1cblxuZXhwb3J0IGNvbnN0IENIQUxMRU5HRVM6IENoYWxsZW5nZVtdID0gW1xuICB7XG4gICAgaWQ6ICdjMS1lbmRhbmdlcmVkLXdhdGNoJyxcbiAgICBudW1iZXI6IDEsXG4gICAgdGl0bGU6ICdFbmRhbmdlcmVkIFdhdGNoJyxcbiAgICBiYWRnZTogJ0ZpbHRlciAmIFNvcnQnLFxuICAgIHF1ZXN0aW9uOlxuICAgICAgJ0ZpbmQgYWxsIEVuZGFuZ2VyZWQgc3BlY2llcyBzaWdodGluZ3Mgd2l0aCBjb3VudCA+PSA1LCBzb3J0ZWQgZnJvbSBoaWdoZXN0IHRvIGxvd2VzdCBjb3VudCwgZGlzcGxheWluZyBzcGVjaWVzLCBzdGF0dXMsIGFuZCBjb3VudC4nLFxuICAgIG9iamVjdGl2ZVN1bW1hcnk6ICdXSEVSRSBzdGF0dXMgPSBFbmRhbmdlcmVkIEFORCBjb3VudCA+PSA1IC0+IE9SREVSIEJZIGNvdW50IERFU0MgLT4gU0VMRUNUIHNwZWNpZXMsIHN0YXR1cywgY291bnQnLFxuICAgIGJhc2VUYWJsZTogJ3NwZWNpZXNfc2lnaHRpbmdzJyxcbiAgICBhdmFpbGFibGVUYWJsZXM6IFsnc3BlY2llc19zaWdodGluZ3MnLCAncGFya3NfYm91bmRhcmllcyddLFxuICAgIGJsb2NrczogW1xuICAgICAge1xuICAgICAgICBpZDogJ2MxX3doZXJlX2VuZGFuZ2VyZWQnLFxuICAgICAgICBjYXRlZ29yeTogJ1dIRVJFJyxcbiAgICAgICAgbGFiZWw6IFwiV0hFUkUgc3RhdHVzID0gJ0VuZGFuZ2VyZWQnXCIsXG4gICAgICAgIHN1YmxhYmVsOiAnS2VlcCBFbmRhbmdlcmVkIHJvd3MnLFxuICAgICAgICBjb21iaW5hdG9yOiAnV0hFUkUnLFxuICAgICAgICBjb2x1bW46ICdzdGF0dXMnLFxuICAgICAgICBvcGVyYXRvcjogJz0nLFxuICAgICAgICB2YWx1ZTogJ0VuZGFuZ2VyZWQnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjMV9hbmRfY291bnQ1JyxcbiAgICAgICAgY2F0ZWdvcnk6ICdXSEVSRScsXG4gICAgICAgIGxhYmVsOiAnQU5EIGNvdW50ID49IDUnLFxuICAgICAgICBzdWJsYWJlbDogJ01pbmltdW0gY2x1c3RlciBvZiA1JyxcbiAgICAgICAgY29tYmluYXRvcjogJ0FORCcsXG4gICAgICAgIGNvbHVtbjogJ2NvdW50JyxcbiAgICAgICAgb3BlcmF0b3I6ICc+PScsXG4gICAgICAgIHZhbHVlOiA1LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjMV9vcmRlcl9kZXNjJyxcbiAgICAgICAgY2F0ZWdvcnk6ICdPUkRFUicsXG4gICAgICAgIGxhYmVsOiAnT1JERVIgQlkgY291bnQgREVTQycsXG4gICAgICAgIHN1YmxhYmVsOiAnSGlnaGVzdCBzaWdodGluZ3MgZmlyc3QnLFxuICAgICAgICBvcmRlckJ5Q29sdW1uOiAnY291bnQnLFxuICAgICAgICBvcmRlckRpcjogJ0RFU0MnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjMV9zZWxlY3RfY29scycsXG4gICAgICAgIGNhdGVnb3J5OiAnU0VMRUNUJyxcbiAgICAgICAgbGFiZWw6ICdTRUxFQ1Qgc3BlY2llcywgc3RhdHVzLCBjb3VudCcsXG4gICAgICAgIHN1YmxhYmVsOiAnUHJvamVjdCAzIHJlcG9ydCBjb2x1bW5zJyxcbiAgICAgICAgc2VsZWN0Q29sdW1uczogWydzcGVjaWVzJywgJ3N0YXR1cycsICdjb3VudCddLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjMV9kaXN0cmFjdG9yX3N0YWJsZScsXG4gICAgICAgIGNhdGVnb3J5OiAnV0hFUkUnLFxuICAgICAgICBsYWJlbDogXCJXSEVSRSBzdGF0dXMgPSAnU3RhYmxlJ1wiLFxuICAgICAgICBzdWJsYWJlbDogJ0tlZXAgU3RhYmxlIHJvd3MnLFxuICAgICAgICBjb21iaW5hdG9yOiAnV0hFUkUnLFxuICAgICAgICBjb2x1bW46ICdzdGF0dXMnLFxuICAgICAgICBvcGVyYXRvcjogJz0nLFxuICAgICAgICB2YWx1ZTogJ1N0YWJsZScsXG4gICAgICAgIGlzRGlzdHJhY3RvcjogdHJ1ZSxcbiAgICAgIH0sXG4gICAgXSxcbiAgICByZXF1aXJlZENhdGVnb3JpZXM6IFsnV0hFUkUnLCAnT1JERVInLCAnU0VMRUNUJ10sXG4gICAgdGFyZ2V0Q29sdW1uczogWydzcGVjaWVzJywgJ3N0YXR1cycsICdjb3VudCddLFxuICAgIHRhcmdldFJvd0NvdW50OiA0LFxuICAgIHZhbGlkYXRlUmVzdWx0OiAocm93cywgY29sdW1ucykgPT4ge1xuICAgICAgaWYgKGNvbHVtbnMubGVuZ3RoICE9PSAzKSByZXR1cm4gZmFsc2U7XG4gICAgICBpZiAoIWNvbHVtbnMuaW5jbHVkZXMoJ3NwZWNpZXMnKSB8fCAhY29sdW1ucy5pbmNsdWRlcygnc3RhdHVzJykgfHwgIWNvbHVtbnMuaW5jbHVkZXMoJ2NvdW50JykpIHtcbiAgICAgICAgcmV0dXJuIGZhbHNlO1xuICAgICAgfVxuICAgICAgcmV0dXJuIGhhc0V4YWN0Um93cyhcbiAgICAgICAgcm93cyxcbiAgICAgICAgW1xuICAgICAgICAgIHsgc3BlY2llczogJ0dyaXp6bHkgQmVhcicsIHN0YXR1czogJ0VuZGFuZ2VyZWQnLCBjb3VudDogMTEgfSxcbiAgICAgICAgICB7IHNwZWNpZXM6ICdSZWQgV29sZicsIHN0YXR1czogJ0VuZGFuZ2VyZWQnLCBjb3VudDogOSB9LFxuICAgICAgICAgIHsgc3BlY2llczogJ01hcnNoIENyYW5lJywgc3RhdHVzOiAnRW5kYW5nZXJlZCcsIGNvdW50OiA4IH0sXG4gICAgICAgICAgeyBzcGVjaWVzOiAnU25vdyBMZW9wYXJkJywgc3RhdHVzOiAnRW5kYW5nZXJlZCcsIGNvdW50OiA2IH0sXG4gICAgICAgIF0sXG4gICAgICAgIHRydWVcbiAgICAgICk7XG4gICAgfSxcbiAgICBjaGFydDoge1xuICAgICAgdHlwZTogJ2JhcicsXG4gICAgICB0aXRsZTogJ1ByaW9yaXR5IEVuZGFuZ2VyZWQgQ2x1c3RlcnMnLFxuICAgICAgc3VidGl0bGU6ICdWZXJpZmllZCBzaWdodGluZ3Mgd2l0aCA1KyBpbmRpdmlkdWFscycsXG4gICAgICBsYWJlbENvbHVtbjogJ3NwZWNpZXMnLFxuICAgICAgdmFsdWVDb2x1bW46ICdjb3VudCcsXG4gICAgICB1bml0OiAnaW5kaXZpZHVhbHMnLFxuICAgICAgaW5zaWdodDogJ0dyaXp6bHkgQmVhciAoMTEpIGFuZCBSZWQgV29sZiAoOSkgcmVwcmVzZW50IHRoZSBsYXJnZXN0IHByaW9yaXR5IGNsdXN0ZXJzIHJlcXVpcmluZyBpbW1lZGlhdGUgcmFuZ2VyIHBhdHJvbCBjb3ZlcmFnZS4nLFxuICAgIH0sXG4gICAgc3RhbXBMYWJlbDogJ1ZFUklGSUVEJyxcbiAgICBjb25zZXJ2YXRpb25Ob3RlOiAnRmllbGQgY2Vuc3VzIGNvbmZpcm1lZCAzNCBpbmRpdmlkdWFscyBhY3Jvc3MgNCBoaWdoLXByaW9yaXR5IGVuZGFuZ2VyZWQgcG9wdWxhdGlvbnMuJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYzItYmlvbWUtc2FuY3R1YXJ5JyxcbiAgICBudW1iZXI6IDIsXG4gICAgdGl0bGU6ICdCaW9tZSBTYW5jdHVhcnkgQXVkaXQnLFxuICAgIGJhZGdlOiAnSk9JTiAmIE5PVCBMb2dpYycsXG4gICAgcXVlc3Rpb246XG4gICAgICAnSm9pbiBTcGVjaWVzIFNpZ2h0aW5ncyB3aXRoIFBhcmtzICYgQm91bmRhcmllcyBvbiBwYXJrX2lkLCBleGNsdWRlIERlc2VydCBwYXJrcyAoYmlvbWUgIT0gRGVzZXJ0KSwgYW5kIHN1bSB0b3RhbCBzaWdodGluZ3MgcGVyIHBhcmtfbmFtZS4nLFxuICAgIG9iamVjdGl2ZVN1bW1hcnk6ICdKT0lOIHBhcmtzIE9OIHBhcmtfaWQgLT4gV0hFUkUgTk9UIGJpb21lID0gRGVzZXJ0IC0+IEdST1VQIEJZIHBhcmtfbmFtZSAoU1VNIGNvdW50KScsXG4gICAgYmFzZVRhYmxlOiAnc3BlY2llc19zaWdodGluZ3MnLFxuICAgIGF2YWlsYWJsZVRhYmxlczogWydzcGVjaWVzX3NpZ2h0aW5ncycsICdwYXJrc19ib3VuZGFyaWVzJ10sXG4gICAgYmxvY2tzOiBbXG4gICAgICB7XG4gICAgICAgIGlkOiAnYzJfam9pbl9wYXJrcycsXG4gICAgICAgIGNhdGVnb3J5OiAnSk9JTicsXG4gICAgICAgIGxhYmVsOiAnSk9JTiBwYXJrcyBPTiBwYXJrX2lkJyxcbiAgICAgICAgc3VibGFiZWw6ICdCcmlkZ2UgU2lnaHRpbmdzICsgUGFya3MnLFxuICAgICAgICBqb2luVGFibGU6ICdwYXJrc19ib3VuZGFyaWVzJyxcbiAgICAgICAgam9pbktleTogJ3BhcmtfaWQnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjMl93aGVyZV9ub3RfZGVzZXJ0JyxcbiAgICAgICAgY2F0ZWdvcnk6ICdXSEVSRScsXG4gICAgICAgIGxhYmVsOiBcIldIRVJFIE5PVCBiaW9tZSA9ICdEZXNlcnQnXCIsXG4gICAgICAgIHN1YmxhYmVsOiAnRXhjbHVkZSBhcmlkIGRlc2VydCBwYXJrcycsXG4gICAgICAgIGNvbWJpbmF0b3I6ICdXSEVSRScsXG4gICAgICAgIG5lZ2F0ZTogdHJ1ZSxcbiAgICAgICAgY29sdW1uOiAnYmlvbWUnLFxuICAgICAgICBvcGVyYXRvcjogJz0nLFxuICAgICAgICB2YWx1ZTogJ0Rlc2VydCcsXG4gICAgICAgIHJlcXVpcmVkVGFibGU6ICdwYXJrc19ib3VuZGFyaWVzJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYzJfZ3JvdXBfcGFyaycsXG4gICAgICAgIGNhdGVnb3J5OiAnR1JPVVAnLFxuICAgICAgICBsYWJlbDogJ0dST1VQIEJZIHBhcmtfbmFtZScsXG4gICAgICAgIHN1YmxhYmVsOiAnU1VNKGNvdW50KSBhcyB0b3RhbF9jb3VudCcsXG4gICAgICAgIGdyb3VwQnlDb2x1bW46ICdwYXJrX25hbWUnLFxuICAgICAgICBhZ2dGdW5jOiAnU1VNJyxcbiAgICAgICAgYWdnQ29sdW1uOiAnY291bnQnLFxuICAgICAgICBhZ2dBbGlhczogJ3RvdGFsX2NvdW50JyxcbiAgICAgICAgcmVxdWlyZWRUYWJsZTogJ3BhcmtzX2JvdW5kYXJpZXMnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjMl9vcmRlcl90b3RhbCcsXG4gICAgICAgIGNhdGVnb3J5OiAnT1JERVInLFxuICAgICAgICBsYWJlbDogJ09SREVSIEJZIHRvdGFsX2NvdW50IERFU0MnLFxuICAgICAgICBzdWJsYWJlbDogJ1RvcCBzYW5jdHVhcmllcyBmaXJzdCcsXG4gICAgICAgIG9yZGVyQnlDb2x1bW46ICd0b3RhbF9jb3VudCcsXG4gICAgICAgIG9yZGVyRGlyOiAnREVTQycsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2MyX2Rpc3RyYWN0b3JfZGVzZXJ0JyxcbiAgICAgICAgY2F0ZWdvcnk6ICdXSEVSRScsXG4gICAgICAgIGxhYmVsOiBcIldIRVJFIGJpb21lID0gJ0Rlc2VydCdcIixcbiAgICAgICAgc3VibGFiZWw6ICdPbmx5IGRlc2VydCBwYXJrcycsXG4gICAgICAgIGNvbWJpbmF0b3I6ICdXSEVSRScsXG4gICAgICAgIGNvbHVtbjogJ2Jpb21lJyxcbiAgICAgICAgb3BlcmF0b3I6ICc9JyxcbiAgICAgICAgdmFsdWU6ICdEZXNlcnQnLFxuICAgICAgICByZXF1aXJlZFRhYmxlOiAncGFya3NfYm91bmRhcmllcycsXG4gICAgICAgIGlzRGlzdHJhY3RvcjogdHJ1ZSxcbiAgICAgIH0sXG4gICAgXSxcbiAgICByZXF1aXJlZENhdGVnb3JpZXM6IFsnSk9JTicsICdXSEVSRScsICdHUk9VUCddLFxuICAgIHRhcmdldENvbHVtbnM6IFsncGFya19uYW1lJywgJ3RvdGFsX2NvdW50J10sXG4gICAgdGFyZ2V0Um93Q291bnQ6IDQsXG4gICAgdmFsaWRhdGVSZXN1bHQ6IChyb3dzLCBjb2x1bW5zLCBqb2luZWRUYWJsZXMpID0+IHtcbiAgICAgIGlmICgham9pbmVkVGFibGVzLmluY2x1ZGVzKCdwYXJrc19ib3VuZGFyaWVzJykpIHJldHVybiBmYWxzZTtcbiAgICAgIGlmICghY29sdW1ucy5pbmNsdWRlcygncGFya19uYW1lJykgfHwgIWNvbHVtbnMuaW5jbHVkZXMoJ3RvdGFsX2NvdW50JykpIHJldHVybiBmYWxzZTtcbiAgICAgIHJldHVybiBoYXNFeGFjdFJvd3MoXG4gICAgICAgIHJvd3MsXG4gICAgICAgIFtcbiAgICAgICAgICB7IHBhcmtfbmFtZTogJ0FscGluZSBDcmVzdCcsIHRvdGFsX2NvdW50OiAzMiB9LFxuICAgICAgICAgIHsgcGFya19uYW1lOiAnQ2VkYXIgVmFsbGV5JywgdG90YWxfY291bnQ6IDIzIH0sXG4gICAgICAgICAgeyBwYXJrX25hbWU6ICdUaW1iZXIgUmlkZ2UnLCB0b3RhbF9jb3VudDogMTYgfSxcbiAgICAgICAgICB7IHBhcmtfbmFtZTogJ1dpbGxvdyBNYXJzaCcsIHRvdGFsX2NvdW50OiA4IH0sXG4gICAgICAgIF0sXG4gICAgICAgIGZhbHNlXG4gICAgICApO1xuICAgIH0sXG4gICAgY2hhcnQ6IHtcbiAgICAgIHR5cGU6ICdiYXInLFxuICAgICAgdGl0bGU6ICdOb24tRGVzZXJ0IFNhbmN0dWFyeSBTaWdodGluZ3MnLFxuICAgICAgc3VidGl0bGU6ICdUb3RhbCB3aWxkbGlmZSBpbmRpdmlkdWFscyBhZ2dyZWdhdGVkIGJ5IHBhcmsnLFxuICAgICAgbGFiZWxDb2x1bW46ICdwYXJrX25hbWUnLFxuICAgICAgdmFsdWVDb2x1bW46ICd0b3RhbF9jb3VudCcsXG4gICAgICB1bml0OiAnc2lnaHRpbmdzJyxcbiAgICAgIGluc2lnaHQ6ICdBbHBpbmUgQ3Jlc3QgbGVhZHMgbm9uLWRlc2VydCByZXNlcnZlcyB3aXRoIDMyIHJlY29yZGVkIHNpZ2h0aW5ncywgZm9sbG93ZWQgYnkgQ2VkYXIgVmFsbGV5ICgyMykuJyxcbiAgICB9LFxuICAgIHN0YW1wTGFiZWw6ICdBUFBST1ZFRCcsXG4gICAgY29uc2VydmF0aW9uTm90ZTogJ1RhYmxlIGpvaW4gY2xlYW5seSBtYXBwZWQgcGFyayBib3VuZGFyaWVzIHRvIDc5IHNpZ2h0aW5ncyBhY3Jvc3MgNCB0ZW1wZXJhdGUgYW5kIHdldGxhbmQgcmVzZXJ2ZXMuJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYzMtYXQtcmlzay1jb3JyaWRvcnMnLFxuICAgIG51bWJlcjogMyxcbiAgICB0aXRsZTogJ0F0LVJpc2sgV2lsZGxpZmUgQ29ycmlkb3JzJyxcbiAgICBiYWRnZTogJ09SIExvZ2ljICYgQmlvbWUgR3JvdXBpbmcnLFxuICAgIHF1ZXN0aW9uOlxuICAgICAgJ0pvaW4gU2lnaHRpbmdzIHdpdGggUGFya3MsIGtlZXAgcm93cyB0aGF0IGFyZSBFbmRhbmdlcmVkIE9SIFZ1bG5lcmFibGUsIGdyb3VwIGJ5IGJpb21lIChTVU0gY291bnQpLCBhbmQgc29ydCBieSB0b3RhbF9jb3VudCBERVNDLicsXG4gICAgb2JqZWN0aXZlU3VtbWFyeTogJ0pPSU4gcGFya3MgLT4gV0hFUkUgc3RhdHVzID0gRW5kYW5nZXJlZCBPUiBzdGF0dXMgPSBWdWxuZXJhYmxlIC0+IEdST1VQIEJZIGJpb21lIC0+IE9SREVSIEJZIHRvdGFsX2NvdW50IERFU0MnLFxuICAgIGJhc2VUYWJsZTogJ3NwZWNpZXNfc2lnaHRpbmdzJyxcbiAgICBhdmFpbGFibGVUYWJsZXM6IFsnc3BlY2llc19zaWdodGluZ3MnLCAncGFya3NfYm91bmRhcmllcyddLFxuICAgIGJsb2NrczogW1xuICAgICAge1xuICAgICAgICBpZDogJ2MzX2pvaW5fcGFya3MnLFxuICAgICAgICBjYXRlZ29yeTogJ0pPSU4nLFxuICAgICAgICBsYWJlbDogJ0pPSU4gcGFya3MgT04gcGFya19pZCcsXG4gICAgICAgIHN1YmxhYmVsOiAnTGluayBiaW9tZSBtZXRhZGF0YScsXG4gICAgICAgIGpvaW5UYWJsZTogJ3BhcmtzX2JvdW5kYXJpZXMnLFxuICAgICAgICBqb2luS2V5OiAncGFya19pZCcsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2MzX3doZXJlX2VuZGFuZ2VyZWQnLFxuICAgICAgICBjYXRlZ29yeTogJ1dIRVJFJyxcbiAgICAgICAgbGFiZWw6IFwiV0hFUkUgc3RhdHVzID0gJ0VuZGFuZ2VyZWQnXCIsXG4gICAgICAgIHN1YmxhYmVsOiAnTWF0Y2ggRW5kYW5nZXJlZCBzcGVjaWVzJyxcbiAgICAgICAgY29tYmluYXRvcjogJ1dIRVJFJyxcbiAgICAgICAgY29sdW1uOiAnc3RhdHVzJyxcbiAgICAgICAgb3BlcmF0b3I6ICc9JyxcbiAgICAgICAgdmFsdWU6ICdFbmRhbmdlcmVkJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYzNfb3JfdnVsbmVyYWJsZScsXG4gICAgICAgIGNhdGVnb3J5OiAnV0hFUkUnLFxuICAgICAgICBsYWJlbDogXCJPUiBzdGF0dXMgPSAnVnVsbmVyYWJsZSdcIixcbiAgICAgICAgc3VibGFiZWw6ICdVbmlvbiB3aXRoIFZ1bG5lcmFibGUnLFxuICAgICAgICBjb21iaW5hdG9yOiAnT1InLFxuICAgICAgICBjb2x1bW46ICdzdGF0dXMnLFxuICAgICAgICBvcGVyYXRvcjogJz0nLFxuICAgICAgICB2YWx1ZTogJ1Z1bG5lcmFibGUnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjM19ncm91cF9iaW9tZScsXG4gICAgICAgIGNhdGVnb3J5OiAnR1JPVVAnLFxuICAgICAgICBsYWJlbDogJ0dST1VQIEJZIGJpb21lJyxcbiAgICAgICAgc3VibGFiZWw6ICdTVU0oY291bnQpIGFzIHRvdGFsX2NvdW50JyxcbiAgICAgICAgZ3JvdXBCeUNvbHVtbjogJ2Jpb21lJyxcbiAgICAgICAgYWdnRnVuYzogJ1NVTScsXG4gICAgICAgIGFnZ0NvbHVtbjogJ2NvdW50JyxcbiAgICAgICAgYWdnQWxpYXM6ICd0b3RhbF9jb3VudCcsXG4gICAgICAgIHJlcXVpcmVkVGFibGU6ICdwYXJrc19ib3VuZGFyaWVzJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYzNfb3JkZXJfZGVzYycsXG4gICAgICAgIGNhdGVnb3J5OiAnT1JERVInLFxuICAgICAgICBsYWJlbDogJ09SREVSIEJZIHRvdGFsX2NvdW50IERFU0MnLFxuICAgICAgICBzdWJsYWJlbDogJ0hpZ2hlc3QgcmlzayBiaW9tZSBmaXJzdCcsXG4gICAgICAgIG9yZGVyQnlDb2x1bW46ICd0b3RhbF9jb3VudCcsXG4gICAgICAgIG9yZGVyRGlyOiAnREVTQycsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBpZDogJ2MzX2Rpc3RyYWN0b3JfYW5kJyxcbiAgICAgICAgY2F0ZWdvcnk6ICdXSEVSRScsXG4gICAgICAgIGxhYmVsOiBcIkFORCBzdGF0dXMgPSAnVnVsbmVyYWJsZSdcIixcbiAgICAgICAgc3VibGFiZWw6ICdJbXBvc3NpYmxlIGludGVyc2VjdGlvbicsXG4gICAgICAgIGNvbWJpbmF0b3I6ICdBTkQnLFxuICAgICAgICBjb2x1bW46ICdzdGF0dXMnLFxuICAgICAgICBvcGVyYXRvcjogJz0nLFxuICAgICAgICB2YWx1ZTogJ1Z1bG5lcmFibGUnLFxuICAgICAgICBpc0Rpc3RyYWN0b3I6IHRydWUsXG4gICAgICB9LFxuICAgIF0sXG4gICAgcmVxdWlyZWRDYXRlZ29yaWVzOiBbJ0pPSU4nLCAnV0hFUkUnLCAnR1JPVVAnLCAnT1JERVInXSxcbiAgICB0YXJnZXRDb2x1bW5zOiBbJ2Jpb21lJywgJ3RvdGFsX2NvdW50J10sXG4gICAgdGFyZ2V0Um93Q291bnQ6IDQsXG4gICAgdmFsaWRhdGVSZXN1bHQ6IChyb3dzLCBjb2x1bW5zLCBqb2luZWRUYWJsZXMpID0+IHtcbiAgICAgIGlmICgham9pbmVkVGFibGVzLmluY2x1ZGVzKCdwYXJrc19ib3VuZGFyaWVzJykpIHJldHVybiBmYWxzZTtcbiAgICAgIGlmICghY29sdW1ucy5pbmNsdWRlcygnYmlvbWUnKSB8fCAhY29sdW1ucy5pbmNsdWRlcygndG90YWxfY291bnQnKSkgcmV0dXJuIGZhbHNlO1xuICAgICAgcmV0dXJuIGhhc0V4YWN0Um93cyhcbiAgICAgICAgcm93cyxcbiAgICAgICAgW1xuICAgICAgICAgIHsgYmlvbWU6ICdGb3Jlc3QnLCB0b3RhbF9jb3VudDogMzkgfSxcbiAgICAgICAgICB7IGJpb21lOiAnQWxwaW5lJywgdG90YWxfY291bnQ6IDEzIH0sXG4gICAgICAgICAgeyBiaW9tZTogJ1dldGxhbmQnLCB0b3RhbF9jb3VudDogOCB9LFxuICAgICAgICAgIHsgYmlvbWU6ICdEZXNlcnQnLCB0b3RhbF9jb3VudDogNCB9LFxuICAgICAgICBdLFxuICAgICAgICB0cnVlXG4gICAgICApO1xuICAgIH0sXG4gICAgY2hhcnQ6IHtcbiAgICAgIHR5cGU6ICdkb251dCcsXG4gICAgICB0aXRsZTogJ0F0LVJpc2sgV2lsZGxpZmUgYnkgQmlvbWUnLFxuICAgICAgc3VidGl0bGU6ICdFbmRhbmdlcmVkICsgVnVsbmVyYWJsZSBwb3B1bGF0aW9uIHNoYXJlJyxcbiAgICAgIGxhYmVsQ29sdW1uOiAnYmlvbWUnLFxuICAgICAgdmFsdWVDb2x1bW46ICd0b3RhbF9jb3VudCcsXG4gICAgICB1bml0OiAnaW5kaXZpZHVhbHMnLFxuICAgICAgaW5zaWdodDogJ0ZvcmVzdCBjb3JyaWRvcnMgaG9sZCA2MC45JSAoMzkgb2YgNjQpIG9mIGFsbCBhdC1yaXNrIHdpbGRsaWZlIHNpZ2h0aW5ncywgbWFraW5nIGZvcmVzdCBjb25uZWN0aXZpdHkgdG9wIHByaW9yaXR5LicsXG4gICAgfSxcbiAgICBzdGFtcExhYmVsOiAnVkVSSUZJRUQnLFxuICAgIGNvbnNlcnZhdGlvbk5vdGU6ICdPUi1wcmVkaWNhdGUgY29ycmlkb3IgYW5hbHlzaXMgcGlucG9pbnRlZCA2NCBhdC1yaXNrIGFuaW1hbHMgYWNyb3NzIDQgZGlzdGluY3QgYmlvbWVzLicsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2M0LXByZWRhdG9yLWNvbmZsaWN0cycsXG4gICAgbnVtYmVyOiA0LFxuICAgIHRpdGxlOiAnUHJlZGF0b3IgVGVycml0b3J5IENvbmZsaWN0cycsXG4gICAgYmFkZ2U6ICczLVRhYmxlIEpPSU4gRmluYWxlJyxcbiAgICBxdWVzdGlvbjpcbiAgICAgICdKb2luIFBhcmtzICYgQm91bmRhcmllcyBhbmQgUHJlZGF0b3IgVHJhY2tpbmcgTG9ncyBvbiBwYXJrX2lkLCBmaWx0ZXIgZm9yIHByZWRhdG9yX2ZsYWcgPSB0cnVlIEFORCBjb25mbGljdF9yaXNrID0gSGlnaCwgZ3JvdXAgYnkgcGFya19uYW1lIChTVU0gaW5jaWRlbnRzKSwgYW5kIHNvcnQgaGlnaGVzdCBmaXJzdC4nLFxuICAgIG9iamVjdGl2ZVN1bW1hcnk6ICdKT0lOIHBhcmtzIC0+IEpPSU4gcHJlZGF0b3JfbG9ncyAtPiBXSEVSRSBwcmVkYXRvcl9mbGFnID0gdHJ1ZSBBTkQgY29uZmxpY3RfcmlzayA9IEhpZ2ggLT4gR1JPVVAgQlkgcGFya19uYW1lIC0+IE9SREVSIEJZIHRvdGFsX2luY2lkZW50cyBERVNDJyxcbiAgICBiYXNlVGFibGU6ICdzcGVjaWVzX3NpZ2h0aW5ncycsXG4gICAgYXZhaWxhYmxlVGFibGVzOiBbJ3NwZWNpZXNfc2lnaHRpbmdzJywgJ3BhcmtzX2JvdW5kYXJpZXMnLCAncHJlZGF0b3JfbG9ncyddLFxuICAgIGJsb2NrczogW1xuICAgICAge1xuICAgICAgICBpZDogJ2M0X2pvaW5fcGFya3MnLFxuICAgICAgICBjYXRlZ29yeTogJ0pPSU4nLFxuICAgICAgICBsYWJlbDogJ0pPSU4gcGFya3MgT04gcGFya19pZCcsXG4gICAgICAgIHN1YmxhYmVsOiAnTWVyZ2UgcGFyayBib3VuZGFyaWVzJyxcbiAgICAgICAgam9pblRhYmxlOiAncGFya3NfYm91bmRhcmllcycsXG4gICAgICAgIGpvaW5LZXk6ICdwYXJrX2lkJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYzRfam9pbl9wcmVkYXRvcnMnLFxuICAgICAgICBjYXRlZ29yeTogJ0pPSU4nLFxuICAgICAgICBsYWJlbDogJ0pPSU4gcHJlZGF0b3JfbG9ncyBPTiBwYXJrX2lkJyxcbiAgICAgICAgc3VibGFiZWw6ICdNZXJnZSB0cmFja2luZyBpbmNpZGVudHMnLFxuICAgICAgICBqb2luVGFibGU6ICdwcmVkYXRvcl9sb2dzJyxcbiAgICAgICAgam9pbktleTogJ3BhcmtfaWQnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjNF93aGVyZV9wcmVkYXRvcicsXG4gICAgICAgIGNhdGVnb3J5OiAnV0hFUkUnLFxuICAgICAgICBsYWJlbDogJ1dIRVJFIHByZWRhdG9yX2ZsYWcgPSB0cnVlJyxcbiAgICAgICAgc3VibGFiZWw6ICdBcGV4IHByZWRhdG9ycyBvbmx5JyxcbiAgICAgICAgY29tYmluYXRvcjogJ1dIRVJFJyxcbiAgICAgICAgY29sdW1uOiAncHJlZGF0b3JfZmxhZycsXG4gICAgICAgIG9wZXJhdG9yOiAnPScsXG4gICAgICAgIHZhbHVlOiB0cnVlLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjNF9hbmRfaGlnaF9yaXNrJyxcbiAgICAgICAgY2F0ZWdvcnk6ICdXSEVSRScsXG4gICAgICAgIGxhYmVsOiBcIkFORCBjb25mbGljdF9yaXNrID0gJ0hpZ2gnXCIsXG4gICAgICAgIHN1YmxhYmVsOiAnSGlnaC1hbGVydCBib3VuZGFyeSB6b25lcycsXG4gICAgICAgIGNvbWJpbmF0b3I6ICdBTkQnLFxuICAgICAgICBjb2x1bW46ICdjb25mbGljdF9yaXNrJyxcbiAgICAgICAgb3BlcmF0b3I6ICc9JyxcbiAgICAgICAgdmFsdWU6ICdIaWdoJyxcbiAgICAgICAgcmVxdWlyZWRUYWJsZTogJ3ByZWRhdG9yX2xvZ3MnLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAgaWQ6ICdjNF9ncm91cF9wYXJrX2luY2lkZW50cycsXG4gICAgICAgIGNhdGVnb3J5OiAnR1JPVVAnLFxuICAgICAgICBsYWJlbDogJ0dST1VQIEJZIHBhcmtfbmFtZScsXG4gICAgICAgIHN1YmxhYmVsOiAnU1VNKGluY2lkZW50cykgYXMgdG90YWxfaW5jaWRlbnRzJyxcbiAgICAgICAgZ3JvdXBCeUNvbHVtbjogJ3BhcmtfbmFtZScsXG4gICAgICAgIGFnZ0Z1bmM6ICdTVU0nLFxuICAgICAgICBhZ2dDb2x1bW46ICdpbmNpZGVudHMnLFxuICAgICAgICBhZ2dBbGlhczogJ3RvdGFsX2luY2lkZW50cycsXG4gICAgICAgIHJlcXVpcmVkVGFibGU6ICdwYXJrc19ib3VuZGFyaWVzJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYzRfb3JkZXJfaW5jaWRlbnRzJyxcbiAgICAgICAgY2F0ZWdvcnk6ICdPUkRFUicsXG4gICAgICAgIGxhYmVsOiAnT1JERVIgQlkgdG90YWxfaW5jaWRlbnRzIERFU0MnLFxuICAgICAgICBzdWJsYWJlbDogJ01vc3QgY3JpdGljYWwgem9uZXMgZmlyc3QnLFxuICAgICAgICBvcmRlckJ5Q29sdW1uOiAndG90YWxfaW5jaWRlbnRzJyxcbiAgICAgICAgb3JkZXJEaXI6ICdERVNDJyxcbiAgICAgIH0sXG4gICAgICB7XG4gICAgICAgIGlkOiAnYzRfZGlzdHJhY3Rvcl9sb3cnLFxuICAgICAgICBjYXRlZ29yeTogJ1dIRVJFJyxcbiAgICAgICAgbGFiZWw6IFwiQU5EIGNvbmZsaWN0X3Jpc2sgPSAnTG93J1wiLFxuICAgICAgICBzdWJsYWJlbDogJ0xvdy1yaXNrIGJ1ZmZlciB6b25lcycsXG4gICAgICAgIGNvbWJpbmF0b3I6ICdBTkQnLFxuICAgICAgICBjb2x1bW46ICdjb25mbGljdF9yaXNrJyxcbiAgICAgICAgb3BlcmF0b3I6ICc9JyxcbiAgICAgICAgdmFsdWU6ICdMb3cnLFxuICAgICAgICByZXF1aXJlZFRhYmxlOiAncHJlZGF0b3JfbG9ncycsXG4gICAgICAgIGlzRGlzdHJhY3RvcjogdHJ1ZSxcbiAgICAgIH0sXG4gICAgXSxcbiAgICByZXF1aXJlZENhdGVnb3JpZXM6IFsnSk9JTicsICdXSEVSRScsICdHUk9VUCcsICdPUkRFUiddLFxuICAgIHRhcmdldENvbHVtbnM6IFsncGFya19uYW1lJywgJ3RvdGFsX2luY2lkZW50cyddLFxuICAgIHRhcmdldFJvd0NvdW50OiAzLFxuICAgIHZhbGlkYXRlUmVzdWx0OiAocm93cywgY29sdW1ucywgam9pbmVkVGFibGVzKSA9PiB7XG4gICAgICBpZiAoIWpvaW5lZFRhYmxlcy5pbmNsdWRlcygncGFya3NfYm91bmRhcmllcycpIHx8ICFqb2luZWRUYWJsZXMuaW5jbHVkZXMoJ3ByZWRhdG9yX2xvZ3MnKSkge1xuICAgICAgICByZXR1cm4gZmFsc2U7XG4gICAgICB9XG4gICAgICBpZiAoIWNvbHVtbnMuaW5jbHVkZXMoJ3BhcmtfbmFtZScpIHx8ICFjb2x1bW5zLmluY2x1ZGVzKCd0b3RhbF9pbmNpZGVudHMnKSkgcmV0dXJuIGZhbHNlO1xuICAgICAgcmV0dXJuIGhhc0V4YWN0Um93cyhcbiAgICAgICAgcm93cyxcbiAgICAgICAgW1xuICAgICAgICAgIHsgcGFya19uYW1lOiAnVGltYmVyIFJpZGdlJywgdG90YWxfaW5jaWRlbnRzOiAyMiB9LFxuICAgICAgICAgIHsgcGFya19uYW1lOiAnQWxwaW5lIENyZXN0JywgdG90YWxfaW5jaWRlbnRzOiAxMCB9LFxuICAgICAgICAgIHsgcGFya19uYW1lOiAnQ2VkYXIgVmFsbGV5JywgdG90YWxfaW5jaWRlbnRzOiA4IH0sXG4gICAgICAgIF0sXG4gICAgICAgIHRydWVcbiAgICAgICk7XG4gICAgfSxcbiAgICBjaGFydDoge1xuICAgICAgdHlwZTogJ2JhcicsXG4gICAgICB0aXRsZTogJ1ByZWRhdG9yIFRlcnJpdG9yeSBDb25mbGljdCBIb3RzcG90cycsXG4gICAgICBzdWJ0aXRsZTogJ0hpZ2gtcmlzayBib3VuZGFyeSBpbmNpZGVudCBsb2FkIGJ5IHBhcmsnLFxuICAgICAgbGFiZWxDb2x1bW46ICdwYXJrX25hbWUnLFxuICAgICAgdmFsdWVDb2x1bW46ICd0b3RhbF9pbmNpZGVudHMnLFxuICAgICAgdW5pdDogJ2luY2lkZW50LWxpbmtzJyxcbiAgICAgIGluc2lnaHQ6ICdUaW1iZXIgUmlkZ2UgKDIyKSBzaG93cyB0aGUgaGlnaGVzdCBwcmVkYXRvci1ib3VuZGFyeSBvdmVybGFwLCB0cmlnZ2VyaW5nIGltbWVkaWF0ZSB3aWxkbGlmZSBjcm9zc2luZyBkZXBsb3ltZW50LicsXG4gICAgfSxcbiAgICBzdGFtcExhYmVsOiAnQVBQUk9WRUQnLFxuICAgIGNvbnNlcnZhdGlvbk5vdGU6ICdNdWx0aS10YWJsZSBjb25mbGljdCBhdWRpdCBjb21wbGV0ZSEgUmFuZ2VyIGNvcnJpZG9ycyAmIGJvdW5kYXJ5IGJlYWNvbnMgZGlzcGF0Y2hlZCB0byAzIGhvdHNwb3QgcmVzZXJ2ZXMuJyxcbiAgfSxcbl07XG4iLCAiZXhwb3J0IGludGVyZmFjZSBQb2ludDJEIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgSm9pblJpYmJvbkxpbmsge1xuICBmcm9tOiBQb2ludDJEO1xuICB0bzogUG9pbnQyRDtcbiAgY29sb3JBOiBzdHJpbmc7XG4gIGNvbG9yQjogc3RyaW5nO1xuICBsYWJlbDogc3RyaW5nO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIENhbnZhc1NjZW5lTGlua3Mge1xuICBqb2luUmliYm9uczogSm9pblJpYmJvbkxpbmtbXTtcbiAgcGlwZWxpbmVTdGFydDogUG9pbnQyRCB8IG51bGw7XG4gIHBpcGVsaW5lRW5kOiBQb2ludDJEIHwgbnVsbDtcbiAgZ2F0ZVBvaW50czogQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlcjsgY29sb3I6IHN0cmluZzsgaXNFcnJvcj86IGJvb2xlYW4gfT47XG4gIGlzUGF1c2VkQnlFcnJvcjogYm9vbGVhbjtcbiAgaXNTb2x2ZWQ6IGJvb2xlYW47XG4gIGFjdGl2ZVJvd1JhdGlvOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBEYXRhUGFja2V0IHtcbiAgdDogbnVtYmVyO1xuICBzcGVlZDogbnVtYmVyO1xuICBsYW5lT2Zmc2V0OiBudW1iZXI7XG4gIHNpemU6IG51bWJlcjtcbiAgY29sb3I6IHN0cmluZztcbn1cblxuaW50ZXJmYWNlIEJ1cnN0UGFydGljbGUge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG4gIGNvbG9yOiBzdHJpbmc7XG4gIHJhZGl1czogbnVtYmVyO1xufVxuXG5leHBvcnQgY2xhc3MgUGlwZWxpbmVDYW52YXNSZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBmeENhbnZhczogSFRNTENhbnZhc0VsZW1lbnQgfCBudWxsO1xuICBwcml2YXRlIGZ4Q3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQgfCBudWxsO1xuICBwcml2YXRlIHdpZHRoID0gMTI4MDtcbiAgcHJpdmF0ZSBoZWlnaHQgPSA3MjA7XG4gIHByaXZhdGUgZHByID0gMTtcbiAgcHJpdmF0ZSB0aW1lID0gMDtcbiAgcHJpdmF0ZSBwYWNrZXRzOiBEYXRhUGFja2V0W10gPSBbXTtcbiAgcHJpdmF0ZSBidXJzdHM6IEJ1cnN0UGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIGxpbmtzOiBDYW52YXNTY2VuZUxpbmtzID0ge1xuICAgIGpvaW5SaWJib25zOiBbXSxcbiAgICBwaXBlbGluZVN0YXJ0OiBudWxsLFxuICAgIHBpcGVsaW5lRW5kOiBudWxsLFxuICAgIGdhdGVQb2ludHM6IFtdLFxuICAgIGlzUGF1c2VkQnlFcnJvcjogZmFsc2UsXG4gICAgaXNTb2x2ZWQ6IGZhbHNlLFxuICAgIGFjdGl2ZVJvd1JhdGlvOiAxLFxuICB9O1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQsIGZ4Q2FudmFzPzogSFRNTENhbnZhc0VsZW1lbnQgfCBudWxsKSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjdHgpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcignQ291bGQgbm90IGluaXRpYWxpemUgMkQgY29udGV4dCBmb3IgcGlwZWxpbmUgY2FudmFzJyk7XG4gICAgfVxuICAgIHRoaXMuY3R4ID0gY3R4O1xuICAgIHRoaXMuZnhDYW52YXMgPSBmeENhbnZhcyA/PyBudWxsO1xuICAgIHRoaXMuZnhDdHggPSB0aGlzLmZ4Q2FudmFzID8gdGhpcy5meENhbnZhcy5nZXRDb250ZXh0KCcyZCcpIDogbnVsbDtcbiAgICB0aGlzLnNlZWRQYWNrZXRzKCk7XG4gICAgdGhpcy5yZXNpemUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2VlZFBhY2tldHMoKTogdm9pZCB7XG4gICAgY29uc3QgY29sb3JzID0gWycjMjJEM0VFJywgJyMzNEQzOTknLCAnI0ZCQkYyNCcsICcjQTc4QkZBJ107XG4gICAgdGhpcy5wYWNrZXRzID0gW107XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAyNDsgaSsrKSB7XG4gICAgICB0aGlzLnBhY2tldHMucHVzaCh7XG4gICAgICAgIHQ6IChpIC8gMjQpICUgMSxcbiAgICAgICAgc3BlZWQ6IDAuMTYgKyAoaSAlIDUpICogMC4wMjUsXG4gICAgICAgIGxhbmVPZmZzZXQ6ICgoaSAlIDMpIC0gMSkgKiA3LFxuICAgICAgICBzaXplOiAyLjUgKyAoaSAlIDMpICogMC45LFxuICAgICAgICBjb2xvcjogY29sb3JzW2kgJSBjb2xvcnMubGVuZ3RoXSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHJlc2l6ZSgpOiB2b2lkIHtcbiAgICB0aGlzLmRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuICAgIHRoaXMud2lkdGggPSB3aW5kb3cuaW5uZXJXaWR0aDtcbiAgICB0aGlzLmhlaWdodCA9IHdpbmRvdy5pbm5lckhlaWdodDtcbiAgICB0aGlzLmNhbnZhcy53aWR0aCA9IE1hdGgubWF4KDEsIE1hdGguZmxvb3IodGhpcy53aWR0aCAqIHRoaXMuZHByKSk7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcih0aGlzLmhlaWdodCAqIHRoaXMuZHByKSk7XG4gICAgdGhpcy5jYW52YXMuc3R5bGUud2lkdGggPSBgJHt0aGlzLndpZHRofXB4YDtcbiAgICB0aGlzLmNhbnZhcy5zdHlsZS5oZWlnaHQgPSBgJHt0aGlzLmhlaWdodH1weGA7XG4gICAgdGhpcy5jdHguc2V0VHJhbnNmb3JtKHRoaXMuZHByLCAwLCAwLCB0aGlzLmRwciwgMCwgMCk7XG5cbiAgICBpZiAodGhpcy5meENhbnZhcyAmJiB0aGlzLmZ4Q3R4KSB7XG4gICAgICB0aGlzLmZ4Q2FudmFzLndpZHRoID0gdGhpcy5jYW52YXMud2lkdGg7XG4gICAgICB0aGlzLmZ4Q2FudmFzLmhlaWdodCA9IHRoaXMuY2FudmFzLmhlaWdodDtcbiAgICAgIHRoaXMuZnhDYW52YXMuc3R5bGUud2lkdGggPSBgJHt0aGlzLndpZHRofXB4YDtcbiAgICAgIHRoaXMuZnhDYW52YXMuc3R5bGUuaGVpZ2h0ID0gYCR7dGhpcy5oZWlnaHR9cHhgO1xuICAgICAgdGhpcy5meEN0eC5zZXRUcmFuc2Zvcm0odGhpcy5kcHIsIDAsIDAsIHRoaXMuZHByLCAwLCAwKTtcbiAgICB9XG4gIH1cblxuICBzZXRMaW5rcyhsaW5rczogQ2FudmFzU2NlbmVMaW5rcyk6IHZvaWQge1xuICAgIHRoaXMubGlua3MgPSBsaW5rcztcbiAgfVxuXG4gIHNwYXduQnVyc3QoeDogbnVtYmVyLCB5OiBudW1iZXIsIGNvbG9yOiBzdHJpbmcsIGNvdW50ID0gMTYpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZ2xlID0gKE1hdGguUEkgKiAyICogaSkgLyBjb3VudCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuMzU7XG4gICAgICBjb25zdCBzcGVlZCA9IDU1ICsgTWF0aC5yYW5kb20oKSAqIDExNTtcbiAgICAgIHRoaXMuYnVyc3RzLnB1c2goe1xuICAgICAgICB4LFxuICAgICAgICB5LFxuICAgICAgICB2eDogTWF0aC5jb3MoYW5nbGUpICogc3BlZWQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhbmdsZSkgKiBzcGVlZCxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMC40NSArIE1hdGgucmFuZG9tKCkgKiAwLjI1LFxuICAgICAgICBjb2xvcixcbiAgICAgICAgcmFkaXVzOiAyICsgTWF0aC5yYW5kb20oKSAqIDIuNSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHVwZGF0ZShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc2FmZUR0ID0gTWF0aC5taW4oTWF0aC5tYXgoZHQsIDApLCAwLjEpO1xuICAgIHRoaXMudGltZSArPSBzYWZlRHQ7XG5cbiAgICBpZiAoIXRoaXMubGlua3MuaXNQYXVzZWRCeUVycm9yKSB7XG4gICAgICBjb25zdCBzcGVlZE11bHQgPSB0aGlzLmxpbmtzLmlzU29sdmVkID8gMS40NSA6IDEuMDtcbiAgICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBhY2tldHMpIHtcbiAgICAgICAgcC50ID0gKHAudCArIHAuc3BlZWQgKiBzcGVlZE11bHQgKiBzYWZlRHQpICUgMTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy5idXJzdHMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IGIgPSB0aGlzLmJ1cnN0c1tpXTtcbiAgICAgIGIubGlmZSArPSBzYWZlRHQ7XG4gICAgICBiLnggKz0gYi52eCAqIHNhZmVEdDtcbiAgICAgIGIueSArPSBiLnZ5ICogc2FmZUR0O1xuICAgICAgYi52eCAqPSAwLjk0O1xuICAgICAgYi52eSAqPSAwLjk0O1xuICAgICAgaWYgKGIubGlmZSA+PSBiLm1heExpZmUpIHtcbiAgICAgICAgdGhpcy5idXJzdHMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJlbmRlcigpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCBmeCA9IHRoaXMuZnhDdHggPz8gdGhpcy5jdHg7XG4gICAgY29uc3QgdyA9IHRoaXMud2lkdGg7XG4gICAgY29uc3QgaCA9IHRoaXMuaGVpZ2h0O1xuXG4gICAgaWYgKHRoaXMuZnhDdHgpIHtcbiAgICAgIHRoaXMuZnhDdHguY2xlYXJSZWN0KDAsIDAsIHcsIGgpO1xuICAgIH1cblxuICAgIC8vIDEuIERlZXAgc2xhdGUvbmF2eSBncmFkaWVudCBiYWNrZHJvcFxuICAgIGNvbnN0IGJnR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCAwLCB3LCBoKTtcbiAgICBiZ0dyYWQuYWRkQ29sb3JTdG9wKDAsICcjMEIxMjIwJyk7XG4gICAgYmdHcmFkLmFkZENvbG9yU3RvcCgwLjUsICcjMEYxNzJBJyk7XG4gICAgYmdHcmFkLmFkZENvbG9yU3RvcCgxLCAnIzExMUMzMycpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBiZ0dyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHcsIGgpO1xuXG4gICAgLy8gMi4gU3VidGxlIGFtYmllbnQgcmFkaWFsIGdsb3dzXG4gICAgY29uc3QgY3lhbkdsb3cgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQodyAqIDAuMTgsIGggKiAwLjI1LCAxMCwgdyAqIDAuMTgsIGggKiAwLjI1LCB3ICogMC40Mik7XG4gICAgY3lhbkdsb3cuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDYsIDE4MiwgMjEyLCAwLjA4KScpO1xuICAgIGN5YW5HbG93LmFkZENvbG9yU3RvcCgxLCAncmdiYSg2LCAxODIsIDIxMiwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gY3lhbkdsb3c7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHcsIGgpO1xuXG4gICAgY29uc3QgZW1lcmFsZEdsb3cgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQodyAqIDAuODQsIGggKiAwLjcyLCAxMCwgdyAqIDAuODQsIGggKiAwLjcyLCB3ICogMC4zOCk7XG4gICAgZW1lcmFsZEdsb3cuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDE2LCAxODUsIDEyOSwgMC4wNzUpJyk7XG4gICAgZW1lcmFsZEdsb3cuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDE2LCAxODUsIDEyOSwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZW1lcmFsZEdsb3c7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHcsIGgpO1xuXG4gICAgLy8gMy4gQ3Jpc3AgdGVjaG5pY2FsIGdyaWQgbGluZXMgJiBpbnRlcnNlY3Rpb24gZG90c1xuICAgIGNvbnN0IGdyaWRTaXplID0gMzY7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTQ4LCAxNjMsIDE4NCwgMC4wNTUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgZm9yIChsZXQgeCA9IGdyaWRTaXplOyB4IDwgdzsgeCArPSBncmlkU2l6ZSkge1xuICAgICAgY3R4Lm1vdmVUbyh4LCAwKTtcbiAgICAgIGN0eC5saW5lVG8oeCwgaCk7XG4gICAgfVxuICAgIGZvciAobGV0IHkgPSBncmlkU2l6ZTsgeSA8IGg7IHkgKz0gZ3JpZFNpemUpIHtcbiAgICAgIGN0eC5tb3ZlVG8oMCwgeSk7XG4gICAgICBjdHgubGluZVRvKHcsIHkpO1xuICAgIH1cbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBTdWJ0bGUgYW5pbWF0ZWQgc2NhbmxpbmUgYWNjZW50XG4gICAgY29uc3Qgc2NhblkgPSAoKHRoaXMudGltZSAqIDI4KSAlIChoICsgMTIwKSkgLSA2MDtcbiAgICBjb25zdCBzY2FuR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCBzY2FuWSAtIDQwLCAwLCBzY2FuWSArIDQwKTtcbiAgICBzY2FuR3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMzQsIDIxMSwgMjM4LCAwKScpO1xuICAgIHNjYW5HcmFkLmFkZENvbG9yU3RvcCgwLjUsICdyZ2JhKDM0LCAyMTEsIDIzOCwgMC4wMzUpJyk7XG4gICAgc2NhbkdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDM0LCAyMTEsIDIzOCwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gc2NhbkdyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIHNjYW5ZIC0gNDAsIHcsIDgwKTtcblxuICAgIC8vIDQuIERlY29yYXRpdmUgYW1iaWVudCBkYXRhIHJpYmJvbnMgd2hlbiBvbiB0aXRsZSBzY3JlZW4gKG5vIERPTSBsaW5rcyB5ZXQpXG4gICAgaWYgKCF0aGlzLmxpbmtzLnBpcGVsaW5lU3RhcnQgfHwgIXRoaXMubGlua3MucGlwZWxpbmVFbmQpIHtcbiAgICAgIHRoaXMucmVuZGVyQW1iaWVudFRpdGxlUmliYm9ucyhjdHgsIHcsIGgpO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyA1LiBBY3RpdmUgcGlwZWxpbmUgY29udmV5b3IgZW5lcmd5IHN0cmVhbVxuICAgICAgdGhpcy5yZW5kZXJQaXBlbGluZUNvbnZleW9yKGN0eCk7XG4gICAgICAvLyA2LiBQdWxzaW5nIGdsb3dpbmcgVGFibGUtSk9JTiBlbmVyZ3kgYnJpZGdlcyBvbiBmb3JlZ3JvdW5kIEZYIGNhbnZhc1xuICAgICAgZm9yIChjb25zdCByaWJib24gb2YgdGhpcy5saW5rcy5qb2luUmliYm9ucykge1xuICAgICAgICB0aGlzLnJlbmRlckpvaW5SaWJib24oZngsIHJpYmJvbik7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gNy4gUGFydGljbGUgYnVyc3RzIG9uIGZvcmVncm91bmQgRlggY2FudmFzXG4gICAgZm9yIChjb25zdCBiIG9mIHRoaXMuYnVyc3RzKSB7XG4gICAgICBjb25zdCBhbHBoYSA9IE1hdGgubWF4KDAsIDEgLSBiLmxpZmUgLyBiLm1heExpZmUpO1xuICAgICAgZnguc2F2ZSgpO1xuICAgICAgZnguZ2xvYmFsQWxwaGEgPSBhbHBoYTtcbiAgICAgIGZ4LmZpbGxTdHlsZSA9IGIuY29sb3I7XG4gICAgICBmeC5zaGFkb3dDb2xvciA9IGIuY29sb3I7XG4gICAgICBmeC5zaGFkb3dCbHVyID0gMTA7XG4gICAgICBmeC5iZWdpblBhdGgoKTtcbiAgICAgIGZ4LmFyYyhiLngsIGIueSwgYi5yYWRpdXMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGZ4LmZpbGwoKTtcbiAgICAgIGZ4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckFtYmllbnRUaXRsZVJpYmJvbnMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHc6IG51bWJlciwgaDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgcmliYm9ucyA9IFtcbiAgICAgIHsgeTE6IGggKiAwLjI4LCB5MjogaCAqIDAuNTYsIGMxOiAnIzA2QjZENCcsIGMyOiAnIzEwQjk4MScsIHBoYXNlOiAwIH0sXG4gICAgICB7IHkxOiBoICogMC43MiwgeTI6IGggKiAwLjQ0LCBjMTogJyM4QjVDRjYnLCBjMjogJyMwNkI2RDQnLCBwaGFzZTogMi4xIH0sXG4gICAgICB7IHkxOiBoICogMC41MiwgeTI6IGggKiAwLjY1LCBjMTogJyNGNTlFMEInLCBjMjogJyMxMEI5ODEnLCBwaGFzZTogNC4yIH0sXG4gICAgXTtcbiAgICBmb3IgKGNvbnN0IHIgb2YgcmliYm9ucykge1xuICAgICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCByLnkxLCB3LCByLnkyKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsIHIuYzEpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgci5jMik7XG4gICAgICBjb25zdCBjcDF5ID0gci55MSArIE1hdGguc2luKHRoaXMudGltZSAqIDAuOSArIHIucGhhc2UpICogNTU7XG4gICAgICBjb25zdCBjcDJ5ID0gci55MiArIE1hdGguY29zKHRoaXMudGltZSAqIDAuOCArIHIucGhhc2UpICogNTU7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBncmFkO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMC4yMjtcbiAgICAgIGN0eC5saW5lV2lkdGggPSA2O1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gci5jMTtcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTg7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKC0yMCwgci55MSk7XG4gICAgICBjdHguYmV6aWVyQ3VydmVUbyh3ICogMC4zNSwgY3AxeSwgdyAqIDAuNjUsIGNwMnksIHcgKyAyMCwgci55Mik7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuNzU7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGN0eC5zZXRMaW5lRGFzaChbMTIsIDE2XSk7XG4gICAgICBjdHgubGluZURhc2hPZmZzZXQgPSAtdGhpcy50aW1lICogNjA7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyUGlwZWxpbmVDb252ZXlvcihjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCk6IHZvaWQge1xuICAgIGNvbnN0IHN0YXJ0ID0gdGhpcy5saW5rcy5waXBlbGluZVN0YXJ0O1xuICAgIGNvbnN0IGVuZCA9IHRoaXMubGlua3MucGlwZWxpbmVFbmQ7XG4gICAgaWYgKCFzdGFydCB8fCAhZW5kKSByZXR1cm47XG5cbiAgICBjb25zdCBwdWxzZSA9IDAuNyArIDAuMyAqIE1hdGguc2luKHRoaXMudGltZSAqIDQuNSk7XG4gICAgY29uc3QgYmFzZUNvbG9yID0gdGhpcy5saW5rcy5pc1BhdXNlZEJ5RXJyb3JcbiAgICAgID8gJyNGNDNGNUUnXG4gICAgICA6IHRoaXMubGlua3MuaXNTb2x2ZWRcbiAgICAgICAgPyAnIzEwQjk4MSdcbiAgICAgICAgOiAnIzA2QjZENCc7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGJhc2VDb2xvcjtcbiAgICBjdHguZ2xvYmFsQWxwaGEgPSAwLjIyICogcHVsc2U7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEwO1xuICAgIGN0eC5zaGFkb3dDb2xvciA9IGJhc2VDb2xvcjtcbiAgICBjdHguc2hhZG93Qmx1ciA9IDE2O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHN0YXJ0LngsIHN0YXJ0LnkpO1xuICAgIGN0eC5saW5lVG8oZW5kLngsIGVuZC55KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHguZ2xvYmFsQWxwaGEgPSAwLjU1O1xuICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgIGN0eC5zZXRMaW5lRGFzaChbOCwgMTBdKTtcbiAgICBjdHgubGluZURhc2hPZmZzZXQgPSB0aGlzLmxpbmtzLmlzUGF1c2VkQnlFcnJvciA/IDAgOiAtdGhpcy50aW1lICogNDg7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oc3RhcnQueCwgc3RhcnQueSk7XG4gICAgY3R4LmxpbmVUbyhlbmQueCwgZW5kLnkpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gQW5pbWF0ZWQgZGF0YSBwYWNrZXRzIHRyYXZlbGluZyBhY3Jvc3MgdGhlIGNvbnZleW9yIHRyYWNrXG4gICAgY29uc3QgYWN0aXZlQ291bnQgPSBNYXRoLm1heCg0LCBNYXRoLnJvdW5kKHRoaXMucGFja2V0cy5sZW5ndGggKiBNYXRoLm1heCgwLjI1LCB0aGlzLmxpbmtzLmFjdGl2ZVJvd1JhdGlvKSkpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgYWN0aXZlQ291bnQ7IGkrKykge1xuICAgICAgY29uc3QgcCA9IHRoaXMucGFja2V0c1tpXTtcbiAgICAgIGNvbnN0IHB4ID0gc3RhcnQueCArIChlbmQueCAtIHN0YXJ0LngpICogcC50O1xuICAgICAgY29uc3QgcHkgPSBzdGFydC55ICsgKGVuZC55IC0gc3RhcnQueSkgKiBwLnQgKyBwLmxhbmVPZmZzZXQ7XG4gICAgICBjb25zdCBwYWNrZXRDb2xvciA9IHRoaXMubGlua3MuaXNQYXVzZWRCeUVycm9yXG4gICAgICAgID8gJyNGQjcxODUnXG4gICAgICAgIDogdGhpcy5saW5rcy5pc1NvbHZlZFxuICAgICAgICAgID8gJyMzNEQzOTknXG4gICAgICAgICAgOiBwLmNvbG9yO1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHBhY2tldENvbG9yO1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gcGFja2V0Q29sb3I7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSB0aGlzLmxpbmtzLmlzUGF1c2VkQnlFcnJvciA/IDAuNDUgKyAwLjM1ICogTWF0aC5zaW4odGhpcy50aW1lICogOCkgOiAwLjg1O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhweCwgcHksIHAuc2l6ZSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gRXJyb3IgcHVsc2UgcmluZ3MgYXJvdW5kIGFueSBicm9rZW4gZ2F0ZVxuICAgIGZvciAoY29uc3QgZ2F0ZSBvZiB0aGlzLmxpbmtzLmdhdGVQb2ludHMpIHtcbiAgICAgIGlmICghZ2F0ZS5pc0Vycm9yKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHJpbmdQcm9ncmVzcyA9ICh0aGlzLnRpbWUgKiAxLjQpICUgMTtcbiAgICAgIGNvbnN0IHJhZGl1cyA9IDE4ICsgcmluZ1Byb2dyZXNzICogMzI7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNGNDNGNUUnO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gKDEgLSByaW5nUHJvZ3Jlc3MpICogMC43NTtcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyLjU7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGdhdGUueCwgZ2F0ZS55LCByYWRpdXMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJKb2luUmliYm9uKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCByaWJib246IEpvaW5SaWJib25MaW5rKTogdm9pZCB7XG4gICAgY29uc3QgeyBmcm9tLCB0bywgY29sb3JBLCBjb2xvckIgfSA9IHJpYmJvbjtcbiAgICBjb25zdCBtaWRYID0gKGZyb20ueCArIHRvLngpICogMC41O1xuICAgIGNvbnN0IG1pZFkgPSAoZnJvbS55ICsgdG8ueSkgKiAwLjU7XG4gICAgY29uc3QgZHggPSB0by54IC0gZnJvbS54O1xuICAgIGNvbnN0IGR5ID0gdG8ueSAtIGZyb20ueTtcbiAgICBjb25zdCBkaXN0ID0gTWF0aC5oeXBvdChkeCwgZHkpIHx8IDE7XG4gICAgLy8gR2VudGxlIG91dHdhcmQgY3VydmVcbiAgICBjb25zdCBjdXJ2ZU9mZnNldCA9IE1hdGgubWluKDQ0LCBNYXRoLm1heCgxOCwgZGlzdCAqIDAuMjIpKTtcbiAgICBjb25zdCBueCA9IC1keSAvIGRpc3Q7XG4gICAgY29uc3QgbnkgPSBkeCAvIGRpc3Q7XG4gICAgY29uc3QgY3B4ID0gbWlkWCArIG54ICogY3VydmVPZmZzZXQ7XG4gICAgY29uc3QgY3B5ID0gbWlkWSArIG55ICogY3VydmVPZmZzZXQ7XG5cbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KGZyb20ueCwgZnJvbS55LCB0by54LCB0by55KTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCBjb2xvckEpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAuNSwgJyMzOEJERjgnKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgxLCBjb2xvckIpO1xuXG4gICAgY29uc3QgcHVsc2UgPSAwLjcyICsgMC4yOCAqIE1hdGguc2luKHRoaXMudGltZSAqIDUuMik7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIC8vIE91dGVyIGdsb3dpbmcgZW5lcmd5IGhhbG9cbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBncmFkO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuMzIgKiBwdWxzZTtcbiAgICBjdHgubGluZVdpZHRoID0gMTI7XG4gICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuICAgIGN0eC5zaGFkb3dDb2xvciA9ICcjMjJEM0VFJztcbiAgICBjdHguc2hhZG93Qmx1ciA9IDIyO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGZyb20ueCwgZnJvbS55KTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyhjcHgsIGNweSwgdG8ueCwgdG8ueSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gSW5uZXIgYnJpZ2h0IGNvcmUgbGluZVxuICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuOTI7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oZnJvbS54LCBmcm9tLnkpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKGNweCwgY3B5LCB0by54LCB0by55KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBBbmltYXRlZCBuZW9uIGVuZXJneSBkYXNoZXNcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI0UwRjJGRSc7XG4gICAgY3R4Lmdsb2JhbEFscGhhID0gMC44NTtcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguc2V0TGluZURhc2goWzcsIDEzXSk7XG4gICAgY3R4LmxpbmVEYXNoT2Zmc2V0ID0gLXRoaXMudGltZSAqIDY4O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGZyb20ueCwgZnJvbS55KTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyhjcHgsIGNweSwgdG8ueCwgdG8ueSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gVHJhdmVsaW5nIGdsb3dpbmcgb3JiIG9uIHRoZSBxdWFkcmF0aWMgY3VydmVcbiAgICBmb3IgKGxldCBrID0gMDsgayA8IDI7IGsrKykge1xuICAgICAgY29uc3QgdCA9ICh0aGlzLnRpbWUgKiAwLjU1ICsgayAqIDAuNSkgJSAxO1xuICAgICAgY29uc3Qgb210ID0gMSAtIHQ7XG4gICAgICBjb25zdCBveCA9IG9tdCAqIG9tdCAqIGZyb20ueCArIDIgKiBvbXQgKiB0ICogY3B4ICsgdCAqIHQgKiB0by54O1xuICAgICAgY29uc3Qgb3kgPSBvbXQgKiBvbXQgKiBmcm9tLnkgKyAyICogb210ICogdCAqIGNweSArIHQgKiB0ICogdG8ueTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0YwRjlGRic7XG4gICAgICBjdHguc2hhZG93Q29sb3IgPSAnIzIyRDNFRSc7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDE0O1xuICAgICAgY3R4LnNldExpbmVEYXNoKFtdKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMob3gsIG95LCA0LjIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfVxuXG4gICAgLy8gQW5jaG9yIG5vZGVzXG4gICAgZm9yIChjb25zdCBwdCBvZiBbZnJvbSwgdG9dKSB7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMyMkQzRUUnO1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gJyMyMkQzRUUnO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMocHQueCwgcHQueSwgNC41LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgVEFCTEVTIH0gZnJvbSAnLi9kYXRhJztcbmltcG9ydCB0eXBlIHtcbiAgQ2VsbFZhbHVlLFxuICBDaGFsbGVuZ2UsXG4gIENvbXBhcmVPcCxcbiAgRGF0YVJvdyxcbiAgUGlwZWxpbmVFdmFsdWF0aW9uLFxuICBQaXBlbGluZVN0ZXBSZXN1bHQsXG4gIFF1ZXJ5QmxvY2ssXG4gIFNhZmV0eU5ldEVycm9yLFxuICBUYWJsZUlkLFxufSBmcm9tICcuL3R5cGVzJztcblxuZnVuY3Rpb24gY29tcGFyZVZhbHVlcyhhY3R1YWw6IENlbGxWYWx1ZSB8IHVuZGVmaW5lZCwgb3A6IENvbXBhcmVPcCwgdGFyZ2V0OiBDZWxsVmFsdWUpOiBib29sZWFuIHtcbiAgaWYgKGFjdHVhbCA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZmFsc2U7XG4gIHN3aXRjaCAob3ApIHtcbiAgICBjYXNlICc9JzpcbiAgICAgIHJldHVybiBhY3R1YWwgPT09IHRhcmdldDtcbiAgICBjYXNlICchPSc6XG4gICAgICByZXR1cm4gYWN0dWFsICE9PSB0YXJnZXQ7XG4gICAgY2FzZSAnPj0nOlxuICAgICAgcmV0dXJuIE51bWJlcihhY3R1YWwpID49IE51bWJlcih0YXJnZXQpO1xuICAgIGNhc2UgJzw9JzpcbiAgICAgIHJldHVybiBOdW1iZXIoYWN0dWFsKSA8PSBOdW1iZXIodGFyZ2V0KTtcbiAgICBjYXNlICc+JzpcbiAgICAgIHJldHVybiBOdW1iZXIoYWN0dWFsKSA+IE51bWJlcih0YXJnZXQpO1xuICAgIGNhc2UgJzwnOlxuICAgICAgcmV0dXJuIE51bWJlcihhY3R1YWwpIDwgTnVtYmVyKHRhcmdldCk7XG4gIH1cbn1cblxuZnVuY3Rpb24gdGVzdFByZWRpY2F0ZShyb3c6IERhdGFSb3csIGJsb2NrOiBRdWVyeUJsb2NrKTogYm9vbGVhbiB7XG4gIGlmICghYmxvY2suY29sdW1uIHx8ICFibG9jay5vcGVyYXRvciB8fCBibG9jay52YWx1ZSA9PT0gdW5kZWZpbmVkKSByZXR1cm4gdHJ1ZTtcbiAgY29uc3QgcmF3ID0gY29tcGFyZVZhbHVlcyhyb3dbYmxvY2suY29sdW1uXSwgYmxvY2sub3BlcmF0b3IsIGJsb2NrLnZhbHVlKTtcbiAgcmV0dXJuIGJsb2NrLm5lZ2F0ZSA/ICFyYXcgOiByYXc7XG59XG5cbmZ1bmN0aW9uIGJ1aWxkU3VnZ2VzdGVkT3JkZXIoYmxvY2tzOiBRdWVyeUJsb2NrW10pOiBzdHJpbmdbXSB8IHVuZGVmaW5lZCB7XG4gIGNvbnN0IHJhbmsgPSAoYjogUXVlcnlCbG9jayk6IG51bWJlciA9PiB7XG4gICAgaWYgKGIuY2F0ZWdvcnkgPT09ICdKT0lOJykgcmV0dXJuIDE7XG4gICAgaWYgKGIuY2F0ZWdvcnkgPT09ICdXSEVSRScpIHJldHVybiBiLmNvbWJpbmF0b3IgPT09ICdXSEVSRScgPyAyIDogMztcbiAgICBpZiAoYi5jYXRlZ29yeSA9PT0gJ0dST1VQJykgcmV0dXJuIDQ7XG4gICAgaWYgKGIuY2F0ZWdvcnkgPT09ICdPUkRFUicpIHJldHVybiA1O1xuICAgIGlmIChiLmNhdGVnb3J5ID09PSAnU0VMRUNUJykgcmV0dXJuIDY7XG4gICAgcmV0dXJuIDc7XG4gIH07XG4gIGNvbnN0IHNvcnRlZCA9IFsuLi5ibG9ja3NdLnNvcnQoKGEsIGIpID0+IHJhbmsoYSkgLSByYW5rKGIpKTtcbiAgY29uc3Qgc2FtZSA9IHNvcnRlZC5ldmVyeSgoYiwgaSkgPT4gYi5pZCA9PT0gYmxvY2tzW2ldLmlkKTtcbiAgcmV0dXJuIHNhbWUgPyB1bmRlZmluZWQgOiBzb3J0ZWQubWFwKChiKSA9PiBiLmlkKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGV2YWx1YXRlUGlwZWxpbmUoY2hhbGxlbmdlOiBDaGFsbGVuZ2UsIGJsb2NrczogUXVlcnlCbG9ja1tdKTogUGlwZWxpbmVFdmFsdWF0aW9uIHtcbiAgY29uc3QgYmFzZVRhYmxlID0gVEFCTEVTW2NoYWxsZW5nZS5iYXNlVGFibGVdO1xuICBsZXQgY3VycmVudFJvd3M6IERhdGFSb3dbXSA9IGJhc2VUYWJsZS5yb3dzLm1hcCgocikgPT4gKHsgLi4uciB9KSk7XG4gIGxldCBjdXJyZW50Q29sdW1uczogc3RyaW5nW10gPSBbLi4uYmFzZVRhYmxlLmNvbHVtbnNdO1xuICBjb25zdCBqb2luZWRUYWJsZXM6IFRhYmxlSWRbXSA9IFtjaGFsbGVuZ2UuYmFzZVRhYmxlXTtcbiAgY29uc3Qgc3RlcHM6IFBpcGVsaW5lU3RlcFJlc3VsdFtdID0gW107XG4gIGxldCBlcnJvcjogU2FmZXR5TmV0RXJyb3IgfCBudWxsID0gbnVsbDtcbiAgbGV0IGhhc0dyb3VwZWQgPSBmYWxzZTtcbiAgbGV0IGhhc1Byb2plY3RlZCA9IGZhbHNlO1xuXG4gIC8vIEZvciBPUiBjb21iaW5hdG9yIHN1cHBvcnQsIHdlIGtlZXAgdGhlIHByZS1XSEVSRSB3b3JraW5nIHNldCB3aGVuIGNvbnNlY3V0aXZlIFdIRVJFIGJsb2NrcyBhcHBlYXJcbiAgbGV0IHByZVdoZXJlUm93czogRGF0YVJvd1tdIHwgbnVsbCA9IG51bGw7XG4gIGxldCBhY3RpdmVXaGVyZUNoYWluOiBRdWVyeUJsb2NrW10gPSBbXTtcblxuICBmb3IgKGxldCBpID0gMDsgaSA8IGJsb2Nrcy5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IGJsb2NrID0gYmxvY2tzW2ldO1xuICAgIGNvbnN0IGlucHV0Q291bnQgPSBjdXJyZW50Um93cy5sZW5ndGg7XG5cbiAgICAvLyBSZXNldCBXSEVSRSBjaGFpbiBpZiB3ZSBsZWF2ZSBXSEVSRSBjYXRlZ29yeVxuICAgIGlmIChibG9jay5jYXRlZ29yeSAhPT0gJ1dIRVJFJykge1xuICAgICAgcHJlV2hlcmVSb3dzID0gbnVsbDtcbiAgICAgIGFjdGl2ZVdoZXJlQ2hhaW4gPSBbXTtcbiAgICB9XG5cbiAgICBpZiAoYmxvY2suY2F0ZWdvcnkgPT09ICdKT0lOJykge1xuICAgICAgY29uc3QgdGFyZ2V0SWQgPSBibG9jay5qb2luVGFibGU7XG4gICAgICBjb25zdCBrZXkgPSBibG9jay5qb2luS2V5ID8/ICdwYXJrX2lkJztcbiAgICAgIGlmICghdGFyZ2V0SWQpIGNvbnRpbnVlO1xuXG4gICAgICBpZiAoaGFzR3JvdXBlZCkge1xuICAgICAgICBlcnJvciA9IHtcbiAgICAgICAgICBibG9ja0luZGV4OiBpLFxuICAgICAgICAgIGJsb2NrSWQ6IGJsb2NrLmlkLFxuICAgICAgICAgIHRpdGxlOiAnSm9pbiBBZnRlciBHcm91cGluZycsXG4gICAgICAgICAgbWVzc2FnZTogYENhbm5vdCBydW4gXCIke2Jsb2NrLmxhYmVsfVwiIGFmdGVyIEdST1VQIEJZIGJlY2F1c2UgaW5kaXZpZHVhbCBqb2luIGtleXMgd2VyZSBhbHJlYWR5IGFnZ3JlZ2F0ZWQuYCxcbiAgICAgICAgICBmaXhIaW50OiAnTW92ZSBKT0lOIGJsb2NrcyB0byB0aGUgc3RhcnQgb2YgdGhlIHBpcGVsaW5lIGJlZm9yZSBHUk9VUCBCWS4nLFxuICAgICAgICAgIGNhbkF1dG9SZW9yZGVyOiB0cnVlLFxuICAgICAgICAgIHN1Z2dlc3RlZE9yZGVyOiBidWlsZFN1Z2dlc3RlZE9yZGVyKGJsb2NrcyksXG4gICAgICAgIH07XG4gICAgICAgIHN0ZXBzLnB1c2goeyBibG9jaywgaW5wdXRDb3VudCwgb3V0cHV0Q291bnQ6IGlucHV0Q291bnQsIGNvbHVtbnM6IFsuLi5jdXJyZW50Q29sdW1uc10sIGVycm9yIH0pO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cblxuICAgICAgaWYgKGpvaW5lZFRhYmxlcy5pbmNsdWRlcyh0YXJnZXRJZCkpIHtcbiAgICAgICAgZXJyb3IgPSB7XG4gICAgICAgICAgYmxvY2tJbmRleDogaSxcbiAgICAgICAgICBibG9ja0lkOiBibG9jay5pZCxcbiAgICAgICAgICB0aXRsZTogJ0R1cGxpY2F0ZSBUYWJsZSBKb2luJyxcbiAgICAgICAgICBtZXNzYWdlOiBgVGFibGUgXCIke1RBQkxFU1t0YXJnZXRJZF0udGl0bGV9XCIgaXMgYWxyZWFkeSBqb2luZWQgaW4gdGhpcyBwaXBlbGluZS5gLFxuICAgICAgICAgIGZpeEhpbnQ6ICdSZW1vdmUgdGhlIGR1cGxpY2F0ZSBKT0lOIGJsb2NrLicsXG4gICAgICAgIH07XG4gICAgICAgIHN0ZXBzLnB1c2goeyBibG9jaywgaW5wdXRDb3VudCwgb3V0cHV0Q291bnQ6IGlucHV0Q291bnQsIGNvbHVtbnM6IFsuLi5jdXJyZW50Q29sdW1uc10sIGVycm9yIH0pO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cblxuICAgICAgaWYgKCFjdXJyZW50Q29sdW1ucy5pbmNsdWRlcyhrZXkpKSB7XG4gICAgICAgIGVycm9yID0ge1xuICAgICAgICAgIGJsb2NrSW5kZXg6IGksXG4gICAgICAgICAgYmxvY2tJZDogYmxvY2suaWQsXG4gICAgICAgICAgdGl0bGU6ICdNaXNzaW5nIEpvaW4gS2V5JyxcbiAgICAgICAgICBtZXNzYWdlOiBgQ29sdW1uIFwiJHtrZXl9XCIgaXMgbWlzc2luZyBiZWNhdXNlIGFuIGVhcmxpZXIgU0VMRUNUIGJsb2NrIHJlbW92ZWQgaXQuYCxcbiAgICAgICAgICBmaXhIaW50OiAnUGxhY2UgU0VMRUNUIGF0IHRoZSBlbmQgb2YgdGhlIHBpcGVsaW5lIHNvIGpvaW4ga2V5cyByZW1haW4gYXZhaWxhYmxlLicsXG4gICAgICAgICAgY2FuQXV0b1Jlb3JkZXI6IHRydWUsXG4gICAgICAgICAgc3VnZ2VzdGVkT3JkZXI6IGJ1aWxkU3VnZ2VzdGVkT3JkZXIoYmxvY2tzKSxcbiAgICAgICAgfTtcbiAgICAgICAgc3RlcHMucHVzaCh7IGJsb2NrLCBpbnB1dENvdW50LCBvdXRwdXRDb3VudDogaW5wdXRDb3VudCwgY29sdW1uczogWy4uLmN1cnJlbnRDb2x1bW5zXSwgZXJyb3IgfSk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuXG4gICAgICBjb25zdCByaWdodFRhYmxlID0gVEFCTEVTW3RhcmdldElkXTtcbiAgICAgIGNvbnN0IG1lcmdlZFJvd3M6IERhdGFSb3dbXSA9IFtdO1xuICAgICAgZm9yIChjb25zdCBsZWZ0Um93IG9mIGN1cnJlbnRSb3dzKSB7XG4gICAgICAgIGZvciAoY29uc3QgcmlnaHRSb3cgb2YgcmlnaHRUYWJsZS5yb3dzKSB7XG4gICAgICAgICAgaWYgKGxlZnRSb3dba2V5XSA9PT0gcmlnaHRSb3dba2V5XSkge1xuICAgICAgICAgICAgbWVyZ2VkUm93cy5wdXNoKHsgLi4ubGVmdFJvdywgLi4ucmlnaHRSb3cgfSk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgICBjdXJyZW50Um93cyA9IG1lcmdlZFJvd3M7XG4gICAgICBmb3IgKGNvbnN0IGNvbCBvZiByaWdodFRhYmxlLmNvbHVtbnMpIHtcbiAgICAgICAgaWYgKCFjdXJyZW50Q29sdW1ucy5pbmNsdWRlcyhjb2wpKSB7XG4gICAgICAgICAgY3VycmVudENvbHVtbnMucHVzaChjb2wpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBqb2luZWRUYWJsZXMucHVzaCh0YXJnZXRJZCk7XG4gICAgICBzdGVwcy5wdXNoKHsgYmxvY2ssIGlucHV0Q291bnQsIG91dHB1dENvdW50OiBjdXJyZW50Um93cy5sZW5ndGgsIGNvbHVtbnM6IFsuLi5jdXJyZW50Q29sdW1uc10gfSk7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG5cbiAgICBpZiAoYmxvY2suY2F0ZWdvcnkgPT09ICdXSEVSRScpIHtcbiAgICAgIGNvbnN0IGNvbCA9IGJsb2NrLmNvbHVtbiA/PyAnJztcbiAgICAgIGlmIChibG9jay5yZXF1aXJlZFRhYmxlICYmICFqb2luZWRUYWJsZXMuaW5jbHVkZXMoYmxvY2sucmVxdWlyZWRUYWJsZSkpIHtcbiAgICAgICAgY29uc3QgbmVlZGVkID0gVEFCTEVTW2Jsb2NrLnJlcXVpcmVkVGFibGVdO1xuICAgICAgICBlcnJvciA9IHtcbiAgICAgICAgICBibG9ja0luZGV4OiBpLFxuICAgICAgICAgIGJsb2NrSWQ6IGJsb2NrLmlkLFxuICAgICAgICAgIHRpdGxlOiBgVW5qb2luZWQgQ29sdW1uOiAke2NvbH1gLFxuICAgICAgICAgIG1lc3NhZ2U6IGBDb2x1bW4gXCIke2NvbH1cIiBiZWxvbmdzIHRvIFwiJHtuZWVkZWQudGl0bGV9XCIsIHdoaWNoIGhhc24ndCBiZWVuIGpvaW5lZCB5ZXQhYCxcbiAgICAgICAgICBmaXhIaW50OiBgU25hcCBcIkpPSU4gJHtuZWVkZWQuc2hvcnROYW1lfSBPTiBwYXJrX2lkXCIgYmVmb3JlIFwiJHtibG9jay5sYWJlbH1cIi5gLFxuICAgICAgICAgIGNhbkF1dG9SZW9yZGVyOiBibG9ja3Muc29tZSgoYikgPT4gYi5jYXRlZ29yeSA9PT0gJ0pPSU4nICYmIGIuam9pblRhYmxlID09PSBibG9jay5yZXF1aXJlZFRhYmxlKSxcbiAgICAgICAgICBzdWdnZXN0ZWRPcmRlcjogYnVpbGRTdWdnZXN0ZWRPcmRlcihibG9ja3MpLFxuICAgICAgICB9O1xuICAgICAgICBzdGVwcy5wdXNoKHsgYmxvY2ssIGlucHV0Q291bnQsIG91dHB1dENvdW50OiBpbnB1dENvdW50LCBjb2x1bW5zOiBbLi4uY3VycmVudENvbHVtbnNdLCBlcnJvciB9KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG5cbiAgICAgIGlmICghY3VycmVudENvbHVtbnMuaW5jbHVkZXMoY29sKSkge1xuICAgICAgICBlcnJvciA9IHtcbiAgICAgICAgICBibG9ja0luZGV4OiBpLFxuICAgICAgICAgIGJsb2NrSWQ6IGJsb2NrLmlkLFxuICAgICAgICAgIHRpdGxlOiBgQ29sdW1uIE5vdCBBdmFpbGFibGU6ICR7Y29sfWAsXG4gICAgICAgICAgbWVzc2FnZTogaGFzR3JvdXBlZFxuICAgICAgICAgICAgPyBgQ29sdW1uIFwiJHtjb2x9XCIgd2FzIGNvbGxhcHNlZCBieSBHUk9VUCBCWS4gUm93IGZpbHRlcnMgbXVzdCBydW4gYmVmb3JlIGdyb3VwaW5nLmBcbiAgICAgICAgICAgIDogaGFzUHJvamVjdGVkXG4gICAgICAgICAgICAgID8gYENvbHVtbiBcIiR7Y29sfVwiIHdhcyBkcm9wcGVkIGJ5IGFuIGVhcmxpZXIgU0VMRUNUIGJsb2NrLmBcbiAgICAgICAgICAgICAgOiBgQ29sdW1uIFwiJHtjb2x9XCIgZG9lcyBub3QgZXhpc3QgaW4gdGhlIGFjdGl2ZSB0YWJsZSBzdHJlYW0uYCxcbiAgICAgICAgICBmaXhIaW50OiAnTW92ZSBXSEVSRSBmaWx0ZXJzIGJlZm9yZSBHUk9VUCBCWSBhbmQgU0VMRUNULicsXG4gICAgICAgICAgY2FuQXV0b1Jlb3JkZXI6IHRydWUsXG4gICAgICAgICAgc3VnZ2VzdGVkT3JkZXI6IGJ1aWxkU3VnZ2VzdGVkT3JkZXIoYmxvY2tzKSxcbiAgICAgICAgfTtcbiAgICAgICAgc3RlcHMucHVzaCh7IGJsb2NrLCBpbnB1dENvdW50LCBvdXRwdXRDb3VudDogaW5wdXRDb3VudCwgY29sdW1uczogWy4uLmN1cnJlbnRDb2x1bW5zXSwgZXJyb3IgfSk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuXG4gICAgICBpZiAoKGJsb2NrLmNvbWJpbmF0b3IgPT09ICdBTkQnIHx8IGJsb2NrLmNvbWJpbmF0b3IgPT09ICdPUicpICYmIGFjdGl2ZVdoZXJlQ2hhaW4ubGVuZ3RoID09PSAwKSB7XG4gICAgICAgIGVycm9yID0ge1xuICAgICAgICAgIGJsb2NrSW5kZXg6IGksXG4gICAgICAgICAgYmxvY2tJZDogYmxvY2suaWQsXG4gICAgICAgICAgdGl0bGU6IGAke2Jsb2NrLmNvbWJpbmF0b3J9IFdpdGhvdXQgQmFzZSBGaWx0ZXJgLFxuICAgICAgICAgIG1lc3NhZ2U6IGBcIiR7YmxvY2subGFiZWx9XCIgY29tYmluZXMgd2l0aCBhIHByZWNlZGluZyBXSEVSRSBmaWx0ZXIsIGJ1dCBubyBXSEVSRSBibG9jayBjYW1lIGJlZm9yZSBpdC5gLFxuICAgICAgICAgIGZpeEhpbnQ6ICdQbGFjZSBhIFdIRVJFIGJsb2NrIGZpcnN0LCB0aGVuIHNuYXAgQU5EIC8gT1IgcmlnaHQgYWZ0ZXIgaXQuJyxcbiAgICAgICAgICBjYW5BdXRvUmVvcmRlcjogYmxvY2tzLnNvbWUoKGIpID0+IGIuY2F0ZWdvcnkgPT09ICdXSEVSRScgJiYgYi5jb21iaW5hdG9yID09PSAnV0hFUkUnKSxcbiAgICAgICAgICBzdWdnZXN0ZWRPcmRlcjogYnVpbGRTdWdnZXN0ZWRPcmRlcihibG9ja3MpLFxuICAgICAgICB9O1xuICAgICAgICBzdGVwcy5wdXNoKHsgYmxvY2ssIGlucHV0Q291bnQsIG91dHB1dENvdW50OiBpbnB1dENvdW50LCBjb2x1bW5zOiBbLi4uY3VycmVudENvbHVtbnNdLCBlcnJvciB9KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG5cbiAgICAgIGlmIChwcmVXaGVyZVJvd3MgPT09IG51bGwpIHtcbiAgICAgICAgcHJlV2hlcmVSb3dzID0gY3VycmVudFJvd3M7XG4gICAgICB9XG4gICAgICBhY3RpdmVXaGVyZUNoYWluLnB1c2goYmxvY2spO1xuXG4gICAgICAvLyBFdmFsdWF0ZSBsZWZ0LXRvLXJpZ2h0IGJvb2xlYW4gY2hhaW4gb24gcHJlV2hlcmVSb3dzXG4gICAgICBjdXJyZW50Um93cyA9IHByZVdoZXJlUm93cy5maWx0ZXIoKHJvdykgPT4ge1xuICAgICAgICBsZXQgYWNjID0gdGVzdFByZWRpY2F0ZShyb3csIGFjdGl2ZVdoZXJlQ2hhaW5bMF0pO1xuICAgICAgICBmb3IgKGxldCB3ID0gMTsgdyA8IGFjdGl2ZVdoZXJlQ2hhaW4ubGVuZ3RoOyB3KyspIHtcbiAgICAgICAgICBjb25zdCB3YiA9IGFjdGl2ZVdoZXJlQ2hhaW5bd107XG4gICAgICAgICAgY29uc3QgcmVzID0gdGVzdFByZWRpY2F0ZShyb3csIHdiKTtcbiAgICAgICAgICBpZiAod2IuY29tYmluYXRvciA9PT0gJ09SJykge1xuICAgICAgICAgICAgYWNjID0gYWNjIHx8IHJlcztcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgYWNjID0gYWNjICYmIHJlcztcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIGFjYztcbiAgICAgIH0pO1xuXG4gICAgICBpZiAoY3VycmVudFJvd3MubGVuZ3RoID09PSAwICYmIGFjdGl2ZVdoZXJlQ2hhaW4ubGVuZ3RoID49IDIpIHtcbiAgICAgICAgZXJyb3IgPSB7XG4gICAgICAgICAgYmxvY2tJbmRleDogaSxcbiAgICAgICAgICBibG9ja0lkOiBibG9jay5pZCxcbiAgICAgICAgICB0aXRsZTogJ1plcm8gUm93cyBNYXRjaGVkIChDb250cmFkaWN0b3J5IEZpbHRlciknLFxuICAgICAgICAgIG1lc3NhZ2U6IGBcIiR7YmxvY2subGFiZWx9XCIgbmFycm93ZWQgdGhlIGRhdGFzZXQgdG8gMCByb3dzLiBDaGVjayBpZiB5b3UgbmVlZCBPUiBpbnN0ZWFkIG9mIEFORCwgb3IgYSBkaWZmZXJlbnQgdmFsdWUhYCxcbiAgICAgICAgICBmaXhIaW50OiAnVW5kbyB0aGlzIGZpbHRlciBibG9jayBhbmQgdHJ5IGEgY29tcGF0aWJsZSBwcmVkaWNhdGUuJyxcbiAgICAgICAgfTtcbiAgICAgICAgc3RlcHMucHVzaCh7IGJsb2NrLCBpbnB1dENvdW50LCBvdXRwdXRDb3VudDogMCwgY29sdW1uczogWy4uLmN1cnJlbnRDb2x1bW5zXSwgZXJyb3IgfSk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuXG4gICAgICBzdGVwcy5wdXNoKHsgYmxvY2ssIGlucHV0Q291bnQsIG91dHB1dENvdW50OiBjdXJyZW50Um93cy5sZW5ndGgsIGNvbHVtbnM6IFsuLi5jdXJyZW50Q29sdW1uc10gfSk7XG4gICAgICBjb250aW51ZTtcbiAgICB9XG5cbiAgICBpZiAoYmxvY2suY2F0ZWdvcnkgPT09ICdHUk9VUCcpIHtcbiAgICAgIGNvbnN0IGdyb3VwQ29sID0gYmxvY2suZ3JvdXBCeUNvbHVtbiA/PyAnJztcbiAgICAgIGNvbnN0IGFnZ0NvbCA9IGJsb2NrLmFnZ0NvbHVtbiA/PyAnY291bnQnO1xuICAgICAgY29uc3QgYWdnQWxpYXMgPSBibG9jay5hZ2dBbGlhcyA/PyAndG90YWxfY291bnQnO1xuXG4gICAgICBpZiAoaGFzR3JvdXBlZCkge1xuICAgICAgICBlcnJvciA9IHtcbiAgICAgICAgICBibG9ja0luZGV4OiBpLFxuICAgICAgICAgIGJsb2NrSWQ6IGJsb2NrLmlkLFxuICAgICAgICAgIHRpdGxlOiAnRHVwbGljYXRlIEdST1VQIEJZJyxcbiAgICAgICAgICBtZXNzYWdlOiAnVGhpcyBwaXBlbGluZSBhbHJlYWR5IGdyb3VwZWQgdGhlIGRhdGEgc3RyZWFtIG9uY2UuJyxcbiAgICAgICAgICBmaXhIaW50OiAnS2VlcCBvbmx5IG9uZSBHUk9VUCBCWSBibG9jayBwZXIgcXVlcnkuJyxcbiAgICAgICAgfTtcbiAgICAgICAgc3RlcHMucHVzaCh7IGJsb2NrLCBpbnB1dENvdW50LCBvdXRwdXRDb3VudDogaW5wdXRDb3VudCwgY29sdW1uczogWy4uLmN1cnJlbnRDb2x1bW5zXSwgZXJyb3IgfSk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuXG4gICAgICBpZiAoYmxvY2sucmVxdWlyZWRUYWJsZSAmJiAham9pbmVkVGFibGVzLmluY2x1ZGVzKGJsb2NrLnJlcXVpcmVkVGFibGUpKSB7XG4gICAgICAgIGNvbnN0IG5lZWRlZCA9IFRBQkxFU1tibG9jay5yZXF1aXJlZFRhYmxlXTtcbiAgICAgICAgZXJyb3IgPSB7XG4gICAgICAgICAgYmxvY2tJbmRleDogaSxcbiAgICAgICAgICBibG9ja0lkOiBibG9jay5pZCxcbiAgICAgICAgICB0aXRsZTogYFVuam9pbmVkIEdyb3VwIENvbHVtbjogJHtncm91cENvbH1gLFxuICAgICAgICAgIG1lc3NhZ2U6IGBDYW5ub3QgZ3JvdXAgYnkgXCIke2dyb3VwQ29sfVwiIGJlZm9yZSBqb2luaW5nIFwiJHtuZWVkZWQudGl0bGV9XCIuYCxcbiAgICAgICAgICBmaXhIaW50OiBgU25hcCBcIkpPSU4gJHtuZWVkZWQuc2hvcnROYW1lfSBPTiBwYXJrX2lkXCIgZmlyc3QuYCxcbiAgICAgICAgICBjYW5BdXRvUmVvcmRlcjogYmxvY2tzLnNvbWUoKGIpID0+IGIuY2F0ZWdvcnkgPT09ICdKT0lOJyAmJiBiLmpvaW5UYWJsZSA9PT0gYmxvY2sucmVxdWlyZWRUYWJsZSksXG4gICAgICAgICAgc3VnZ2VzdGVkT3JkZXI6IGJ1aWxkU3VnZ2VzdGVkT3JkZXIoYmxvY2tzKSxcbiAgICAgICAgfTtcbiAgICAgICAgc3RlcHMucHVzaCh7IGJsb2NrLCBpbnB1dENvdW50LCBvdXRwdXRDb3VudDogaW5wdXRDb3VudCwgY29sdW1uczogWy4uLmN1cnJlbnRDb2x1bW5zXSwgZXJyb3IgfSk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuXG4gICAgICBpZiAoIWN1cnJlbnRDb2x1bW5zLmluY2x1ZGVzKGdyb3VwQ29sKSB8fCAoYmxvY2suYWdnRnVuYyA9PT0gJ1NVTScgJiYgIWN1cnJlbnRDb2x1bW5zLmluY2x1ZGVzKGFnZ0NvbCkpKSB7XG4gICAgICAgIGNvbnN0IG1pc3NpbmcgPSAhY3VycmVudENvbHVtbnMuaW5jbHVkZXMoZ3JvdXBDb2wpID8gZ3JvdXBDb2wgOiBhZ2dDb2w7XG4gICAgICAgIGVycm9yID0ge1xuICAgICAgICAgIGJsb2NrSW5kZXg6IGksXG4gICAgICAgICAgYmxvY2tJZDogYmxvY2suaWQsXG4gICAgICAgICAgdGl0bGU6IGBNaXNzaW5nIENvbHVtbjogJHttaXNzaW5nfWAsXG4gICAgICAgICAgbWVzc2FnZTogYEdST1VQIEJZIHJlcXVpcmVzIFwiJHttaXNzaW5nfVwiLCB3aGljaCBpc24ndCBwcmVzZW50IGluIHRoZSBzdHJlYW0geWV0LmAsXG4gICAgICAgICAgZml4SGludDogJ0Vuc3VyZSB0aGUgcmVxdWlyZWQgdGFibGUgaXMgam9pbmVkIGJlZm9yZSBHUk9VUCBCWS4nLFxuICAgICAgICAgIGNhbkF1dG9SZW9yZGVyOiB0cnVlLFxuICAgICAgICAgIHN1Z2dlc3RlZE9yZGVyOiBidWlsZFN1Z2dlc3RlZE9yZGVyKGJsb2NrcyksXG4gICAgICAgIH07XG4gICAgICAgIHN0ZXBzLnB1c2goeyBibG9jaywgaW5wdXRDb3VudCwgb3V0cHV0Q291bnQ6IGlucHV0Q291bnQsIGNvbHVtbnM6IFsuLi5jdXJyZW50Q29sdW1uc10sIGVycm9yIH0pO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cblxuICAgICAgY29uc3QgYnVja2V0cyA9IG5ldyBNYXA8c3RyaW5nLCB7IGtleVZhbDogQ2VsbFZhbHVlOyBhY2M6IG51bWJlcjsgcm93czogbnVtYmVyIH0+KCk7XG4gICAgICBmb3IgKGNvbnN0IHJvdyBvZiBjdXJyZW50Um93cykge1xuICAgICAgICBjb25zdCBrZXlWYWwgPSByb3dbZ3JvdXBDb2xdO1xuICAgICAgICBjb25zdCBtYXBLZXkgPSBTdHJpbmcoa2V5VmFsKTtcbiAgICAgICAgY29uc3QgZXhpc3RpbmcgPSBidWNrZXRzLmdldChtYXBLZXkpO1xuICAgICAgICBjb25zdCBhZGRWYWwgPSBibG9jay5hZ2dGdW5jID09PSAnQ09VTlQnID8gMSA6IE51bWJlcihyb3dbYWdnQ29sXSA/PyAwKTtcbiAgICAgICAgaWYgKGV4aXN0aW5nKSB7XG4gICAgICAgICAgZXhpc3RpbmcuYWNjICs9IGFkZFZhbDtcbiAgICAgICAgICBleGlzdGluZy5yb3dzICs9IDE7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgYnVja2V0cy5zZXQobWFwS2V5LCB7IGtleVZhbCwgYWNjOiBhZGRWYWwsIHJvd3M6IDEgfSk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY3VycmVudFJvd3MgPSBBcnJheS5mcm9tKGJ1Y2tldHMudmFsdWVzKCkpLm1hcCgoZW50cnkpID0+ICh7XG4gICAgICAgIFtncm91cENvbF06IGVudHJ5LmtleVZhbCxcbiAgICAgICAgW2FnZ0FsaWFzXTogZW50cnkuYWNjLFxuICAgICAgfSkpO1xuICAgICAgY3VycmVudENvbHVtbnMgPSBbZ3JvdXBDb2wsIGFnZ0FsaWFzXTtcbiAgICAgIGhhc0dyb3VwZWQgPSB0cnVlO1xuICAgICAgc3RlcHMucHVzaCh7IGJsb2NrLCBpbnB1dENvdW50LCBvdXRwdXRDb3VudDogY3VycmVudFJvd3MubGVuZ3RoLCBjb2x1bW5zOiBbLi4uY3VycmVudENvbHVtbnNdIH0pO1xuICAgICAgY29udGludWU7XG4gICAgfVxuXG4gICAgaWYgKGJsb2NrLmNhdGVnb3J5ID09PSAnT1JERVInKSB7XG4gICAgICBjb25zdCBzb3J0Q29sID0gYmxvY2sub3JkZXJCeUNvbHVtbiA/PyAnJztcbiAgICAgIGlmICghY3VycmVudENvbHVtbnMuaW5jbHVkZXMoc29ydENvbCkpIHtcbiAgICAgICAgZXJyb3IgPSB7XG4gICAgICAgICAgYmxvY2tJbmRleDogaSxcbiAgICAgICAgICBibG9ja0lkOiBibG9jay5pZCxcbiAgICAgICAgICB0aXRsZTogYENhbm5vdCBTb3J0IGJ5IFwiJHtzb3J0Q29sfVwiIFlldGAsXG4gICAgICAgICAgbWVzc2FnZTogYFwiJHtzb3J0Q29sfVwiIGRvZXNuJ3QgZXhpc3QgeWV0IGF0IHRoaXMgc3RhZ2Ugb2YgdGhlIHBpcGVsaW5lLmAsXG4gICAgICAgICAgZml4SGludDogc29ydENvbC5zdGFydHNXaXRoKCd0b3RhbF8nKVxuICAgICAgICAgICAgPyAnU25hcCBHUk9VUCBCWSBiZWZvcmUgT1JERVIgQlkgc28gdGhlIGFnZ3JlZ2F0ZWQgdG90YWwgY29sdW1uIGlzIGNyZWF0ZWQgZmlyc3QuJ1xuICAgICAgICAgICAgOiAnTWFrZSBzdXJlIHRoZSBjb2x1bW4gaXMgam9pbmVkIGFuZCBub3QgcmVtb3ZlZCBiZWZvcmUgc29ydGluZy4nLFxuICAgICAgICAgIGNhbkF1dG9SZW9yZGVyOiB0cnVlLFxuICAgICAgICAgIHN1Z2dlc3RlZE9yZGVyOiBidWlsZFN1Z2dlc3RlZE9yZGVyKGJsb2NrcyksXG4gICAgICAgIH07XG4gICAgICAgIHN0ZXBzLnB1c2goeyBibG9jaywgaW5wdXRDb3VudCwgb3V0cHV0Q291bnQ6IGlucHV0Q291bnQsIGNvbHVtbnM6IFsuLi5jdXJyZW50Q29sdW1uc10sIGVycm9yIH0pO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cblxuICAgICAgY29uc3QgZGlyID0gYmxvY2sub3JkZXJEaXIgPT09ICdBU0MnID8gMSA6IC0xO1xuICAgICAgY3VycmVudFJvd3MgPSBbLi4uY3VycmVudFJvd3NdLnNvcnQoKGEsIGIpID0+IHtcbiAgICAgICAgY29uc3QgYXYgPSBhW3NvcnRDb2xdO1xuICAgICAgICBjb25zdCBidiA9IGJbc29ydENvbF07XG4gICAgICAgIGlmICh0eXBlb2YgYXYgPT09ICdudW1iZXInICYmIHR5cGVvZiBidiA9PT0gJ251bWJlcicpIHtcbiAgICAgICAgICByZXR1cm4gKGF2IC0gYnYpICogZGlyO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybiBTdHJpbmcoYXYpLmxvY2FsZUNvbXBhcmUoU3RyaW5nKGJ2KSkgKiBkaXI7XG4gICAgICB9KTtcbiAgICAgIHN0ZXBzLnB1c2goeyBibG9jaywgaW5wdXRDb3VudCwgb3V0cHV0Q291bnQ6IGN1cnJlbnRSb3dzLmxlbmd0aCwgY29sdW1uczogWy4uLmN1cnJlbnRDb2x1bW5zXSB9KTtcbiAgICAgIGNvbnRpbnVlO1xuICAgIH1cblxuICAgIGlmIChibG9jay5jYXRlZ29yeSA9PT0gJ1NFTEVDVCcpIHtcbiAgICAgIGNvbnN0IGNvbHMgPSBibG9jay5zZWxlY3RDb2x1bW5zID8/IFtdO1xuICAgICAgY29uc3QgbWlzc2luZ0NvbCA9IGNvbHMuZmluZCgoYykgPT4gIWN1cnJlbnRDb2x1bW5zLmluY2x1ZGVzKGMpKTtcbiAgICAgIGlmIChtaXNzaW5nQ29sKSB7XG4gICAgICAgIGVycm9yID0ge1xuICAgICAgICAgIGJsb2NrSW5kZXg6IGksXG4gICAgICAgICAgYmxvY2tJZDogYmxvY2suaWQsXG4gICAgICAgICAgdGl0bGU6IGBNaXNzaW5nIFNlbGVjdCBDb2x1bW46ICR7bWlzc2luZ0NvbH1gLFxuICAgICAgICAgIG1lc3NhZ2U6IGBTRUxFQ1QgY2Fubm90IHByb2plY3QgXCIke21pc3NpbmdDb2x9XCIgYmVjYXVzZSBpdCBpcyBub3QgaW4gdGhlIGFjdGl2ZSBzdHJlYW0uYCxcbiAgICAgICAgICBmaXhIaW50OiAnUGxhY2UgU0VMRUNUIGF0IHRoZSBlbmQgb2YgdGhlIHBpcGVsaW5lIGFmdGVyIEpPSU4gLyBHUk9VUCBCWS4nLFxuICAgICAgICAgIGNhbkF1dG9SZW9yZGVyOiB0cnVlLFxuICAgICAgICAgIHN1Z2dlc3RlZE9yZGVyOiBidWlsZFN1Z2dlc3RlZE9yZGVyKGJsb2NrcyksXG4gICAgICAgIH07XG4gICAgICAgIHN0ZXBzLnB1c2goeyBibG9jaywgaW5wdXRDb3VudCwgb3V0cHV0Q291bnQ6IGlucHV0Q291bnQsIGNvbHVtbnM6IFsuLi5jdXJyZW50Q29sdW1uc10sIGVycm9yIH0pO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cblxuICAgICAgY3VycmVudFJvd3MgPSBjdXJyZW50Um93cy5tYXAoKHJvdykgPT4ge1xuICAgICAgICBjb25zdCBwcm9qZWN0ZWQ6IERhdGFSb3cgPSB7fTtcbiAgICAgICAgZm9yIChjb25zdCBjb2wgb2YgY29scykge1xuICAgICAgICAgIHByb2plY3RlZFtjb2xdID0gcm93W2NvbF07XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHByb2plY3RlZDtcbiAgICAgIH0pO1xuICAgICAgY3VycmVudENvbHVtbnMgPSBbLi4uY29sc107XG4gICAgICBoYXNQcm9qZWN0ZWQgPSB0cnVlO1xuICAgICAgc3RlcHMucHVzaCh7IGJsb2NrLCBpbnB1dENvdW50LCBvdXRwdXRDb3VudDogY3VycmVudFJvd3MubGVuZ3RoLCBjb2x1bW5zOiBbLi4uY3VycmVudENvbHVtbnNdIH0pO1xuICAgICAgY29udGludWU7XG4gICAgfVxuICB9XG5cbiAgY29uc3QgbWF0Y2hlc1RhcmdldCA9XG4gICAgZXJyb3IgPT09IG51bGwgJiZcbiAgICBibG9ja3MubGVuZ3RoID4gMCAmJlxuICAgIGNoYWxsZW5nZS52YWxpZGF0ZVJlc3VsdChjdXJyZW50Um93cywgY3VycmVudENvbHVtbnMsIGpvaW5lZFRhYmxlcyk7XG5cbiAgbGV0IHByb2dyZXNzSGludCA9ICdEcmFnIG9yIGNsaWNrIHF1ZXJ5IGJsb2NrcyBiZWxvdyB0byBidWlsZCB5b3VyIHBpcGVsaW5lLic7XG4gIGlmIChlcnJvcikge1xuICAgIHByb2dyZXNzSGludCA9IGBQaXBlbGluZSBwYXVzZWQ6ICR7ZXJyb3IudGl0bGV9YDtcbiAgfSBlbHNlIGlmIChtYXRjaGVzVGFyZ2V0KSB7XG4gICAgcHJvZ3Jlc3NIaW50ID0gJ1RhcmdldCBxdWVyeSB2ZXJpZmllZCEgT3BlbiB5b3VyIENvbnNlcnZhdGlvbiBSZXBvcnQgQ2FyZC4nO1xuICB9IGVsc2UgaWYgKGJsb2Nrcy5sZW5ndGggPiAwKSB7XG4gICAgY29uc3QgbWlzc2luZ0NhdHMgPSBjaGFsbGVuZ2UucmVxdWlyZWRDYXRlZ29yaWVzLmZpbHRlcihcbiAgICAgIChjYXQpID0+ICFibG9ja3Muc29tZSgoYikgPT4gYi5jYXRlZ29yeSA9PT0gY2F0KVxuICAgICk7XG4gICAgaWYgKG1pc3NpbmdDYXRzLmxlbmd0aCA+IDApIHtcbiAgICAgIHByb2dyZXNzSGludCA9IGBQaXBlbGluZSBhY3RpdmUgKCR7Y3VycmVudFJvd3MubGVuZ3RofSByb3dzKSBcdTIwMTQgc3RpbGwgbmVlZDogJHttaXNzaW5nQ2F0cy5qb2luKCcsICcpfWA7XG4gICAgfSBlbHNlIHtcbiAgICAgIHByb2dyZXNzSGludCA9IGBQaXBlbGluZSBhY3RpdmUgKCR7Y3VycmVudFJvd3MubGVuZ3RofSByb3dzKSBcdTIwMTQgY2hlY2sgZmlsdGVyIHZhbHVlcyBvciBzb3J0IG9yZGVyIGFnYWluc3QgdGhlIGdvYWwuYDtcbiAgICB9XG4gIH1cblxuICByZXR1cm4ge1xuICAgIHJvd3M6IGN1cnJlbnRSb3dzLFxuICAgIGNvbHVtbnM6IGN1cnJlbnRDb2x1bW5zLFxuICAgIGpvaW5lZFRhYmxlcyxcbiAgICBzdGVwcyxcbiAgICBlcnJvcixcbiAgICB0b3RhbFNvdXJjZVJvd3M6IGJhc2VUYWJsZS5yb3dzLmxlbmd0aCxcbiAgICBtYXRjaGVzVGFyZ2V0LFxuICAgIHByb2dyZXNzSGludCxcbiAgfTtcbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCB0eXBlIFNmeEtleSA9ICdzbmFwJyB8ICdqb2luJyB8ICdmaWx0ZXInIHwgJ2Vycm9yJyB8ICd1bmRvJyB8ICdzdGFtcCcgfCAnY2xpY2snO1xuXG5leHBvcnQgY2xhc3MgU291bmRDb250cm9sbGVyIHtcbiAgcHJpdmF0ZSBhdWRpbzogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLmF1ZGlvID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjI4LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjcyLFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdlY29xdWVyeV9tdXRlZF92MScsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDQ1LFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgcHJlbG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgYXdhaXQgdGhpcy5hdWRpby5sb2FkKHtcbiAgICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fcGlwZWxpbmUubXAzJyxcbiAgICAgIHNuYXA6ICdhc3NldHMvYXVkaW8vc2Z4X3NuYXAud2F2JyxcbiAgICAgIGpvaW46ICdhc3NldHMvYXVkaW8vc2Z4X2pvaW4ud2F2JyxcbiAgICAgIGZpbHRlcjogJ2Fzc2V0cy9hdWRpby9zZnhfZmlsdGVyLndhdicsXG4gICAgICBlcnJvcjogJ2Fzc2V0cy9hdWRpby9zZnhfZXJyb3Iud2F2JyxcbiAgICAgIHVuZG86ICdhc3NldHMvYXVkaW8vc2Z4X3VuZG8ud2F2JyxcbiAgICAgIHN0YW1wOiAnYXNzZXRzL2F1ZGlvL3NmeF9zdGFtcC53YXYnLFxuICAgICAgY2xpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X2NsaWNrLndhdicsXG4gICAgfSk7XG4gIH1cblxuICB1bmxvY2tBbmRTdGFydEJnbSgpOiB2b2lkIHtcbiAgICB0aGlzLmF1ZGlvLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5hdWRpby5wbGF5QmdtKCdiZ20nLCB7IGxvb3A6IHRydWUsIHZvbHVtZTogMC4yOCwgZmFkZU1zOiA2MDAgfSk7XG4gICAgfVxuICB9XG5cbiAgcGxheShrZXk6IFNmeEtleSk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgY29uc3QgcmF0ZUppdHRlciA9IGtleSA9PT0gJ3NuYXAnIHx8IGtleSA9PT0gJ2ZpbHRlcicgfHwga2V5ID09PSAnY2xpY2snID8gMC4wNCA6IDA7XG4gICAgdGhpcy5hdWRpby5wbGF5U2Z4KGtleSwgeyBqaXR0ZXI6IHJhdGVKaXR0ZXIgfSk7XG4gIH1cblxuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgY29uc3QgbmV4dE11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgaWYgKCFuZXh0TXV0ZWQgJiYgIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMjgsIGZhZGVNczogNDAwIH0pO1xuICAgIH1cbiAgICByZXR1cm4gbmV4dE11dGVkO1xuICB9XG5cbiAgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gIH1cblxuICBkaXNwb3NlKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8uZGlzcG9zZSgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgbG9hZFN0YXRlLCByZWdpc3RlckF1dG9TYXZlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IHJlbmRlckludGVyYWN0aXZlQ2hhcnQgfSBmcm9tICcuL2NoYXJ0cyc7XG5pbXBvcnQgeyBDSEFMTEVOR0VTLCBUQUJMRVMgfSBmcm9tICcuL2RhdGEnO1xuaW1wb3J0IHsgUGlwZWxpbmVDYW52YXNSZW5kZXJlciwgdHlwZSBDYW52YXNTY2VuZUxpbmtzLCB0eXBlIEpvaW5SaWJib25MaW5rIH0gZnJvbSAnLi9waXBlbGluZUNhbnZhcyc7XG5pbXBvcnQgeyBldmFsdWF0ZVBpcGVsaW5lIH0gZnJvbSAnLi9xdWVyeUVuZ2luZSc7XG5pbXBvcnQgeyBTb3VuZENvbnRyb2xsZXIgfSBmcm9tICcuL3NvdW5kJztcbmltcG9ydCB0eXBlIHtcbiAgQ2VsbFZhbHVlLFxuICBDaGFsbGVuZ2UsXG4gIERhdGFSb3csXG4gIEdhbWVTdGF0ZVNuYXBzaG90LFxuICBQaXBlbGluZUV2YWx1YXRpb24sXG4gIFF1ZXJ5QmxvY2ssXG4gIFNhdmVkUHJvZ3Jlc3MsXG4gIFRhYmxlSWQsXG59IGZyb20gJy4vdHlwZXMnO1xuXG5jb25zdCBTQVZFX0tFWSA9ICdlY29xdWVyeV9wcm9ncmVzc192MSc7XG5jb25zdCBERUZBVUxUX1NBVkU6IFNhdmVkUHJvZ3Jlc3MgPSB7XG4gIHNjaGVtYVZlcnNpb246IDEsXG4gIGNvbXBsZXRlZENoYWxsZW5nZUlkczogW10sXG4gIGN1cnJlbnRDaGFsbGVuZ2VJbmRleDogMCxcbiAgc2NvcmU6IDAsXG59O1xuXG5jb25zdCBDQVRFR09SWV9DT0xPUlM6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gIEpPSU46ICcjMjJEM0VFJyxcbiAgV0hFUkU6ICcjRjU5RTBCJyxcbiAgR1JPVVA6ICcjQTc4QkZBJyxcbiAgT1JERVI6ICcjMzREMzk5JyxcbiAgU0VMRUNUOiAnIzM4QkRGOCcsXG59O1xuXG5jbGFzcyBFY29RdWVyeUFwcCB7XG4gIHByaXZhdGUgcmVuZGVyZXI6IFBpcGVsaW5lQ2FudmFzUmVuZGVyZXI7XG4gIHByaXZhdGUgc291bmQ6IFNvdW5kQ29udHJvbGxlcjtcblxuICBwcml2YXRlIHNjcmVlbjogJ3RpdGxlJyB8ICdwbGF5aW5nJyB8ICdyZXBvcnQnIHwgJ2dhbWVvdmVyJyA9ICd0aXRsZSc7XG4gIHByaXZhdGUgY2hhbGxlbmdlSW5kZXggPSAwO1xuICBwcml2YXRlIGNvbXBsZXRlZElkcyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSBwaXBlbGluZUJsb2NrSWRzOiBzdHJpbmdbXSA9IFtdO1xuICBwcml2YXRlIGhpc3RvcnlTdGFjazogc3RyaW5nW11bXSA9IFtdO1xuICBwcml2YXRlIGV2YWx1YXRpb246IFBpcGVsaW5lRXZhbHVhdGlvbjtcbiAgcHJpdmF0ZSBwYXVzZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSByYWZJZCA9IDA7XG4gIHByaXZhdGUgbGFzdFRpbWVzdGFtcCA9IDA7XG4gIHByaXZhdGUgd2FzU29sdmVkID0gZmFsc2U7XG4gIHByaXZhdGUgdW5zdWJzY3JpYmVBdXRvU2F2ZTogKCgpID0+IHZvaWQpIHwgbnVsbCA9IG51bGw7XG5cbiAgLy8gRHJhZyBzdGF0ZVxuICBwcml2YXRlIGRyYWdnaW5nQmxvY2s6IFF1ZXJ5QmxvY2sgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBkcmFnR2hvc3Q6IEhUTUxEaXZFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZHJhZ1N0YXJ0WCA9IDA7XG4gIHByaXZhdGUgZHJhZ1N0YXJ0WSA9IDA7XG4gIHByaXZhdGUgZHJhZ01vdmVkID0gZmFsc2U7XG5cbiAgLy8gRE9NIHJlZmVyZW5jZXNcbiAgcHJpdmF0ZSB0aXRsZU92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGFwcFJvb3Q6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHN0YXJ0QnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSBjaGFsbGVuZ2VUYWJzRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHNjb3JlQmFkZ2VFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbXV0ZUJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgb2JqZWN0aXZlVGFnRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG9iamVjdGl2ZVF1ZXN0aW9uRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHZlcmlmeUJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgc291cmNlVGFibGVzQ29sOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBwaXBlbGluZURyb3B6b25lOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzYWZldHlOZXRCYW5uZXI6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGJsb2NrRG9jazogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZG9ja0hpbnRFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbWV0cmljUm93c0VsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBtZXRyaWNUYWJsZXNFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbWV0cmljU3RhdHVzRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG91dHB1dENhcmRFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgb3V0cHV0Q29sc0JhZGdlRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIG91dHB1dFRhYmxlV3JhcDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgc3RhdHVzRm9vdGVyRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHVuZG9CdG46IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGNsZWFyQnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZXBvcnRNb2RhbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVwb3J0S2lja2VyRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlcG9ydFRpdGxlRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlcG9ydE5vdGVFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVwb3J0U3RhbXBFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVwb3J0Q2hhcnRFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVwb3J0Q2xvc2VCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHJlcG9ydE5leHRCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwaXBlbGluZS1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudDtcbiAgICBjb25zdCBmeENhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmeC1jYW52YXMnKSBhcyBIVE1MQ2FudmFzRWxlbWVudCB8IG51bGw7XG4gICAgdGhpcy5yZW5kZXJlciA9IG5ldyBQaXBlbGluZUNhbnZhc1JlbmRlcmVyKGNhbnZhcywgZnhDYW52YXMpO1xuICAgIHRoaXMuc291bmQgPSBuZXcgU291bmRDb250cm9sbGVyKCk7XG5cbiAgICB0aGlzLnRpdGxlT3ZlcmxheSA9IHRoaXMubXVzdEVsKCd0aXRsZS1vdmVybGF5Jyk7XG4gICAgdGhpcy5hcHBSb290ID0gdGhpcy5tdXN0RWwoJ2FwcC1yb290Jyk7XG4gICAgdGhpcy5zdGFydEJ0biA9IHRoaXMubXVzdEVsKCdzdGFydC1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmNoYWxsZW5nZVRhYnNFbCA9IHRoaXMubXVzdEVsKCdjaGFsbGVuZ2UtdGFicycpO1xuICAgIHRoaXMuc2NvcmVCYWRnZUVsID0gdGhpcy5tdXN0RWwoJ3Njb3JlLWJhZGdlJyk7XG4gICAgdGhpcy5tdXRlQnRuID0gdGhpcy5tdXN0RWwoJ211dGUtYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5vYmplY3RpdmVUYWdFbCA9IHRoaXMubXVzdEVsKCdvYmplY3RpdmUtdGFnJyk7XG4gICAgdGhpcy5vYmplY3RpdmVRdWVzdGlvbkVsID0gdGhpcy5tdXN0RWwoJ29iamVjdGl2ZS1xdWVzdGlvbicpO1xuICAgIHRoaXMudmVyaWZ5QnRuID0gdGhpcy5tdXN0RWwoJ3ZlcmlmeS1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLnNvdXJjZVRhYmxlc0NvbCA9IHRoaXMubXVzdEVsKCdzb3VyY2UtdGFibGVzLWNvbCcpO1xuICAgIHRoaXMucGlwZWxpbmVEcm9wem9uZSA9IHRoaXMubXVzdEVsKCdwaXBlbGluZS1kcm9wem9uZScpO1xuICAgIHRoaXMuc2FmZXR5TmV0QmFubmVyID0gdGhpcy5tdXN0RWwoJ3NhZmV0eS1uZXQtYmFubmVyJyk7XG4gICAgdGhpcy5ibG9ja0RvY2sgPSB0aGlzLm11c3RFbCgnYmxvY2stZG9jaycpO1xuICAgIHRoaXMuZG9ja0hpbnRFbCA9IHRoaXMubXVzdEVsKCdkb2NrLWhpbnQnKTtcbiAgICB0aGlzLm1ldHJpY1Jvd3NFbCA9IHRoaXMubXVzdEVsKCdtZXRyaWMtcm93cycpO1xuICAgIHRoaXMubWV0cmljVGFibGVzRWwgPSB0aGlzLm11c3RFbCgnbWV0cmljLXRhYmxlcycpO1xuICAgIHRoaXMubWV0cmljU3RhdHVzRWwgPSB0aGlzLm11c3RFbCgnbWV0cmljLXN0YXR1cycpO1xuICAgIHRoaXMub3V0cHV0Q2FyZEVsID0gdGhpcy5tdXN0RWwoJ291dHB1dC1jYXJkJyk7XG4gICAgdGhpcy5vdXRwdXRDb2xzQmFkZ2VFbCA9IHRoaXMubXVzdEVsKCdvdXRwdXQtY29scy1iYWRnZScpO1xuICAgIHRoaXMub3V0cHV0VGFibGVXcmFwID0gdGhpcy5tdXN0RWwoJ291dHB1dC10YWJsZS13cmFwJyk7XG4gICAgdGhpcy5zdGF0dXNGb290ZXJFbCA9IHRoaXMubXVzdEVsKCdzdGF0dXMtZm9vdGVyJyk7XG4gICAgdGhpcy51bmRvQnRuID0gdGhpcy5tdXN0RWwoJ3VuZG8tYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5jbGVhckJ0biA9IHRoaXMubXVzdEVsKCdjbGVhci1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLnJlcG9ydE1vZGFsID0gdGhpcy5tdXN0RWwoJ3JlcG9ydC1tb2RhbCcpO1xuICAgIHRoaXMucmVwb3J0S2lja2VyRWwgPSB0aGlzLm11c3RFbCgncmVwb3J0LWtpY2tlcicpO1xuICAgIHRoaXMucmVwb3J0VGl0bGVFbCA9IHRoaXMubXVzdEVsKCdyZXBvcnQtdGl0bGUnKTtcbiAgICB0aGlzLnJlcG9ydE5vdGVFbCA9IHRoaXMubXVzdEVsKCdyZXBvcnQtbm90ZScpO1xuICAgIHRoaXMucmVwb3J0U3RhbXBFbCA9IHRoaXMubXVzdEVsKCdyZXBvcnQtc3RhbXAnKTtcbiAgICB0aGlzLnJlcG9ydENoYXJ0RWwgPSB0aGlzLm11c3RFbCgncmVwb3J0LWNoYXJ0Jyk7XG4gICAgdGhpcy5yZXBvcnRDbG9zZUJ0biA9IHRoaXMubXVzdEVsKCdyZXBvcnQtY2xvc2UtYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5yZXBvcnROZXh0QnRuID0gdGhpcy5tdXN0RWwoJ3JlcG9ydC1uZXh0LWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gICAgdGhpcy5ldmFsdWF0aW9uID0gZXZhbHVhdGVQaXBlbGluZSh0aGlzLmdldEN1cnJlbnRDaGFsbGVuZ2UoKSwgW10pO1xuICAgIHRoaXMuYmluZEV2ZW50cygpO1xuICAgIHRoaXMucmVnaXN0ZXJXaW5kb3dIYW5kbGUoKTtcbiAgICB0aGlzLnVwZGF0ZURvY2tIaW50KCk7XG4gICAgdGhpcy5zdGFydFJlbmRlckxvb3AoKTtcbiAgICB2b2lkIHRoaXMuaW5pdEFzeW5jKCk7XG4gIH1cblxuICBwcml2YXRlIG11c3RFbChpZDogc3RyaW5nKTogSFRNTEVsZW1lbnQge1xuICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoaWQpO1xuICAgIGlmICghZWwpIHRocm93IG5ldyBFcnJvcihgTWlzc2luZyByZXF1aXJlZCBlbGVtZW50ICMke2lkfWApO1xuICAgIHJldHVybiBlbDtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgaW5pdEFzeW5jKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGF3YWl0IHRoaXMuc291bmQucHJlbG9hZCgpO1xuICAgIHRoaXMudXBkYXRlTXV0ZUJ1dHRvbigpO1xuXG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHNhdmVkID0gYXdhaXQgbG9hZFN0YXRlPFNhdmVkUHJvZ3Jlc3M+KFNBVkVfS0VZLCBERUZBVUxUX1NBVkUpO1xuICAgICAgaWYgKHNhdmVkICYmIHR5cGVvZiBzYXZlZCA9PT0gJ29iamVjdCcpIHtcbiAgICAgICAgaWYgKEFycmF5LmlzQXJyYXkoc2F2ZWQuY29tcGxldGVkQ2hhbGxlbmdlSWRzKSkge1xuICAgICAgICAgIGZvciAoY29uc3QgaWQgb2Ygc2F2ZWQuY29tcGxldGVkQ2hhbGxlbmdlSWRzKSB7XG4gICAgICAgICAgICBpZiAoQ0hBTExFTkdFUy5zb21lKChjKSA9PiBjLmlkID09PSBpZCkpIHtcbiAgICAgICAgICAgICAgdGhpcy5jb21wbGV0ZWRJZHMuYWRkKGlkKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgaWYgKE51bWJlci5pc0Zpbml0ZShzYXZlZC5jdXJyZW50Q2hhbGxlbmdlSW5kZXgpKSB7XG4gICAgICAgICAgdGhpcy5jaGFsbGVuZ2VJbmRleCA9IE1hdGgubWF4KDAsIE1hdGgubWluKENIQUxMRU5HRVMubGVuZ3RoIC0gMSwgc2F2ZWQuY3VycmVudENoYWxsZW5nZUluZGV4KSk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKE51bWJlci5pc0Zpbml0ZShzYXZlZC5zY29yZSkgJiYgc2F2ZWQuc2NvcmUgPj0gMCkge1xuICAgICAgICAgIHRoaXMuc2NvcmUgPSBzYXZlZC5zY29yZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gSWdub3JlIHN0b3JhZ2UgbG9hZCBmYWlsdXJlIGFuZCB1c2UgZGVmYXVsdHNcbiAgICB9XG5cbiAgICB0aGlzLnVuc3Vic2NyaWJlQXV0b1NhdmUgPSByZWdpc3RlckF1dG9TYXZlKFxuICAgICAgKCkgPT4gKHtcbiAgICAgICAgW1NBVkVfS0VZXTogdGhpcy5idWlsZFNhdmVTbmFwc2hvdCgpLFxuICAgICAgfSksXG4gICAgICB7IGludGVydmFsTXM6IDEyMDAwIH1cbiAgICApO1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAndGl0bGUnKSB7XG4gICAgICB0aGlzLnJlY29tcHV0ZUFuZFJlbmRlcigpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRTYXZlU25hcHNob3QoKTogU2F2ZWRQcm9ncmVzcyB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjaGVtYVZlcnNpb246IDEsXG4gICAgICBjb21wbGV0ZWRDaGFsbGVuZ2VJZHM6IEFycmF5LmZyb20odGhpcy5jb21wbGV0ZWRJZHMpLFxuICAgICAgY3VycmVudENoYWxsZW5nZUluZGV4OiB0aGlzLmNoYWxsZW5nZUluZGV4LFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgcGVyc2lzdE5vdygpOiB2b2lkIHtcbiAgICB2b2lkIHNhdmVTdGF0ZShTQVZFX0tFWSwgdGhpcy5idWlsZFNhdmVTbmFwc2hvdCgpKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0Q3VycmVudENoYWxsZW5nZSgpOiBDaGFsbGVuZ2Uge1xuICAgIHJldHVybiBDSEFMTEVOR0VTW3RoaXMuY2hhbGxlbmdlSW5kZXhdID8/IENIQUxMRU5HRVNbMF07XG4gIH1cblxuICBwcml2YXRlIGdldFBpcGVsaW5lQmxvY2tzKCk6IFF1ZXJ5QmxvY2tbXSB7XG4gICAgY29uc3QgY2hhbGxlbmdlID0gdGhpcy5nZXRDdXJyZW50Q2hhbGxlbmdlKCk7XG4gICAgY29uc3QgbWFwID0gbmV3IE1hcChjaGFsbGVuZ2UuYmxvY2tzLm1hcCgoYikgPT4gW2IuaWQsIGJdKSk7XG4gICAgcmV0dXJuIHRoaXMucGlwZWxpbmVCbG9ja0lkc1xuICAgICAgLm1hcCgoaWQpID0+IG1hcC5nZXQoaWQpKVxuICAgICAgLmZpbHRlcigoYik6IGIgaXMgUXVlcnlCbG9jayA9PiBCb29sZWFuKGIpKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlRG9ja0hpbnQoKTogdm9pZCB7XG4gICAgY29uc3QgaXNUb3VjaCA9IHdpbmRvdy5tYXRjaE1lZGlhPy4oJyhwb2ludGVyOiBjb2Fyc2UpJykubWF0Y2hlcztcbiAgICB0aGlzLmRvY2tIaW50RWwudGV4dENvbnRlbnQgPSBpc1RvdWNoID8gJ1RhcCBvciBEcmFnIHRvIFNuYXAnIDogJ0RyYWcgb3IgQ2xpY2sgdG8gU25hcCc7XG4gIH1cblxuICBwcml2YXRlIGJpbmRFdmVudHMoKTogdm9pZCB7XG4gICAgdGhpcy5zdGFydEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc3RhcnRHYW1lKCkpO1xuICAgIHRoaXMudGl0bGVPdmVybGF5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHtcbiAgICAgIGlmIChlLnRhcmdldCA9PT0gdGhpcy50aXRsZU92ZXJsYXkpIHtcbiAgICAgICAgdGhpcy5zdGFydEdhbWUoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMubXV0ZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc291bmQudG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy51cGRhdGVNdXRlQnV0dG9uKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnVuZG9CdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnVuZG8oKSk7XG4gICAgdGhpcy5jbGVhckJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2xlYXJQaXBlbGluZSgpKTtcbiAgICB0aGlzLnZlcmlmeUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMub3BlblJlcG9ydENhcmQoKSk7XG4gICAgdGhpcy5yZXBvcnRDbG9zZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuY2xvc2VSZXBvcnRDYXJkKCkpO1xuICAgIHRoaXMucmVwb3J0TmV4dEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuYWR2YW5jZUZyb21SZXBvcnQoKSk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgKCkgPT4ge1xuICAgICAgdGhpcy5yZW5kZXJlci5yZXNpemUoKTtcbiAgICAgIHRoaXMuc3luY0NhbnZhc0xpbmtzKCk7XG4gICAgfSk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCAoZSkgPT4gdGhpcy5vblBvaW50ZXJNb3ZlKGUpKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgKGUpID0+IHRoaXMub25Qb2ludGVyVXAoZSkpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgKCkgPT4gdGhpcy5jYW5jZWxEcmFnKCkpO1xuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIChlLmtleSA9PT0gJ0VudGVyJyB8fCBlLmtleSA9PT0gJyAnKSkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuc3RhcnRHYW1lKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICAgIGlmICgoZS5rZXkgPT09ICd6JyB8fCBlLmtleSA9PT0gJ1onKSAmJiAoZS5jdHJsS2V5IHx8IGUubWV0YUtleSB8fCAhZS5hbHRLZXkpKSB7XG4gICAgICAgICAgaWYgKHRoaXMucGlwZWxpbmVCbG9ja0lkcy5sZW5ndGggPiAwKSB7XG4gICAgICAgICAgICB0aGlzLnVuZG8oKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdjJyB8fCBlLmtleSA9PT0gJ0MnKSB7XG4gICAgICAgICAgaWYgKHRoaXMucGlwZWxpbmVCbG9ja0lkcy5sZW5ndGggPiAwKSB7XG4gICAgICAgICAgICB0aGlzLmNsZWFyUGlwZWxpbmUoKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdFbnRlcicgJiYgdGhpcy5ldmFsdWF0aW9uLm1hdGNoZXNUYXJnZXQpIHtcbiAgICAgICAgICB0aGlzLm9wZW5SZXBvcnRDYXJkKCk7XG4gICAgICAgIH0gZWxzZSBpZiAoZS5rZXkgPT09ICdtJyB8fCBlLmtleSA9PT0gJ00nKSB7XG4gICAgICAgICAgdGhpcy5zb3VuZC50b2dnbGVNdXRlKCk7XG4gICAgICAgICAgdGhpcy51cGRhdGVNdXRlQnV0dG9uKCk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAodGhpcy5zY3JlZW4gPT09ICdyZXBvcnQnICYmIGUua2V5ID09PSAnRW50ZXInKSB7XG4gICAgICAgIHRoaXMuYWR2YW5jZUZyb21SZXBvcnQoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdiZWZvcmV1bmxvYWQnLCAoKSA9PiB7XG4gICAgICB0aGlzLnVuc3Vic2NyaWJlQXV0b1NhdmU/LigpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBzdGFydEdhbWUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAndGl0bGUnKSByZXR1cm47XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy5zb3VuZC51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgIHRoaXMuc291bmQucGxheSgnY2xpY2snKTtcbiAgICB0aGlzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmFwcFJvb3QuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5yZWNvbXB1dGVBbmRSZW5kZXIoKTtcbiAgICB0aGlzLnJlbmRlcmVyLnNwYXduQnVyc3Qod2luZG93LmlubmVyV2lkdGggKiAwLjUsIHdpbmRvdy5pbm5lckhlaWdodCAqIDAuNDUsICcjMjJEM0VFJywgMjIpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVNdXRlQnV0dG9uKCk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5zb3VuZC5pc011dGVkKCk7XG4gICAgdGhpcy5tdXRlQnRuLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnQVVESU8gT0ZGJyA6ICdBVURJTyBPTic7XG4gIH1cblxuICBwcml2YXRlIHB1c2hIaXN0b3J5KCk6IHZvaWQge1xuICAgIHRoaXMuaGlzdG9yeVN0YWNrLnB1c2goWy4uLnRoaXMucGlwZWxpbmVCbG9ja0lkc10pO1xuICAgIGlmICh0aGlzLmhpc3RvcnlTdGFjay5sZW5ndGggPiAzMCkge1xuICAgICAgdGhpcy5oaXN0b3J5U3RhY2suc2hpZnQoKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc2VsZWN0Q2hhbGxlbmdlKGluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjbGFtcGVkID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oQ0hBTExFTkdFUy5sZW5ndGggLSAxLCBpbmRleCkpO1xuICAgIHRoaXMuY2hhbGxlbmdlSW5kZXggPSBjbGFtcGVkO1xuICAgIHRoaXMucGlwZWxpbmVCbG9ja0lkcyA9IFtdO1xuICAgIHRoaXMuaGlzdG9yeVN0YWNrID0gW107XG4gICAgdGhpcy53YXNTb2x2ZWQgPSBmYWxzZTtcbiAgICB0aGlzLnJlcG9ydE1vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3JlcG9ydCcpIHtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIH1cbiAgICB0aGlzLnNvdW5kLnBsYXkoJ2NsaWNrJyk7XG4gICAgdGhpcy5yZWNvbXB1dGVBbmRSZW5kZXIoKTtcbiAgICB0aGlzLnBlcnNpc3ROb3coKTtcbiAgfVxuXG4gIHB1YmxpYyBzbmFwQmxvY2soYmxvY2tJZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgY29uc3QgY2hhbGxlbmdlID0gdGhpcy5nZXRDdXJyZW50Q2hhbGxlbmdlKCk7XG4gICAgY29uc3QgYmxvY2sgPSBjaGFsbGVuZ2UuYmxvY2tzLmZpbmQoKGIpID0+IGIuaWQgPT09IGJsb2NrSWQpO1xuICAgIGlmICghYmxvY2spIHJldHVybiBmYWxzZTtcbiAgICBpZiAodGhpcy5waXBlbGluZUJsb2NrSWRzLmluY2x1ZGVzKGJsb2NrSWQpKSByZXR1cm4gZmFsc2U7XG5cbiAgICB0aGlzLnB1c2hIaXN0b3J5KCk7XG4gICAgdGhpcy5waXBlbGluZUJsb2NrSWRzLnB1c2goYmxvY2tJZCk7XG4gICAgdGhpcy5yZWNvbXB1dGVBbmRSZW5kZXIoKTtcblxuICAgIGNvbnN0IGRyb3BSZWN0ID0gdGhpcy5waXBlbGluZURyb3B6b25lLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IGN4ID0gZHJvcFJlY3QubGVmdCArIGRyb3BSZWN0LndpZHRoICogMC41O1xuICAgIGNvbnN0IGN5ID0gZHJvcFJlY3QudG9wICsgZHJvcFJlY3QuaGVpZ2h0ICogMC41O1xuXG4gICAgaWYgKHRoaXMuZXZhbHVhdGlvbi5lcnJvcikge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5KCdlcnJvcicpO1xuICAgICAgdGhpcy5yZW5kZXJlci5zcGF3bkJ1cnN0KGN4LCBjeSwgJyNGNDNGNUUnLCAxNCk7XG4gICAgfSBlbHNlIGlmIChibG9jay5jYXRlZ29yeSA9PT0gJ0pPSU4nKSB7XG4gICAgICB0aGlzLnNvdW5kLnBsYXkoJ2pvaW4nKTtcbiAgICAgIHRoaXMucmVuZGVyZXIuc3Bhd25CdXJzdChjeCwgY3ksICcjMjJEM0VFJywgMjIpO1xuICAgIH0gZWxzZSBpZiAoYmxvY2suY2F0ZWdvcnkgPT09ICdXSEVSRScpIHtcbiAgICAgIHRoaXMuc291bmQucGxheSgnZmlsdGVyJyk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnNwYXduQnVyc3QoY3gsIGN5LCAnI0Y1OUUwQicsIDE0KTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zb3VuZC5wbGF5KCdzbmFwJyk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnNwYXduQnVyc3QoY3gsIGN5LCBDQVRFR09SWV9DT0xPUlNbYmxvY2suY2F0ZWdvcnldID8/ICcjMjJEM0VFJywgMTQpO1xuICAgIH1cblxuICAgIGlmICh0aGlzLmV2YWx1YXRpb24ubWF0Y2hlc1RhcmdldCAmJiAhdGhpcy53YXNTb2x2ZWQpIHtcbiAgICAgIHRoaXMud2FzU29sdmVkID0gdHJ1ZTtcbiAgICAgIGNvbnN0IG91dFJlY3QgPSB0aGlzLm91dHB1dENhcmRFbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIHRoaXMucmVuZGVyZXIuc3Bhd25CdXJzdChvdXRSZWN0LmxlZnQgKyBvdXRSZWN0LndpZHRoICogMC41LCBvdXRSZWN0LnRvcCArIDYwLCAnIzM0RDM5OScsIDI2KTtcbiAgICB9IGVsc2UgaWYgKCF0aGlzLmV2YWx1YXRpb24ubWF0Y2hlc1RhcmdldCkge1xuICAgICAgdGhpcy53YXNTb2x2ZWQgPSBmYWxzZTtcbiAgICB9XG5cbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHB1YmxpYyByZW1vdmVCbG9ja0F0KGluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAoaW5kZXggPCAwIHx8IGluZGV4ID49IHRoaXMucGlwZWxpbmVCbG9ja0lkcy5sZW5ndGgpIHJldHVybjtcbiAgICB0aGlzLnB1c2hIaXN0b3J5KCk7XG4gICAgdGhpcy5waXBlbGluZUJsb2NrSWRzLnNwbGljZShpbmRleCwgMSk7XG4gICAgdGhpcy53YXNTb2x2ZWQgPSBmYWxzZTtcbiAgICB0aGlzLnNvdW5kLnBsYXkoJ3VuZG8nKTtcbiAgICB0aGlzLnJlY29tcHV0ZUFuZFJlbmRlcigpO1xuICB9XG5cbiAgcHVibGljIHVuZG8oKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuaGlzdG9yeVN0YWNrLmxlbmd0aCA+IDApIHtcbiAgICAgIHRoaXMucGlwZWxpbmVCbG9ja0lkcyA9IHRoaXMuaGlzdG9yeVN0YWNrLnBvcCgpID8/IFtdO1xuICAgIH0gZWxzZSBpZiAodGhpcy5waXBlbGluZUJsb2NrSWRzLmxlbmd0aCA+IDApIHtcbiAgICAgIHRoaXMucGlwZWxpbmVCbG9ja0lkcy5wb3AoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLndhc1NvbHZlZCA9IGZhbHNlO1xuICAgIHRoaXMuc291bmQucGxheSgndW5kbycpO1xuICAgIHRoaXMucmVjb21wdXRlQW5kUmVuZGVyKCk7XG4gIH1cblxuICBwdWJsaWMgY2xlYXJQaXBlbGluZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5waXBlbGluZUJsb2NrSWRzLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuICAgIHRoaXMucHVzaEhpc3RvcnkoKTtcbiAgICB0aGlzLnBpcGVsaW5lQmxvY2tJZHMgPSBbXTtcbiAgICB0aGlzLndhc1NvbHZlZCA9IGZhbHNlO1xuICAgIHRoaXMuc291bmQucGxheSgndW5kbycpO1xuICAgIHRoaXMucmVjb21wdXRlQW5kUmVuZGVyKCk7XG4gIH1cblxuICBwcml2YXRlIGF1dG9GaXhPcmRlcihzdWdnZXN0ZWRJZHM6IHN0cmluZ1tdKTogdm9pZCB7XG4gICAgdGhpcy5wdXNoSGlzdG9yeSgpO1xuICAgIHRoaXMucGlwZWxpbmVCbG9ja0lkcyA9IFsuLi5zdWdnZXN0ZWRJZHNdO1xuICAgIHRoaXMuc291bmQucGxheSgnam9pbicpO1xuICAgIHRoaXMucmVjb21wdXRlQW5kUmVuZGVyKCk7XG4gIH1cblxuICBwdWJsaWMgb3BlblJlcG9ydENhcmQoKTogYm9vbGVhbiB7XG4gICAgaWYgKCF0aGlzLmV2YWx1YXRpb24ubWF0Y2hlc1RhcmdldCkgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IGNoYWxsZW5nZSA9IHRoaXMuZ2V0Q3VycmVudENoYWxsZW5nZSgpO1xuICAgIGlmICghdGhpcy5jb21wbGV0ZWRJZHMuaGFzKGNoYWxsZW5nZS5pZCkpIHtcbiAgICAgIHRoaXMuY29tcGxldGVkSWRzLmFkZChjaGFsbGVuZ2UuaWQpO1xuICAgICAgdGhpcy5zY29yZSArPSAyNTA7XG4gICAgICB0aGlzLnBlcnNpc3ROb3coKTtcbiAgICB9XG5cbiAgICB0aGlzLnNjcmVlbiA9ICdyZXBvcnQnO1xuICAgIHRoaXMuc291bmQucGxheSgnc3RhbXAnKTtcbiAgICB0aGlzLnJlbmRlcmVyLnNwYXduQnVyc3Qod2luZG93LmlubmVyV2lkdGggKiAwLjUsIHdpbmRvdy5pbm5lckhlaWdodCAqIDAuMzUsICcjMzREMzk5JywgMzApO1xuXG4gICAgdGhpcy5yZXBvcnRLaWNrZXJFbC50ZXh0Q29udGVudCA9IGBDb25zZXJ2YXRpb24gUmVwb3J0IENhcmQgXHUwMEI3IENoYWxsZW5nZSAke2NoYWxsZW5nZS5udW1iZXJ9IG9mICR7Q0hBTExFTkdFUy5sZW5ndGh9YDtcbiAgICB0aGlzLnJlcG9ydFRpdGxlRWwudGV4dENvbnRlbnQgPSBjaGFsbGVuZ2UudGl0bGU7XG4gICAgdGhpcy5yZXBvcnROb3RlRWwudGV4dENvbnRlbnQgPSBjaGFsbGVuZ2UuY29uc2VydmF0aW9uTm90ZTtcbiAgICB0aGlzLnJlcG9ydFN0YW1wRWwudGV4dENvbnRlbnQgPSBjaGFsbGVuZ2Uuc3RhbXBMYWJlbDtcblxuICAgIC8vIFJldHJpZ2dlciBzdGFtcCBzbGFtIGFuaW1hdGlvbiBjbGVhbmx5XG4gICAgdGhpcy5yZXBvcnRTdGFtcEVsLnN0eWxlLmFuaW1hdGlvbiA9ICdub25lJztcbiAgICB2b2lkIHRoaXMucmVwb3J0U3RhbXBFbC5vZmZzZXRXaWR0aDtcbiAgICB0aGlzLnJlcG9ydFN0YW1wRWwuc3R5bGUuYW5pbWF0aW9uID0gJyc7XG5cbiAgICByZW5kZXJJbnRlcmFjdGl2ZUNoYXJ0KHRoaXMucmVwb3J0Q2hhcnRFbCwgdGhpcy5ldmFsdWF0aW9uLnJvd3MsIGNoYWxsZW5nZS5jaGFydCk7XG5cbiAgICBjb25zdCBpc0xhc3QgPSB0aGlzLmNoYWxsZW5nZUluZGV4ID49IENIQUxMRU5HRVMubGVuZ3RoIC0gMTtcbiAgICB0aGlzLnJlcG9ydE5leHRCdG4udGV4dENvbnRlbnQgPSBpc0xhc3QgPyAnUmVwbGF5IENoYWxsZW5nZSAxJyA6IGBOZXh0OiBDaGFsbGVuZ2UgJHtjaGFsbGVuZ2UubnVtYmVyICsgMX1gO1xuXG4gICAgdGhpcy5yZXBvcnRNb2RhbC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLnJlbmRlckh1ZCgpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgcHJpdmF0ZSBjbG9zZVJlcG9ydENhcmQoKTogdm9pZCB7XG4gICAgdGhpcy5zb3VuZC5wbGF5KCdjbGljaycpO1xuICAgIHRoaXMucmVwb3J0TW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gIH1cblxuICBwcml2YXRlIGFkdmFuY2VGcm9tUmVwb3J0KCk6IHZvaWQge1xuICAgIGNvbnN0IG5leHRJZHggPSAodGhpcy5jaGFsbGVuZ2VJbmRleCArIDEpICUgQ0hBTExFTkdFUy5sZW5ndGg7XG4gICAgdGhpcy5zZWxlY3RDaGFsbGVuZ2UobmV4dElkeCk7XG4gIH1cblxuICBwcml2YXRlIHJlY29tcHV0ZUFuZFJlbmRlcigpOiB2b2lkIHtcbiAgICBjb25zdCBjaGFsbGVuZ2UgPSB0aGlzLmdldEN1cnJlbnRDaGFsbGVuZ2UoKTtcbiAgICBjb25zdCBibG9ja3MgPSB0aGlzLmdldFBpcGVsaW5lQmxvY2tzKCk7XG4gICAgdGhpcy5ldmFsdWF0aW9uID0gZXZhbHVhdGVQaXBlbGluZShjaGFsbGVuZ2UsIGJsb2Nrcyk7XG5cbiAgICB0aGlzLnJlbmRlckh1ZCgpO1xuICAgIHRoaXMucmVuZGVyU291cmNlVGFibGVzKCk7XG4gICAgdGhpcy5yZW5kZXJQaXBlbGluZSgpO1xuICAgIHRoaXMucmVuZGVyQmxvY2tEb2NrKCk7XG4gICAgdGhpcy5yZW5kZXJPdXRwdXRQYW5lbCgpO1xuXG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHRoaXMuc3luY0NhbnZhc0xpbmtzKCkpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJIdWQoKTogdm9pZCB7XG4gICAgY29uc3QgY2hhbGxlbmdlID0gdGhpcy5nZXRDdXJyZW50Q2hhbGxlbmdlKCk7XG4gICAgdGhpcy5zY29yZUJhZGdlRWwudGV4dENvbnRlbnQgPSBgU0NPUkUgJHt0aGlzLnNjb3JlfWA7XG4gICAgdGhpcy5vYmplY3RpdmVUYWdFbC50ZXh0Q29udGVudCA9IGBDSCAke2NoYWxsZW5nZS5udW1iZXJ9IFx1MDBCNyAke2NoYWxsZW5nZS5iYWRnZX1gO1xuICAgIHRoaXMub2JqZWN0aXZlUXVlc3Rpb25FbC50ZXh0Q29udGVudCA9IGNoYWxsZW5nZS5xdWVzdGlvbjtcbiAgICB0aGlzLnZlcmlmeUJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhdGhpcy5ldmFsdWF0aW9uLm1hdGNoZXNUYXJnZXQpO1xuXG4gICAgdGhpcy5jaGFsbGVuZ2VUYWJzRWwuaW5uZXJIVE1MID0gJyc7XG4gICAgQ0hBTExFTkdFUy5mb3JFYWNoKChjaCwgaWR4KSA9PiB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBjb25zdCBpc0RvbmUgPSB0aGlzLmNvbXBsZXRlZElkcy5oYXMoY2guaWQpO1xuICAgICAgYnRuLmNsYXNzTmFtZSA9IGBjaGFsbGVuZ2UtdGFiJHtpZHggPT09IHRoaXMuY2hhbGxlbmdlSW5kZXggPyAnIGFjdGl2ZScgOiAnJ30ke2lzRG9uZSA/ICcgY29tcGxldGVkJyA6ICcnfWA7XG4gICAgICBidG4udGV4dENvbnRlbnQgPSBgJHtpc0RvbmUgPyAnXHUyNzEzICcgOiAnJ31DJHtjaC5udW1iZXJ9OiAke2NoLnRpdGxlfWA7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnNlbGVjdENoYWxsZW5nZShpZHgpKTtcbiAgICAgIHRoaXMuY2hhbGxlbmdlVGFic0VsLmFwcGVuZENoaWxkKGJ0bik7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclNvdXJjZVRhYmxlcygpOiB2b2lkIHtcbiAgICBjb25zdCBjaGFsbGVuZ2UgPSB0aGlzLmdldEN1cnJlbnRDaGFsbGVuZ2UoKTtcbiAgICB0aGlzLnNvdXJjZVRhYmxlc0NvbC5pbm5lckhUTUwgPSAnJztcblxuICAgIGZvciAoY29uc3QgdGFibGVJZCBvZiBjaGFsbGVuZ2UuYXZhaWxhYmxlVGFibGVzKSB7XG4gICAgICBjb25zdCB0YWJsZSA9IFRBQkxFU1t0YWJsZUlkXTtcbiAgICAgIGNvbnN0IGlzQmFzZSA9IHRhYmxlSWQgPT09IGNoYWxsZW5nZS5iYXNlVGFibGU7XG4gICAgICBjb25zdCBpc0pvaW5lZCA9ICFpc0Jhc2UgJiYgdGhpcy5ldmFsdWF0aW9uLmpvaW5lZFRhYmxlcy5pbmNsdWRlcyh0YWJsZUlkKTtcblxuICAgICAgY29uc3QgY2FyZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NlY3Rpb24nKTtcbiAgICAgIGNhcmQuY2xhc3NOYW1lID0gYGNhcmQgc291cmNlLXRhYmxlLWNhcmQke2lzSm9pbmVkID8gJyBpcy1qb2luZWQnIDogJyd9YDtcbiAgICAgIGNhcmQuZGF0YXNldC50YWJsZUlkID0gdGFibGVJZDtcblxuICAgICAgY29uc3QgYmFkZ2VUZXh0ID0gaXNCYXNlID8gYEJBU0UgXHUwMEI3ICR7dGFibGUucm93cy5sZW5ndGh9IHJvd3NgIDogaXNKb2luZWQgPyAnSk9JTkVEJyA6IGAke3RhYmxlLnJvd3MubGVuZ3RofSByb3dzYDtcblxuICAgICAgY2FyZC5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLWhlYWRlclwiPlxuICAgICAgICAgIDxkaXYgY2xhc3M9XCJjYXJkLXRpdGxlLWdyb3VwXCI+XG4gICAgICAgICAgICA8c3BhbiBjbGFzcz1cInRhYmxlLWRvdFwiIHN0eWxlPVwiYmFja2dyb3VuZDoke3RhYmxlLmFjY2VudENvbG9yfVwiPjwvc3Bhbj5cbiAgICAgICAgICAgIDxoMiBjbGFzcz1cImNhcmQtdGl0bGVcIj4ke3RhYmxlLnRpdGxlfTwvaDI+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPHNwYW4gY2xhc3M9XCJjYXJkLWJhZGdlJHtpc0pvaW5lZCA/ICcgam9pbmVkJyA6ICcnfVwiPiR7YmFkZ2VUZXh0fTwvc3Bhbj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJ0YWJsZS1zY3JvbGxcIj48L2Rpdj5cbiAgICAgIGA7XG5cbiAgICAgIGNvbnN0IHNjcm9sbFdyYXAgPSBjYXJkLnF1ZXJ5U2VsZWN0b3IoJy50YWJsZS1zY3JvbGwnKSBhcyBIVE1MRWxlbWVudDtcbiAgICAgIHNjcm9sbFdyYXAuYXBwZW5kQ2hpbGQodGhpcy5idWlsZFRhYmxlRWxlbWVudCh0YWJsZS5jb2x1bW5zLCB0YWJsZS5yb3dzLCB0YWJsZS5wcmltYXJ5S2V5LCB0YWJsZS5mb3JlaWduS2V5KSk7XG4gICAgICB0aGlzLnNvdXJjZVRhYmxlc0NvbC5hcHBlbmRDaGlsZChjYXJkKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclBpcGVsaW5lKCk6IHZvaWQge1xuICAgIGNvbnN0IGJsb2NrcyA9IHRoaXMuZ2V0UGlwZWxpbmVCbG9ja3MoKTtcbiAgICB0aGlzLnBpcGVsaW5lRHJvcHpvbmUuaW5uZXJIVE1MID0gJyc7XG4gICAgdGhpcy5waXBlbGluZURyb3B6b25lLmNsYXNzTGlzdC50b2dnbGUoJ2hhcy1lcnJvcicsIEJvb2xlYW4odGhpcy5ldmFsdWF0aW9uLmVycm9yKSk7XG5cbiAgICBpZiAoYmxvY2tzLmxlbmd0aCA9PT0gMCkge1xuICAgICAgY29uc3QgZW1wdHkgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIGVtcHR5LmNsYXNzTmFtZSA9ICdwaXBlbGluZS1lbXB0eSc7XG4gICAgICBlbXB0eS5pbm5lckhUTUwgPSBgXG4gICAgICAgIDxzdHJvbmc+UGlwZWxpbmUgUmVhZHkgKCR7dGhpcy5ldmFsdWF0aW9uLnRvdGFsU291cmNlUm93c30gc291cmNlIHJvd3MpPC9zdHJvbmc+PGJyIC8+XG4gICAgICAgIERyYWcgb3IgY2xpY2sgcXVlcnkgYmxvY2tzIGZyb20gdGhlIGRvY2sgYmVsb3cgdG8gZmlsdGVyLCBqb2luLCBncm91cCwgYW5kIHNvcnQgZGF0YS5cbiAgICAgIGA7XG4gICAgICB0aGlzLnBpcGVsaW5lRHJvcHpvbmUuYXBwZW5kQ2hpbGQoZW1wdHkpO1xuICAgIH0gZWxzZSB7XG4gICAgICBibG9ja3MuZm9yRWFjaCgoYmxvY2ssIGlkeCkgPT4ge1xuICAgICAgICBjb25zdCBzdGVwID0gdGhpcy5ldmFsdWF0aW9uLnN0ZXBzW2lkeF07XG4gICAgICAgIGNvbnN0IGlzRXJyID0gdGhpcy5ldmFsdWF0aW9uLmVycm9yPy5ibG9ja0luZGV4ID09PSBpZHg7XG4gICAgICAgIGNvbnN0IGl0ZW0gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgICAgaXRlbS5jbGFzc05hbWUgPSBgcGlwZWxpbmUtZ2F0ZS1pdGVtIGNhdC0ke2Jsb2NrLmNhdGVnb3J5fSR7aXNFcnIgPyAnIGlzLWVycm9yJyA6ICcnfWA7XG4gICAgICAgIGl0ZW0uZGF0YXNldC5nYXRlSW5kZXggPSBTdHJpbmcoaWR4KTtcblxuICAgICAgICBjb25zdCBmbG93VGV4dCA9IHN0ZXBcbiAgICAgICAgICA/IGlzRXJyXG4gICAgICAgICAgICA/ICdQQVVTRUQnXG4gICAgICAgICAgICA6IGAke3N0ZXAuaW5wdXRDb3VudH0gXHUyMTkyICR7c3RlcC5vdXRwdXRDb3VudH1gXG4gICAgICAgICAgOiAnV0FJVElORyc7XG5cbiAgICAgICAgaXRlbS5pbm5lckhUTUwgPSBgXG4gICAgICAgICAgPGRpdiBjbGFzcz1cImdhdGUtbGVmdFwiPlxuICAgICAgICAgICAgPHNwYW4gY2xhc3M9XCJnYXRlLXN0ZXAtbnVtXCI+JHtpZHggKyAxfTwvc3Bhbj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiZ2F0ZS1jb2RlXCI+JHtibG9jay5sYWJlbH08L3NwYW4+XG4gICAgICAgICAgPC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImdhdGUtcmlnaHRcIj5cbiAgICAgICAgICAgIDxzcGFuIGNsYXNzPVwiZ2F0ZS1mbG93LWJhZGdlXCI+JHtmbG93VGV4dH08L3NwYW4+XG4gICAgICAgICAgICA8YnV0dG9uIHR5cGU9XCJidXR0b25cIiBjbGFzcz1cImdhdGUtcmVtb3ZlLWJ0blwiIGFyaWEtbGFiZWw9XCJSZW1vdmUgJHtibG9jay5sYWJlbH1cIj5cdTAwRDc8L2J1dHRvbj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgYDtcblxuICAgICAgICBjb25zdCByZW1vdmVCdG4gPSBpdGVtLnF1ZXJ5U2VsZWN0b3IoJy5nYXRlLXJlbW92ZS1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICAgICAgcmVtb3ZlQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5yZW1vdmVCbG9ja0F0KGlkeCkpO1xuICAgICAgICB0aGlzLnBpcGVsaW5lRHJvcHpvbmUuYXBwZW5kQ2hpbGQoaXRlbSk7XG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBTYWZldHkgTmV0IFVuZG8gSGVscGVyIEJhbm5lclxuICAgIGlmICh0aGlzLmV2YWx1YXRpb24uZXJyb3IpIHtcbiAgICAgIGNvbnN0IGVyciA9IHRoaXMuZXZhbHVhdGlvbi5lcnJvcjtcbiAgICAgIHRoaXMuc2FmZXR5TmV0QmFubmVyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5zYWZldHlOZXRCYW5uZXIuaW5uZXJIVE1MID0gYFxuICAgICAgICA8ZGl2IGNsYXNzPVwic2FmZXR5LW5ldC10aXRsZVwiPlx1MjZBMCBTYWZldHkgTmV0IFBhdXNlZCBQaXBlbGluZSBcdTIwMTQgJHtlcnIudGl0bGV9PC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJzYWZldHktbmV0LW1zZ1wiPiR7ZXJyLm1lc3NhZ2V9IDxzdHJvbmc+VGlwOjwvc3Ryb25nPiAke2Vyci5maXhIaW50fTwvZGl2PlxuICAgICAgICA8ZGl2IGNsYXNzPVwic2FmZXR5LW5ldC1hY3Rpb25zXCI+XG4gICAgICAgICAgPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJzYWZldHktYnRuXCIgaWQ9XCJzbi11bmRvLWJ0blwiPlVuZG8gQnJva2VuIEJsb2NrPC9idXR0b24+XG4gICAgICAgICAgJHtcbiAgICAgICAgICAgIGVyci5jYW5BdXRvUmVvcmRlciAmJiBlcnIuc3VnZ2VzdGVkT3JkZXJcbiAgICAgICAgICAgICAgPyAnPGJ1dHRvbiB0eXBlPVwiYnV0dG9uXCIgY2xhc3M9XCJzYWZldHktYnRuIGF1dG9maXhcIiBpZD1cInNuLWZpeC1idG5cIj5BdXRvLUZpeCBPcmRlcjwvYnV0dG9uPidcbiAgICAgICAgICAgICAgOiAnJ1xuICAgICAgICAgIH1cbiAgICAgICAgPC9kaXY+XG4gICAgICBgO1xuICAgICAgY29uc3Qgc25VbmRvID0gdGhpcy5zYWZldHlOZXRCYW5uZXIucXVlcnlTZWxlY3RvcignI3NuLXVuZG8tYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgICBzblVuZG8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnJlbW92ZUJsb2NrQXQoZXJyLmJsb2NrSW5kZXgpKTtcblxuICAgICAgY29uc3Qgc25GaXggPSB0aGlzLnNhZmV0eU5ldEJhbm5lci5xdWVyeVNlbGVjdG9yKCcjc24tZml4LWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50IHwgbnVsbDtcbiAgICAgIGlmIChzbkZpeCAmJiBlcnIuc3VnZ2VzdGVkT3JkZXIpIHtcbiAgICAgICAgY29uc3Qgb3JkZXIgPSBlcnIuc3VnZ2VzdGVkT3JkZXI7XG4gICAgICAgIHNuRml4LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5hdXRvRml4T3JkZXIob3JkZXIpKTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zYWZldHlOZXRCYW5uZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnNhZmV0eU5ldEJhbm5lci5pbm5lckhUTUwgPSAnJztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckJsb2NrRG9jaygpOiB2b2lkIHtcbiAgICBjb25zdCBjaGFsbGVuZ2UgPSB0aGlzLmdldEN1cnJlbnRDaGFsbGVuZ2UoKTtcbiAgICB0aGlzLmJsb2NrRG9jay5pbm5lckhUTUwgPSAnJztcblxuICAgIGZvciAoY29uc3QgYmxvY2sgb2YgY2hhbGxlbmdlLmJsb2Nrcykge1xuICAgICAgY29uc3QgaXNVc2VkID0gdGhpcy5waXBlbGluZUJsb2NrSWRzLmluY2x1ZGVzKGJsb2NrLmlkKTtcbiAgICAgIGNvbnN0IGNoaXAgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGNoaXAudHlwZSA9ICdidXR0b24nO1xuICAgICAgY2hpcC5jbGFzc05hbWUgPSBgcXVlcnktYmxvY2stY2hpcCBjYXQtJHtibG9jay5jYXRlZ29yeX0ke2lzVXNlZCA/ICcgdXNlZCcgOiAnJ31gO1xuICAgICAgY2hpcC5kaXNhYmxlZCA9IGlzVXNlZDtcbiAgICAgIGNoaXAuZGF0YXNldC5ibG9ja0lkID0gYmxvY2suaWQ7XG4gICAgICBjaGlwLmlubmVySFRNTCA9IGBcbiAgICAgICAgPHNwYW4gY2xhc3M9XCJjaGlwLWNhdFwiPiR7YmxvY2suY2F0ZWdvcnl9PC9zcGFuPlxuICAgICAgICA8c3BhbiBjbGFzcz1cImNoaXAtbGFiZWxcIj4ke2Jsb2NrLmxhYmVsfTwvc3Bhbj5cbiAgICAgICAgPHNwYW4gY2xhc3M9XCJjaGlwLXN1YlwiPiR7YmxvY2suc3VibGFiZWx9PC9zcGFuPlxuICAgICAgYDtcblxuICAgICAgaWYgKCFpc1VzZWQpIHtcbiAgICAgICAgY2hpcC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB0aGlzLm9uQmxvY2tQb2ludGVyRG93bihlLCBibG9jaykpO1xuICAgICAgfVxuICAgICAgdGhpcy5ibG9ja0RvY2suYXBwZW5kQ2hpbGQoY2hpcCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJPdXRwdXRQYW5lbCgpOiB2b2lkIHtcbiAgICBjb25zdCBldiA9IHRoaXMuZXZhbHVhdGlvbjtcbiAgICB0aGlzLm1ldHJpY1Jvd3NFbC50ZXh0Q29udGVudCA9IFN0cmluZyhldi5yb3dzLmxlbmd0aCk7XG4gICAgdGhpcy5tZXRyaWNSb3dzRWwuY2xhc3NOYW1lID0gYG1ldHJpYy12YWwke2V2Lm1hdGNoZXNUYXJnZXQgPyAnIHNvbHZlZCcgOiBldi5lcnJvciA/ICcgZXJyb3InIDogJyd9YDtcblxuICAgIHRoaXMubWV0cmljVGFibGVzRWwudGV4dENvbnRlbnQgPSBTdHJpbmcoZXYuam9pbmVkVGFibGVzLmxlbmd0aCk7XG5cbiAgICB0aGlzLm1ldHJpY1N0YXR1c0VsLnRleHRDb250ZW50ID0gZXYuZXJyb3IgPyAnUEFVU0VEJyA6IGV2Lm1hdGNoZXNUYXJnZXQgPyAnTUFUQ0gnIDogJ0xJVkUnO1xuICAgIHRoaXMubWV0cmljU3RhdHVzRWwuY2xhc3NOYW1lID0gYG1ldHJpYy12YWwke2V2Lm1hdGNoZXNUYXJnZXQgPyAnIHNvbHZlZCcgOiBldi5lcnJvciA/ICcgZXJyb3InIDogJyd9YDtcblxuICAgIHRoaXMub3V0cHV0Q2FyZEVsLmNsYXNzTGlzdC50b2dnbGUoJ2lzLXNvbHZlZCcsIGV2Lm1hdGNoZXNUYXJnZXQpO1xuICAgIHRoaXMub3V0cHV0Q29sc0JhZGdlRWwudGV4dENvbnRlbnQgPSBgJHtldi5jb2x1bW5zLmxlbmd0aH0gY29sc2A7XG5cbiAgICB0aGlzLm91dHB1dFRhYmxlV3JhcC5pbm5lckhUTUwgPSAnJztcbiAgICBpZiAoZXYucm93cy5sZW5ndGggPT09IDApIHtcbiAgICAgIGNvbnN0IGVtcHR5ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBlbXB0eS5jbGFzc05hbWUgPSAncGlwZWxpbmUtZW1wdHknO1xuICAgICAgZW1wdHkudGV4dENvbnRlbnQgPSAnMCByb3dzIG1hdGNoZWQgY3VycmVudCBwaXBlbGluZSBmaWx0ZXJzLic7XG4gICAgICB0aGlzLm91dHB1dFRhYmxlV3JhcC5hcHBlbmRDaGlsZChlbXB0eSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMub3V0cHV0VGFibGVXcmFwLmFwcGVuZENoaWxkKHRoaXMuYnVpbGRUYWJsZUVsZW1lbnQoZXYuY29sdW1ucywgZXYucm93cywgJ3BhcmtfaWQnKSk7XG4gICAgfVxuXG4gICAgdGhpcy5zdGF0dXNGb290ZXJFbC50ZXh0Q29udGVudCA9IGV2LnByb2dyZXNzSGludDtcbiAgICB0aGlzLnN0YXR1c0Zvb3RlckVsLmNsYXNzTmFtZSA9IGBzdGF0dXMtZm9vdGVyJHtldi5tYXRjaGVzVGFyZ2V0ID8gJyBzb2x2ZWQnIDogZXYuZXJyb3IgPyAnIGVycm9yJyA6ICcnfWA7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkVGFibGVFbGVtZW50KFxuICAgIGNvbHVtbnM6IHN0cmluZ1tdLFxuICAgIHJvd3M6IERhdGFSb3dbXSxcbiAgICBwcmltYXJ5S2V5Pzogc3RyaW5nLFxuICAgIGZvcmVpZ25LZXk/OiBzdHJpbmdcbiAgKTogSFRNTFRhYmxlRWxlbWVudCB7XG4gICAgY29uc3QgdGFibGUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCd0YWJsZScpO1xuICAgIHRhYmxlLmNsYXNzTmFtZSA9ICdkYXRhLXRhYmxlJztcblxuICAgIGNvbnN0IHRoZWFkID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgndGhlYWQnKTtcbiAgICBjb25zdCBoZWFkUm93ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgndHInKTtcbiAgICBmb3IgKGNvbnN0IGNvbCBvZiBjb2x1bW5zKSB7XG4gICAgICBjb25zdCB0aCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3RoJyk7XG4gICAgICB0aC50ZXh0Q29udGVudCA9IGNvbDtcbiAgICAgIGlmIChjb2wgPT09IHByaW1hcnlLZXkgfHwgY29sID09PSBmb3JlaWduS2V5IHx8IGNvbCA9PT0gJ3BhcmtfaWQnKSB7XG4gICAgICAgIHRoLmNsYXNzTmFtZSA9ICdrZXktY29sJztcbiAgICAgIH1cbiAgICAgIGhlYWRSb3cuYXBwZW5kQ2hpbGQodGgpO1xuICAgIH1cbiAgICB0aGVhZC5hcHBlbmRDaGlsZChoZWFkUm93KTtcbiAgICB0YWJsZS5hcHBlbmRDaGlsZCh0aGVhZCk7XG5cbiAgICBjb25zdCB0Ym9keSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3Rib2R5Jyk7XG4gICAgZm9yIChjb25zdCByb3cgb2Ygcm93cykge1xuICAgICAgY29uc3QgdHIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCd0cicpO1xuICAgICAgZm9yIChjb25zdCBjb2wgb2YgY29sdW1ucykge1xuICAgICAgICBjb25zdCB0ZCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3RkJyk7XG4gICAgICAgIGNvbnN0IHZhbCA9IHJvd1tjb2xdO1xuICAgICAgICB0ZC5hcHBlbmRDaGlsZCh0aGlzLmZvcm1hdENlbGwoY29sLCB2YWwpKTtcbiAgICAgICAgdHIuYXBwZW5kQ2hpbGQodGQpO1xuICAgICAgfVxuICAgICAgdGJvZHkuYXBwZW5kQ2hpbGQodHIpO1xuICAgIH1cbiAgICB0YWJsZS5hcHBlbmRDaGlsZCh0Ym9keSk7XG4gICAgcmV0dXJuIHRhYmxlO1xuICB9XG5cbiAgcHJpdmF0ZSBmb3JtYXRDZWxsKGNvbDogc3RyaW5nLCB2YWw6IENlbGxWYWx1ZSB8IHVuZGVmaW5lZCk6IE5vZGUge1xuICAgIGlmICh2YWwgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRvY3VtZW50LmNyZWF0ZVRleHROb2RlKCdcdTIwMTQnKTtcbiAgICBpZiAoY29sID09PSAnc3RhdHVzJyB8fCBjb2wgPT09ICdjb25mbGljdF9yaXNrJykge1xuICAgICAgY29uc3Qgc3BhbiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIHNwYW4uY2xhc3NOYW1lID0gYGNlbGwtcGlsbCAke1N0cmluZyh2YWwpLnRvTG93ZXJDYXNlKCl9YDtcbiAgICAgIHNwYW4udGV4dENvbnRlbnQgPSBTdHJpbmcodmFsKTtcbiAgICAgIHJldHVybiBzcGFuO1xuICAgIH1cbiAgICBpZiAodHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nKSB7XG4gICAgICByZXR1cm4gZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUodmFsID8gJ3RydWUnIDogJ2ZhbHNlJyk7XG4gICAgfVxuICAgIHJldHVybiBkb2N1bWVudC5jcmVhdGVUZXh0Tm9kZShTdHJpbmcodmFsKSk7XG4gIH1cblxuICAvLyA9PT09PSBQT0lOVEVSIERSQUcgJiBDTElDSy1UTy1TTkFQID09PT09XG4gIHByaXZhdGUgb25CbG9ja1BvaW50ZXJEb3duKGU6IFBvaW50ZXJFdmVudCwgYmxvY2s6IFF1ZXJ5QmxvY2spOiB2b2lkIHtcbiAgICBpZiAoZS5idXR0b24gIT09IDAgJiYgZS5wb2ludGVyVHlwZSA9PT0gJ21vdXNlJykgcmV0dXJuO1xuICAgIHRoaXMuc291bmQudW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLmRyYWdnaW5nQmxvY2sgPSBibG9jaztcbiAgICB0aGlzLmRyYWdTdGFydFggPSBlLmNsaWVudFg7XG4gICAgdGhpcy5kcmFnU3RhcnRZID0gZS5jbGllbnRZO1xuICAgIHRoaXMuZHJhZ01vdmVkID0gZmFsc2U7XG4gIH1cblxuICBwcml2YXRlIG9uUG9pbnRlck1vdmUoZTogUG9pbnRlckV2ZW50KTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmRyYWdnaW5nQmxvY2spIHJldHVybjtcbiAgICBjb25zdCBkaXN0ID0gTWF0aC5oeXBvdChlLmNsaWVudFggLSB0aGlzLmRyYWdTdGFydFgsIGUuY2xpZW50WSAtIHRoaXMuZHJhZ1N0YXJ0WSk7XG4gICAgaWYgKCF0aGlzLmRyYWdNb3ZlZCAmJiBkaXN0ID4gNykge1xuICAgICAgdGhpcy5kcmFnTW92ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5kcmFnR2hvc3QgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIHRoaXMuZHJhZ0dob3N0LmNsYXNzTmFtZSA9ICdkcmFnLWdob3N0JztcbiAgICAgIHRoaXMuZHJhZ0dob3N0LnRleHRDb250ZW50ID0gdGhpcy5kcmFnZ2luZ0Jsb2NrLmxhYmVsO1xuICAgICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZCh0aGlzLmRyYWdHaG9zdCk7XG4gICAgfVxuICAgIGlmICh0aGlzLmRyYWdHaG9zdCkge1xuICAgICAgdGhpcy5kcmFnR2hvc3Quc3R5bGUubGVmdCA9IGAke2UuY2xpZW50WH1weGA7XG4gICAgICB0aGlzLmRyYWdHaG9zdC5zdHlsZS50b3AgPSBgJHtlLmNsaWVudFl9cHhgO1xuICAgICAgY29uc3Qgb3ZlckRyb3AgPSB0aGlzLmlzUG9pbnRJbnNpZGVFbGVtZW50KGUuY2xpZW50WCwgZS5jbGllbnRZLCB0aGlzLnBpcGVsaW5lRHJvcHpvbmUpO1xuICAgICAgdGhpcy5waXBlbGluZURyb3B6b25lLmNsYXNzTGlzdC50b2dnbGUoJ2RyYWctb3ZlcicsIG92ZXJEcm9wKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG9uUG9pbnRlclVwKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5kcmFnZ2luZ0Jsb2NrKSByZXR1cm47XG4gICAgY29uc3QgYmxvY2sgPSB0aGlzLmRyYWdnaW5nQmxvY2s7XG4gICAgY29uc3Qgd2FzTW92ZWQgPSB0aGlzLmRyYWdNb3ZlZDtcbiAgICB0aGlzLmNhbmNlbERyYWcoKTtcblxuICAgIGlmICghd2FzTW92ZWQpIHtcbiAgICAgIC8vIENyaXNwIGNsaWNrL3RhcC10by1zbmFwXG4gICAgICB0aGlzLnNuYXBCbG9jayhibG9jay5pZCk7XG4gICAgfSBlbHNlIGlmICh0aGlzLmlzUG9pbnRJbnNpZGVFbGVtZW50KGUuY2xpZW50WCwgZS5jbGllbnRZLCB0aGlzLnBpcGVsaW5lRHJvcHpvbmUpKSB7XG4gICAgICB0aGlzLnNuYXBCbG9jayhibG9jay5pZCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBjYW5jZWxEcmFnKCk6IHZvaWQge1xuICAgIHRoaXMuZHJhZ2dpbmdCbG9jayA9IG51bGw7XG4gICAgdGhpcy5kcmFnTW92ZWQgPSBmYWxzZTtcbiAgICB0aGlzLnBpcGVsaW5lRHJvcHpvbmUuY2xhc3NMaXN0LnJlbW92ZSgnZHJhZy1vdmVyJyk7XG4gICAgaWYgKHRoaXMuZHJhZ0dob3N0KSB7XG4gICAgICB0aGlzLmRyYWdHaG9zdC5yZW1vdmUoKTtcbiAgICAgIHRoaXMuZHJhZ0dob3N0ID0gbnVsbDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGlzUG9pbnRJbnNpZGVFbGVtZW50KHg6IG51bWJlciwgeTogbnVtYmVyLCBlbDogSFRNTEVsZW1lbnQpOiBib29sZWFuIHtcbiAgICBjb25zdCByID0gZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgcmV0dXJuIHggPj0gci5sZWZ0IC0gMTggJiYgeCA8PSByLnJpZ2h0ICsgMTggJiYgeSA+PSByLnRvcCAtIDE4ICYmIHkgPD0gci5ib3R0b20gKyAxODtcbiAgfVxuXG4gIC8vID09PT09IENBTlZBUyBFTkVSR1kgUklCQk9OICYgQ09OVkVZT1IgU1lOQyA9PT09PVxuICBwcml2YXRlIHN5bmNDYW52YXNMaW5rcygpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMucmVuZGVyZXIuc2V0TGlua3Moe1xuICAgICAgICBqb2luUmliYm9uczogW10sXG4gICAgICAgIHBpcGVsaW5lU3RhcnQ6IG51bGwsXG4gICAgICAgIHBpcGVsaW5lRW5kOiBudWxsLFxuICAgICAgICBnYXRlUG9pbnRzOiBbXSxcbiAgICAgICAgaXNQYXVzZWRCeUVycm9yOiBmYWxzZSxcbiAgICAgICAgaXNTb2x2ZWQ6IGZhbHNlLFxuICAgICAgICBhY3RpdmVSb3dSYXRpbzogMSxcbiAgICAgIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IGNoYWxsZW5nZSA9IHRoaXMuZ2V0Q3VycmVudENoYWxsZW5nZSgpO1xuICAgIGNvbnN0IGJhc2VDYXJkID0gdGhpcy5zb3VyY2VUYWJsZXNDb2wucXVlcnlTZWxlY3RvcihgW2RhdGEtdGFibGUtaWQ9XCIke2NoYWxsZW5nZS5iYXNlVGFibGV9XCJdYCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgIGNvbnN0IGRyb3BSZWN0ID0gdGhpcy5waXBlbGluZURyb3B6b25lLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IG91dFJlY3QgPSB0aGlzLm91dHB1dENhcmRFbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcblxuICAgIGNvbnN0IGpvaW5SaWJib25zOiBKb2luUmliYm9uTGlua1tdID0gW107XG4gICAgaWYgKGJhc2VDYXJkKSB7XG4gICAgICBjb25zdCBiYXNlUmVjdCA9IGJhc2VDYXJkLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgZm9yIChjb25zdCBqb2luZWRJZCBvZiB0aGlzLmV2YWx1YXRpb24uam9pbmVkVGFibGVzKSB7XG4gICAgICAgIGlmIChqb2luZWRJZCA9PT0gY2hhbGxlbmdlLmJhc2VUYWJsZSkgY29udGludWU7XG4gICAgICAgIGNvbnN0IHRhcmdldENhcmQgPSB0aGlzLnNvdXJjZVRhYmxlc0NvbC5xdWVyeVNlbGVjdG9yKGBbZGF0YS10YWJsZS1pZD1cIiR7am9pbmVkSWR9XCJdYCkgYXMgSFRNTEVsZW1lbnQgfCBudWxsO1xuICAgICAgICBpZiAoIXRhcmdldENhcmQpIGNvbnRpbnVlO1xuICAgICAgICBjb25zdCB0YXJnZXRSZWN0ID0gdGFyZ2V0Q2FyZC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgICAgam9pblJpYmJvbnMucHVzaCh7XG4gICAgICAgICAgZnJvbTogeyB4OiBiYXNlUmVjdC5yaWdodCAtIDIsIHk6IGJhc2VSZWN0LnRvcCArIGJhc2VSZWN0LmhlaWdodCAqIDAuNTUgfSxcbiAgICAgICAgICB0bzogeyB4OiB0YXJnZXRSZWN0LnJpZ2h0IC0gMiwgeTogdGFyZ2V0UmVjdC50b3AgKyB0YXJnZXRSZWN0LmhlaWdodCAqIDAuNDUgfSxcbiAgICAgICAgICBjb2xvckE6IFRBQkxFU1tjaGFsbGVuZ2UuYmFzZVRhYmxlXS5hY2NlbnRDb2xvcixcbiAgICAgICAgICBjb2xvckI6IFRBQkxFU1tqb2luZWRJZF0uYWNjZW50Q29sb3IsXG4gICAgICAgICAgbGFiZWw6ICdwYXJrX2lkJyxcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgZ2F0ZVBvaW50czogQ2FudmFzU2NlbmVMaW5rc1snZ2F0ZVBvaW50cyddID0gW107XG4gICAgY29uc3QgZ2F0ZUVscyA9IHRoaXMucGlwZWxpbmVEcm9wem9uZS5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLnBpcGVsaW5lLWdhdGUtaXRlbScpO1xuICAgIGdhdGVFbHMuZm9yRWFjaCgoZWwsIGlkeCkgPT4ge1xuICAgICAgY29uc3QgciA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgZ2F0ZVBvaW50cy5wdXNoKHtcbiAgICAgICAgeDogci5sZWZ0ICsgci53aWR0aCAqIDAuNSxcbiAgICAgICAgeTogci50b3AgKyByLmhlaWdodCAqIDAuNSxcbiAgICAgICAgY29sb3I6ICcjMjJEM0VFJyxcbiAgICAgICAgaXNFcnJvcjogdGhpcy5ldmFsdWF0aW9uLmVycm9yPy5ibG9ja0luZGV4ID09PSBpZHgsXG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIGNvbnN0IHNvdXJjZVJpZ2h0ID0gYmFzZUNhcmQgPyBiYXNlQ2FyZC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5yaWdodCA6IGRyb3BSZWN0LmxlZnQgLSAxNjtcbiAgICBjb25zdCByYXRpbyA9IHRoaXMuZXZhbHVhdGlvbi50b3RhbFNvdXJjZVJvd3MgPiAwXG4gICAgICA/IHRoaXMuZXZhbHVhdGlvbi5yb3dzLmxlbmd0aCAvIHRoaXMuZXZhbHVhdGlvbi50b3RhbFNvdXJjZVJvd3NcbiAgICAgIDogMTtcblxuICAgIHRoaXMucmVuZGVyZXIuc2V0TGlua3Moe1xuICAgICAgam9pblJpYmJvbnMsXG4gICAgICBwaXBlbGluZVN0YXJ0OiB7IHg6IHNvdXJjZVJpZ2h0LCB5OiBkcm9wUmVjdC50b3AgKyBkcm9wUmVjdC5oZWlnaHQgKiAwLjUgfSxcbiAgICAgIHBpcGVsaW5lRW5kOiB7IHg6IG91dFJlY3QubGVmdCwgeTogZHJvcFJlY3QudG9wICsgZHJvcFJlY3QuaGVpZ2h0ICogMC41IH0sXG4gICAgICBnYXRlUG9pbnRzLFxuICAgICAgaXNQYXVzZWRCeUVycm9yOiBCb29sZWFuKHRoaXMuZXZhbHVhdGlvbi5lcnJvciksXG4gICAgICBpc1NvbHZlZDogdGhpcy5ldmFsdWF0aW9uLm1hdGNoZXNUYXJnZXQsXG4gICAgICBhY3RpdmVSb3dSYXRpbzogcmF0aW8sXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHN0YXJ0UmVuZGVyTG9vcCgpOiB2b2lkIHtcbiAgICBjb25zdCB0aWNrID0gKG5vdzogbnVtYmVyKSA9PiB7XG4gICAgICBjb25zdCBkdCA9IHRoaXMubGFzdFRpbWVzdGFtcCA9PT0gMCA/IDAuMDE2IDogKG5vdyAtIHRoaXMubGFzdFRpbWVzdGFtcCkgLyAxMDAwO1xuICAgICAgdGhpcy5sYXN0VGltZXN0YW1wID0gbm93O1xuICAgICAgaWYgKCF0aGlzLnBhdXNlZCkge1xuICAgICAgICB0aGlzLnJlbmRlcmVyLnVwZGF0ZShkdCk7XG4gICAgICB9XG4gICAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcigpO1xuICAgICAgdGhpcy5yYWZJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aWNrKTtcbiAgICB9O1xuICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGljayk7XG4gIH1cblxuICBwcml2YXRlIGdldFNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICBjb25zdCBjaGFsbGVuZ2UgPSB0aGlzLmdldEN1cnJlbnRDaGFsbGVuZ2UoKTtcbiAgICByZXR1cm4ge1xuICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgIHNjb3JlOiB0aGlzLnNjb3JlLFxuICAgICAgbGl2ZXM6IDMsXG4gICAgICBjaGFsbGVuZ2VJbmRleDogdGhpcy5jaGFsbGVuZ2VJbmRleCxcbiAgICAgIGNoYWxsZW5nZUlkOiBjaGFsbGVuZ2UuaWQsXG4gICAgICBjb21wbGV0ZWRDb3VudDogdGhpcy5jb21wbGV0ZWRJZHMuc2l6ZSxcbiAgICAgIHBpcGVsaW5lQmxvY2tJZHM6IFsuLi50aGlzLnBpcGVsaW5lQmxvY2tJZHNdLFxuICAgICAgcmVzdWx0Um93Q291bnQ6IHRoaXMuZXZhbHVhdGlvbi5yb3dzLmxlbmd0aCxcbiAgICAgIGhhc0Vycm9yOiBCb29sZWFuKHRoaXMuZXZhbHVhdGlvbi5lcnJvciksXG4gICAgICBpc1NvbHZlZDogdGhpcy5ldmFsdWF0aW9uLm1hdGNoZXNUYXJnZXQsXG4gICAgICBtdXRlZDogdGhpcy5zb3VuZC5pc011dGVkKCksXG4gICAgICBwbGF5ZXI6IHsgeDogdGhpcy5jaGFsbGVuZ2VJbmRleCwgeTogdGhpcy5waXBlbGluZUJsb2NrSWRzLmxlbmd0aCB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHJlZ2lzdGVyV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHNlbGYgPSB0aGlzO1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgZ2V0IHN0YXRlKCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICAgICAgcmV0dXJuIHNlbGYuZ2V0U25hcHNob3QoKTtcbiAgICAgIH0sXG4gICAgICBzaW0oc2Vjb25kczogbnVtYmVyKTogdm9pZCB7XG4gICAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5yb3VuZChzZWNvbmRzICogNjApKTtcbiAgICAgICAgY29uc3QgZHQgPSBzZWNvbmRzIC8gc3RlcHM7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHNlbGYucmVuZGVyZXIudXBkYXRlKGR0KTtcbiAgICAgICAgfVxuICAgICAgICBzZWxmLnJlbmRlcmVyLnJlbmRlcigpO1xuICAgICAgfSxcbiAgICAgIHBhdXNlKCk6IHZvaWQge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCk6IHZvaWQge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIHNuYXBCbG9jayhibG9ja0lkOiBzdHJpbmcpOiBib29sZWFuIHtcbiAgICAgICAgaWYgKHNlbGYuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgICAgc2VsZi5zdGFydEdhbWUoKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm4gc2VsZi5zbmFwQmxvY2soYmxvY2tJZCk7XG4gICAgICB9LFxuICAgICAgcmVtb3ZlQmxvY2tBdChpbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgICAgIHNlbGYucmVtb3ZlQmxvY2tBdChpbmRleCk7XG4gICAgICB9LFxuICAgICAgdW5kbygpOiB2b2lkIHtcbiAgICAgICAgc2VsZi51bmRvKCk7XG4gICAgICB9LFxuICAgICAgY2xlYXJQaXBlbGluZSgpOiB2b2lkIHtcbiAgICAgICAgc2VsZi5jbGVhclBpcGVsaW5lKCk7XG4gICAgICB9LFxuICAgICAgc2VsZWN0Q2hhbGxlbmdlKGluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICAgICAgaWYgKHNlbGYuc2NyZWVuID09PSAndGl0bGUnKSB7XG4gICAgICAgICAgc2VsZi5zdGFydEdhbWUoKTtcbiAgICAgICAgfVxuICAgICAgICBzZWxmLnNlbGVjdENoYWxsZW5nZShpbmRleCk7XG4gICAgICB9LFxuICAgICAgc3VibWl0UmVwb3J0KCk6IGJvb2xlYW4ge1xuICAgICAgICByZXR1cm4gc2VsZi5vcGVuUmVwb3J0Q2FyZCgpO1xuICAgICAgfSxcbiAgICB9O1xuICB9XG59XG5cbmRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCAoKSA9PiB7XG4gIHZvaWQgZG9jdW1lbnQuZm9udHM/LnJlYWR5LmNhdGNoKCgpID0+IHVuZGVmaW5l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
