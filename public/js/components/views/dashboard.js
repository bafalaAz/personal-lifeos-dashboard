/** Home Dashboard Bento View (Faithful Architecture to glassy-dashboard-v58) */

import { icon } from "../../icons.js";
import {
  addDaysISO,
  computeAnalytics,
  esc,
  fmtExactUSD,
  fmtUSD,
  formatMonthYear,
  formatShortDate,
  formatTime12,
  getWeekStartISO,
  parseISO,
  splitWordsHTML,
} from "../../utils.js";
import {
  renderCapsuleChartHTML,
  renderDonutHTML,
  renderStackedMonthsHTML,
  renderWeeklyStemsHTML,
} from "../charts.js";
import { renderStudyDialCardHTML } from "../dialer.js";

export function renderDashboardView(state) {
  const { user, data, ui } = state;
  const a = computeAnalytics(data, ui.perfPeriod);

  // Active capsule index (default highest revenue category)
  const defaultCapIdx = a.byCategory.reduce(
    (best, c, i, arr) => (c.revenue > arr[best].revenue ? i : best),
    0
  );
  const activeCapIdx = ui.activeCapsuleIdx !== null ? ui.activeCapsuleIdx : defaultCapIdx;
  const activeCap = a.byCategory[activeCapIdx] || a.byCategory[0];

  // Active weekly stem (default peak day of week)
  const defaultStemIdx = a.weeklyDays.reduce(
    (best, d, i, arr) => (d.revenue > arr[best].revenue ? i : best),
    a.weeklyDays.length - 1
  );
  const activeStemIdx = ui.activeStemIdx !== null ? ui.activeStemIdx : defaultStemIdx;
  const activeStem = a.weeklyDays[activeStemIdx] || a.weeklyDays[6];

  // Weekly Mini Calendar (6 days Mon–Sat)
  const weekStart = getWeekStartISO(a.today, ui.calWeekOffset);
  const calDays = Array.from({ length: 6 }, (_, i) => {
    const iso = addDaysISO(weekStart, i);
    const dt = parseISO(iso);
    return {
      iso,
      name: dt.toLocaleDateString("en-US", { weekday: "short" }),
      num: dt.getDate(),
      isToday: iso === a.today,
    };
  });
  const weekEnd = calDays[calDays.length - 1].iso;
  const weekEvents = (data.calendar_events || [])
    .filter((ev) => ev.event_date >= weekStart && ev.event_date <= weekEnd)
    .slice(0, 4);

  // Accordion datasets
  const todayExpenses = (data.expenses || []).filter((e) => e.expense_date === a.today);
  const topSales = [...(data.sales || [])].sort((x, y) => y.profit - x.profit).slice(0, 3);
  const activeRules = (data.saving_rules || []).filter((r) => r.enabled).slice(0, 3);
  const upcomingImportant = a.importantEvents.slice(0, 3);

  const openAcc = ui.openAccordion || "spending";

  const spendCapPct = Math.min(100, Math.round((a.todaySpend / Math.max(1, a.dailySpendLimit)) * 100));
  const underCap = a.todaySpend <= a.dailySpendLimit;

  // Life Score / Completion overview for top-right card
  const lifeScore = Math.round((a.routinesPct * 0.4 + a.studyPct * 0.3 + a.weeklyGoalPct * 0.3));

  const routines = data.routines || [];
  const total6MoSales = a.months.reduce((s, m) => s + m.sales, 0);

  return `
    <!-- Hero Strip -->
    <section class="hero-strip">
      <div class="hero-left">
        <h1 class="welcome-title">${splitWordsHTML(`Welcome in, ${user?.display_name || "Alex"}`)}</h1>

        <div class="split-pills-row rv" style="--r:1">
          <button type="button" class="split-pill-group" data-nav="routines">
            <span class="split-pill-label">Routine Done</span>
            <span class="split-pill dark">${a.routinesPct}%</span>
          </button>
          <button type="button" class="split-pill-group" data-nav="sales">
            <span class="split-pill-label">Profit Margin</span>
            <span class="split-pill gold">${a.marginPct}%</span>
          </button>
          <button type="button" class="split-pill-group" data-nav="savings">
            <span class="split-pill-label">Weekly Sales Goal (${fmtUSD(a.weekRevenue)})</span>
            <span class="split-pill hatch">${a.weeklyGoalPct}%</span>
          </button>
          <button type="button" class="split-pill-group" data-nav="school">
            <span class="split-pill-label">Study Goal</span>
            <span class="split-pill outline">${a.studyPct}%</span>
          </button>
        </div>
      </div>

      <div class="hero-right rv" style="--r:2">
        <div class="hero-actions-row">
          <button type="button" class="live-summary-pill" data-nav="spending">
            <span class="live-dot" style="${underCap ? "" : "background:var(--crimson)"}"></span>
            <span>Today's spend: <strong>${fmtExactUSD(a.todaySpend)}</strong> / ${fmtUSD(a.dailySpendLimit)} cap →</span>
          </button>
          <button type="button" class="cta-dark-pill" id="btn-hero-add">
            <span class="cta-plus-circle">${icon("plus", 14)}</span>
            <span>Quick Entry</span>
          </button>
        </div>

        <div class="hero-kpis">
          <button type="button" class="hero-kpi" data-nav="sales">
            <span class="hero-kpi-val">
              <span class="hero-kpi-icon">${icon("bag", 17)}</span>
              <span data-count-target="${Math.round(a.monthRevenue)}" data-count-mode="usd-compact">${fmtUSD(a.monthRevenue, true)}</span>
            </span>
            <span class="hero-kpi-label">30-Day Sales</span>
          </button>

          <button type="button" class="hero-kpi" data-nav="sales">
            <span class="hero-kpi-val">
              <span class="hero-kpi-icon" style="color:var(--accent)">${icon("trending", 17)}</span>
              <span data-count-target="${Math.round(a.monthProfit)}" data-count-mode="usd-compact">${fmtUSD(a.monthProfit, true)}</span>
            </span>
            <span class="hero-kpi-label">Net Profit · 30d</span>
          </button>

          <button type="button" class="hero-kpi" data-nav="invest">
            <span class="hero-kpi-val">
              <span class="hero-kpi-icon">${icon("shield", 17)}</span>
              <span data-count-target="${Math.round(a.totalWealth)}" data-count-mode="usd-compact">${fmtUSD(a.totalWealth, true)}</span>
            </span>
            <span class="hero-kpi-label">Saved &amp; Invested</span>
          </button>
        </div>
      </div>
    </section>

    <!-- Main 4-Column Bento Grid -->
    <section class="bento-grid">
      <!-- Col 1, Row 1: SALES & PROFIT CAPSULES -->
      <article class="card card-gold-glow bento-capsules anim-card" style="--d:40ms">
        <div>
          <div class="card-head" style="margin-bottom:6px">
            <div>
              <div class="eyebrow">SALES &amp; PROFIT</div>
              <div class="big-metric" data-count-target="${Math.round(a.periodProfit)}" data-count-mode="usd">${fmtUSD(a.periodProfit)}</div>
            </div>
            <span class="delta up">↑ ${a.marginPct}% margin</span>
          </div>
          ${renderCapsuleChartHTML(a.byCategory, activeCapIdx)}
        </div>

        <div class="capsule-foot">
          <div>
            <div style="font-size:12.5px;font-weight:600">${esc(activeCap.category)} · ${activeCap.orders} orders</div>
            <div style="font-size:11px;color:var(--muted)">Sales ${fmtUSD(activeCap.revenue)} · tap any bar</div>
          </div>
          <button type="button" class="pill-dark" data-nav="sales">${fmtUSD(activeCap.profit)}</button>
        </div>
      </article>

      <!-- Col 2, Row 1: WEEKLY SALES VELOCITY -->
      <article class="card bento-velocity anim-card" style="--d:105ms">
        <div class="card-head" style="margin-bottom:4px">
          <div>
            <h3 class="card-title">Sales in the Week</h3>
            <div class="velocity-metric-row" style="margin-top:6px">
              <span class="velocity-metric" data-count-target="${Math.round(a.weekRevenue)}" data-count-mode="usd-compact">${fmtUSD(a.weekRevenue, true)}</span>
              <span style="font-size:11.5px;color:var(--muted);line-height:1.25">
                Last 7 days<br/>Profit: <strong>${fmtUSD(a.weekProfit)}</strong>
              </span>
            </div>
          </div>
          <button type="button" class="corner-arrow-btn" data-nav="sales" title="Open Sales &amp; Profit">
            ${icon("arrowUpRight", 15)}
          </button>
        </div>

        ${renderWeeklyStemsHTML(a.weeklyDays, activeStemIdx)}

        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:var(--muted);margin-top:4px">
          <span>${esc(activeStem.shortName)} (${formatShortDate(activeStem.iso)}): <strong>${fmtUSD(activeStem.revenue)}</strong></span>
          <span style="color:var(--emerald-ink);font-weight:700">+${fmtUSD(activeStem.profit)} net</span>
        </div>
      </article>

      <!-- Col 3, Row 1: LIVE STUDY FOCUS DIAL -->
      ${renderStudyDialCardHTML(state)}

      <!-- Col 4, Row 1-2: LIFE PULSE + 3-LAYER STACKED DARK ROUTINE CARD -->
      <article class="card bento-right-col anim-card" style="--d:225ms">
        <div>
          <div class="conv-top-row">
            <h3 class="card-title">Daily Life Pulse</h3>
            <span class="conv-pct">${lifeScore}%</span>
          </div>
          <div class="conv-segs">
            <div class="conv-seg-wrap">
              <span class="conv-seg-num">${a.routinesPct}%</span>
              <span class="conv-seg-bar gold fill-in" style="--fi:0">Routines</span>
            </div>
            <div class="conv-seg-wrap">
              <span class="conv-seg-num">${a.studyPct}%</span>
              <span class="conv-seg-bar dark fill-in" style="--fi:1">Study</span>
            </div>
            <div class="conv-seg-wrap">
              <span class="conv-seg-num">${spendCapPct}%</span>
              <span class="conv-seg-bar hatch fill-in" style="--fi:2">Cap</span>
            </div>
          </div>
        </div>

        <div class="onb-stack">
          <div class="onb-stack-back two"></div>
          <div class="onb-stack-back one"></div>
          <div class="onb-dark-card">
            <div>
              <div class="onb-head">
                <span class="onb-title">Today's Routine Tasks</span>
                <span class="onb-count">${a.routinesDone}/${a.routinesTotal}</span>
              </div>

              <div class="task-list-dark">
                ${
                  routines.length
                    ? routines
                        .slice(0, 6)
                        .map((r) => {
                          const iconName =
                            r.block === "Study" ? "book" : r.block === "Work" ? "briefcase" : r.block === "Evening" ? "wallet" : "spark";
                          return `
                            <div class="task-row-dark ${r.completed_today ? "done" : ""}">
                              <span class="task-icon-dark ${r.priority === "High" ? "gold" : ""}">${icon(iconName, 14)}</span>
                              <div class="task-info-dark" data-open-sheet="routine" data-id="${r.id}">
                                <div class="task-name-dark">${esc(r.title)}</div>
                                <div class="task-meta-dark">${esc(r.time_label)} · ${esc(r.block)} · 🔥 ${r.streak}d</div>
                              </div>
                              <button
                                type="button"
                                class="check-circle ${r.completed_today ? "checked" : ""}"
                                data-toggle-routine="${r.id}"
                                aria-label="Toggle ${esc(r.title)}"
                              >
                                ${r.completed_today ? icon("check", 12) : ""}
                              </button>
                            </div>`;
                        })
                        .join("")
                    : `<div style="padding:26px 10px;text-align:center;color:rgba(255,255,255,0.62);font-size:12.5px;line-height:1.5">
                        Your task list is completely blank.<br/>Type your first routine or task below and press <strong>Enter</strong>.
                      </div>`
                }
              </div>
            </div>

            <form class="inline-add-dark" id="inline-routine-form">
              <input
                class="inline-add-input"
                id="inline-routine-input"
                placeholder="+ Add routine or task (Enter)"
                autocomplete="off"
              />
            </form>
          </div>
        </div>
      </article>

      <!-- Col 1, Row 2: ACCORDION QUICK INSPECTOR -->
      <article class="card bento-accordion anim-card" style="--d:260ms">
        <div>
          <!-- Section 1: Today's Daily Spending -->
          <div class="acc-section ${openAcc === "spending" ? "open" : ""}">
            <button type="button" class="acc-btn" data-acc="spending">
              <span class="acc-btn-left">
                <span class="acc-dot gold"></span>
                <span>Today's Spending (${fmtExactUSD(a.todaySpend)})</span>
              </span>
              <span class="acc-chev">${icon("chevronDown", 15)}</span>
            </button>
            ${
              openAcc === "spending"
                ? `
              <div class="acc-body">
                ${
                  todayExpenses.length
                    ? todayExpenses
                        .slice(0, 3)
                        .map(
                          (ex) => `
                        <div class="acc-item" data-open-sheet="expense" data-id="${ex.id}">
                          <span class="acc-item-icon">${icon("wallet", 14)}</span>
                          <div class="acc-item-meta">
                            <div class="acc-item-title">${esc(ex.title)}</div>
                            <div class="acc-item-sub">${esc(ex.category)} · ${fmtExactUSD(ex.amount)}</div>
                          </div>
                          <span style="font-size:11px;font-weight:700">${fmtUSD(ex.amount)}</span>
                        </div>`
                        )
                        .join("")
                    : `<div style="font-size:12px;color:var(--muted);padding:6px">No spending logged today — great saving day!</div>`
                }
              </div>`
                : ""
            }
          </div>

          <!-- Section 2: Top Profit Products -->
          <div class="acc-section ${openAcc === "products" ? "open" : ""}">
            <button type="button" class="acc-btn" data-acc="products">
              <span class="acc-btn-left">
                <span class="acc-dot"></span>
                <span>Top Profit Sales</span>
              </span>
              <span class="acc-chev">${icon("chevronDown", 15)}</span>
            </button>
            ${
              openAcc === "products"
                ? `
              <div class="acc-body">
                ${
                  topSales.length
                    ? topSales
                        .map(
                          (s) => `
                        <div class="acc-item" data-open-sheet="sale" data-id="${s.id}">
                          <span class="acc-item-icon">${icon("bag", 14)}</span>
                          <div class="acc-item-meta">
                            <div class="acc-item-title">${esc(s.product_name)}</div>
                            <div class="acc-item-sub">${esc(s.category)} · +${fmtUSD(s.profit)} net</div>
                          </div>
                          <span class="pill-gold" style="padding:3px 8px;font-size:10.5px">${fmtUSD(s.revenue)}</span>
                        </div>`
                        )
                        .join("")
                    : `<div style="font-size:12px;color:var(--muted);padding:6px">No sales logged yet — click Quick Entry to add your first sale.</div>`
                }
              </div>`
                : ""
            }
          </div>

          <!-- Section 3: Important Work & School Dates -->
          <div class="acc-section ${openAcc === "important" ? "open" : ""}">
            <button type="button" class="acc-btn" data-acc="important">
              <span class="acc-btn-left">
                <span class="acc-dot"></span>
                <span>Important Work &amp; Exams</span>
              </span>
              <span class="acc-chev">${icon("chevronDown", 15)}</span>
            </button>
            ${
              openAcc === "important"
                ? `
              <div class="acc-body">
                ${
                  upcomingImportant.length
                    ? upcomingImportant
                        .map(
                          (ev) => `
                        <div class="acc-item" data-open-sheet="event" data-id="${ev.id}">
                          <span class="acc-item-icon">${icon(ev.category.includes("School") ? "book" : "briefcase", 14)}</span>
                          <div class="acc-item-meta">
                            <div class="acc-item-title">${esc(ev.title)}</div>
                            <div class="acc-item-sub">${formatShortDate(ev.event_date)} · ${formatTime12(ev.start_time)}</div>
                          </div>
                        </div>`
                        )
                        .join("")
                    : `<div style="font-size:12px;color:var(--muted);padding:6px">No important work days or exams pinned yet.</div>`
                }
              </div>`
                : ""
            }
          </div>

          <!-- Section 4: Active Saving Rules -->
          <div class="acc-section ${openAcc === "rules" ? "open" : ""}">
            <button type="button" class="acc-btn" data-acc="rules">
              <span class="acc-btn-left">
                <span class="acc-dot gold"></span>
                <span>Money-Saving Rules</span>
              </span>
              <span class="acc-chev">${icon("chevronDown", 15)}</span>
            </button>
            ${
              openAcc === "rules"
                ? `
              <div class="acc-body">
                ${
                  activeRules.length
                    ? activeRules
                        .map(
                          (rule) => `
                        <div class="acc-item" data-nav="savings">
                          <span class="acc-item-icon">${icon("piggy", 14)}</span>
                          <div class="acc-item-meta">
                            <div class="acc-item-title">${esc(rule.title)}</div>
                            <div class="acc-item-sub">Saves ~${fmtUSD(rule.estimated_monthly_save)}/mo</div>
                          </div>
                        </div>`
                        )
                        .join("")
                    : `<div style="font-size:12px;color:var(--muted);padding:6px">Open <strong>How to Save</strong> to set your savings targets &amp; rules.</div>`
                }
              </div>`
                : ""
            }
          </div>
        </div>
      </article>

      <!-- Col 2-3, Row 2: WORK IMPORTANT DAYS & SCHOOL SCHEDULE -->
      <article class="card bento-calendar anim-card" style="--d:310ms">
        <div>
          <div class="cal-top">
            <button type="button" class="cal-nav-btn" id="cal-prev-week">Last week</button>
            <span class="cal-month-title">${formatMonthYear(parseISO(weekStart))} · Work &amp; School</span>
            <button type="button" class="cal-nav-btn" id="cal-next-week">Next week</button>
          </div>

          <div class="cal-days-header">
            <span style="font-size:10.5px;font-weight:700;color:var(--muted);text-transform:uppercase">Time</span>
            ${calDays
              .map(
                (d) => `
              <button type="button" class="cal-day-head ${d.isToday ? "today" : ""}" data-nav="calendar">
                <span class="cal-day-name">${esc(d.name)}</span>
                <span class="cal-day-num">${d.num}</span>
              </button>`
              )
              .join("")}
          </div>

          <div class="cal-grid-body">
            ${
              weekEvents.length
                ? weekEvents
                    .map((ev, idx) => {
                      const isWork = ev.category.includes("Work");
                      const isSchool = ev.category.includes("School");
                      const pillCls = isWork ? "work" : isSchool ? "school" : "personal";
                      const indent = Math.min(34, idx * 11);
                      return `
                        <div class="cal-slot-row">
                          <span class="cal-time-lbl">${formatTime12(ev.start_time)}</span>
                          <div class="cal-event-track" style="padding-left:${indent}%">
                            <div class="cal-event-pill ${pillCls}" data-open-sheet="event" data-id="${ev.id}">
                              <div style="min-width:0">
                                <div class="cal-ev-title">${ev.is_important ? "★ " : ""}${esc(ev.title)}</div>
                                <div class="cal-ev-sub">${formatShortDate(ev.event_date)} · ${formatTime12(ev.start_time)} · ${esc(ev.location || ev.category)}</div>
                              </div>
                              <div class="cal-ev-badges">
                                <span class="mini-tag ${isWork ? "gold" : "dark"}">${isWork ? "WK" : isSchool ? "SC" : "ME"}</span>
                              </div>
                            </div>
                          </div>
                        </div>`;
                    })
                    .join("")
                : `<div style="padding:26px;text-align:center;color:var(--muted);font-size:13px">No work shifts or school events in this week. <button type="button" class="pop-link" style="text-decoration:underline" id="btn-add-ev-empty">+ Schedule one</button></div>`
            }
          </div>
        </div>
      </article>
    </section>

    <!-- Lower Financial Intelligence Overview -->
    <section class="rv" style="--r:4">
      <div class="section-head-row">
        <div>
          <div class="eyebrow">PERSONAL WEALTH &amp; CASHFLOW INTELLIGENCE</div>
          <h2 class="section-title">Sales, Profit &amp; Everyday Spending Overview</h2>
        </div>

        <div class="mini-filter-pill" role="tablist" aria-label="Timeframe">
          ${["month", "quarter", "year"]
            .map(
              (p) => `
            <button type="button" class="${ui.perfPeriod === p ? "active" : ""}" data-perf-period="${p}">
              ${p[0].toUpperCase() + p.slice(1)}
            </button>`
            )
            .join("")}
        </div>
      </div>

      <div class="extra-bento-row">
        <!-- 2x2 Stat Mini-Cards -->
        <div class="stat-grid-2x2">
          <div class="stat hot anim-card" style="--d:350ms">
            <div class="stat-glow glow-in"></div>
            <div class="stat-top">
              <span class="stat-label">Net Profit</span>
              <span class="stat-badge-sq">${icon("dollar", 15)}</span>
            </div>
            <div class="stat-val" data-count-target="${Math.round(a.periodProfit)}" data-count-mode="usd">${fmtUSD(a.periodProfit)}</div>
            <div class="stat-foot">
              <span class="delta up">↑ ${a.marginPct}% margin</span>
              <span class="stat-period">${ui.perfPeriod === "month" ? "Last 30d" : ui.perfPeriod === "quarter" ? "Last 90d" : "Last 12m"}</span>
            </div>
          </div>

          <div class="stat anim-card" style="--d:390ms">
            <div class="stat-top">
              <span class="stat-label">Gross Sales</span>
              <span class="stat-badge-sq">${icon("bag", 15)}</span>
            </div>
            <div class="stat-val" data-count-target="${Math.round(a.periodRevenue)}" data-count-mode="usd">${fmtUSD(a.periodRevenue)}</div>
            <div class="stat-foot">
              <span class="delta up">↑ ${a.weeklyGoalPct}% wk goal</span>
              <span class="stat-period">Revenue</span>
            </div>
          </div>

          <div class="stat anim-card" style="--d:430ms">
            <div class="stat-top">
              <span class="stat-label">Daily Avg Spend</span>
              <span class="stat-badge-sq">${icon("wallet", 15)}</span>
            </div>
            <div class="stat-val" data-count-target="${Math.round(a.dailyAvgSpend)}" data-count-mode="usd">${fmtUSD(a.dailyAvgSpend)}</div>
            <div class="stat-foot">
              <span class="delta ${a.dailyAvgSpend <= a.dailySpendLimit ? "up" : "down"}">${a.dailyAvgSpend <= a.dailySpendLimit ? "Under" : "Over"} $${a.dailySpendLimit} cap</span>
              <span class="stat-period">Per day</span>
            </div>
          </div>

          <div class="stat anim-card" style="--d:470ms">
            <div class="stat-top">
              <span class="stat-label">Invested Portfolio</span>
              <span class="stat-badge-sq">${icon("trending", 15)}</span>
            </div>
            <div class="stat-val" data-count-target="${Math.round(a.totalInvestedVal)}" data-count-mode="usd">${fmtUSD(a.totalInvestedVal)}</div>
            <div class="stat-foot">
              <span class="delta up">+${fmtUSD(a.investGain)} gain</span>
              <span class="stat-period">${(data.investments || []).length} assets</span>
            </div>
          </div>
        </div>

        <!-- Stacked Bar Chart: Net Profit vs Spending (6 months) -->
        <article class="card stacked-chart-card anim-card" style="--d:410ms">
          <div>
            <div class="card-head" style="margin-bottom:6px">
              <div>
                <h3 class="card-title">Profit vs Daily Spending</h3>
                <div class="card-sub">6-month cashflow rhythm · hover any bar</div>
              </div>
              <button type="button" class="corner-arrow-btn" data-nav="savings" title="Open How to Save">
                ${icon("arrowUpRight", 15)}
              </button>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
              <div style="display:flex;align-items:center;gap:10px">
                <span style="font-family:var(--font-display);font-size:26px;font-weight:500">${fmtUSD(total6MoSales, true)}</span>
                <span class="delta up">↑ 6 mo sales</span>
              </div>
              <div class="legend-row">
                <button type="button" class="legend-pill ${ui.showProfitSeries ? "" : "off"}" id="toggle-series-profit">
                  <span class="legend-dot" style="background:var(--yellow)"></span> Net Profit
                </button>
                <button type="button" class="legend-pill ${ui.showSpendSeries ? "" : "off"}" id="toggle-series-spend">
                  <span class="legend-dot" style="background:var(--charcoal)"></span> Spending
                </button>
              </div>
            </div>
          </div>

          ${renderStackedMonthsHTML(a.months, ui.showProfitSeries, ui.showSpendSeries)}
        </article>

        <!-- Donut Card: Daily Spending Attribution -->
        <article class="card anim-card" style="--d:460ms">
          <div class="card-head" style="margin-bottom:2px">
            <div>
              <h3 class="card-title">Spending Breakdown</h3>
              <div class="card-sub">Where your money goes · click to inspect</div>
            </div>
            <button type="button" class="pill-gold" data-nav="spending">${fmtUSD(a.periodSpend, true)}</button>
          </div>
          ${renderDonutHTML(a.spendCategories, ui.activeSpendDonutIdx, "Total spent", "spend")}
        </article>
      </div>
    </section>
  `;
}
