/** Sales & Profit Dedicated View */

import { icon } from "../../icons.js";
import { computeAnalytics, esc, fmtExactUSD, fmtUSD, formatShortDate } from "../../utils.js";
import { renderCapsuleChartHTML, renderWeeklyStemsHTML } from "../charts.js";

export function renderSalesView(state) {
  const { data, ui } = state;
  const a = computeAnalytics(data, "month");
  const catFilter = ui.salesCatFilter || "All";
  const sales = (data.sales || []).filter((s) => catFilter === "All" || s.category === catFilter);

  const totalRevAll = sales.reduce((acc, s) => acc + Number(s.revenue || 0), 0);
  const totalProfAll = sales.reduce((acc, s) => acc + Number(s.profit || 0), 0);
  const avgMargin = totalRevAll > 0 ? Math.round((totalProfAll / totalRevAll) * 100) : 0;

  const defaultCapIdx = a.byCategory.reduce((b, c, i, arr) => (c.revenue > arr[b].revenue ? i : b), 0);
  const activeCapIdx = ui.activeCapsuleIdx !== null ? ui.activeCapsuleIdx : defaultCapIdx;
  const defaultStemIdx = a.weeklyDays.reduce((b, d, i, arr) => (d.revenue > arr[b].revenue ? i : b), a.weeklyDays.length - 1);
  const activeStemIdx = ui.activeStemIdx !== null ? ui.activeStemIdx : defaultStemIdx;

  const categories = ["All", "Tech", "Apparel", "Home", "Beauty", "Digital", "Accessories"];

  return `
    <div class="view-header rv" style="--r:0">
      <div>
        <div class="eyebrow">BUSINESS &amp; PERSONAL REVENUE</div>
        <h1 class="view-title">Sales, Weekly Velocity &amp; Net Profit</h1>
        <p class="view-sub">Track every item sold, unit cost, net profit margin, and weekly momentum. Click any sale to edit in the side sheet.</p>
      </div>
      <button type="button" class="cta-dark-pill" data-open-qa="sale">
        <span class="cta-plus-circle">${icon("plus", 14)}</span>
        <span>Log New Sale</span>
      </button>
    </div>

    <div class="kpi-row-4">
      <div class="stat hot anim-card" style="--d:40ms">
        <div class="stat-glow glow-in"></div>
        <div class="stat-top"><span class="stat-label">30-Day Net Profit</span><span class="stat-badge-sq">${icon("dollar", 15)}</span></div>
        <div class="stat-val" data-count-target="${Math.round(a.monthProfit)}" data-count-mode="usd">${fmtUSD(a.monthProfit)}</div>
        <div class="stat-foot"><span class="delta up">${a.marginPct}% margin</span><span class="stat-period">After COGS</span></div>
      </div>

      <div class="stat anim-card" style="--d:80ms">
        <div class="stat-top"><span class="stat-label">This Week's Sales</span><span class="stat-badge-sq">${icon("trending", 15)}</span></div>
        <div class="stat-val" data-count-target="${Math.round(a.weekRevenue)}" data-count-mode="usd">${fmtUSD(a.weekRevenue)}</div>
        <div class="stat-foot"><span class="delta up">+${fmtUSD(a.weekProfit)} profit</span><span class="stat-period">${a.weeklyGoalPct}% of goal</span></div>
      </div>

      <div class="stat anim-card" style="--d:120ms">
        <div class="stat-top"><span class="stat-label">30-Day Gross Sales</span><span class="stat-badge-sq">${icon("bag", 15)}</span></div>
        <div class="stat-val" data-count-target="${Math.round(a.monthRevenue)}" data-count-mode="usd">${fmtUSD(a.monthRevenue)}</div>
        <div class="stat-foot"><span class="delta up">${(data.sales || []).length} total orders</span><span class="stat-period">All channels</span></div>
      </div>

      <div class="stat anim-card" style="--d:160ms">
        <div class="stat-top"><span class="stat-label">Auto-Save From Profit</span><span class="stat-badge-sq">${icon("piggy", 15)}</span></div>
        <div class="stat-val">${fmtUSD((a.weekProfit * Number(data.settings?.auto_save_profit_pct || 20)) / 100)}</div>
        <div class="stat-foot"><span class="delta warn">${data.settings?.auto_save_profit_pct || 20}% weekly rule</span><span class="stat-period">Sweep Sunday</span></div>
      </div>
    </div>

    <div class="grid-2">
      <article class="card anim-card" style="--d:180ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">Sales in the Week (7-Day Rhythm)</h3>
            <div class="card-sub">Click any day stem to inspect daily sales &amp; net profit</div>
          </div>
          <span class="pill-gold">${fmtUSD(a.weekRevenue)}</span>
        </div>
        ${renderWeeklyStemsHTML(a.weeklyDays, activeStemIdx)}
      </article>

      <article class="card card-gold-glow anim-card" style="--d:220ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">Profit by Product Category</h3>
            <div class="card-sub">Filtered margin average: <strong>${avgMargin}%</strong></div>
          </div>
          <span class="pill-dark">${fmtUSD(totalProfAll)} profit</span>
        </div>
        ${renderCapsuleChartHTML(a.byCategory, activeCapIdx)}
      </article>
    </div>

    <article class="card anim-card" style="--d:260ms">
      <div class="filter-bar">
        <div>
          <h3 class="card-title">Sales &amp; Profit Ledger</h3>
          <div class="card-sub">Showing ${sales.length} orders · Total ${fmtUSD(totalRevAll)} revenue · ${fmtUSD(totalProfAll)} net profit</div>
        </div>
        <div class="chip-row">
          ${categories
            .map(
              (c) => `
            <button type="button" class="filter-chip ${catFilter === c ? "active" : ""}" data-sales-cat="${esc(c)}">${esc(c)}</button>`
            )
            .join("")}
        </div>
      </div>

      <div class="table-wrap">
        <table class="glass-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Date</th>
              <th>Qty</th>
              <th>Cost</th>
              <th>Sale Price</th>
              <th>Revenue</th>
              <th>Net Profit</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${
              sales.length
                ? sales
                    .map((s) => {
                      const margin = s.revenue > 0 ? Math.round((s.profit / s.revenue) * 100) : 0;
                      return `
                        <tr data-open-sheet="sale" data-id="${s.id}">
                          <td>
                            <div style="font-weight:600">${esc(s.product_name)}</div>
                            <div style="font-size:11px;color:var(--muted)">${esc(s.channel)}</div>
                          </td>
                          <td><span class="pill-ghost">${esc(s.category)}</span></td>
                          <td class="tabular">${formatShortDate(s.sale_date)}</td>
                          <td class="tabular">${s.quantity}</td>
                          <td class="tabular">${fmtExactUSD(s.unit_cost)}</td>
                          <td class="tabular">${fmtExactUSD(s.sale_price)}</td>
                          <td class="tabular" style="font-weight:600">${fmtExactUSD(s.revenue)}</td>
                          <td class="tabular">
                            <span style="color:var(--emerald-ink);font-weight:700">+${fmtExactUSD(s.profit)}</span>
                            <span style="font-size:11px;color:var(--muted);margin-left:4px">${margin}%</span>
                          </td>
                          <td><span class="status-pill ${esc(s.status.toLowerCase())}">${esc(s.status)}</span></td>
                        </tr>`;
                    })
                    .join("")
                : `<tr><td colspan="9" style="text-align:center;padding:24px;color:var(--muted)">No sales logged yet. Click <strong>+ Log New Sale</strong> above to record your first sale and profit margin.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </article>
  `;
}
