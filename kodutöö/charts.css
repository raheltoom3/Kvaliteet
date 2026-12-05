// Interactive SVG chart builders with smooth 900ms state-to-state tween animations

window.KeelCharts = (function () {
  const COL = {
    A: "#d97706", A1: "#f59e0b", A2: "#b45309",
    B: "#2563eb", B1: "#3b82f6", B2: "#1d4ed8",
    C: "#059669", C1: "#10b981", C2: "#047857",
    NA: "#94a3b8",
    primary: "#2563eb",
    muted: "#94a3b8"
  };

  let ANIM_DURATION_MS = 900;
  const chartStore = new WeakMap();

  function setAnimDuration(ms) {
    ANIM_DURATION_MS = Math.max(0, Number(ms) || 0);
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function residColor(z) {
    const cl = Math.max(-10, Math.min(10, z));
    const t = Math.abs(cl) / 10.0;
    if (z >= 0) {
      const r = Math.round(255 - t * (255 - 220));
      const g = Math.round(255 - t * (255 - 38));
      const b = Math.round(255 - t * (255 - 38));
      return `rgb(${r},${g},${b})`;
    } else {
      const r = Math.round(255 - t * (255 - 37));
      const g = Math.round(255 - t * (255 - 99));
      const b = Math.round(255 - t * (255 - 235));
      return `rgb(${r},${g},${b})`;
    }
  }

  function emptyState(container, msg) {
    const rec = chartStore.get(container);
    if (rec && rec.rafId && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(rec.rafId);
    }
    chartStore.delete(container);
    container.innerHTML = `<div class="chart-empty">${esc(msg)}</div>`;
  }

  function runTransition(container, nextState, drawFn) {
    const rec = chartStore.get(container);
    if (rec && rec.rafId && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(rec.rafId);
    }

    const reducedMotion = typeof window !== "undefined" && window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // First render or zero duration or no rAF: render immediately
    if (!rec || !rec.lastRendered || ANIM_DURATION_MS <= 0 || reducedMotion || typeof requestAnimationFrame !== "function") {
      drawFn(nextState, nextState, 1.0);
      chartStore.set(container, { lastRendered: nextState, rafId: null });
      return;
    }

    const fromState = rec.lastRendered;
    const start = performance.now();
    const stateRef = { lastRendered: fromState, rafId: null };
    chartStore.set(container, stateRef);

    function tick(now) {
      const rawT = Math.min(1, (now - start) / ANIM_DURATION_MS);
      const t = easeInOutCubic(rawT);
      const currentSnapshot = drawFn(fromState, nextState, t);
      stateRef.lastRendered = currentSnapshot || nextState;
      if (rawT < 1) {
        stateRef.rafId = requestAnimationFrame(tick);
      } else {
        stateRef.rafId = null;
        stateRef.lastRendered = nextState;
      }
    }

    stateRef.rafId = requestAnimationFrame(tick);
  }

  // ---------------------------------------------------------------------------
  // 1. Horizontal Distribution Bars (smooth width, rank slide, fade in/out)
  // ---------------------------------------------------------------------------
  function renderHorizDist(container, items, totalN, colorResolver) {
    if (!items.length || totalN === 0) {
      return emptyState(container, "Valitud filtritega ei leitud ühtegi kirjet.");
    }
    const maxVal = Math.max(...items.map(it => it.count), 1);
    const nextMap = {};
    items.forEach((it, idx) => {
      nextMap[it.key] = {
        key: it.key,
        label: it.label,
        count: it.count,
        pct: (100 * it.count) / totalN,
        basePct: it.basePct != null ? it.basePct : null,
        idx,
        fill: colorResolver ? colorResolver(it.key) : COL.primary
      };
    });
    const nextState = { map: nextMap, maxVal, totalN, len: items.length };

    runTransition(container, nextState, (from, to, t) => {
      const curMax = lerp(from.maxVal, to.maxVal, t);
      const curLen = lerp(from.len, to.len, t);
      const bh = 24, gap = 8, x0 = 148, bw = 240, padTop = 8, padBot = 10;
      const W = 495, H = Math.max(60, Math.round(padTop + curLen * (bh + gap) + padBot));

      const allKeys = Array.from(new Set([...Object.keys(to.map), ...(t < 1 ? Object.keys(from.map) : [])]));
      const curMap = {};
      let svg = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">`;

      allKeys.forEach(k => {
        const a = from.map[k];
        const b = to.map[k];
        const src = a || { key: k, label: b.label, count: 0, pct: 0, basePct: b.basePct, idx: b.idx, fill: b.fill };
        const dst = b || { key: k, label: a.label, count: 0, pct: 0, basePct: a.basePct, idx: a.idx, fill: a.fill };

        const cnt = lerp(src.count, dst.count, t);
        const pct = lerp(src.pct, dst.pct, t);
        const idx = lerp(src.idx, dst.idx, t);
        const op = lerp(a ? 1 : 0, b ? 1 : 0, t);
        const basePct = dst.basePct != null ? lerp(src.basePct != null ? src.basePct : dst.basePct, dst.basePct, t) : null;

        curMap[k] = { key: k, label: dst.label, count: cnt, pct, basePct, idx, fill: dst.fill };
        if (op <= 0.02) return;

        const y = padTop + idx * (bh + gap);
        const w = curMax > 0 ? Math.min(bw, (bw * cnt) / curMax) : 0;
        const tip = `${dst.label}: ${Math.round(cnt)} kirjet (${pct.toFixed(1)}% valikust)` +
          (basePct != null ? ` | Baasvalimis: ${basePct.toFixed(1)}%` : "");

        svg += `<g class="tip-target" data-tip="${esc(tip)}" opacity="${op.toFixed(3)}">`;
        svg += `<text x="${x0 - 8}" y="${y + 16}" text-anchor="end" class="svg-lbl">${esc(dst.label)}</text>`;
        svg += `<rect x="${x0}" y="${y}" width="${bw}" height="${bh}" rx="4" fill="#f1f5f9"/>`;
        svg += `<rect x="${x0}" y="${y}" width="${Math.max(w, cnt > 0.5 ? 2 : 0)}" height="${bh}" rx="4" fill="${dst.fill}" opacity="0.9"/>`;
        if (basePct != null && to.totalN > 0 && curMax > 0) {
          const curTot = lerp(from.totalN, to.totalN, t);
          const expX = x0 + Math.min(bw, (bw * ((basePct / 100) * curTot)) / curMax);
          svg += `<line x1="${expX}" y1="${y - 1}" x2="${expX}" y2="${y + bh + 1}" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="2,2" opacity="0.6"/>`;
        }
        svg += `<text x="${x0 + bw + 8}" y="${y + 16}" class="svg-val">${Math.round(cnt)} (${pct.toFixed(1)}%)</text>`;
        svg += `</g>`;
      });

      svg += `</svg>`;
      container.innerHTML = svg;
      return { map: curMap, maxVal: curMax, totalN: lerp(from.totalN, to.totalN, t), len: curLen };
    });
  }

  // ---------------------------------------------------------------------------
  // 2. 100% Stacked Horizontal Bars (smooth segment morph + row rank reorder)
  // ---------------------------------------------------------------------------
  function renderStacked100(container, rowItems, colKeys, matrix, colLabels) {
    const active = rowItems.filter(r => r.total > 0);
    if (!active.length) return emptyState(container, "Valitud filtritega pole ridu kuvamiseks.");

    const nextRows = {};
    active.forEach((r, idx) => {
      const shares = {};
      colKeys.forEach((ck, ci) => {
        shares[ck] = (matrix[r.origIdx][ci] || 0) / r.total;
      });
      nextRows[r.key] = { key: r.key, label: r.label, idx, total: r.total, shares };
    });
    const nextState = { rows: nextRows, colKeys: colKeys.slice(), len: active.length };

    runTransition(container, nextState, (from, to, t) => {
      const allCols = Array.from(new Set([...to.colKeys, ...(t < 1 ? from.colKeys : [])]));
      const allRowKeys = Array.from(new Set([...Object.keys(to.rows), ...(t < 1 ? Object.keys(from.rows) : [])]));
      const curLen = lerp(from.len, to.len, t);

      const bh = 28, gap = 9, x0 = 165, bw = 440, padTop = 28, padBot = 28;
      const W = 700, H = Math.max(90, Math.round(padTop + curLen * (bh + gap) + padBot));
      let svg = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">`;

      let lx = x0;
      to.colKeys.forEach((ck) => {
        const lbl = (colLabels && colLabels[ck]) ? colLabels[ck] : ck;
        const c = COL[ck] || "#64748b";
        svg += `<rect x="${lx}" y="4" width="12" height="12" rx="2" fill="${c}"/>`;
        svg += `<text x="${lx + 16}" y="14" class="svg-lbl">${esc(lbl)}</text>`;
        lx += lbl.length * 7 + 34;
      });

      [0, 25, 50, 75, 100].forEach(p => {
        const gx = x0 + (bw * p) / 100;
        svg += `<line x1="${gx}" y1="${padTop - 4}" x2="${gx}" y2="${H - 22}" stroke="#e2e8f0" stroke-width="1"/>`;
        svg += `<text x="${gx}" y="${H - 6}" text-anchor="middle" class="svg-note">${p}%</text>`;
      });

      const curRows = {};
      allRowKeys.forEach(rk => {
        const a = from.rows[rk];
        const b = to.rows[rk];
        const src = a || { key: rk, label: b.label, idx: b.idx, total: 0, shares: {} };
        const dst = b || { key: rk, label: a.label, idx: a.idx, total: 0, shares: {} };
        const idx = lerp(src.idx, dst.idx, t);
        const tot = lerp(src.total, dst.total, t);
        const op = lerp(a ? 1 : 0, b ? 1 : 0, t);
        const curShares = {};
        let sumShare = 0;
        allCols.forEach(ck => {
          const s = lerp(src.shares[ck] || 0, dst.shares[ck] || 0, t);
          curShares[ck] = s;
          sumShare += s;
        });
        curRows[rk] = { key: rk, label: dst.label, idx, total: tot, shares: curShares };
        if (op <= 0.02 || sumShare <= 0) return;

        const y = padTop + idx * (bh + gap);
        svg += `<g opacity="${op.toFixed(3)}">`;
        svg += `<text x="${x0 - 10}" y="${y + 18}" text-anchor="end" class="svg-lbl">${esc(dst.label)}</text>`;
        let cx = x0;
        allCols.forEach(ck => {
          const frac = curShares[ck] / sumShare;
          if (frac <= 0.001) return;
          const w = bw * frac;
          const pct = 100 * frac;
          const cntEst = Math.round(tot * frac);
          const c = COL[ck] || "#64748b";
          const tip = `${dst.label} × ${ck}: ${cntEst} / ${Math.round(tot)} (${pct.toFixed(1)}%)`;
          svg += `<g class="tip-target" data-tip="${esc(tip)}">`;
          svg += `<rect x="${cx}" y="${y}" width="${w}" height="${bh}" fill="${c}" stroke="#ffffff" stroke-width="0.7"/>`;
          if (w > 30) {
            svg += `<text x="${cx + w / 2}" y="${y + 18}" text-anchor="middle" class="svg-white">${pct.toFixed(0)}%</text>`;
          }
          svg += `</g>`;
          cx += w;
        });
        svg += `<text x="${x0 + bw + 10}" y="${y + 18}" class="svg-val">n=${Math.round(tot)}</text>`;
        svg += `</g>`;
      });

      svg += `</svg>`;
      container.innerHTML = svg;
      return { rows: curRows, colKeys: to.colKeys, len: curLen };
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Age x Level Stacked Columns + Smoothly Bending Trend Line
  // ---------------------------------------------------------------------------
  function renderAgeLevelTrend(container, ageItems, colKeys, matrix, isGrouped) {
    const active = ageItems.filter(a => a.total > 0);
    if (!active.length) return emptyState(container, "Valitud filtritega pole vanuserühmi kuvamiseks.");

    const scoreMap = { A: 1, A1: 1, A2: 1, B: 2, B1: 2, B2: 2, C: 3, C1: 3, C2: 3 };
    const nextAges = {};
    active.forEach((a, idx) => {
      const shares = {};
      let wSum = 0, wN = 0;
      colKeys.forEach((ck, ci) => {
        const cnt = matrix[a.origIdx][ci] || 0;
        shares[ck] = cnt / a.total;
        if (scoreMap[ck]) { wSum += scoreMap[ck] * cnt; wN += cnt; }
      });
      nextAges[a.key] = {
        key: a.key, label: a.label, idx, total: a.total, shares,
        meanScore: wN > 0 ? wSum / wN : null
      };
    });
    const nextState = { ages: nextAges, colKeys: colKeys.slice(), len: active.length, isGrouped };

    runTransition(container, nextState, (from, to, t) => {
      const W = 620, H = 320;
      const gx0 = 56, gy0 = 36, gw = 490, gh = 215;
      const allCols = Array.from(new Set([...to.colKeys, ...(t < 1 ? from.colKeys : [])]));
      const allAges = Array.from(new Set([...Object.keys(to.ages), ...(t < 1 ? Object.keys(from.ages) : [])]));
      const curLen = Math.max(1, lerp(from.len, to.len, t));

      let svg = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">`;

      let lx = gx0;
      to.colKeys.forEach(ck => {
        svg += `<rect x="${lx}" y="8" width="11" height="11" rx="2" fill="${COL[ck] || '#64748b'}"/>`;
        svg += `<text x="${lx + 15}" y="17" class="svg-note">${esc(ck)}</text>`;
        lx += ck.length * 7 + 26;
      });
      if (to.isGrouped) {
        svg += `<circle cx="${lx + 8}" cy="13" r="4" fill="#0f172a"/>`;
        svg += `<text x="${lx + 16}" y="17" class="svg-note">Keskmine indeks (1,0–3,0)</text>`;
      }

      [0, 25, 50, 75, 100].forEach(p => {
        const yy = gy0 + gh - (gh * p) / 100;
        svg += `<line x1="${gx0}" y1="${yy}" x2="${gx0 + gw}" y2="${yy}" stroke="#e2e8f0" stroke-width="1"/>`;
        svg += `<text x="${gx0 - 8}" y="${yy + 4}" text-anchor="end" class="svg-note">${p}%</text>`;
      });
      if (to.isGrouped) {
        [1.0, 1.5, 2.0, 2.5, 3.0].forEach(sc => {
          const yy = gy0 + gh - (gh * (sc - 1.0)) / 2.0;
          svg += `<text x="${gx0 + gw + 10}" y="${yy + 4}" class="svg-note">${sc.toFixed(1).replace(".", ",")}</text>`;
        });
      }

      const step = gw / curLen;
      const cw = Math.min(72, step * 0.56);
      const curAges = {};
      const pts = [];

      allAges.forEach(ak => {
        const a = from.ages[ak];
        const b = to.ages[ak];
        const src = a || { key: ak, label: b.label, idx: b.idx, total: 0, shares: {}, meanScore: b.meanScore };
        const dst = b || { key: ak, label: a.label, idx: a.idx, total: 0, shares: {}, meanScore: a.meanScore };
        const idx = lerp(src.idx, dst.idx, t);
        const tot = lerp(src.total, dst.total, t);
        const op = lerp(a ? 1 : 0, b ? 1 : 0, t);
        const curShares = {};
        let sumShare = 0;
        allCols.forEach(ck => {
          const s = lerp(src.shares[ck] || 0, dst.shares[ck] || 0, t);
          curShares[ck] = s;
          sumShare += s;
        });
        const meanScore = (src.meanScore != null && dst.meanScore != null)
          ? lerp(src.meanScore, dst.meanScore, t)
          : (dst.meanScore != null ? dst.meanScore : src.meanScore);

        curAges[ak] = { key: ak, label: dst.label, idx, total: tot, shares: curShares, meanScore };
        if (op <= 0.02 || sumShare <= 0) return;

        const cx = gx0 + step * idx + (step - cw) / 2;
        let curY = gy0 + gh;

        svg += `<g opacity="${op.toFixed(3)}">`;
        allCols.forEach(ck => {
          const frac = curShares[ck] / sumShare;
          if (frac <= 0.001) return;
          const h = gh * frac;
          const pct = 100 * frac;
          curY -= h;
          const tip = `${dst.label} × ${ck}: ${Math.round(tot * frac)} / ${Math.round(tot)} (${pct.toFixed(1)}%)`;
          svg += `<g class="tip-target" data-tip="${esc(tip)}">`;
          svg += `<rect x="${cx}" y="${curY}" width="${cw}" height="${h}" fill="${COL[ck] || '#64748b'}" opacity="0.88" stroke="#ffffff" stroke-width="0.6"/>`;
          if (h > 18) {
            const ly = h > 55 ? curY + 15 : curY + h / 2 + 4;
            svg += `<text x="${cx + cw / 2}" y="${ly}" text-anchor="middle" class="svg-white">${pct.toFixed(1)}%</text>`;
          }
          svg += `</g>`;
        });

        svg += `<text x="${cx + cw / 2}" y="${gy0 + gh + 18}" text-anchor="middle" class="svg-lbl">${esc(dst.label)}</text>`;
        svg += `<text x="${cx + cw / 2}" y="${gy0 + gh + 33}" text-anchor="middle" class="svg-note">n = ${Math.round(tot)}</text>`;
        svg += `</g>`;

        if (to.isGrouped && meanScore != null && b) {
          pts.push({ idx, x: cx + cw / 2, y: gy0 + gh - (gh * (meanScore - 1.0)) / 2.0, val: meanScore, op });
        }
      });

      pts.sort((p, q) => p.idx - q.idx);
      if (to.isGrouped && pts.length >= 2) {
        const pstr = pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
        svg += `<polyline points="${pstr}" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>`;
        svg += `<polyline points="${pstr}" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>`;
      }
      if (to.isGrouped) {
        pts.forEach(p => {
          svg += `<g opacity="${p.op.toFixed(3)}">`;
          svg += `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#0f172a" stroke="#ffffff" stroke-width="1.5"/>`;
          svg += `<rect x="${p.x - 16}" y="${p.y - 21}" width="32" height="14" rx="3" fill="#ffffff" opacity="0.92"/>`;
          svg += `<text x="${p.x}" y="${p.y - 10}" text-anchor="middle" class="svg-val">${p.val.toFixed(2).replace(".", ",")}</text>`;
          svg += `</g>`;
        });
      }

      svg += `</svg>`;
      container.innerHTML = svg;
      return { ages: curAges, colKeys: to.colKeys, len: curLen, isGrouped: to.isGrouped };
    });
  }

  // ---------------------------------------------------------------------------
  // 4. Residual Heatmap (smooth color and z-score interpolation)
  // ---------------------------------------------------------------------------
  function renderHeatmap(container, rowLabels, colLabels, matrix, statRes) {
    if (!statRes.valid) {
      return emptyState(container, "Soojuskaardi (jääkide) jaoks vali vähemalt 2 rida ja 2 veergu.");
    }
    const actR = []; for (let i = 0; i < rowLabels.length; i++) if (statRes.rTot[i] > 0) actR.push(i);
    const actC = []; for (let j = 0; j < colLabels.length; j++) if (statRes.cTot[j] > 0) actC.push(j);

    const nextCells = {};
    actR.forEach(i => {
      actC.forEach(j => {
        const key = rowLabels[i] + "||" + colLabels[j];
        const o = matrix[i][j] || 0;
        const e = (statRes.rTot[i] * statRes.cTot[j]) / statRes.N;
        nextCells[key] = { z: statRes.resid[i][j] || 0, o, e };
      });
    });
    const nextState = {
      rows: actR.map(i => ({ label: rowLabels[i], tot: statRes.rTot[i] })),
      cols: actC.map(j => colLabels[j]),
      cells: nextCells
    };

    runTransition(container, nextState, (from, to, t) => {
      const cw = Math.max(58, Math.min(110, Math.floor(460 / to.cols.length)));
      const ch = 34, x0 = 150, y0 = 34;
      const W = x0 + to.cols.length * cw + 24;
      const H = y0 + to.rows.length * ch + 18;

      const curCells = {};
      let svg = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">`;
      to.cols.forEach((cl, cj) => {
        svg += `<text x="${x0 + cj * cw + cw / 2}" y="22" text-anchor="middle" class="svg-lbl">${esc(cl)}</text>`;
      });

      to.rows.forEach((rw, ri) => {
        const y = y0 + ri * ch;
        const prevRw = from.rows.find(x => x.label === rw.label);
        const dispTot = Math.round(lerp(prevRw ? prevRw.tot : rw.tot, rw.tot, t));
        svg += `<text x="${x0 - 8}" y="${y + 21}" text-anchor="end" class="svg-lbl">${esc(rw.label)} (${dispTot})</text>`;

        to.cols.forEach((cl, cj) => {
          const key = rw.label + "||" + cl;
          const b = to.cells[key];
          const a = from.cells[key] || { z: 0, o: b.o, e: b.e };
          const z = lerp(a.z, b.z, t);
          const o = lerp(a.o, b.o, t);
          const e = lerp(a.e, b.e, t);
          curCells[key] = { z, o, e };

          const x = x0 + cj * cw;
          const bg = residColor(z);
          const tcol = Math.abs(z) > 6.2 ? "#ffffff" : "#0f172a";
          const tip = `${rw.label} × ${cl}: vaadeldud=${Math.round(o)}, oodatud=${e.toFixed(1)}, adj_z=${z >= 0 ? "+" : ""}${z.toFixed(2)}`;
          svg += `<g class="tip-target" data-tip="${esc(tip)}">`;
          svg += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="${bg}" stroke="#cbd5e1" stroke-width="0.8"/>`;
          svg += `<text x="${x + cw / 2}" y="${y + 15}" text-anchor="middle" style="font-size:11px;font-weight:700;fill:${tcol};">${z >= 0 ? "+" : ""}${z.toFixed(1)}</text>`;
          svg += `<text x="${x + cw / 2}" y="${y + 28}" text-anchor="middle" style="font-size:9.5px;fill:${tcol};">n=${Math.round(o)}</text>`;
          svg += `</g>`;
        });
      });

      svg += `</svg>`;
      container.innerHTML = svg;
      return { rows: to.rows, cols: to.cols, cells: curCells };
    });
  }

  // ---------------------------------------------------------------------------
  // 5. 2D Correspondence Analysis Biplot (smooth point gliding)
  // ---------------------------------------------------------------------------
  function renderCABiplot(container, ca) {
    if (!ca || !ca.valid) {
      return emptyState(container, (ca && ca.reason) || "Vastavusanalüüsi ei saa kuvada.");
    }
    const allX = [...ca.rowPts.map(p => p.x), ...ca.colPts.map(p => p.x), 0];
    const allY = [...ca.rowPts.map(p => p.y), ...ca.colPts.map(p => p.y), 0];
    const nextState = {
      dim1Pct: ca.dim1Pct,
      dim2Pct: ca.dim2Pct,
      minX: Math.min(...allX) - 0.18,
      maxX: Math.max(...allX) + 0.18,
      minY: Math.min(...allY) - 0.18,
      maxY: Math.max(...allY) + 0.18,
      rows: Object.fromEntries(ca.rowPts.map(p => [p.label, { ...p }])),
      cols: Object.fromEntries(ca.colPts.map(p => [p.label, { ...p }]))
    };

    runTransition(container, nextState, (from, to, t) => {
      const W = 540, H = 370;
      const padL = 44, padR = 30, padT = 32, padB = 34;
      const pw = W - padL - padR, ph = H - padT - padB;

      const minX = lerp(from.minX, to.minX, t);
      const maxX = lerp(from.maxX, to.maxX, t);
      const minY = lerp(from.minY, to.minY, t);
      const maxY = lerp(from.maxY, to.maxY, t);
      const dim1 = lerp(from.dim1Pct, to.dim1Pct, t);
      const dim2 = lerp(from.dim2Pct, to.dim2Pct, t);
      const px = x => padL + pw * ((x - minX) / (maxX - minX || 1));
      const py = y => padT + ph - ph * ((y - minY) / (maxY - minY || 1));

      let svg = `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">`;
      svg += `<text x="${padL}" y="18" class="svg-note">Dim 1: ${dim1.toFixed(1)}% inertsist  |  Dim 2: ${dim2.toFixed(1)}% (kokku ${(dim1 + dim2).toFixed(1)}%)</text>`;
      svg += `<rect x="${padL}" y="${padT}" width="${pw}" height="${ph}" fill="#ffffff" stroke="#cbd5e1" rx="4"/>`;
      svg += `<line x1="${px(0)}" y1="${padT}" x2="${px(0)}" y2="${padT + ph}" stroke="#94a3b8" stroke-dasharray="4,3"/>`;
      svg += `<line x1="${padL}" y1="${py(0)}" x2="${padL + pw}" y2="${py(0)}" stroke="#94a3b8" stroke-dasharray="4,3"/>`;

      const curRows = {};
      const rowKeys = Array.from(new Set([...Object.keys(to.rows), ...(t < 1 ? Object.keys(from.rows) : [])]));
      rowKeys.forEach(k => {
        const a = from.rows[k], b = to.rows[k];
        const src = a || { ...b, x: 0, y: 0, mass: 0, count: 0 };
        const dst = b || { ...a, x: 0, y: 0, mass: 0, count: 0 };
        const xVal = lerp(src.x, dst.x, t), yVal = lerp(src.y, dst.y, t);
        const mass = lerp(src.mass, dst.mass, t), cnt = lerp(src.count, dst.count, t);
        const op = lerp(a ? 1 : 0, b ? 1 : 0, t);
        curRows[k] = { label: k, x: xVal, y: yVal, mass, count: cnt };
        if (op <= 0.02) return;

        const x = px(xVal), y = py(yVal);
        const r = 4 + Math.sqrt(Math.max(0, mass)) * 13;
        const tip = `${k} (n=${Math.round(cnt)}, mass=${(100 * mass).toFixed(1)}%): Dim1=${xVal.toFixed(2)}, Dim2=${yVal.toFixed(2)}`;
        svg += `<g class="tip-target" data-tip="${esc(tip)}" opacity="${op.toFixed(3)}">`;
        svg += `<circle cx="${x}" cy="${y}" r="${r}" fill="#3b82f6" opacity="0.26" stroke="#1d4ed8" stroke-width="1.2"/>`;
        svg += `<text x="${x}" y="${y - r - 3}" text-anchor="middle" style="font-size:10.5px;font-weight:600;fill:#1e293b;">${esc(k)}</text>`;
        svg += `</g>`;
      });

      const curCols = {};
      const colKeys = Array.from(new Set([...Object.keys(to.cols), ...(t < 1 ? Object.keys(from.cols) : [])]));
      colKeys.forEach(k => {
        const a = from.cols[k], b = to.cols[k];
        const src = a || { ...b, x: 0, y: 0, mass: 0, count: 0 };
        const dst = b || { ...a, x: 0, y: 0, mass: 0, count: 0 };
        const xVal = lerp(src.x, dst.x, t), yVal = lerp(src.y, dst.y, t);
        const mass = lerp(src.mass, dst.mass, t), cnt = lerp(src.count, dst.count, t);
        const op = lerp(a ? 1 : 0, b ? 1 : 0, t);
        curCols[k] = { label: k, x: xVal, y: yVal, mass, count: cnt };
        if (op <= 0.02) return;

        const x = px(xVal), y = py(yVal);
        const col = COL[k] || "#dc2626";
        const tip = `${k} (n=${Math.round(cnt)}, mass=${(100 * mass).toFixed(1)}%): Dim1=${xVal.toFixed(2)}, Dim2=${yVal.toFixed(2)}`;
        svg += `<g class="tip-target" data-tip="${esc(tip)}" opacity="${op.toFixed(3)}">`;
        svg += `<polygon points="${x},${y - 8} ${x - 7},${y + 6} ${x + 7},${y + 6}" fill="${col}" stroke="#0f172a" stroke-width="1"/>`;
        svg += `<text x="${x}" y="${y + 18}" text-anchor="middle" style="font-size:11.5px;font-weight:700;fill:${col};">${esc(k)}</text>`;
        svg += `</g>`;
      });

      svg += `</svg>`;
      container.innerHTML = svg;
      return { dim1Pct: dim1, dim2Pct: dim2, minX, maxX, minY, maxY, rows: curRows, cols: curCols };
    });
  }

  return {
    COL, residColor, setAnimDuration,
    renderHorizDist, renderStacked100, renderAgeLevelTrend, renderHeatmap, renderCABiplot
  };
})();
