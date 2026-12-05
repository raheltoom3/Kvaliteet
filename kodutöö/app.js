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

  const AVANG_ORDER = [
    "sitsiilia", "lippugambiit", "muu", "itaalia", "london", "nimzoindia",
    "prantsuse", "karokann", "hispaania", "kuningagambiit", "india", "hippo", "NA"
  ];
  const AVANG_LABELS = {
    sitsiilia: "Sitsiilia kaitse",
    lippugambiit: "Lipugambiit",
    muu: "Muu avang",
    itaalia: "Itaalia avang",
    london: "Londoni süsteem",
    nimzoindia: "Nimzo-India kaitse",
    prantsuse: "Prantsuse kaitse",
    karokann: "Caro-Kann",
    hispaania: "Hispaania avang",
    kuningagambiit: "Kuningagambiit",
    india: "Kuninga-India",
    hippo: "Hippopotamus (harv)",
    NA: "NA / tühi"
  };

  const KT_GRP_ORDER = ["A", "B", "C", "NA"];
  const KT_RAW_ORDER = ["A", "A1", "A2", "B", "B1", "B2", "C", "C1", "C2", "NA"];

  const colIdx = {};
  DATA.cols.forEach((c, i) => { colIdx[c] = i; });

  function normVal(v) { return (v === "" || v === "NA") ? "NA" : v; }
  function ktGroup(v) {
    if (v === "NA" || v === "") return "NA";
    if (v.startsWith("A")) return "A";
    if (v.startsWith("B")) return "B";
    if (v.startsWith("C")) return "C";
    return "NA";
  }

  const RECORDS = DATA.rows.map(tup => {
    const allikas = normVal(DATA.dicts.allikas[tup[colIdx.allikas]]);
    const variant = normVal(DATA.dicts.variant[tup[colIdx.variant]]);
    const avang = normVal(DATA.dicts.avang[tup[colIdx.avang]]);
    const piirkond = normVal(DATA.dicts.piirkond[tup[colIdx.piirkond]]);
    const taust = normVal(DATA.dicts.taust[tup[colIdx.taust]]);
    const vanus = normVal(DATA.dicts.vanus[tup[colIdx.vanus]]);
    const sugu = normVal(DATA.dicts.sugu[tup[colIdx.sugu]]);
    const ajaliik = normVal(DATA.dicts.ajaliik[tup[colIdx.ajaliik]]);
    const mangukoht = normVal(DATA.dicts.mangukoht[tup[colIdx.mangukoht]]);
    const mangutase = normVal(DATA.dicts.mangutase[tup[colIdx.mangutase]]);
    const haridus = normVal(DATA.dicts.haridus[tup[colIdx.haridus]]);
    const abivahendid = normVal(DATA.dicts.abivahendid[tup[colIdx.abivahendid]]);
    const count = tup[tup.length - 1];
    const isAmateur = (allikas !== "cGMArhiiv" && taust !== "suurmeister" && taust !== "treener");
    return {
      allikas, variant, avang, piirkond, taust, vanus, sugu,
      ajaliik, mangukoht, mangutase, ktGrp: ktGroup(mangutase),
      haridus, abivahendid, count, isAmateur
    };
  });

  const ABS_TOTAL = { age: {}, avang: {}, ktGrp: {}, ktRaw: {} };
  for (const r of RECORDS) {
    ABS_TOTAL.age[r.vanus] = (ABS_TOTAL.age[r.vanus] || 0) + r.count;
    ABS_TOTAL.avang[r.avang] = (ABS_TOTAL.avang[r.avang] || 0) + r.count;
    ABS_TOTAL.ktGrp[r.ktGrp] = (ABS_TOTAL.ktGrp[r.ktGrp] || 0) + r.count;
    ABS_TOTAL.ktRaw[r.mangutase] = (ABS_TOTAL.ktRaw[r.mangutase] || 0) + r.count;
  }

  const state = {
    amateurOnly: false,
    levelMode: "grouped",
    selectedAge: new Set(["kuni18", "kuni26", "kuni40", "41plus"]),
    selectedAvang: new Set(AVANG_ORDER.filter(x => x !== "NA")),
    selectedKT: new Set(["A", "B", "C"]),
    heatmapMode: "tk",
    sortBy: "c_share",
    tableTab: "vk",
    tableMetric: "count"
  };

  const tooltip = document.getElementById("chart-tooltip");
  document.addEventListener("mousemove", (e) => {
    const t = e.target.closest(".tip-target");
    if (t && t.dataset.tip) {
      tooltip.textContent = t.dataset.tip;
      tooltip.style.display = "block";
      tooltip.style.left = Math.min(window.innerWidth - 335, e.clientX + 12) + "px";
      tooltip.style.top = Math.min(window.innerHeight - 60, e.clientY + 12) + "px";
    } else {
      tooltip.style.display = "none";
    }
  });

  function getKTList() { return state.levelMode === "grouped" ? KT_GRP_ORDER : KT_RAW_ORDER; }
  function recordMatchesKT(r) { return state.selectedKT.has(state.levelMode === "grouped" ? r.ktGrp : r.mangutase); }
  function getFilteredRecords() {
    return RECORDS.filter(r => {
      if (state.amateurOnly && !r.isAmateur) return false;
      if (!state.selectedAge.has(r.vanus)) return false;
      if (!state.selectedAvang.has(r.avang)) return false;
      if (!recordMatchesKT(r)) return false;
      return true;
    });
  }
  function fmtInt(n) { return (n || 0).toLocaleString("et-EE"); }

  function renderPills() {
    const ageOther = {}, avOther = {}, ktOther = {};
    for (const r of RECORDS) {
      if (state.amateurOnly && !r.isAmateur) continue;
      const mAge = state.selectedAge.has(r.vanus);
      const mAv = state.selectedAvang.has(r.avang);
      const mKT = recordMatchesKT(r);
      const kv = state.levelMode === "grouped" ? r.ktGrp : r.mangutase;
      if (mAv && mKT) ageOther[r.vanus] = (ageOther[r.vanus] || 0) + r.count;
      if (mAge && mKT) avOther[r.avang] = (avOther[r.avang] || 0) + r.count;
      if (mAge && mAv) ktOther[kv] = (ktOther[kv] || 0) + r.count;
    }

    const makePill = (dim, val, label, matched, totalAll, act, extraCls = "") => {
      const tip = `${label}: muude filtrite tõttu arvestatakse ${fmtInt(matched)} partiid; kogu failis on seda väärtust üldse ${fmtInt(totalAll)}.`;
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

    document.getElementById("pills-tt").innerHTML = AVANG_ORDER.map(v =>
      makePill("tt", v, AVANG_LABELS[v], avOther[v] || 0, ABS_TOTAL.avang[v] || 0, state.selectedAvang.has(v))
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
      const i = rMap[rowFn(r)], j = cMap[colFn(r)];
      if (i !== undefined && j !== undefined) mat[i][j] += r.count;
    }
    return mat;
  }

  function transpose(M) { return M.length ? M[0].map((_, j) => M.map(row => row[j])) : []; }

  function updateAll() {
    renderPills();
    const filtered = getFilteredRecords();

    let totalN = 0, amN = 0, gmN = 0, m960N = 0;
    const ageCnt = {}, avCnt = {}, ktCnt = {}, ktGrpCnt = {};
    for (const r of filtered) {
      totalN += r.count;
      if (r.isAmateur) amN += r.count;
      if (r.allikas === "cGMArhiiv") gmN += r.count;
      if (r.variant === "male960") m960N += r.count;
      ageCnt[r.vanus] = (ageCnt[r.vanus] || 0) + r.count;
      avCnt[r.avang] = (avCnt[r.avang] || 0) + r.count;
      const kv = state.levelMode === "grouped" ? r.ktGrp : r.mangutase;
      ktCnt[kv] = (ktCnt[kv] || 0) + r.count;
      ktGrpCnt[r.ktGrp] = (ktGrpCnt[r.ktGrp] || 0) + r.count;
    }

    let baseN = 0; const baseAge = {}, baseAv = {}, baseKT = {};
    for (const r of RECORDS) {
      if (state.amateurOnly && !r.isAmateur) continue;
      baseN += r.count;
      baseAge[r.vanus] = (baseAge[r.vanus] || 0) + r.count;
      baseAv[r.avang] = (baseAv[r.avang] || 0) + r.count;
      const kv = state.levelMode === "grouped" ? r.ktGrp : r.mangutase;
      baseKT[kv] = (baseKT[kv] || 0) + r.count;
    }

    const alertBox = document.getElementById("simpson-alert");
    if (!state.amateurOnly && gmN > 0) {
      alertBox.classList.remove("hidden");
      document.getElementById("simpson-msg").innerHTML =
        `<strong>Tähelepanu (Simpsoni paradoks):</strong> valikus on <b>${gmN}</b> suurmeistrite arhiivipartiid (<code>cGMArhiiv</code>, C2-tase), mis koonduvad vanematesse rühmadesse ja muudavad vanuse–mängutaseme seose U-kujuliseks.`;
    } else {
      alertBox.classList.add("hidden");
    }

    document.getElementById("kpi-n").textContent = fmtInt(totalN);
    document.getElementById("kpi-n-sub").textContent =
      `${((100 * totalN) / DATA.totalRows).toFixed(1).replace(".", ",")}% kogu failist (${fmtInt(DATA.totalRows)}) · Harrastajad: ${fmtInt(amN)}` +
      (m960N > 0 ? ` · Male960: ${m960N}` : "");

    const abcTotal = (ktGrpCnt.A || 0) + (ktGrpCnt.B || 0) + (ktGrpCnt.C || 0);
    if (abcTotal > 0) {
      const topKT = ["A", "B", "C"].sort((x, y) => (ktGrpCnt[y] || 0) - (ktGrpCnt[x] || 0))[0];
      const meanIdx = ((ktGrpCnt.A || 0) * 1 + (ktGrpCnt.B || 0) * 2 + (ktGrpCnt.C || 0) * 3) / abcTotal;
      document.getElementById("kpi-kt").textContent = `${topKT}-tase (${((100 * (ktGrpCnt[topKT] || 0)) / abcTotal).toFixed(1).replace(".", ",")}%)`;
      document.getElementById("kpi-kt-sub").textContent =
        `Keskmine indeks: ${meanIdx.toFixed(2).replace(".", ",")} (1=A..3=C) · A:${ktGrpCnt.A || 0} B:${ktGrpCnt.B || 0} C:${ktGrpCnt.C || 0}`;
    } else {
      document.getElementById("kpi-kt").textContent = "NA / puudub";
      document.getElementById("kpi-kt-sub").textContent = "Valikus puudub märgitud mängutase";
    }

    const topAv = Object.keys(avCnt).sort((a, b) => avCnt[b] - avCnt[a])[0];
    const topAge = Object.keys(ageCnt).sort((a, b) => ageCnt[b] - ageCnt[a])[0];
    document.getElementById("kpi-top").textContent = topAv ? `${topAv}` : "–";
    document.getElementById("kpi-top-sub").textContent = topAv
      ? `${((100 * avCnt[topAv]) / totalN).toFixed(1).replace(".", ",")}% · Peamine vanus: ${topAge} (${((100 * ageCnt[topAge]) / totalN).toFixed(1).replace(".", ",")}%)`
      : "Vali vähemalt üks filter";

    const activeAges = AGE_ORDER.filter(k => (ageCnt[k] || 0) > 0);
    const activeAvs = AVANG_ORDER.filter(k => (avCnt[k] || 0) > 0);
    const ktKeys = getKTList();
    const activeKTs = ktKeys.filter(k => (ktCnt[k] || 0) > 0);

    const matVK = buildMatrix(filtered, activeAges, activeKTs, r => r.vanus, r => state.levelMode === "grouped" ? r.ktGrp : r.mangutase);
    const matTK = buildMatrix(filtered, activeAvs, activeKTs, r => r.avang, r => state.levelMode === "grouped" ? r.ktGrp : r.mangutase);
    const matVT = buildMatrix(filtered, activeAges, activeAvs, r => r.vanus, r => r.avang);

    const stVK = STATS.analyze2D(activeAges, activeKTs, matVK);
    const stTK = STATS.analyze2D(activeAvs, activeKTs, matTK);
    const stVT = STATS.analyze2D(activeAges, activeAvs, matVT);

    const ordAges = ["kuni18", "kuni26", "kuni40", "41plus"].filter(k => (ageCnt[k] || 0) > 0);
    const ordKTs = (state.levelMode === "grouped" ? ["A", "B", "C"] : ["A", "A1", "A2", "B", "B1", "B2", "C", "C1", "C2"]).filter(k => (ktCnt[k] || 0) > 0);
    const ordRes = STATS.ordinalStats(buildMatrix(filtered, ordAges, ordKTs, r => r.vanus, r => state.levelMode === "grouped" ? r.ktGrp : r.mangutase));
    const infoRes = STATS.info3D(filtered.map(r => ({ v: r.vanus, t: r.avang, k: state.levelMode === "grouped" ? r.ktGrp : r.mangutase, n: r.count })));

    document.getElementById("kpi-v").textContent = stTK.valid ? `V = ${STATS.fmtNum(stTK.cramersV, 3)}` : (stVK.valid ? `V = ${STATS.fmtNum(stVK.cramersV, 3)}` : "–");
    document.getElementById("kpi-v-sub").textContent = infoRes.valid ? `Ühine seletatud entroopia U(K|V,A) = ${STATS.fmtNum(infoRes.pctVT, 1)}%` : "Vali vähemalt 2 kategooriat";

    renderStatBoxes(stVK, ordRes, stTK, stVT, infoRes);

    CHARTS.renderHorizDist(
      document.getElementById("chart-dist-age"),
      AGE_ORDER.filter(k => state.selectedAge.has(k)).map(k => ({
        key: k, label: AGE_LABELS[k], count: ageCnt[k] || 0, basePct: baseN > 0 ? (100 * (baseAge[k] || 0)) / baseN : null
      })), totalN, () => "#3b82f6"
    );

    CHARTS.renderHorizDist(
      document.getElementById("chart-dist-tt"),
      AVANG_ORDER.filter(k => state.selectedAvang.has(k) && ((avCnt[k] || 0) > 0 || (baseAv[k] || 0) > 0))
        .sort((a, b) => (avCnt[b] || 0) - (avCnt[a] || 0))
        .map(k => ({
          key: k, label: k, count: avCnt[k] || 0, basePct: baseN > 0 ? (100 * (baseAv[k] || 0)) / baseN : null
        })), totalN, (k) => k === "nimzoindia" ? "#f43f5e" : "#3b82f6"
    );

    CHARTS.renderHorizDist(
      document.getElementById("chart-dist-kt"),
      ktKeys.filter(k => state.selectedKT.has(k)).map(k => ({
        key: k, label: k === "NA" ? "NA / tühi" : k, count: ktCnt[k] || 0, basePct: baseN > 0 ? (100 * (baseKT[k] || 0)) / baseN : null
      })), totalN, (k) => CHARTS.COL[k] || "#94a3b8"
    );

    const avRows = activeAvs.map((t, idx) => ({
      origIdx: idx, key: t, label: t, total: stTK.rTot[idx],
      cShare: stTK.rTot[idx] > 0 ? activeKTs.reduce((s, k, j) => s + (k.startsWith("C") ? matTK[idx][j] : 0), 0) / stTK.rTot[idx] : 0
    }));
    if (state.sortBy === "c_share") avRows.sort((a, b) => b.cShare - a.cShare || b.total - a.total);
    else avRows.sort((a, b) => b.total - a.total);
    CHARTS.renderStacked100(document.getElementById("chart-tk-stacked"), avRows, activeKTs, matTK);

    CHARTS.renderAgeLevelTrend(
      document.getElementById("chart-vk-trend"),
      activeAges.map((a, idx) => ({ origIdx: idx, key: a, label: AGE_LABELS[a], total: stVK.rTot[idx] })),
      activeKTs, matVK, state.levelMode === "grouped" && !state.selectedKT.has("NA")
    );

    if (state.heatmapMode === "tk") {
      CHARTS.renderHeatmap(document.getElementById("chart-heatmap"), activeAvs, activeKTs, matTK, stTK);
    } else if (state.heatmapMode === "vt") {
      CHARTS.renderHeatmap(document.getElementById("chart-heatmap"), activeAvs, activeAges.map(a => AGE_LABELS[a]), transpose(matVT), STATS.analyze2D(activeAvs, activeAges, transpose(matVT)));
    } else {
      CHARTS.renderHeatmap(document.getElementById("chart-heatmap"), activeAges.map(a => AGE_LABELS[a]), activeKTs, matVK, stVK);
    }

    CHARTS.renderCABiplot(document.getElementById("chart-ca"), STATS.correspondenceAnalysis(activeAvs, activeKTs, matTK));

    const countCol = (key, topN = 6) => {
      const m = {};
      for (const r of filtered) m[r[key]] = (m[r[key]] || 0) + r.count;
      return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, topN).map(([k, v]) => ({
        key: k, label: k === "NA" ? "NA / tühi" : k, count: v
      }));
    };
    CHARTS.renderHorizDist(document.getElementById("extra-emakeel"), countCol("ajaliik", 6), totalN, () => "#0ea5e9");
    CHARTS.renderHorizDist(document.getElementById("extra-haridus"), countCol("mangukoht", 6), totalN, () => "#8b5cf6");
    CHARTS.renderHorizDist(document.getElementById("extra-abivahendid"), countCol("abivahendid", 5), totalN, (k) => k === "jah" ? "#10b981" : (k === "ei" ? "#f59e0b" : "#94a3b8"));

    renderCrossTable(filtered, activeAges, activeAvs, activeKTs, matVK, stVK, matTK, stTK, matVT, stVT);
  }

  function renderStatBoxes(stVK, ordRes, stTK, stVT, infoRes) {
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

    document.getElementById("stat-boxes").innerHTML = `
      <div class="stat-box"><h4>Vanus × Mängutase</h4>${fmtStat(stVK)}${ordHtml}</div>
      <div class="stat-box"><h4>Avang × Mängutase</h4>${fmtStat(stTK)}<div class="stat-row"><span>Tõepära suhe G²</span><span>${stTK.valid ? STATS.fmtNum(stTK.g2, 2) : "–"}</span></div></div>
      <div class="stat-box"><h4>Vanus × Avang</h4>${fmtStat(stVT)}<div class="stat-row"><span>Tõepära suhe G²</span><span>${stVT.valid ? STATS.fmtNum(stVT.g2, 2) : "–"}</span></div></div>`;

    document.getElementById("info-strip").innerHTML = (infoRes.valid && infoRes.Hk > 0)
      ? `<div class="info-item">Entroopia H(mängutase): <b>${STATS.fmtNum(infoRes.Hk, 3)} bitti</b></div>
         <div class="info-item">Vanus I(V;K): <b>${STATS.fmtNum(infoRes.pctV, 2)}%</b></div>
         <div class="info-item">Avang I(A;K): <b>${STATS.fmtNum(infoRes.pctT, 2)}%</b></div>
         <div class="info-item">Vanus antud avangul I(V;K|A): <b>${STATS.fmtNum(infoRes.IvkGivenT, 4)} b</b></div>
         <div class="info-item">Ühiselt seletatud U(K|V,A): <b>${STATS.fmtNum(infoRes.pctVT, 2)}%</b></div>
         <div class="info-item">Interaktsiooni-info I(V;A;K): <b>${infoRes.Ivtk >= 0 ? "+" : ""}${STATS.fmtNum(infoRes.Ivtk, 4)} b</b></div>`
      : `<div class="info-item">Entroopia ja vastastikuse informatsiooni jaoks vali vähemalt kaks mängutaset.</div>`;
  }

  function renderCrossTable(filtered, activeAges, activeAvs, activeKTs, matVK, stVK, matTK, stTK, matVT) {
    const wrap = document.getElementById("table-wrap");
    let rowLabels, colLabels, mat, st;
    if (state.tableTab === "vk") { rowLabels = activeAges.map(a => AGE_LABELS[a]); colLabels = activeKTs; mat = matVK; st = stVK; }
    else if (state.tableTab === "tk") { rowLabels = activeAvs; colLabels = activeKTs; mat = matTK; st = stTK; }
    else if (state.tableTab === "vt") { rowLabels = activeAvs; colLabels = activeAges.map(a => AGE_LABELS[a]); mat = transpose(matVT); st = STATS.analyze2D(activeAvs, activeAges, mat); }
    else if (state.tableTab === "kt9") {
      const rawKTs = KT_RAW_ORDER.filter(k => filtered.some(r => r.mangutase === k));
      rowLabels = activeAges.map(a => AGE_LABELS[a]); colLabels = rawKTs;
      mat = buildMatrix(filtered, activeAges, rawKTs, r => r.vanus, r => r.mangutase);
      st = STATS.analyze2D(activeAges, rawKTs, mat);
    } else {
      const ac = {}; for (const r of filtered) ac[r.ajaliik] = (ac[r.ajaliik] || 0) + r.count;
      const topA = Object.keys(ac).sort((a, b) => ac[b] - ac[a]).slice(0, 8);
      rowLabels = topA; colLabels = activeKTs;
      mat = buildMatrix(filtered, topA, activeKTs, r => r.ajaliik, r => state.levelMode === "grouped" ? r.ktGrp : r.mangutase);
      st = STATS.analyze2D(topA, activeKTs, mat);
    }
    if (!rowLabels.length || !colLabels.length) { wrap.innerHTML = `<div class="chart-empty">Tabelis pole andmeid.</div>`; return; }
    let html = `<table class="data-table"><thead><tr><th>Kategooria</th>${colLabels.map(c => `<th>${c}</th>`).join("")}<th>Kokku</th></tr></thead><tbody>`;
    for (let i = 0; i < rowLabels.length; i++) {
      html += `<tr><td>${rowLabels[i]}</td>`;
      for (let j = 0; j < colLabels.length; j++) {
        const val = mat[i][j] || 0;
        let cellText = val, bgStyle = "";
        if (state.tableMetric === "row_pct") cellText = st.rTot[i] ? `${((100 * val) / st.rTot[i]).toFixed(1).replace(".", ",")}%` : "0%";
        else if (state.tableMetric === "col_pct") cellText = st.cTot[j] ? `${((100 * val) / st.cTot[j]).toFixed(1).replace(".", ",")}%` : "0%";
        else if (state.tableMetric === "resid") {
          if (st.valid) {
            const z = st.resid[i][j];
            cellText = `${z >= 0 ? "+" : ""}${z.toFixed(2).replace(".", ",")}`;
            bgStyle = ` style="background:${CHARTS.residColor(z)};color:${Math.abs(z) > 6.2 ? "#fff" : "#0f172a"};font-weight:600;"`;
          } else cellText = "–";
        }
        html += `<td${bgStyle}>${cellText}</td>`;
      }
      html += `<td><b>${st.rTot[i]}</b></td></tr>`;
    }
    html += `<tr class="total-row"><td>Kokku</td>${st.cTot.map(c => `<td>${c}</td>`).join("")}<td>${st.N}</td></tr></tbody></table>`;
    wrap.innerHTML = html;
  }

  document.getElementById("sidebar").addEventListener("change", (e) => {
    const inp = e.target;
    if (inp.id === "anim-speed") { CHARTS.setAnimDuration(Number(inp.value)); return; }
    if (inp.id === "chk-l2") { state.amateurOnly = inp.checked; updateAll(); return; }
    const dim = inp.dataset.dim; if (!dim) return;
    const set = dim === "age" ? state.selectedAge : (dim === "tt" ? state.selectedAvang : state.selectedKT);
    if (inp.checked) set.add(inp.value); else set.delete(inp.value);
    updateAll();
  });

  document.querySelectorAll("[data-action]").forEach(btn => btn.addEventListener("click", () => {
    const a = btn.dataset.action;
    if (a === "age-all") state.selectedAge = new Set(AGE_ORDER.filter(x => x !== "NA"));
    if (a === "age-none") state.selectedAge = new Set();
    if (a === "tt-all") state.selectedAvang = new Set(AVANG_ORDER.filter(x => x !== "NA"));
    if (a === "tt-none") state.selectedAvang = new Set();
    if (a === "kt-all") state.selectedKT = new Set(getKTList().filter(x => x !== "NA"));
    if (a === "kt-none") state.selectedKT = new Set();
    updateAll();
  }));

  document.querySelectorAll("[data-level-mode]").forEach(btn => btn.addEventListener("click", () => {
    const mode = btn.dataset.levelMode; if (mode === state.levelMode) return;
    state.levelMode = mode;
    document.querySelectorAll("[data-level-mode]").forEach(b => b.classList.toggle("active", b.dataset.levelMode === mode));
    const next = new Set();
    if (mode === "raw") {
      if (state.selectedKT.has("A")) ["A", "A1", "A2"].forEach(x => next.add(x));
      if (state.selectedKT.has("B")) ["B", "B1", "B2"].forEach(x => next.add(x));
      if (state.selectedKT.has("C")) ["C", "C1", "C2"].forEach(x => next.add(x));
      if (state.selectedKT.has("NA")) next.add("NA");
    } else {
      for (const k of state.selectedKT) next.add(k === "NA" ? "NA" : k[0]);
    }
    state.selectedKT = next;
    updateAll();
  }));

  document.getElementById("btn-switch-l2").addEventListener("click", () => {
    state.amateurOnly = true; document.getElementById("chk-l2").checked = true; updateAll();
  });

  document.querySelectorAll("[data-preset]").forEach(btn => btn.addEventListener("click", () => {
    const p = btn.dataset.preset;
    state.levelMode = "grouped";
    document.querySelectorAll("[data-level-mode]").forEach(b => b.classList.toggle("active", b.dataset.levelMode === "grouped"));
    if (p === "all3") {
      state.amateurOnly = false;
      state.selectedAge = new Set(["kuni18", "kuni26", "kuni40", "41plus"]);
      state.selectedAvang = new Set(AVANG_ORDER.filter(x => x !== "NA"));
      state.selectedKT = new Set(["A", "B", "C"]);
    } else if (p === "amateur") {
      state.amateurOnly = true;
      state.selectedAge = new Set(["kuni18", "kuni26", "kuni40", "41plus"]);
      state.selectedAvang = new Set(AVANG_ORDER.filter(x => x !== "NA"));
      state.selectedKT = new Set(["A", "B", "C"]);
    } else if (p === "older") {
      state.amateurOnly = true;
      state.selectedAge = new Set(["kuni40", "41plus"]);
      state.selectedAvang = new Set(AVANG_ORDER.filter(x => x !== "NA"));
      state.selectedKT = new Set(["A", "B", "C"]);
    } else if (p === "young") {
      state.amateurOnly = true;
      state.selectedAge = new Set(["kuni18", "kuni26"]);
      state.selectedAvang = new Set(AVANG_ORDER.filter(x => x !== "NA"));
      state.selectedKT = new Set(["A", "B", "C"]);
    } else if (p === "c-level") {
      state.amateurOnly = true;
      state.selectedAge = new Set(["kuni18", "kuni26", "kuni40", "41plus"]);
      state.selectedAvang = new Set(AVANG_ORDER.filter(x => x !== "NA"));
      state.selectedKT = new Set(["C"]);
    } else if (p === "full12724") {
      state.amateurOnly = false;
      state.selectedAge = new Set(AGE_ORDER);
      state.selectedAvang = new Set(AVANG_ORDER);
      state.selectedKT = new Set(KT_GRP_ORDER);
    }
    document.getElementById("chk-l2").checked = state.amateurOnly;
    updateAll();
  }));

  document.querySelectorAll("[data-hm]").forEach(btn => btn.addEventListener("click", () => {
    state.heatmapMode = btn.dataset.hm;
    document.querySelectorAll("[data-hm]").forEach(b => b.classList.toggle("active", b === btn));
    updateAll();
  }));
  document.querySelectorAll("[data-sort-tt]").forEach(btn => btn.addEventListener("click", () => {
    state.sortBy = btn.dataset.sortTt;
    document.querySelectorAll("[data-sort-tt]").forEach(b => b.classList.toggle("active", b === btn));
    updateAll();
  }));
  document.querySelectorAll("[data-tab]").forEach(btn => btn.addEventListener("click", () => {
    state.tableTab = btn.dataset.tab;
    document.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("active", b === btn));
    updateAll();
  }));
  document.querySelectorAll("[data-metric]").forEach(btn => btn.addEventListener("click", () => {
    state.tableMetric = btn.dataset.metric;
    document.querySelectorAll("[data-metric]").forEach(b => b.classList.toggle("active", b === btn));
    updateAll();
  }));

  updateAll();
})();
