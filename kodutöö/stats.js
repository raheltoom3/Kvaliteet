// Pure JS statistical engine: chi2, G2, Cramer's V, Haberman residuals,
// ordinal correlations, 3D mutual info, and 2D Correspondence Analysis.

window.KeelStats = (function () {
  function logGamma(z) {
    const p = [
      0.99999999999980993, 676.5203681218851, -1259.1392167224028,
      771.32342877765313, -176.61502916214059, 12.507343278686905,
      -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
    ];
    if (z < 0.5) {
      return Math.log(Math.PI) - Math.log(Math.sin(Math.PI * z)) - logGamma(1 - z);
    }
    z -= 1;
    let x = p[0];
    for (let i = 1; i <= 8; i++) x += p[i] / (z + i);
    const t = z + 7.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function gammaQ(a, x) {
    if (x <= 0) return 1.0;
    if (a <= 0) return 0.0;
    const gln = logGamma(a);
    if (x < a + 1.0) {
      let ap = a, sum = 1.0 / a, del = sum;
      for (let n = 1; n <= 1000; n++) {
        ap += 1.0;
        del *= x / ap;
        sum += del;
        if (Math.abs(del) < Math.abs(sum) * 1e-13) break;
      }
      const q = 1.0 - sum * Math.exp(-x + a * Math.log(x) - gln);
      return Math.max(0, Math.min(1, q));
    } else {
      const fpmin = 1e-300;
      let b = x + 1.0 - a, c = 1.0 / fpmin, d = 1.0 / b, h = d;
      for (let i = 1; i <= 1000; i++) {
        const an = -i * (i - a);
        b += 2.0;
        d = an * d + b; if (Math.abs(d) < fpmin) d = fpmin;
        c = b + an / c; if (Math.abs(c) < fpmin) c = fpmin;
        d = 1.0 / d;
        const del = d * c;
        h *= del;
        if (Math.abs(del - 1.0) < 1e-13) break;
      }
      const q = Math.exp(-x + a * Math.log(x) - gln) * h;
      return Math.max(0, Math.min(1, q));
    }
  }

  function chi2P(chi2, df) {
    if (df <= 0 || chi2 <= 0) return 1.0;
    return gammaQ(df / 2.0, chi2 / 2.0);
  }

  function erfcApprox(x) {
    const z = Math.abs(x), t = 1.0 / (1.0 + 0.5 * z);
    const ans = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 +
      t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 +
      t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? ans : 2.0 - ans;
  }

  function normP2(z) {
    return erfcApprox(Math.abs(z) / Math.sqrt(2.0));
  }

  function fmtP(p) {
    if (p == null || Number.isNaN(p)) return "–";
    if (p < 1e-300) return "< 1e-300";
    if (p < 0.0001) return p.toExponential(2).replace(".", ",");
    return p.toFixed(4).replace(".", ",");
  }

  function fmtNum(v, dec = 2) {
    if (v == null || Number.isNaN(v)) return "–";
    return v.toFixed(dec).replace(".", ",");
  }

  function analyze2D(rows, cols, matrix) {
    // matrix[r][c] = count
    const nr = rows.length, nc = cols.length;
    const rTot = new Array(nr).fill(0);
    const cTot = new Array(nc).fill(0);
    let N = 0;
    for (let i = 0; i < nr; i++) {
      for (let j = 0; j < nc; j++) {
        const v = matrix[i][j] || 0;
        rTot[i] += v;
        cTot[j] += v;
        N += v;
      }
    }
    const activeR = []; for (let i = 0; i < nr; i++) if (rTot[i] > 0) activeR.push(i);
    const activeC = []; for (let j = 0; j < nc; j++) if (cTot[j] > 0) activeC.push(j);

    const R = activeR.length, C = activeC.length;
    const df = (R - 1) * (C - 1);
    const resid = Array.from({ length: nr }, () => new Array(nc).fill(0));

    if (N === 0 || R < 2 || C < 2) {
      return {
        N, R, C, df: 0, chi2: 0, g2: 0, p: null, cramersV: null,
        uColGivenRow: null, uRowGivenCol: null, mi: 0, hRow: 0, hCol: 0,
        rTot, cTot, resid, valid: false
      };
    }

    let chi2 = 0, g2 = 0;
    for (const i of activeR) {
      for (const j of activeC) {
        const o = matrix[i][j] || 0;
        const e = (rTot[i] * cTot[j]) / N;
        if (e > 0) {
          chi2 += ((o - e) * (o - e)) / e;
          if (o > 0) g2 += 2.0 * o * Math.log(o / e);
          const denom = Math.sqrt(e * (1 - rTot[i] / N) * (1 - cTot[j] / N));
          resid[i][j] = denom > 0 ? (o - e) / denom : 0;
        }
      }
    }
    const minDim = Math.min(R - 1, C - 1);
    const cramersV = minDim > 0 ? Math.sqrt(chi2 / (N * minDim)) : 0;
    const p = chi2P(chi2, df);

    let hRow = 0, hCol = 0, hJoint = 0;
    for (const i of activeR) { const pr = rTot[i] / N; hRow -= pr * Math.log2(pr); }
    for (const j of activeC) { const pc = cTot[j] / N; hCol -= pc * Math.log2(pc); }
    for (const i of activeR) {
      for (const j of activeC) {
        const o = matrix[i][j] || 0;
        if (o > 0) { const pxy = o / N; hJoint -= pxy * Math.log2(pxy); }
      }
    }
    const mi = Math.max(0, hRow + hCol - hJoint);
    return {
      N, R, C, df, chi2, g2, p, cramersV,
      mi, hRow, hCol,
      uColGivenRow: hCol > 0 ? mi / hCol : 0,
      uRowGivenCol: hRow > 0 ? mi / hRow : 0,
      rTot, cTot, resid, valid: true
    };
  }

  function ordinalStats(matrix) {
    // matrix[i][j] over ordered rows i=0..nr-1, ordered cols j=0..nc-1
    const nr = matrix.length, nc = matrix[0] ? matrix[0].length : 0;
    const rowS = new Array(nr).fill(0);
    const colS = new Array(nc).fill(0);
    let N = 0;
    for (let i = 0; i < nr; i++) {
      for (let j = 0; j < nc; j++) {
        const v = matrix[i][j] || 0;
        rowS[i] += v; colS[j] += v; N += v;
      }
    }
    const actR = rowS.filter(x => x > 0).length;
    const actC = colS.filter(x => x > 0).length;
    if (N < 3 || actR < 2 || actC < 2) {
      return { valid: false, N, rho: null, pRho: null, tauB: null, gamma: null, somersD: null, kwH: null, kwP: null };
    }

    let P = 0, Q = 0, Tx = 0, Ty = 0;
    for (let i1 = 0; i1 < nr; i1++) {
      for (let j1 = 0; j1 < nc; j1++) {
        const n1 = matrix[i1][j1] || 0;
        if (!n1) continue;
        for (let i2 = 0; i2 < nr; i2++) {
          for (let j2 = 0; j2 < nc; j2++) {
            const n2 = matrix[i2][j2] || 0;
            if (!n2) continue;
            if ((i1 < i2 && j1 < j2) || (i1 > i2 && j1 > j2)) P += n1 * n2;
            else if ((i1 < i2 && j1 > j2) || (i1 > i2 && j1 < j2)) Q += n1 * n2;
            else if (i1 === i2 && j1 !== j2) Tx += n1 * n2;
            else if (j1 === j2 && i1 !== i2) Ty += n1 * n2;
          }
        }
      }
    }
    P /= 2; Q /= 2; Tx /= 2; Ty /= 2;
    const gamma = (P + Q) > 0 ? (P - Q) / (P + Q) : 0;
    const denomTau = Math.sqrt((P + Q + Tx) * (P + Q + Ty));
    const tauB = denomTau > 0 ? (P - Q) / denomTau : 0;
    const somersD = (P + Q + Ty) > 0 ? (P - Q) / (P + Q + Ty) : 0;

    // Spearman rho
    const rx = new Array(nr).fill(0);
    const ry = new Array(nc).fill(0);
    let cum = 0;
    for (let i = 0; i < nr; i++) {
      if (rowS[i] > 0) rx[i] = cum + (rowS[i] + 1) / 2;
      cum += rowS[i];
    }
    cum = 0;
    let sumTy3 = 0;
    for (let j = 0; j < nc; j++) {
      if (colS[j] > 0) ry[j] = cum + (colS[j] + 1) / 2;
      cum += colS[j];
      sumTy3 += colS[j] * colS[j] * colS[j] - colS[j];
    }
    const meanR = (N + 1) / 2;
    let cov = 0, vx = 0, vy = 0;
    for (let i = 0; i < nr; i++) {
      for (let j = 0; j < nc; j++) {
        const n = matrix[i][j] || 0;
        if (!n) continue;
        cov += n * (rx[i] - meanR) * (ry[j] - meanR);
        vx += n * (rx[i] - meanR) * (rx[i] - meanR);
        vy += n * (ry[j] - meanR) * (ry[j] - meanR);
      }
    }
    const rho = (vx > 0 && vy > 0) ? cov / Math.sqrt(vx * vy) : 0;
    const zRho = rho * Math.sqrt(N - 1);
    const pRho = normP2(zRho);

    // Kruskal-Wallis H
    let H = 0;
    for (let i = 0; i < nr; i++) {
      if (!rowS[i]) continue;
      let rbar = 0;
      for (let j = 0; j < nc; j++) rbar += (matrix[i][j] || 0) * ry[j];
      rbar /= rowS[i];
      H += rowS[i] * (rbar - meanR) * (rbar - meanR);
    }
    H *= 12.0 / (N * (N + 1));
    const tieCorr = 1.0 - sumTy3 / (N * N * N - N);
    const kwH = tieCorr > 0 ? H / tieCorr : H;
    const kwP = chi2P(kwH, actR - 1);

    return { valid: true, N, rho, pRho, tauB, gamma, somersD, kwH, kwP, kwDf: actR - 1 };
  }

  function info3D(triplets) {
    // triplets: Map/Array of { v, t, k, n }
    const pv = {}, pt = {}, pk = {}, pvt = {}, pvk = {}, ptk = {}, p3 = {};
    let N = 0;
    for (const item of triplets) {
      const n = item.n;
      if (!n) continue;
      N += n;
      pv[item.v] = (pv[item.v] || 0) + n;
      pt[item.t] = (pt[item.t] || 0) + n;
      pk[item.k] = (pk[item.k] || 0) + n;
      const vtKey = item.v + "\t" + item.t; pvt[vtKey] = (pvt[vtKey] || 0) + n;
      const vkKey = item.v + "\t" + item.k; pvk[vkKey] = (pvk[vkKey] || 0) + n;
      const tkKey = item.t + "\t" + item.k; ptk[tkKey] = (ptk[tkKey] || 0) + n;
      const vtkKey = item.v + "\t" + item.t + "\t" + item.k; p3[vtkKey] = (p3[vtkKey] || 0) + n;
    }
    if (N === 0) return { valid: false };
    const ent = (obj) => {
      let h = 0;
      for (const k in obj) {
        const p = obj[k] / N;
        if (p > 0) h -= p * Math.log2(p);
      }
      return h;
    };
    const Hv = ent(pv), Ht = ent(pt), Hk = ent(pk);
    const Hvt = ent(pvt), Hvk = ent(pvk), Htk = ent(ptk), Hvtk = ent(p3);
    const Ivk = Math.max(0, Hv + Hk - Hvk);
    const Ivt = Math.max(0, Hv + Ht - Hvt);
    const Itk = Math.max(0, Ht + Hk - Htk);
    const IvkGivenT = Math.max(0, Hvt + Htk - Ht - Hvtk);
    const ItkGivenV = Math.max(0, Hvt + Hvk - Hv - Hvtk);
    const IvtToK = Math.max(0, Hk + Hvt - Hvtk);
    const Ivtk = Ivk - IvkGivenT;
    return {
      valid: true, N, Hv, Ht, Hk,
      Ivt, Ivk, Itk, IvkGivenT, ItkGivenV, IvtToK, Ivtk,
      pctV: Hk > 0 ? 100 * Ivk / Hk : 0,
      pctT: Hk > 0 ? 100 * Itk / Hk : 0,
      pctVT: Hk > 0 ? 100 * IvtToK / Hk : 0
    };
  }

  function jacobiEigen(A_in, n) {
    const A = A_in.map(row => row.slice());
    const V = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1.0 : 0.0)));
    for (let sweep = 0; sweep < 60; sweep++) {
      let maxOff = 0, p = 0, q = 1;
      for (let i = 0; i < n - 1; i++) {
        for (let j = i + 1; j < n; j++) {
          if (Math.abs(A[i][j]) > maxOff) { maxOff = Math.abs(A[i][j]); p = i; q = j; }
        }
      }
      if (maxOff < 1e-11) break;
      const app = A[p][p], aqq = A[q][q], apq = A[p][q];
      const tau = (aqq - app) / (2.0 * apq);
      const t = (tau >= 0 ? 1.0 : -1.0) / (Math.abs(tau) + Math.sqrt(1.0 + tau * tau));
      const c = 1.0 / Math.sqrt(1.0 + t * t), s = t * c;
      A[p][p] = app - t * apq;
      A[q][q] = aqq + t * apq;
      A[p][q] = A[q][p] = 0.0;
      for (let r = 0; r < n; r++) {
        if (r === p || r === q) continue;
        const arp = A[r][p], arq = A[r][q];
        A[r][p] = A[p][r] = c * arp - s * arq;
        A[r][q] = A[q][r] = s * arp + c * arq;
      }
      for (let r = 0; r < n; r++) {
        const vrp = V[r][p], vrq = V[r][q];
        V[r][p] = c * vrp - s * vrq;
        V[r][q] = s * vrp + c * vrq;
      }
    }
    const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => A[b][b] - A[a][a]);
    const evals = idx.map(i => Math.max(0, A[i][i]));
    const evecs = Array.from({ length: n }, (_, r) => idx.map(i => V[r][i]));
    return { evals, evecs };
  }

  function correspondenceAnalysis(rowLabels, colLabels, matrix) {
    // Filter out zero rows/cols
    const rSum = rowLabels.map((_, i) => matrix[i].reduce((a, b) => a + b, 0));
    const cSum = colLabels.map((_, j) => rowLabels.reduce((a, _, i) => a + (matrix[i][j] || 0), 0));
    const actR = []; for (let i = 0; i < rowLabels.length; i++) if (rSum[i] > 0) actR.push(i);
    const actC = []; for (let j = 0; j < colLabels.length; j++) if (cSum[j] > 0) actC.push(j);
    const nr = actR.length, nc = actC.length;
    if (nr < 3 || nc < 3) return { valid: false, reason: "Vastavusanalüüsi 2D-kaardi jaoks on vaja vähemalt 3 aktiivset rida ja 3 veergu." };

    let N = 0;
    for (const i of actR) N += rSum[i];
    if (N === 0) return { valid: false, reason: "Valikus pole andmeid." };

    const S = Array.from({ length: nr }, (_, ri) => {
      const i = actR[ri], rMass = rSum[i] / N;
      return Array.from({ length: nc }, (_, ci) => {
        const j = actC[ci], cMass = cSum[j] / N;
        const pij = (matrix[i][j] || 0) / N;
        return (pij - rMass * cMass) / Math.sqrt(rMass * cMass);
      });
    });

    const Cmat = Array.from({ length: nc }, () => new Array(nc).fill(0));
    for (let a = 0; a < nc; a++) {
      for (let b = a; b < nc; b++) {
        let s = 0;
        for (let ri = 0; ri < nr; ri++) s += S[ri][a] * S[ri][b];
        Cmat[a][b] = Cmat[b][a] = s;
      }
    }
    const { evals, evecs } = jacobiEigen(Cmat, nc);
    const totalInertia = evals.reduce((a, b) => a + b, 0);
    if (totalInertia <= 1e-12) return { valid: false, reason: "Inerts on null (kategooriad on sõltumatud)." };

    const dim1Pct = 100 * evals[0] / totalInertia;
    const dim2Pct = 100 * (evals[1] || 0) / totalInertia;

    const colPts = actC.map((origJ, ci) => {
      const mass = cSum[origJ] / N;
      return {
        label: colLabels[origJ],
        mass,
        count: cSum[origJ],
        x: Math.sqrt(evals[0]) * evecs[ci][0] / Math.sqrt(mass),
        y: Math.sqrt(evals[1] || 0) * evecs[ci][1] / Math.sqrt(mass)
      };
    });

    const rowPts = actR.map((origI, ri) => {
      const mass = rSum[origI] / N;
      let sv0 = 0, sv1 = 0;
      for (let ci = 0; ci < nc; ci++) {
        sv0 += S[ri][ci] * evecs[ci][0];
        sv1 += S[ri][ci] * evecs[ci][1];
      }
      return {
        label: rowLabels[origI],
        mass,
        count: rSum[origI],
        x: sv0 / Math.sqrt(mass),
        y: sv1 / Math.sqrt(mass)
      };
    });

    return { valid: true, totalInertia, dim1Pct, dim2Pct, rowPts, colPts };
  }

  return {
    chi2P, normP2, fmtP, fmtNum,
    analyze2D, ordinalStats, info3D, correspondenceAnalysis
  };
})();
