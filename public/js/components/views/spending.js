/** Daily Spending & Everyday Money Tracker View */

import { icon } from "../../icons.js";
import { computeAnalytics, esc, fmtExactUSD, fmtUSD, formatShortDate } from "../../utils.js";
import { renderDonutHTML } from "../charts.js";

export function renderSpendingView(state) {
  const { data, ui } = state;
  const a = computeAnalytics(data, "month");
  const catFilter = ui.spendCatFilter || "All";
  const expenses = (data.expenses || []).filter((e) => catFilter === "All" || e.category === catFilter);

  const cap = a.dailySpendLimit;
  const capPct = Math.min(100, Math.round((a.todaySpend / Math.max(1, cap)) * 100));
  const remainingToday = Math.max(0, cap - a.todaySpend);
  const overCap = a.todaySpend > cap;

  const essentialTotal = (data.expenses || [])
    .filter((e) => e.is_essential)
    .slice(0, 20)
    .reduce((acc, e) => acc + Number(e.amount || 0), 0);
  const wantsTotal = (data.expenses || [])
    .filter((e) => !e.is_essential)
    .slice(0, 20)
    .reduce((acc, e) => acc + Number(e.amount || 0), 0);

  const cats = ["All", "Food & Dining", "Transport & Gas", "Bills & Rent", "School & Books", "Shopping & Fun", "Health & Gym"];

  return `
    <div class="view-header rv" style="--r:0">
      <div>
        <div class="eyebrow">HOW I SPEND MONEY EVERYDAY</div>
        <h1 class="view-title">Daily Spending &amp; Guardrails</h1>
        <p class="view-sub">Log everyday purchases in seconds, monitor your daily cap, and spot where cash leaks before they grow.</p>
      </div>
      <button type="button" class="cta-dark-pill" data-open-qa="expense">
        <span class="cta-plus-circle">${icon("plus", 14)}</span>
        <span>Log Expense</span>
      </button>
    </div>

    <div class="kpi-row-4">
      <div class="stat hot anim-card" style="--d:40ms">
        <div class="stat-glow glow-in"></div>
        <div class="stat-top"><span class="stat-label">Spent Today</span><span class="stat-badge-sq">${icon("wallet", 15)}</span></div>
        <div class="stat-val">${fmtExactUSD(a.todaySpend)}</div>
        <div class="stat-foot">
          <span class="delta ${overCap ? "down" : "up"}">${overCap ? "Over cap!" : `${fmtExactUSD(remainingToday)} left`}</span>
          <span class="stat-period">Cap: ${fmtUSD(cap)}</span>
        </div>
      </div>

      <div class="stat anim-card" style="--d:80ms">
        <div class="stat-top"><span class="stat-label">30-Day Total Spend</span><span class="stat-badge-sq">${icon("dollar", 15)}</span></div>
        <div class="stat-val" data-count-target="${Math.round(a.monthSpend)}" data-count-mode="usd">${fmtUSD(Math.round(a.monthSpend))}</div>
        <div class="stat-foot"><span class="delta warn">${fmtUSD(a.dailyAvgSpend)}/day avg</span><span class="stat-period">Last 30d</span></div>
      </div>

      <div class="stat anim-card" style="--d:120ms">
        <div class="stat-top"><span class="stat-label">Essential Needs</span><span class="stat-badge-sq">${icon("shield", 15)}</span></div>
        <div class="stat-val">${fmtUSD(essentialTotal)}</div>
        <div class="stat-foot"><span class="delta up">Rent, food, school</span><span class="stat-period">Core living</span></div>
      </div>

      <div class="stat anim-card" style="--d:160ms">
        <div class="stat-top"><span class="stat-label">Discretionary Wants</span><span class="stat-badge-sq">${icon("spark", 15)}</span></div>
        <div class="stat-val">${fmtUSD(wantsTotal)}</div>
        <div class="stat-foot"><span class="delta ${wantsTotal > 320 ? "warn" : "up"}">Best area to trim</span><span class="stat-period">Dining &amp; fun</span></div>
      </div>
    </div>

    <div class="grid-2-wide">
      <!-- Quick-Log Everyday Expense + Daily Cap Meter -->
      <article class="card card-gold-glow anim-card" style="--d:190ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">Today's Spending Cap &amp; Instant Log</h3>
            <div class="card-sub">Every unspent dollar under your ${fmtUSD(cap)} daily cap can sweep straight into savings!</div>
          </div>
          <span class="pill-dark">${capPct}% used</span>
        </div>

        <div style="margin:10px 0 18px">
          <div class="progress-track" style="height:14px">
            <div class="progress-fill ${overCap ? "crimson" : capPct > 80 ? "" : "emerald"}" style="width:${capPct}%"></div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-top:6px">
            <span>Spent today: <strong>${fmtExactUSD(a.todaySpend)}</strong></span>
            <span>Daily cap: <strong>${fmtExactUSD(cap)}</strong> (editable in Setting)</span>
          </div>
        </div>

        <form id="quick-spend-form" style="display:grid;grid-template-columns:1.5fr 0.8fr 1.1fr auto;gap:8px;align-items:center">
          <input class="glass-input" name="title" placeholder="Quick log: e.g. Coffee, Lunch, Uber..." required/>
          <input class="glass-input" type="number" step="0.01" min="0.01" name="amount" placeholder="$12.50" required/>
          <select class="glass-select" name="category">
            <option>Food &amp; Dining</option>
            <option>Transport &amp; Gas</option>
            <option>School &amp; Books</option>
            <option>Shopping &amp; Fun</option>
            <option>Bills &amp; Rent</option>
            <option>Health &amp; Gym</option>
          </select>
          <button type="submit" class="btn-primary" style="height:44px">${icon("plus", 14)} Log</button>
        </form>
      </article>

      <!-- Category Donut -->
      <article class="card anim-card" style="--d:230ms">
        <div class="card-head" style="margin-bottom:2px">
          <div>
            <h3 class="card-title">30-Day Spend Attribution</h3>
            <div class="card-sub">Click a slice or row to highlight</div>
          </div>
          <span class="pill-gold">${fmtUSD(Math.round(a.monthSpend))}</span>
        </div>
        ${renderDonutHTML(a.spendCategories, ui.activeSpendDonutIdx, "30d spent", "spend")}
      </article>
    </div>

    <article class="card anim-card" style="--d:270ms">
      <div class="filter-bar">
        <div>
          <h3 class="card-title">Everyday Expense History</h3>
          <div class="card-sub">Click any row to edit details or reclassify Need vs Want</div>
        </div>
        <div class="chip-row">
          ${cats
            .map(
              (c) => `
            <button type="button" class="filter-chip ${catFilter === c ? "active" : ""}" data-spend-cat="${esc(c)}">${esc(c)}</button>`
            )
            .join("")}
        </div>
      </div>

      <div class="table-wrap">
        <table class="glass-table">
          <thead>
            <tr>
              <th>Description</th>
              <th>Category</th>
              <th>Date</th>
              <th>Type</th>
              <th>Payment</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            ${
              expenses.length
                ? expenses
                    .map(
                      (ex) => `
                    <tr data-open-sheet="expense" data-id="${ex.id}">
                      <td>
                        <div style="font-weight:600">${esc(ex.title)}</div>
                        ${ex.notes ? `<div style="font-size:11px;color:var(--muted)">${esc(ex.notes)}</div>` : ""}
                      </td>
                      <td><span class="pill-ghost">${esc(ex.category)}</span></td>
                      <td class="tabular">${formatShortDate(ex.expense_date)}</td>
                      <td><span class="status-pill ${ex.is_essential ? "completed" : "studying"}">${ex.is_essential ? "Essential" : "Want"}</span></td>
                      <td>${esc(ex.payment_method)}</td>
                      <td class="tabular" style="font-weight:700">${fmtExactUSD(ex.amount)}</td>
                    </tr>`
                    )
                    .join("")
                : `<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--muted)">No everyday spending logged yet. Use the quick log bar above to record your first purchase.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </article>
  `;
}
