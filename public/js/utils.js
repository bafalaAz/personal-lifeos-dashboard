/** Formatting, date math, count-up animations, View Transitions & Toasts */

export function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function fmtUSD(num, compact = false) {
  const n = Number(num || 0);
  if (compact) {
    const abs = Math.abs(n);
    const sign = n < 0 ? "-" : "";
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 10_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
    if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(2)}k`;
    return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
  }
  const hasCents = Math.abs(n % 1) > 0.005 && Math.abs(n) < 1000;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(n);
}

export function fmtExactUSD(num) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(num || 0));
}

export function fmtPct(num) {
  return `${Math.round(Number(num || 0))}%`;
}

export function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseISO(iso) {
  const [y, m, d] = String(iso || todayISO()).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(iso, delta) {
  const dt = parseISO(iso);
  dt.setDate(dt.getDate() + delta);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysDiff(isoA, isoB) {
  const a = parseISO(isoA);
  const b = parseISO(isoB);
  return Math.round((a - b) / 86400000);
}

export function formatShortDate(iso) {
  const dt = parseISO(iso);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatMonthYear(dt) {
  return dt.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

export function getWeekStartISO(baseIso, weekOffset = 0) {
  const dt = parseISO(baseIso);
  const dow = dt.getDay(); // 0=Sun .. 6=Sat
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  dt.setDate(dt.getDate() + diffToMon + weekOffset * 7);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatTime12(hhmm) {
  if (!hhmm) return "";
  const [hStr, mStr] = String(hhmm).split(":");
  const h = Number(hStr);
  const m = mStr || "00";
  if (Number.isNaN(h)) return hhmm;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${ampm}`;
}

export function splitWordsHTML(text) {
  return String(text || "")
    .split(" ")
    .map((w, i) => `<span class="word" style="--wi:${i}">${esc(w)}</span>`)
    .join(" ");
}

/** Smooth JS count-up for numeric displays (matches original counter feel) */
export function runCountUps(rootEl = document) {
  if (document.documentElement.dataset.motion === "reduced") return;
  const nodes = rootEl.querySelectorAll("[data-count-target]");
  nodes.forEach((el) => {
    const target = Number(el.dataset.countTarget);
    const mode = el.dataset.countMode || "usd";
    if (Number.isNaN(target)) return;
    const duration = 680;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = target * eased;
      if (mode === "usd") el.textContent = fmtUSD(val);
      else if (mode === "usd-compact") el.textContent = fmtUSD(val, true);
      else if (mode === "pct") el.textContent = `${Math.round(val)}%`;
      else el.textContent = Math.round(val).toLocaleString("en-US");
      if (t < 1) requestAnimationFrame(step);
      else {
        if (mode === "usd") el.textContent = fmtUSD(target);
        else if (mode === "usd-compact") el.textContent = fmtUSD(target, true);
        else if (mode === "pct") el.textContent = `${Math.round(target)}%`;
        else el.textContent = Math.round(target).toLocaleString("en-US");
      }
    };
    requestAnimationFrame(step);
  });
}

/** View Transitions API liquid swatch color spill from click point */
export function applyThemeWithLiquidSpill(applyFn, clickEvent = null) {
  const html = document.documentElement;
  if (clickEvent && typeof clickEvent.clientX === "number") {
    html.style.setProperty("--vt-x", `${clickEvent.clientX}px`);
    html.style.setProperty("--vt-y", `${clickEvent.clientY}px`);
  } else {
    html.style.setProperty("--vt-x", "50%");
    html.style.setProperty("--vt-y", "50%");
  }
  const reduced = html.dataset.motion === "reduced";
  if (!reduced && typeof document.startViewTransition === "function") {
    document.startViewTransition(() => applyFn());
  } else {
    applyFn();
  }
}

