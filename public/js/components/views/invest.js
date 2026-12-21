/** "How to Invest" Compound Growth Simulator, Risk Profiles, Holdings & Wealth Ladder */

import { icon } from "../../icons.js";
import { computeAnalytics, esc, fmtUSD } from "../../utils.js";
import { renderCompoundCurveSVG, renderDonutHTML } from "../charts.js";

const RISK_TEMPLATES = {
  conservative: {
    label: "Conservative (Capital Preservation)",
    desc: "Prioritize stability while in school or building your business base.",
    mix: [
      { name: "High-Yield Cash / Treasury (HYSA, SGOV)", pct: 45 },
      { name: "Broad Index ETFs (VOO / VT)", pct: 45 },
      { name: "Growth Stocks / Tech", pct: 10 },
      { name: "Crypto / High-Risk", pct: 0 },
    ],
    estReturn: 6.5,
  },
  balanced: {
    label: "Balanced Wealth Builder (Recommended)",
    desc: "Steady global compounding with an emergency cash anchor and measured upside.",
    mix: [
      { name: "Broad Index ETFs (S&P 500 + World)", pct: 60 },
      { name: "High-Yield Cash / T-Bills", pct: 20 },
      { name: "Quality Growth ETFs (QQQM)", pct: 15 },
      { name: "Alternative / Crypto Cap", pct: 5 },
    ],
    estReturn: 8.8,
  },
  growth: {
    label: "Long-Horizon Growth (10+ Years)",
    desc: "Maximize long-term compounding while keeping 3–6 months expenses safe outside.",
    mix: [
      { name: "Broad Index ETFs (VOO / VTI)", pct: 65 },
      { name: "Growth & Innovation (QQQM)", pct: 20 },
      { name: "High-Yield Cash Buffer", pct: 7 },
      { name: "Crypto / Asymmetric Sleeve", pct: 8 },
    ],
    estReturn: 10.5,
  },
};

export function computeCompoundSeries(principal, monthly, annualRatePct, years) {
  const r = annualRatePct / 100 / 12;
  const pts = [];
  let bal = principal;
  let contrib = principal;
  pts.push({ year: 0, total: Math.round(bal), contributed: Math.round(contrib) });
  for (let y = 1; y <= years; y++) {
    for (let m = 0; m < 12; m++) {
      bal = bal * (1 + r) + monthly;
      contrib += monthly;
    }
    pts.push({ year: y, total: Math.round(bal), contributed: Math.round(contrib) });
  }
  return pts;
}

