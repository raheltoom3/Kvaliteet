(function () {
  const DATA = window.KORPUS_DATA;
  const STATS = window.KeelStats;
  const CHARTS = window.KeelCharts;

  const AGE_ORDER = ["kuni18", "kuni26", "kuni40", "41plus", "NA"];
  const AGE_LABELS = {
    kuni18: "kuni 18 a",
    kuni26: "19–26 a (kuni26)",
    kuni40: "27–40 a (kuni40)",
    "41plus": "41+ a (41plus)",
    NA: "NA / tühi"
  };

  const TT_ORDER = [
    "essee", "vastkys", "muu", "isikiri", "harjutus", "arvamuslugu",
    "amtkiri", "tolge", "analyys", "ymberjutustus", "referaat", "batoo", "trilumunud", "NA"
  ];
  const TT_LABELS = {
    essee: "essee",
    vastkys: "vastkys",
    muu: "muu",
    isikiri: "isikiri",
    harjutus: "harjutus",
    arvamuslugu: "arvamuslugu",
    amtkiri: "amtkiri",
    tolge: "tolge",
    analyys: "analyys",
    ymberjutustus: "ymberjutustus",
    referaat: "referaat",
    batoo: "batoo",
    trilumunud: "trilumunud",
    NA: "NA / tühi"
  };

  const KT_GRP_ORDER = ["A", "B", "C", "NA"];
  const KT_RAW_ORDER = ["A", "A1", "A2", "B", "B1", "B2", "C", "C1", "C2", "NA"];

  const colIdx = {};
  DATA.cols.forEach((c, i) => { colIdx[c] = i; });

  function normVal(v) {
    return (v === "" || v === "NA") ? "NA" : v;
  }
  function ktGroup(v) {
    if (v === "NA" || v === "") return "NA";
    if (v.startsWith("A")) return "A";
    if (v.startsWith("B")) return "B";
    if (v.startsWith("C")) return "C";
    return "NA";
  }

  const RECORDS = DATA.rows.map(tup => {
    const korpus = DATA.dicts.korpus[tup[colIdx.korpus]];
    const tekstikeel = normVal(DATA.dicts.tekstikeel[tup[colIdx.tekstikeel]]);
    const tekstityyp = normVal(DATA.dicts.tekstityyp[tup[colIdx.tekstityyp]]);
    const elukoht = normVal(DATA.dicts.elukoht[tup[colIdx.elukoht]]);
    const taust = normVal(DATA.dicts.taust[tup[colIdx.taust]]);
    const vanus = normVal(DATA.dicts.vanus[tup[colIdx.vanus]]);
    const sugu = normVal(DATA.dicts.sugu[tup[colIdx.sugu]]);
    const emakeel = normVal(DATA.dicts.emakeel[tup[colIdx.emakeel]]);
    const kodukeel = normVal(DATA.dicts.kodukeel[tup[colIdx.kodukeel]]);
    const keeletase = normVal(DATA.dicts.keeletase[tup[colIdx.keeletase]]);
    const haridus = normVal(DATA.dicts.haridus[tup[colIdx.haridus]]);
    const abivahendid = normVal(DATA.dicts.abivahendid[tup[colIdx.abivahendid]]);
    const count = tup[tup.length - 1];
    const isL2 = (emakeel !== "eesti" && korpus !== "cYDRkpymb");
    return {
      korpus, tekstikeel, tekstityyp, elukoht, taust, vanus, sugu,
      emakeel, kodukeel, keeletase, ktGrp: ktGroup(keeletase),
      haridus, abivahendid, count, isL2
    };
  });

  // Precompute absolute totals across entire dataset (N = 12 724)
  const ABS_TOTAL = { age: {}, tt: {}, ktGrp: {}, ktRaw: {} };
  for (const r of RECORDS) {
    ABS_TOTAL.age[r.vanus] = (ABS_TOTAL.age[r.vanus] || 0) + r.count;
    ABS_TOTAL.tt[r.tekstityyp] = (ABS_TOTAL.tt[r.tekstityyp] || 0) + r.count;
    ABS_TOTAL.ktGrp[r.ktGrp] = (ABS_TOTAL.ktGrp[r.ktGrp] || 0) + r.count;
    ABS_TOTAL.ktRaw[r.keeletase] = (ABS_TOTAL.ktRaw[r.keeletase] || 0) + r.count;
  }

  const state = {
    l2Only: false,
    levelMode: "grouped",
    selectedAge: new Set(["kuni18", "kuni26", "kuni40", "41plus"]),
    selectedTT: new Set(TT_ORDER.filter(x => x !== "NA")),
    selectedKT: new Set(["A", "B", "C"]),
    heatmapMode: "tk",
    sortTTBy: "c_share",
    tableTab: "vk",
    tableMetric: "count"
  };

  const tooltip = document.getElementById("chart-tooltip");
  document.addEventListener("mousemove", (e) => {
    const t = e.target.closest(".tip-target");
    if (t && t.dataset.tip) {
      tooltip.textContent = t.dataset.tip;
      tooltip.style.display = "block";
      const x = Math.min(window.innerWidth - 335, e.clientX + 12);
      const y = Math.min(window.innerHeight - 60, e.clientY + 12);
      tooltip.style.left = x + "px";
      tooltip.style.top = y + "px";
    } else {
      tooltip.style.display = "none";
    }
  });

  function getKTList() {
    return state.levelMode === "grouped" ? KT_GRP_ORDER : KT_RAW_ORDER;
  }

  function recordMatchesKT(r) {
    const k = state.levelMode === "grouped" ? r.ktGrp : r.keeletase;
    return state.selectedKT.has(k);
  }

  function getFilteredRecords() {
    return RECORDS.filter(r => {
      if (state.l2Only && !r.isL2) return false;
      if (!state.selectedAge.has(r.vanus)) return false;
      if (!state.selectedTT.has(r.tekstityyp)) return false;
      if (!recordMatchesKT(r)) return false;
      return true;
    });
  }

  function fmtInt(n) {
    return (n || 0).toLocaleString("et-EE");
  }

  function renderPills() {
    // Faceted cross-filter counts:
    // For age value v: count records matching L2-scope + selectedTT + selectedKT (regardless of whether v is checked in selectedAge).
    // For TT value t: count records matching L2-scope + selectedAge + selectedKT.
    // For KT value k: count records matching L2-scope + selectedAge + selectedTT.
    const ageOther = {}, ttOther = {}, ktOther = {};
    for (const r of RECORDS) {
      if (state.l2Only && !r.isL2) continue;
      const matchAge = state.selectedAge.has(r.vanus);
      const matchTT = state.selectedTT.has(r.tekstityyp);
      const matchKT = recordMatchesKT(r);
      const kv = state.levelMode === "grouped" ? r.ktGrp : r.keeletase;

      if (matchTT && matchKT) ageOther[r.vanus] = (ageOther[r.vanus] || 0) + r.count;
      if (matchAge && matchKT) ttOther[r.tekstityyp] = (ttOther[r.tekstityyp] || 0) + r.count;
      if (matchAge && matchTT) ktOther[kv] = (ktOther[kv] || 0) + r.count;
    }

    const makePill = (dim, val, label, matched, totalAll, act, extraCls = "") => {
      const tip = `${label}: muude filtrite tõttu arvestatakse ${fmtInt(matched)} dokumenti; kogu andmestikus on seda väärtust üldse ${fmtInt(totalAll)} dokumenti.`;
      return `<label class="pill ${extraCls} ${act ? "active" : ""} ${matched === 0 ? "zero-match" : ""}" title="${tip}">
        <input type="checkbox" data-dim="${dim}" value="${val}" ${act ? "checked" : ""}>
        <span class="pill-left">
          <span class="pill-check">${act ? "&#10003;" : ""}</span>
          <span>${label}</span>
        </span>
        <span class="cnt-badge">
          <span class="cnt-matched">${fmtInt(matched)}</span>
          <span class="cnt-sep">/</span>
          <span class="cnt-total">${fmtInt(totalAll)}</span>
        </span>
      </label>`;
    };

    document.getElementById("pills-age").innerHTML = AGE_ORDER.map(v =>
      makePill("age", v, AGE_LABELS[v], ageOther[v] || 0, ABS_TOTAL.age[v] || 0, state.selectedAge.has(v))
    ).join("");

    document.getElementById("pills-tt").innerHTML = TT_ORDER.map(v =>
      makePill("tt", v, TT_LABELS[v], ttOther[v] || 0, ABS_TOTAL.tt[v] || 0, state.selectedTT.has(v))
    ).join("");

    const kts = getKTList();
    const absKT = state.levelMode === "grouped" ? ABS_TOTAL.ktGrp : ABS_TOTAL.ktRaw;
    document.getElementById("pills-kt").innerHTML = kts.map(v => {
      const grpCls = v.startsWith("A") ? "lvl-A" : (v.startsWith("B") ? "lvl-B" : (v.startsWith("C") ? "lvl-C" : ""));
      return makePill("kt", v, v === "NA" ? "NA / tühi" : v, ktOther[v] || 0, absKT[v] || 0, state.selectedKT.has(v), grpCls);
    }).join("");
  }

  function buildMatrix(records, rowKeys, colKeys, rowFn, colFn) {
    const rMap = Object.fromEntries(rowKeys.map((k, i) => [k, i]));
    const cMap = Object.fromEntries(colKeys.map((k, j) => [k, j]));
    const mat = Array.from({ length: rowKeys.length }, () => new Array(colKeys.length).fill(0));
    for (const r of records) {
      const i = rMap[rowFn(r)];
      const j = cMap[colFn(r)];
      if (i !== undefined && j !== undefined) mat[i][j] += r.count;
    }
    return mat;
  }

  function updateAll() {
    renderPills();
    const filtered = getFilteredRecords();

    let totalN = 0, l2N = 0, cydrN = 0, nativeEstN = 0, veneN = 0;
    const ageCnt = {}, ttCnt = {}, ktCnt = {}, ktGrpCnt = {};
    for (const r of filtered) {
      totalN += r.count;
      if (r.isL2) l2N += r.count;
      if (r.korpus === "cYDRkpymb") cydrN += r.count;
      if (r.emakeel === "eesti") nativeEstN += r.count;
      if (r.tekstikeel === "vene") veneN += r.count;
      ageCnt[r.vanus] = (ageCnt[r.vanus] || 0) + r.count;
      ttCnt[r.tekstityyp] = (ttCnt[r.tekstityyp] || 0) + r.count;
      const kv = state.levelMode === "grouped" ? r.ktGrp : r.keeletase;
      ktCnt[kv] = (ktCnt[kv] || 0) + r.count;
      ktGrpCnt[r.ktGrp] = (ktGrpCnt[r.ktGrp] || 0) + r.count;
    }

    let baseN = 0;
    const baseAge = {}, baseTT = {}, baseKT = {};
    for (const r of RECORDS) {
      if (state.l2Only && !r.isL2) continue;
      baseN += r.count;
      baseAge[r.vanus] = (baseAge[r.vanus] || 0) + r.count;
      baseTT[r.tekstityyp] = (baseTT[r.tekstityyp] || 0) + r.count;
      const kv = state.levelMode === "grouped" ? r.ktGrp : r.keeletase;
      baseKT[kv] = (baseKT[kv] || 0) + r.count;
    }

    const alertBox = document.getElementById("simpson-alert");
    if (!state.l2Only && (cydrN > 0 || nativeEstN > 0)) {
      alertBox.classList.remove("hidden");
      document.getElementById("simpson-msg").innerHTML =
        `<strong>Tähelepanu (Simpsoni paradoks):</strong> aktiivses valikus on <b>${cydrN}</b> korpuse <code>cYDRkpymb</code> (C2 arvamuslood) ja <b>${nativeEstN}</b> eesti emakeelega teksti. See võib pöörata vanuse ja keeletaseme tegeliku L2-seose vastupidiseks.`;
    } else {
      alertBox.classList.add("hidden");
    }

    document.getElementById("kpi-n").textContent = fmtInt(totalN);
    document.getElementById("kpi-n-sub").textContent =
      `${((100 * totalN) / DATA.totalRows).toFixed(1).replace(".", ",")}% kogu failist (${fmtInt(DATA.totalRows)}) · L2: ${fmtInt(l2N)}` +
      (veneN > 0 ? ` · vene k: ${veneN}` : "");

    const abcTotal = (ktGrpCnt.A || 0) + (ktGrpCnt.B || 0) + (ktGrpCnt.C || 0);
    if (abcTotal > 0) {
      const topKT = ["A", "B", "C"].sort((x, y) => (ktGrpCnt[y] || 0) - (ktGrpCnt[x] || 0))[0];
      const meanIdx = ((ktGrpCnt.A || 0) * 1 + (ktGrpCnt.B || 0) * 2 + (ktGrpCnt.C || 0) * 3) / abcTotal;
      document.getElementById("kpi-kt").textContent = `${topKT}-tase (${((100 * (ktGrpCnt[topKT] || 0)) / abcTotal).toFixed(1).replace(".", ",")}%)`;
      document.getElementById("kpi-kt-sub").textContent =
        `Keskmine indeks: ${meanIdx.toFixed(2).replace(".", ",")} (1=A..3=C) · A:${ktGrpCnt.A || 0} B:${ktGrpCnt.B || 0} C:${ktGrpCnt.C || 0}`;
    } else {
      document.getElementById("kpi-kt").textContent = "NA / puudub";
      document.getElementById("kpi-kt-sub").textContent = "Valikus puudub märgitud keeletase";
    }

    const topTT = Object.keys(ttCnt).sort((a, b) => ttCnt[b] - ttCnt[a])[0];
    const topAge = Object.keys(ageCnt).sort((a, b) => ageCnt[b] - ageCnt[a])[0];
    document.getElementById("kpi-top").textContent = topTT ? `${topTT}` : "–";
    document.getElementById("kpi-top-sub").textContent = topTT
      ? `${((100 * ttCnt[topTT]) / totalN).toFixed(1).replace(".", ",")}% · Peamine vanus: ${topAge} (${((100 * ageCnt[topAge]) / totalN).toFixed(1).replace(".", ",")}%)`
      : "Vali vähemalt üks filter";

    const activeAges = AGE_ORDER.filter(k => (ageCnt[k] || 0) > 0);
    const activeTTs = TT_ORDER.filter(k => (ttCnt[k] || 0) > 0);
    const ktKeys = getKTList();
    const activeKTs = ktKeys.filter(k => (ktCnt[k] || 0) > 0);

    const matVK = buildMatrix(filtered, activeAges, activeKTs, r => r.vanus, r => state.levelMode === "grouped" ? r.ktGrp : r.keeletase);
    const matTK = buildMatrix(filtered, activeTTs, activeKTs, r => r.tekstityyp, r => state.levelMode === "grouped" ? r.ktGrp : r.keeletase);
    const matVT = buildMatrix(filtered, activeAges, activeTTs, r => r.vanus, r => r.tekstityyp);

    const stVK = STATS.analyze2D(activeAges, activeKTs, matVK);
    const stTK = STATS.analyze2D(activeTTs, activeKTs, matTK);
    const stVT = STATS.analyze2D(activeAges, activeTTs, matVT);

    const ordAges = ["kuni18", "kuni26", "kuni40", "41plus"].filter(k => (ageCnt[k] || 0) > 0);
    const ordKTs = (state.levelMode === "grouped" ? ["A", "B", "C"] : ["A", "A1", "A2", "B", "B1", "B2", "C", "C1", "C2"]).filter(k => (ktCnt[k] || 0) > 0);
    const matOrdVK = buildMatrix(filtered, ordAges, ordKTs, r => r.vanus, r => state.levelMode === "grouped" ? r.ktGrp : r.keeletase);
    const ordRes = STATS.ordinalStats(matOrdVK);

    const trips = filtered.map(r => ({
      v: r.vanus, t: r.tekstityyp, k: state.levelMode === "grouped" ? r.ktGrp : r.keeletase, n: r.count
    }));
    const infoRes = STATS.info3D(trips);

    document.getElementById("kpi-v").textContent = stTK.valid ? `V = ${STATS.fmtNum(stTK.cramersV, 3)}` : (stVK.valid ? `V = ${STATS.fmtNum(stVK.cramersV, 3)}` : "–");
    document.getElementById("kpi-v-sub").textContent = infoRes.valid
      ? `Ühine seletatud entroopia U(K|V,T) = ${STATS.fmtNum(infoRes.pctVT, 1)}%`
      : "Vali vähemalt 2 kategooriat";

    renderStatBoxes(stVK, ordRes, stTK, stVT, infoRes);

    CHARTS.renderHorizDist(
      document.getElementById("chart-dist-age"),
      AGE_ORDER.filter(k => state.selectedAge.has(k)).map(k => ({
        key: k, label: AGE_LABELS[k], count: ageCnt[k] || 0,
        basePct: baseN > 0 ? (100 * (baseAge[k] || 0)) / baseN : null
      })),
      totalN, () => "#3b82f6"
    );

    CHARTS.renderHorizDist(
      document.getElementById("chart-dist-tt"),
      TT_ORDER.filter(k => state.selectedTT.has(k) && ((ttCnt[k] || 0) > 0 || (baseTT[k] || 0) > 0))
        .sort((a, b) => (ttCnt[b] || 0) - (ttCnt[a] || 0))
        .map(k => ({
          key: k, label: TT_LABELS[k], count: ttCnt[k] || 0,
          basePct: baseN > 0 ? (100 * (baseTT[k] || 0)) / baseN : null
        })),
      totalN, (k) => k === "arvamuslugu" ? "#f43f5e" : "#3b82f6"
    );

    CHARTS.renderHorizDist(
      document.getElementById("chart-dist-kt"),
      ktKeys.filter(k => state.selectedKT.has(k)).map(k => ({
        key: k, label: k === "NA" ? "NA / tühi" : k, count: ktCnt[k] || 0,
        basePct: baseN > 0 ? (100 * (baseKT[k] || 0)) / baseN : null
      })),
      totalN, (k) => CHARTS.COL[k] || "#94a3b8"
    );

    const ttRows = activeTTs.map((t, idx) => ({
      origIdx: idx,
      key: t,
      label: `${t}`,
      total: stTK.rTot[idx],
      cShare: stTK.rTot[idx] > 0 ? activeKTs.reduce((s, k, j) => s + (k.startsWith("C") ? matTK[idx][j] : 0), 0) / stTK.rTot[idx] : 0
    }));
    if (state.sortTTBy === "c_share") ttRows.sort((a, b) => b.cShare - a.cShare || b.total - a.total);
    else ttRows.sort((a, b) => b.total - a.total);
    CHARTS.renderStacked100(document.getElementById("chart-tk-stacked"), ttRows, activeKTs, matTK);

    const ageRows = activeAges.map((a, idx) => ({
      origIdx: idx, key: a, label: AGE_LABELS[a], total: stVK.rTot[idx]
    }));
    CHARTS.renderAgeLevelTrend(
      document.getElementById("chart-vk-trend"),
      ageRows, activeKTs, matVK,
      state.levelMode === "grouped" && !state.selectedKT.has("NA")
    );

    if (state.heatmapMode === "tk") {
      CHARTS.renderHeatmap(document.getElementById("chart-heatmap"), activeTTs, activeKTs, matTK, stTK);
    } else if (state.heatmapMode === "vt") {
      CHARTS.renderHeatmap(document.getElementById("chart-heatmap"), activeTTs, activeAges.map(a => AGE_LABELS[a]), transpose(matVT), STATS.analyze2D(activeTTs, activeAges, transpose(matVT)));
    } else {
      CHARTS.renderHeatmap(document.getElementById("chart-heatmap"), activeAges.map(a => AGE_LABELS[a]), activeKTs, matVK, stVK);
    }

    const caRes = STATS.correspondenceAnalysis(activeTTs, activeKTs, matTK);
    CHARTS.renderCABiplot(document.getElementById("chart-ca"), caRes);

    renderExtraProfiles(filtered, totalN);
    renderCrossTable(filtered, activeAges, activeTTs, activeKTs, matVK, stVK, matTK, stTK, matVT, stVT);
  }

  function transpose(M) {
    if (!M.length) return [];
    return M[0].map((_, j) => M.map(row => row[j]));
  }

  function renderStatBoxes(stVK, ordRes, stTK, stVT, infoRes) {
    const box = document.getElementById("stat-boxes");
    const fmtStat = (st) => st.valid
      ? `<div class="stat-row"><span>Pearsoni χ² (df=${st.df})</span><span>${STATS.fmtNum(st.chi2, 2)} (p=${STATS.fmtP(st.p)})</span></div>
         <div class="stat-row"><span>Craméri V</span><span>${STATS.fmtNum(st.cramersV, 4)}</span></div>
         <div class="stat-row"><span>Theili U (veerg | rida)</span><span>${STATS.fmtNum(100 * st.uColGivenRow, 2)}%</span></div>`
      : `<div class="stat-row"><span>Staatus</span><span>Vajab ≥2×2 kategooriat</span></div>`;

    const ordHtml = ordRes.valid
      ? `<div class="stat-row"><span>Spearmani ρ</span><span>${ordRes.rho >= 0 ? "+" : ""}${STATS.fmtNum(ordRes.rho, 4)} (p=${STATS.fmtP(ordRes.pRho)})</span></div>
         <div class="stat-row"><span>Goodman-Kruskal γ / τb</span><span>${STATS.fmtNum(ordRes.gamma, 3)} / ${STATS.fmtNum(ordRes.tauB, 3)}</span></div>
         <div class="stat-row"><span>Kruskal-Wallis H</span><span>${STATS.fmtNum(ordRes.kwH, 2)} (p=${STATS.fmtP(ordRes.kwP)})</span></div>`
      : `<div class="stat-row"><span>Järjestustest</span><span>Vajab ≥2 vanust ja taset</span></div>`;

    box.innerHTML = `
      <div class="stat-box">
        <h4>Vanus × Keeletase</h4>
        ${fmtStat(stVK)}
        ${ordHtml}
      </div>
      <div class="stat-box">
        <h4>Tekstitüüp × Keeletase</h4>
        ${fmtStat(stTK)}
        <div class="stat-row"><span>Tõepära suhe G²</span><span>${stTK.valid ? STATS.fmtNum(stTK.g2, 2) : "–"}</span></div>
      </div>
      <div class="stat-box">
        <h4>Vanus × Tekstitüüp</h4>
        ${fmtStat(stVT)}
        <div class="stat-row"><span>Tõepära suhe G²</span><span>${stVT.valid ? STATS.fmtNum(stVT.g2, 2) : "–"}</span></div>
      </div>
    `;

    const strip = document.getElementById("info-strip");
    if (infoRes.valid && infoRes.Hk > 0) {
      strip.innerHTML = `
        <div class="info-item">Entroopia H(keeletase): <b>${STATS.fmtNum(infoRes.Hk, 3)} bitti</b></div>
        <div class="info-item">Vanus I(V;K): <b>${STATS.fmtNum(infoRes.pctV, 2)}%</b></div>
        <div class="info-item">Tekstitüüp I(T;K): <b>${STATS.fmtNum(infoRes.pctT, 2)}%</b></div>
        <div class="info-item">Vanus antud tüübil I(V;K|T): <b>${STATS.fmtNum(infoRes.IvkGivenT, 4)} b</b></div>
        <div class="info-item">Ühiselt seletatud U(K|V,T): <b>${STATS.fmtNum(infoRes.pctVT, 2)}%</b></div>
        <div class="info-item">Interaktsiooni-info I(V;T;K): <b>${infoRes.Ivtk >= 0 ? "+" : ""}${STATS.fmtNum(infoRes.Ivtk, 4)} b</b></div>
      `;
    } else {
      strip.innerHTML = `<div class="info-item">Entroopia ja vastastikuse informatsiooni jaoks vali vähemalt kaks keeletaset.</div>`;
    }
  }

  function renderExtraProfiles(filtered, totalN) {
    const countCol = (key, topN = 6) => {
      const m = {};
      for (const r of filtered) m[r[key]] = (m[r[key]] || 0) + r.count;
      return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, topN).map(([k, v]) => ({
        key: k, label: k === "NA" ? "NA / tühi" : k, count: v
      }));
    };
    CHARTS.renderHorizDist(document.getElementById("extra-emakeel"), countCol("emakeel", 7), totalN, () => "#0ea5e9");
    CHARTS.renderHorizDist(document.getElementById("extra-haridus"), countCol("haridus", 6), totalN, () => "#8b5cf6");
    CHARTS.renderHorizDist(document.getElementById("extra-abivahendid"), countCol("abivahendid", 5), totalN, (k) => k === "jah" ? "#10b981" : (k === "ei" ? "#f59e0b" : "#94a3b8"));
  }

  function renderCrossTable(filtered, activeAges, activeTTs, activeKTs, matVK, stVK, matTK, stTK, matVT, stVT) {
    const wrap = document.getElementById("table-wrap");
    let rowLabels, colLabels, mat, st;
    if (state.tableTab === "vk") {
      rowLabels = activeAges.map(a => AGE_LABELS[a]);
      colLabels = activeKTs;
      mat = matVK; st = stVK;
    } else if (state.tableTab === "tk") {
      rowLabels = activeTTs;
      colLabels = activeKTs;
      mat = matTK; st = stTK;
    } else if (state.tableTab === "vt") {
      rowLabels = activeTTs;
      colLabels = activeAges.map(a => AGE_LABELS[a]);
      mat = transpose(matVT);
      st = STATS.analyze2D(activeTTs, activeAges, mat);
    } else if (state.tableTab === "kt9") {
      const rawKTs = KT_RAW_ORDER.filter(k => filtered.some(r => r.keeletase === k));
      rowLabels = activeAges.map(a => AGE_LABELS[a]);
      colLabels = rawKTs;
      mat = buildMatrix(filtered, activeAges, rawKTs, r => r.vanus, r => r.keeletase);
      st = STATS.analyze2D(activeAges, rawKTs, mat);
    } else {
      const emCnt = {};
      for (const r of filtered) emCnt[r.emakeel] = (emCnt[r.emakeel] || 0) + r.count;
      const topEm = Object.keys(emCnt).sort((a, b) => emCnt[b] - emCnt[a]).slice(0, 10);
      rowLabels = topEm;
      colLabels = activeKTs;
      mat = buildMatrix(filtered, topEm, activeKTs, r => r.emakeel, r => state.levelMode === "grouped" ? r.ktGrp : r.keeletase);
      st = STATS.analyze2D(topEm, activeKTs, mat);
    }

    if (!rowLabels.length || !colLabels.length) {
      wrap.innerHTML = `<div class="chart-empty">Tabelis pole aktiivse valiku korral andmeid.</div>`;
      return;
    }

    let html = `<table class="data-table"><thead><tr><th>Kategooria</th>`;
    for (const c of colLabels) html += `<th>${c}</th>`;
    html += `<th>Kokku</th></tr></thead><tbody>`;

    for (let i = 0; i < rowLabels.length; i++) {
      html += `<tr><td>${rowLabels[i]}</td>`;
      for (let j = 0; j < colLabels.length; j++) {
        const val = mat[i][j] || 0;
        let cellText = val;
        let bgStyle = "";
        if (state.tableMetric === "row_pct") {
          cellText = st.rTot[i] > 0 ? `${((100 * val) / st.rTot[i]).toFixed(1).replace(".", ",")}%` : "0%";
        } else if (state.tableMetric === "col_pct") {
          cellText = st.cTot[j] > 0 ? `${((100 * val) / st.cTot[j]).toFixed(1).replace(".", ",")}%` : "0%";
        } else if (state.tableMetric === "resid") {
          if (st.valid) {
            const z = st.resid[i][j];
            cellText = `${z >= 0 ? "+" : ""}${z.toFixed(2).replace(".", ",")}`;
            const bg = CHARTS.residColor(z);
            const tc = Math.abs(z) > 6.2 ? "#fff" : "#0f172a";
            bgStyle = ` style="background:${bg};color:${tc};font-weight:600;"`;
          } else {
            cellText = "–";
          }
        }
        html += `<td${bgStyle}>${cellText}</td>`;
      }
      html += `<td><b>${st.rTot[i]}</b></td></tr>`;
    }
    html += `<tr class="total-row"><td>Kokku</td>`;
    for (let j = 0; j < colLabels.length; j++) html += `<td>${st.cTot[j]}</td>`;
    html += `<td>${st.N}</td></tr></tbody></table>`;
    wrap.innerHTML = html;
  }

  document.getElementById("sidebar").addEventListener("change", (e) => {
    const inp = e.target;
    if (inp.id === "anim-speed") {
      CHARTS.setAnimDuration(Number(inp.value));
      return;
    }
    if (inp.id === "chk-l2") {
      state.l2Only = inp.checked;
      updateAll();
      return;
    }
    const dim = inp.dataset.dim;
    if (!dim) return;
    const set = dim === "age" ? state.selectedAge : (dim === "tt" ? state.selectedTT : state.selectedKT);
    if (inp.checked) set.add(inp.value);
    else set.delete(inp.value);
    updateAll();
  });

  document.querySelectorAll("[data-action]").forEach(btn => {
    btn.addEventListener("click", () => {
      const act = btn.dataset.action;
      if (act === "age-all") state.selectedAge = new Set(AGE_ORDER.filter(x => x !== "NA"));
      if (act === "age-none") state.selectedAge = new Set();
      if (act === "tt-all") state.selectedTT = new Set(TT_ORDER.filter(x => x !== "NA"));
      if (act === "tt-none") state.selectedTT = new Set();
      if (act === "kt-all") state.selectedKT = new Set(getKTList().filter(x => x !== "NA"));
      if (act === "kt-none") state.selectedKT = new Set();
      updateAll();
    });
  });

  document.querySelectorAll("[data-level-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.levelMode;
      if (mode === state.levelMode) return;
      state.levelMode = mode;
      document.querySelectorAll("[data-level-mode]").forEach(b => b.classList.toggle("active", b.dataset.levelMode === mode));
      if (mode === "raw") {
        const next = new Set();
        if (state.selectedKT.has("A")) ["A", "A1", "A2"].forEach(x => next.add(x));
        if (state.selectedKT.has("B")) ["B", "B1", "B2"].forEach(x => next.add(x));
        if (state.selectedKT.has("C")) ["C", "C1", "C2"].forEach(x => next.add(x));
        if (state.selectedKT.has("NA")) next.add("NA");
        state.selectedKT = next;
      } else {
        const next = new Set();
        for (const k of state.selectedKT) next.add(k === "NA" ? "NA" : k[0]);
        state.selectedKT = next;
      }
      updateAll();
    });
  });

  document.getElementById("btn-switch-l2").addEventListener("click", () => {
    state.l2Only = true;
    document.getElementById("chk-l2").checked = true;
    updateAll();
  });

  document.querySelectorAll("[data-preset]").forEach(btn => {
    btn.addEventListener("click", () => {
      const p = btn.dataset.preset;
      state.levelMode = "grouped";
      document.querySelectorAll("[data-level-mode]").forEach(b => b.classList.toggle("active", b.dataset.levelMode === "grouped"));
      if (p === "all3") {
        state.l2Only = false;
        state.selectedAge = new Set(["kuni18", "kuni26", "kuni40", "41plus"]);
        state.selectedTT = new Set(TT_ORDER.filter(x => x !== "NA"));
        state.selectedKT = new Set(["A", "B", "C"]);
      } else if (p === "l2") {
        state.l2Only = true;
        state.selectedAge = new Set(["kuni18", "kuni26", "kuni40", "41plus"]);
        state.selectedTT = new Set(TT_ORDER.filter(x => x !== "NA"));
        state.selectedKT = new Set(["A", "B", "C"]);
      } else if (p === "older-l2") {
        state.l2Only = true;
        state.selectedAge = new Set(["kuni40", "41plus"]);
        state.selectedTT = new Set(TT_ORDER.filter(x => x !== "NA"));
        state.selectedKT = new Set(["A", "B", "C"]);
      } else if (p === "young") {
        state.l2Only = true;
        state.selectedAge = new Set(["kuni18", "kuni26"]);
        state.selectedTT = new Set(TT_ORDER.filter(x => x !== "NA"));
        state.selectedKT = new Set(["A", "B", "C"]);
      } else if (p === "c-level") {
        state.l2Only = true;
        state.selectedAge = new Set(["kuni18", "kuni26", "kuni40", "41plus"]);
        state.selectedTT = new Set(TT_ORDER.filter(x => x !== "NA"));
        state.selectedKT = new Set(["C"]);
      } else if (p === "full12724") {
        state.l2Only = false;
        state.selectedAge = new Set(AGE_ORDER);
        state.selectedTT = new Set(TT_ORDER);
        state.selectedKT = new Set(KT_GRP_ORDER);
      }
      document.getElementById("chk-l2").checked = state.l2Only;
      updateAll();
    });
  });

  document.querySelectorAll("[data-hm]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.heatmapMode = btn.dataset.hm;
      document.querySelectorAll("[data-hm]").forEach(b => b.classList.toggle("active", b === btn));
      updateAll();
    });
  });

  document.querySelectorAll("[data-sort-tt]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.sortTTBy = btn.dataset.sortTt;
      document.querySelectorAll("[data-sort-tt]").forEach(b => b.classList.toggle("active", b === btn));
      updateAll();
    });
  });

  document.querySelectorAll("[data-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.tableTab = btn.dataset.tab;
      document.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("active", b === btn));
      updateAll();
    });
  });

  document.querySelectorAll("[data-metric]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.tableMetric = btn.dataset.metric;
      document.querySelectorAll("[data-metric]").forEach(b => b.classList.toggle("active", b === btn));
      updateAll();
    });
  });

  updateAll();
})();