/** Dark floating toast stack */
export function showToast(message, type = "info") {
  const root = document.getElementById("toast-root");
  if (!root) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<span class="toast-dot"></span><span>${esc(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(8px) scale(0.95)";
    el.style.transition = "all 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

/** Compute personal analytics from live SQLite payload */
export function computeAnalytics(data, period = "month") {
  const today = data.today || todayISO();
  const sales = data.sales || [];
  const expenses = data.expenses || [];
  const routines = data.routines || [];
  const study = data.study_items || [];
  const events = data.calendar_events || [];
  const goals = data.savings_goals || [];
  const investments = data.investments || [];
  const settings = data.settings || {};

  const periodDays = period === "month" ? 30 : period === "quarter" ? 90 : 365;
  const inPeriod = (iso) => {
    const diff = daysDiff(today, iso);
    return diff >= 0 && diff <= periodDays;
  };

  const periodSales = sales.filter((s) => inPeriod(s.sale_date));
  const periodExpenses = expenses.filter((e) => inPeriod(e.expense_date));
  const monthSales = sales.filter((s) => {
    const diff = daysDiff(today, s.sale_date);
    return diff >= 0 && diff <= 30;
  });
  const monthExpenses = expenses.filter((e) => {
    const diff = daysDiff(today, e.expense_date);
    return diff >= 0 && diff <= 30;
  });

  const weekSalesList = sales.filter((s) => {
    const diff = daysDiff(today, s.sale_date);
    return diff >= 0 && diff < 7;
  });
  const todayExpensesList = expenses.filter((e) => e.expense_date === today);

  const periodRevenue = periodSales.reduce((a, s) => a + Number(s.revenue || 0), 0);
  const periodProfit = periodSales.reduce((a, s) => a + Number(s.profit || 0), 0);
  const periodSpend = periodExpenses.reduce((a, e) => a + Number(e.amount || 0), 0);

  const monthRevenue = monthSales.reduce((a, s) => a + Number(s.revenue || 0), 0);
  const monthProfit = monthSales.reduce((a, s) => a + Number(s.profit || 0), 0);
  const monthSpend = monthExpenses.reduce((a, e) => a + Number(e.amount || 0), 0);
  const marginPct = monthRevenue > 0 ? Math.round((monthProfit / monthRevenue) * 100) : 0;

  const weekRevenue = weekSalesList.reduce((a, s) => a + Number(s.revenue || 0), 0);
  const weekProfit = weekSalesList.reduce((a, s) => a + Number(s.profit || 0), 0);
  const todaySpend = todayExpensesList.reduce((a, e) => a + Number(e.amount || 0), 0);
  const dailyAvgSpend = periodSpend / Math.max(1, periodDays);

  // Total Savings & Investments
  const totalSaved = goals.reduce((a, g) => a + Number(g.current_amount || 0), 0);
  const totalSavedTarget = goals.reduce((a, g) => a + Number(g.target_amount || 0), 0);
  const totalInvestedCost = investments.reduce((a, i) => a + Number(i.invested_amount || 0), 0);
  const totalInvestedVal = investments.reduce((a, i) => a + Number(i.current_value || 0), 0);
  const totalWealth = totalSaved + totalInvestedVal;

  // Routine & Study completion
  const routinesDone = routines.filter((r) => r.completed_today).length;
  const routinesPct = routines.length ? Math.round((routinesDone / routines.length) * 100) : 0;
  const studyTargetMins = study.reduce((a, s) => a + Number(s.target_minutes || 0), 0);
  const studyLoggedMins = study.reduce((a, s) => a + Number(s.logged_minutes || 0), 0);
  const studyPct = studyTargetMins ? Math.min(100, Math.round((studyLoggedMins / studyTargetMins) * 100)) : 0;
  const upcomingExams = study.filter((s) => s.status !== "Completed").length;

  // Weekly 7-day sales array (trailing 7 days ending today)
  const dayLetters = ["S", "M", "T", "W", "T", "F", "S"];
  const weeklyDays = [];
  for (let offset = -6; offset <= 0; offset++) {
    const iso = addDaysISO(today, offset);
    const dt = parseISO(iso);
    const daySales = sales.filter((s) => s.sale_date === iso);
    const rev = daySales.reduce((a, s) => a + Number(s.revenue || 0), 0);
    const prof = daySales.reduce((a, s) => a + Number(s.profit || 0), 0);
    weeklyDays.push({
      iso,
      letter: dayLetters[dt.getDay()],
      shortName: dt.toLocaleDateString("en-US", { weekday: "short" }),
      isWeekend: dt.getDay() === 0 || dt.getDay() === 6,
      revenue: rev,
      profit: prof,
      count: daySales.length,
    });
  }

  // Sales by Category (6 capsules)
  const categories = ["Tech", "Apparel", "Home", "Beauty", "Digital", "Accessories"];
  const byCategory = categories.map((cat) => {
    const rows = periodSales.filter((s) => s.category === cat);
    const rev = rows.reduce((a, s) => a + Number(s.revenue || 0), 0);
    const prof = rows.reduce((a, s) => a + Number(s.profit || 0), 0);
    return {
      category: cat,
      short: cat === "Accessories" ? "Acc" : cat.slice(0, 4),
      revenue: rev,
      profit: prof,
      orders: rows.length,
    };
  });

  // 6-Month Sales vs Spending stacked bar series
  const months = [];
  const baseDt = parseISO(today);
  for (let mAgo = 5; mAgo >= 0; mAgo--) {
    const d = new Date(baseDt.getFullYear(), baseDt.getMonth() - mAgo, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const mSales = sales.filter((s) => String(s.sale_date).startsWith(ym));
    const mExps = expenses.filter((e) => String(e.expense_date).startsWith(ym));
    months.push({
      ym,
      label: d.toLocaleDateString("en-US", { month: "short" }),
      sales: mSales.reduce((a, s) => a + Number(s.revenue || 0), 0),
      profit: mSales.reduce((a, s) => a + Number(s.profit || 0), 0),
      spending: mExps.reduce((a, e) => a + Number(e.amount || 0), 0),
    });
  }

  // Spending breakdown by category (Donut)
  const spendMap = {};
  periodExpenses.forEach((e) => {
    spendMap[e.category] = (spendMap[e.category] || 0) + Number(e.amount || 0);
  });
  const spendColors = ["#232220", "#f8d353", "#7d776c", "#b5ad9f", "#d4a82a", "#57514a"];
  const spendCategories = Object.entries(spendMap)
    .sort((a, b) => b[1] - a[1])
    .map(([name, amount], idx) => ({
      name,
      amount: Math.round(amount * 100) / 100,
      pct: periodSpend > 0 ? Math.round((amount / periodSpend) * 100) : 0,
      color: spendColors[idx % spendColors.length],
    }));

  const weeklyGoalPct = Math.min(
    100,
    Math.round((weekRevenue / Math.max(1, Number(settings.weekly_sales_goal || 1450))) * 100)
  );
  const netCashflow = Math.max(0, monthProfit - monthSpend);
  const savingsRatePct =
    monthRevenue > 0 ? Math.max(0, Math.min(100, Math.round(((monthProfit - monthSpend * 0.45) / Math.max(1, monthRevenue)) * 100))) : 24;

  const importantEvents = events.filter((e) => e.is_important && daysDiff(e.event_date, today) >= 0);

  return {
    today,
    periodRevenue,
    periodProfit,
    periodSpend,
    monthRevenue,
    monthProfit,
    monthSpend,
    marginPct,
    weekRevenue,
    weekProfit,
    weeklyGoalPct,
    todaySpend,
    dailySpendLimit: Number(settings.daily_spend_limit || 55),
    dailyAvgSpend,
    totalSaved,
    totalSavedTarget,
    totalInvestedCost,
    totalInvestedVal,
    investGain: totalInvestedVal - totalInvestedCost,
    totalWealth,
    routinesDone,
    routinesTotal: routines.length,
    routinesPct,
    studyTargetMins,
    studyLoggedMins,
    studyPct,
    upcomingExams,
    weeklyDays,
    byCategory,
    months,
    spendCategories,
    netCashflow,
    savingsRatePct,
    importantEvents,
  };
}