export function renderInvestView(state) {
  const { data, ui } = state;
  const a = computeAnalytics(data, "month");
  const holdings = data.investments || [];
  const risk = data.settings?.risk_profile || "balanced";
  const profile = RISK_TEMPLATES[risk] || RISK_TEMPLATES.balanced;

  const monthlyDCA = holdings.reduce((acc, h) => acc + Number(h.monthly_dca || 0), 0);
  const sim = ui.investSim;
  const points = computeCompoundSeries(sim.principal, sim.monthly, sim.rate, sim.years);
  const finalPt = points[points.length - 1];
  const compoundGain = Math.max(0, finalPt.total - finalPt.contributed);

  // Portfolio allocation donut by asset class
  const classMap = {};
  holdings.forEach((h) => {
    classMap[h.asset_class] = (classMap[h.asset_class] || 0) + Number(h.current_value || 0);
  });
  const colors = ["#232220", "#f8d353", "#7d776c", "#d4a82a", "#b5ad9f"];
  const allocItems = Object.entries(classMap)
    .sort((x, y) => y[1] - x[1])
    .map(([name, amount], idx) => ({
      name,
      amount: Math.round(amount),
      pct: a.totalInvestedVal > 0 ? Math.round((amount / a.totalInvestedVal) * 100) : 0,
      color: colors[idx % colors.length],
    }));

  // 5-Step Wealth Ladder
  const ladder = [
    {
      step: 1,
      title: "Build $1,000 Starter Cash Cushion",
      desc: "Prevents unexpected school, car, or business costs from forcing you onto high-interest debt.",
      done: a.totalSaved >= 1000,
    },
    {
      step: 2,
      title: "Eliminate Any High-Interest Debt (>7% APR)",
      desc: "Paying off a 22% credit card is an instant guaranteed 22% tax-free return.",
      done: true,
    },
    {
      step: 3,
      title: "3–6 Month Emergency Fund in High-Yield Savings",
      desc: `Keep ~${fmtUSD((a.monthSpend || 1100) * 4)} liquid at 4%+ APY before taking high market volatility.`,
      done: a.totalSaved >= 3500,
    },
    {
      step: 4,
      title: "Automate Weekly/Monthly Broad Index ETFs (DCA)",
      desc: "Invest consistently into low-fee S&P 500 (VOO) or Total World (VT) regardless of daily headlines.",
      done: a.totalInvestedVal >= 2000 && monthlyDCA >= 100,
    },
    {
      step: 5,
      title: "Reinvest Business Profit & Scale Asymmetric Upside",
      desc: "Keep speculative assets <=10% while compounding your highest-ROI asset: your own skills & sales.",
      done: a.totalWealth >= 15000,
    },
  ];

  const roiPct = a.totalInvestedCost > 0 ? (((a.totalInvestedVal - a.totalInvestedCost) / a.totalInvestedCost) * 100).toFixed(1) : "0.0";

  return `
    <div class="view-header rv" style="--r:0">
      <div>
        <div class="eyebrow">HOW TO INVEST &amp; COMPOUND WEALTH</div>
        <h1 class="view-title">Investment Strategy &amp; Compound Simulator</h1>
        <p class="view-sub">Model your future net worth with interactive sliders, track your real portfolio, and follow a clear step-by-step wealth ladder.</p>
      </div>
      <button type="button" class="cta-dark-pill" data-open-qa="investment">
        <span class="cta-plus-circle">${icon("plus", 14)}</span>
        <span>Add Holding</span>
      </button>
    </div>

    <div class="kpi-row-4">
      <div class="stat hot anim-card" style="--d:40ms">
        <div class="stat-glow glow-in"></div>
        <div class="stat-top"><span class="stat-label">Portfolio Value</span><span class="stat-badge-sq">${icon("trending", 15)}</span></div>
        <div class="stat-val" data-count-target="${Math.round(a.totalInvestedVal)}" data-count-mode="usd">${fmtUSD(a.totalInvestedVal)}</div>
        <div class="stat-foot"><span class="delta up">+${roiPct}% return</span><span class="stat-period">Cost ${fmtUSD(a.totalInvestedCost)}</span></div>
      </div>

      <div class="stat anim-card" style="--d:80ms">
        <div class="stat-top"><span class="stat-label">Monthly Auto-Invest</span><span class="stat-badge-sq">${icon("refresh", 15)}</span></div>
        <div class="stat-val">${fmtUSD(monthlyDCA)}/mo</div>
        <div class="stat-foot"><span class="delta up">${fmtUSD(monthlyDCA * 12)}/yr DCA</span><span class="stat-period">Consistent buys</span></div>
      </div>

      <div class="stat anim-card" style="--d:120ms">
        <div class="stat-top"><span class="stat-label" id="sim-kpi-label">Projected in ${sim.years} Yrs</span><span class="stat-badge-sq">${icon("spark", 15)}</span></div>
        <div class="stat-val" id="sim-kpi-val">${fmtUSD(finalPt.total, true)}</div>
        <div class="stat-foot"><span class="delta up" id="sim-kpi-gain">+${fmtUSD(compoundGain, true)} growth</span><span class="stat-period" id="sim-kpi-rate">At ${sim.rate}% / yr</span></div>
      </div>

      <div class="stat anim-card" style="--d:160ms">
        <div class="stat-top"><span class="stat-label">Total Net Wealth</span><span class="stat-badge-sq">${icon("shield", 15)}</span></div>
        <div class="stat-val">${fmtUSD(a.totalWealth)}</div>
        <div class="stat-foot"><span class="delta up">Cash + Investments</span><span class="stat-period">Combined</span></div>
      </div>
    </div>

    <!-- Interactive What-If Compound Growth Forecast + Portfolio Allocation Donut -->
    <div class="grid-2-wide">
      <article class="card card-gold-glow anim-card" style="--d:180ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">Compound Growth What-If Simulator</h3>
            <div class="card-sub">Drag the sliders to see how consistent monthly investing compounds over time</div>
          </div>
          <span class="pill-dark" id="sim-pill-total">${fmtUSD(finalPt.total)} in ${sim.years} yrs</span>
        </div>

        <div id="sim-chart-slot">${renderCompoundCurveSVG(points)}</div>

        <div class="form-grid-2" style="margin-top:12px">
          <div class="setting-row" style="margin:0;flex-direction:column;align-items:stretch;gap:6px">
            <div style="display:flex;justify-content:space-between;font-size:12px">
              <span style="font-weight:600">Starting Amount</span>
              <strong class="tabular" id="sim-val-principal">${fmtUSD(sim.principal)}</strong>
            </div>
            <input type="range" class="gold-range" id="sim-principal" min="0" max="50000" step="500" value="${sim.principal}"/>
          </div>

          <div class="setting-row" style="margin:0;flex-direction:column;align-items:stretch;gap:6px">
            <div style="display:flex;justify-content:space-between;font-size:12px">
              <span style="font-weight:600">Monthly Investment</span>
              <strong class="tabular" id="sim-val-monthly">${fmtUSD(sim.monthly)}/mo</strong>
            </div>
            <input type="range" class="gold-range" id="sim-monthly" min="50" max="3000" step="25" value="${sim.monthly}"/>
          </div>

          <div class="setting-row" style="margin:0;flex-direction:column;align-items:stretch;gap:6px">
            <div style="display:flex;justify-content:space-between;font-size:12px">
              <span style="font-weight:600">Expected Annual Return</span>
              <strong class="tabular" id="sim-val-rate">${sim.rate}% / yr</strong>
            </div>
            <input type="range" class="gold-range" id="sim-rate" min="3" max="14" step="0.5" value="${sim.rate}"/>
          </div>

          <div class="setting-row" style="margin:0;flex-direction:column;align-items:stretch;gap:6px">
            <div style="display:flex;justify-content:space-between;font-size:12px">
              <span style="font-weight:600">Time Horizon</span>
              <strong class="tabular" id="sim-val-years">${sim.years} years</strong>
            </div>
            <input type="range" class="gold-range" id="sim-years" min="3" max="30" step="1" value="${sim.years}"/>
          </div>
        </div>

        <div id="sim-summary-slot" style="display:flex;justify-content:space-between;gap:12px;margin-top:12px;font-size:12.5px;flex-wrap:wrap">
          <span>You put in: <strong>${fmtUSD(finalPt.contributed)}</strong></span>
          <span style="color:var(--emerald-ink)">Free compound growth: <strong>+${fmtUSD(compoundGain)}</strong></span>
          <span>Projected total: <strong>${fmtUSD(finalPt.total)}</strong></span>
        </div>
      </article>

      <!-- Risk Profile Guide & Current Allocation Donut -->
      <div style="display:flex;flex-direction:column;gap:16px">
        <article class="card anim-card" style="--d:220ms">
          <div class="card-head" style="margin-bottom:4px">
            <div>
              <h3 class="card-title">Current Portfolio Mix</h3>
              <div class="card-sub">Click slice to inspect allocation</div>
            </div>
            <span class="pill-gold">${fmtUSD(a.totalInvestedVal)}</span>
          </div>
          ${renderDonutHTML(allocItems, ui.activeInvestDonutIdx, "Portfolio", "invest")}
        </article>

        <article class="card anim-card" style="--d:260ms">
          <div class="card-head" style="margin-bottom:8px">
            <div>
              <h3 class="card-title">How to Allocate Your Money</h3>
              <div class="card-sub">${esc(profile.desc)}</div>
            </div>
          </div>

          <div class="chip-row" style="margin-bottom:12px">
            ${["conservative", "balanced", "growth"]
              .map(
                (rk) => `
              <button type="button" class="filter-chip ${risk === rk ? "active" : ""}" data-risk-profile="${rk}">
                ${rk[0].toUpperCase() + rk.slice(1)}
              </button>`
              )
              .join("")}
          </div>

          <div style="display:flex;flex-direction:column;gap:8px">
            ${profile.mix
              .map(
                (m) => `
              <div>
                <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px">
                  <span style="font-weight:600">${esc(m.name)}</span>
                  <strong class="tabular">${m.pct}%</strong>
                </div>
                <div class="progress-track" style="height:6px"><div class="progress-fill" style="width:${m.pct}%"></div></div>
              </div>`
              )
              .join("")}
          </div>
        </article>
      </div>
    </div>

    <!-- 5-Step Personal Wealth Ladder + Holdings Table -->
    <div class="grid-2-wide">
      <article class="card anim-card" style="--d:290ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">Your Portfolio Holdings</h3>
            <div class="card-sub">Click any holding to update value, monthly DCA, or strategy notes</div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="glass-table">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Class</th>
                <th>Invested</th>
                <th>Value</th>
                <th>DCA/mo</th>
                <th>Gain</th>
              </tr>
            </thead>
            <tbody>
              ${
                holdings.length
                  ? holdings
                      .map((h) => {
                        const gain = h.current_value - h.invested_amount;
                        return `
                          <tr data-open-sheet="investment" data-id="${h.id}">
                            <td>
                              <div style="font-weight:700">${esc(h.asset_name)}</div>
                              <div style="font-size:11px;color:var(--muted)">${esc(h.ticker || "—")} · ${esc(h.risk_level)} risk</div>
                            </td>
                            <td><span class="pill-ghost">${esc(h.asset_class)}</span></td>
                            <td class="tabular">${fmtUSD(h.invested_amount)}</td>
                            <td class="tabular" style="font-weight:700">${fmtUSD(h.current_value)}</td>
                            <td class="tabular">${fmtUSD(h.monthly_dca)}</td>
                            <td class="tabular" style="color:${gain >= 0 ? "var(--emerald-ink)" : "var(--crimson-ink)"};font-weight:700">
                              ${gain >= 0 ? "+" : ""}${fmtUSD(gain)}
                            </td>
                          </tr>`;
                      })
                      .join("")
                  : `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--muted)">No investment holdings added yet. Click <strong>+ Add Holding</strong> above to track your own ETFs, savings, or stocks.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </article>

      <article class="card anim-card" style="--d:330ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">5-Step Personal Investing Ladder</h3>
            <div class="card-sub">Clear order of operations so you invest safely and confidently</div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:9px">
          ${ladder
            .map(
              (st) => `
            <div class="setting-row" style="margin:0;align-items:flex-start;${st.done ? "background:rgba(35,161,91,0.10);border-color:rgba(35,161,91,0.28)" : ""}">
              <span class="avatar-circle" style="width:28px;height:28px;font-size:12px;${st.done ? "background:var(--emerald);color:#fff" : ""}">
                ${st.done ? icon("check", 13) : st.step}
              </span>
              <div style="flex:1">
                <div class="setting-row-title">${esc(st.title)}</div>
                <div class="setting-row-desc">${esc(st.desc)}</div>
              </div>
            </div>`
            )
            .join("")}
        </div>
      </article>
    </div>
  `;
}
