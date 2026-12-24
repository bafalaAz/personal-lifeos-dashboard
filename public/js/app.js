/** Personal LifeOS Dashboard — Main SPA Orchestrator */

import { api } from "./api.js";
import {
  applyThemeWithLiquidSpill,
  fmtUSD,
  runCountUps,
  showToast,
  todayISO,
} from "./utils.js";
import { renderLoginScreen } from "./components/login.js";
import { NAV_ITEMS, positionNavIndicator, renderMobileBottomNav, renderTopbarHTML } from "./components/topbar.js";
import { formatTimerMMSS, renderFocusDock } from "./components/dialer.js";
import { renderDetailSheet } from "./components/sheet.js";
import { renderModals } from "./components/modals.js";
import { renderDashboardView } from "./components/views/dashboard.js";
import { renderSalesView } from "./components/views/sales.js";
import { renderSpendingView } from "./components/views/spending.js";
import { renderRoutinesView } from "./components/views/routines.js";
import { renderSchoolView } from "./components/views/school.js";
import { renderCalendarView } from "./components/views/calendar.js";
import { renderSavingsView } from "./components/views/savings.js";
import { renderCompoundCurveSVG } from "./components/charts.js";
import { computeCompoundSeries, renderInvestView } from "./components/views/invest.js";
import { renderSettingsView } from "./components/views/settings.js";

const appRoot = document.getElementById("app");

const state = {
  authenticated: false,
  user: null,
  data: null,
  deviceInfo: null,
  pwaPrompt: null,
  route: "dashboard",
  settled: false,
  openPopover: null, // 'notifs' | 'user' | null
  sheet: null, // { kind, item } | null
  modal: null, // { type: 'palette' | 'quick-add', tab? } | null
  ui: {
    mobileMoreOpen: false,
    platformTab: "ios",
    perfPeriod: "month",
    activeCapsuleIdx: null,
    activeStemIdx: null,
    activeSpendDonutIdx: null,
    activeInvestDonutIdx: null,
    openAccordion: "spending",
    calWeekOffset: 0,
    calCatFilter: "All",
    salesCatFilter: "All",
    spendCatFilter: "All",
    showProfitSeries: true,
    showSpendSeries: true,
    investSim: { principal: 6500, monthly: 450, rate: 9.0, years: 15 },
  },
  focus: {
    active: false,
    paused: false,
    queueIdx: 0,
    elapsedSec: 0,
    targetSec: 25 * 60,
    timerId: null,
  },
};

function applyVisualSettings(settings) {
  if (!settings) return;
  const html = document.documentElement;
  html.dataset.accent = settings.accent || "gold";
  html.dataset.glass = settings.glass_mode || "aura";
  html.dataset.motion = settings.reduced_motion ? "reduced" : "full";
  html.style.setProperty("--z", String(settings.zoom || 0.84));
}

async function boot() {
  try {
    const me = await api.me();
    if (!me.authenticated) {
      state.authenticated = false;
      clearFocusTimer();
      document.getElementById("mobile-nav-root").innerHTML = "";
      document.getElementById("dock-root").innerHTML = "";
      document.getElementById("sheet-root").innerHTML = "";
      document.getElementById("modal-root").innerHTML = "";
      renderLoginScreen(appRoot, async () => {
        await loadAuthenticatedWorkspace();
      });
      return;
    }
    await loadAuthenticatedWorkspace();
  } catch (err) {
    showToast(err.message || "Could not reach server", "error");
    renderLoginScreen(appRoot, loadAuthenticatedWorkspace);
  }
}

async function loadAuthenticatedWorkspace() {
  const [payload, devInfo] = await Promise.all([
    api.bootstrap(),
    api.deviceInfo().catch(() => null),
  ]);
  state.authenticated = true;
  state.user = payload.user;
  state.data = payload;
  state.deviceInfo = devInfo;
  state.settled = false;
  const hashRoute = (window.location.hash || "").replace(/^#/, "");
  if (NAV_ITEMS.some((i) => i.id === hashRoute) || hashRoute === "settings") {
    state.route = hashRoute;
  }
  applyVisualSettings(payload.settings);
  // Sync simulator principal cleanly from this user's actual portfolio balance
  const invVal = (payload.investments || []).reduce((a, i) => a + Number(i.current_value || 0), 0);
  state.ui.investSim.principal = invVal > 0 ? Math.round(invVal / 500) * 500 : 0;
  renderApp({ fullEntrance: true });
  setTimeout(() => {
    state.settled = true;
    document.querySelector(".main-stage")?.classList.add("settled");
  }, 1100);
}

async function refreshBootstrap(silent = true) {
  const payload = await api.bootstrap();
  state.user = payload.user;
  state.data = payload;
  applyVisualSettings(payload.settings);
  renderApp({ keepScroll: true, skipCountUps: silent, noEnter: silent });
}

function clearFocusTimer() {
  if (state.focus.timerId) {
    clearInterval(state.focus.timerId);
    state.focus.timerId = null;
  }
}

const focusHandlers = {
  togglePlayPause() {
    if (!state.focus.active) {
      state.focus.active = true;
      state.focus.paused = false;
      state.focus.elapsedSec = 0;
      clearFocusTimer();
      state.focus.timerId = setInterval(tickFocus, 1000);
      showToast("Focus session started — deep work mode ON", "success");
      renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
      return;
    }
    state.focus.paused = !state.focus.paused;
    renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
  },
  nextSubject() {
    const items = state.data?.study_items || [];
    const queue = items.filter((s) => s.status !== "Completed");
    const len = Math.max(1, queue.length || items.length);
    state.focus.queueIdx = (state.focus.queueIdx + 1) % len;
    renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
  },
  async finishSession() {
    const items = state.data?.study_items || [];
    const queue = items.filter((s) => s.status !== "Completed");
    const activeList = queue.length ? queue : items;
    const current = activeList[state.focus.queueIdx % Math.max(1, activeList.length)];
    const mins = state.focus.active ? Math.max(1, Math.round(state.focus.elapsedSec / 60) || 1) : 25;

    clearFocusTimer();
    state.focus.active = false;
    state.focus.paused = false;
    state.focus.elapsedSec = 0;

    if (current && current.id) {
      try {
        await api.updateStudy(current.id, { add_minutes: mins, status: "Studying" });
        showToast(`Logged +${mins} min study on ${current.course}`, "success");
        await refreshBootstrap(true);
      } catch (err) {
        showToast(err.message, "error");
      }
    } else {
      renderApp({ keepScroll: true, skipCountUps: true });
    }
  },
};

function tickFocus() {
  if (!state.focus.active || state.focus.paused) return;
  state.focus.elapsedSec += 1;
  const formatted = formatTimerMMSS(state.focus.elapsedSec);
  const dialReadout = document.getElementById("dial-readout");
  const dockTimer = document.getElementById("dock-timer");
  if (dialReadout) dialReadout.textContent = formatted;
  if (dockTimer) dockTimer.textContent = formatted;
}

const actions = {
  navigate(route) {
    if (state.route === route && !state.openPopover) return;
    state.route = route;
    state.openPopover = null;
    renderApp({ slideNav: true });
  },
  openSheet(kind, item) {
    state.sheet = { kind, item };
    renderDetailSheet(state, actions);
  },
  closeSheet() {
    state.sheet = null;
    renderDetailSheet(state, actions);
  },
  openPalette() {
    state.openPopover = null;
    state.modal = { type: "palette" };
    renderModals(state, actions);
  },
  openQuickAdd(tab = "sale") {
    state.openPopover = null;
    state.modal = { type: "quick-add", tab };
    renderModals(state, actions);
  },
  closeModal() {
    state.modal = null;
    renderModals(state, actions);
  },
  async createEntity(kind, payload) {
    try {
      if (kind === "sale") await api.createSale(payload);
      else if (kind === "expense") await api.createExpense(payload);
      else if (kind === "routine") await api.createRoutine(payload);
      else if (kind === "study") await api.createStudy(payload);
      else if (kind === "event") await api.createEvent(payload);
      else if (kind === "goal") await api.createGoal(payload);
      else if (kind === "investment") await api.createInvestment(payload);
      state.modal = null;
      renderModals(state, actions);
      showToast("Saved to your personal database", "success");
      await refreshBootstrap(false);
    } catch (err) {
      showToast(err.message || "Could not save item", "error");
    }
  },
  async updateEntity(kind, id, payload) {
    try {
      if (kind === "sale") await api.updateSale(id, payload);
      else if (kind === "expense") await api.updateExpense(id, payload);
      else if (kind === "routine") await api.updateRoutine(id, payload);
      else if (kind === "study") await api.updateStudy(id, payload);
      else if (kind === "event") await api.updateEvent(id, payload);
      else if (kind === "investment") await api.updateInvestment(id, payload);
      state.sheet = null;
      renderDetailSheet(state, actions);
      showToast("Changes saved", "success");
      await refreshBootstrap(true);
    } catch (err) {
      showToast(err.message || "Update failed", "error");
    }
  },
  async deleteEntity(kind, id) {
    try {
      if (kind === "sale") await api.deleteSale(id);
      else if (kind === "expense") await api.deleteExpense(id);
      else if (kind === "routine") await api.deleteRoutine(id);
      else if (kind === "study") await api.deleteStudy(id);
      else if (kind === "event") await api.deleteEvent(id);
      else if (kind === "goal") await api.deleteGoal(id);
      else if (kind === "investment") await api.deleteInvestment(id);
      state.sheet = null;
      renderDetailSheet(state, actions);
      showToast("Item deleted", "info");
      await refreshBootstrap(true);
    } catch (err) {
      showToast(err.message || "Delete failed", "error");
    }
  },
  async exportJSON() {
    try {
      const data = await api.exportData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lifeos-personal-backup-${todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Backup JSON downloaded", "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  },
  async logout() {
    try {
      await api.logout();
    } catch (_) {}
    clearFocusTimer();
    state.focus.active = false;
    state.authenticated = false;
    state.openPopover = null;
    state.sheet = null;
    state.modal = null;
    showToast("Signed out — workspace locked", "info");
    boot();
  },
};

function renderActiveViewHTML() {
  switch (state.route) {
    case "sales":
      return renderSalesView(state);
    case "spending":
      return renderSpendingView(state);
    case "routines":
      return renderRoutinesView(state);
    case "school":
      return renderSchoolView(state);
    case "calendar":
      return renderCalendarView(state);
    case "savings":
      return renderSavingsView(state);
    case "invest":
      return renderInvestView(state);
    case "settings":
      return renderSettingsView(state);
    default:
      return renderDashboardView(state);
  }
}

function renderApp(opts = {}) {
  const prevScrollY = window.scrollY;
  const existingShell = document.getElementById("lifeos-shell");

  if (!existingShell || opts.fullEntrance) {
    appRoot.innerHTML = `
      <div class="board-wrap">
        <div class="crextio-shell" id="lifeos-shell">
          <div id="topbar-slot">${renderTopbarHTML(state)}</div>
          <main class="main-stage ${state.settled && !opts.fullEntrance ? "settled" : ""}" id="main-stage">
            ${renderActiveViewHTML()}
          </main>
        </div>
      </div>
    `;
    requestAnimationFrame(() => positionNavIndicator(true));
  } else {
    // Keep shell & topbar nav-ind DOM intact so the dark pill slides smoothly!
    const topbarSlot = document.getElementById("topbar-slot");
    const prevInd = document.getElementById("nav-ind");
    const prevLeft = prevInd ? prevInd.style.transform : "";
    const prevWidth = prevInd ? prevInd.style.width : "";

    topbarSlot.innerHTML = renderTopbarHTML(state);
    const nextInd = document.getElementById("nav-ind");
    if (nextInd && prevLeft && opts.slideNav) {
      nextInd.style.transition = "none";
      nextInd.style.transform = prevLeft;
      nextInd.style.width = prevWidth;
      void nextInd.offsetWidth;
      nextInd.style.transition = "";
      requestAnimationFrame(() => positionNavIndicator(false));
    } else {
      requestAnimationFrame(() => positionNavIndicator(true));
    }

    const stage = document.getElementById("main-stage");
    stage.className = `main-stage ${state.settled ? "settled" : ""} ${opts.noEnter ? "no-enter" : ""}`.trim();
    stage.innerHTML = renderActiveViewHTML();
  }

  bindTopbarEvents();
  bindViewEvents();
  renderMobileBottomNav(state, actions);
  renderFocusDock(state, focusHandlers);
  renderDetailSheet(state, actions);
  renderModals(state, actions);

  if (!opts.skipCountUps) {
    runCountUps(document.getElementById("main-stage"));
  }
  if (opts.keepScroll) {
    window.scrollTo(0, prevScrollY);
  }
}

function bindTopbarEvents() {
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      actions.navigate(el.dataset.nav);
    });
  });

  document.getElementById("btn-open-palette")?.addEventListener("click", (e) => {
    e.stopPropagation();
    actions.openPalette();
  });

  document.getElementById("btn-toggle-notifs")?.addEventListener("click", (e) => {
    e.stopPropagation();
    state.openPopover = state.openPopover === "notifs" ? null : "notifs";
    renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
  });

  document.getElementById("btn-toggle-user")?.addEventListener("click", (e) => {
    e.stopPropagation();
    state.openPopover = state.openPopover === "user" ? null : "user";
    renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
  });

  document.getElementById("btn-read-all")?.addEventListener("click", async () => {
    try {
      await api.markAllNotificationsRead();
      showToast("All notifications marked read", "info");
      await refreshBootstrap(true);
    } catch (err) {
      showToast(err.message || "Could not mark notifications read", "error");
    }
  });

  document.getElementById("btn-logout")?.addEventListener("click", () => actions.logout());
  document.getElementById("btn-export-menu")?.addEventListener("click", () => actions.exportJSON());
  document.getElementById("btn-replay-entrance-menu")?.addEventListener("click", () => {
    state.openPopover = null;
    state.settled = false;
    renderApp({ fullEntrance: true });
    setTimeout(() => {
      state.settled = true;
      document.querySelector(".main-stage")?.classList.add("settled");
    }, 1100);
  });
}

function findItem(kind, id) {
  const numId = Number(id);
  const map = {
    sale: state.data.sales,
    expense: state.data.expenses,
    routine: state.data.routines,
    study: state.data.study_items,
    event: state.data.calendar_events,
    investment: state.data.investments,
  };
  return (map[kind] || []).find((x) => Number(x.id) === numId);
}

function bindViewEvents() {
  const stage = document.getElementById("main-stage");
  if (!stage) return;

  // Quick Add Triggers
  stage.querySelector("#btn-hero-add")?.addEventListener("click", () => actions.openQuickAdd("sale"));
  stage.querySelector("#btn-add-ev-empty")?.addEventListener("click", () => actions.openQuickAdd("event"));
  stage.querySelectorAll("[data-open-qa]").forEach((btn) => {
    btn.addEventListener("click", () => actions.openQuickAdd(btn.dataset.openQa));
  });

  // Slide-Over Detail Sheet triggers
  stage.querySelectorAll("[data-open-sheet]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      const item = findItem(el.dataset.openSheet, el.dataset.id);
      if (item) actions.openSheet(el.dataset.openSheet, item);
    });
  });

  // Capsule & Weekly Stem selection
  stage.querySelectorAll("[data-capsule-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ui.activeCapsuleIdx = Number(btn.dataset.capsuleIdx);
      renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
    });
  });
  stage.querySelectorAll("[data-stem-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ui.activeStemIdx = Number(btn.dataset.stemIdx);
      renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
    });
  });

  // Accordion
  stage.querySelectorAll("[data-acc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ui.openAccordion = state.ui.openAccordion === btn.dataset.acc ? null : btn.dataset.acc;
      renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
    });
  });

  // Study Focus Dial buttons
  stage.querySelector("#btn-focus-play")?.addEventListener("click", focusHandlers.togglePlayPause);
  stage.querySelector("#btn-focus-next")?.addEventListener("click", focusHandlers.nextSubject);
  stage.querySelector("#btn-focus-finish")?.addEventListener("click", focusHandlers.finishSession);
  stage.querySelector("#btn-launch-study-dial")?.addEventListener("click", focusHandlers.togglePlayPause);

  // Calendar week controls
  stage.querySelector("#cal-prev-week")?.addEventListener("click", () => {
    state.ui.calWeekOffset -= 1;
    renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
  });
  stage.querySelector("#cal-next-week")?.addEventListener("click", () => {
    state.ui.calWeekOffset += 1;
    renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
  });
  stage.querySelector("#cal-today-week")?.addEventListener("click", () => {
    state.ui.calWeekOffset = 0;
    renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
  });

  // Period filter (Month / Quarter / Year) with numeric count-up replay!
  stage.querySelectorAll("[data-perf-period]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ui.perfPeriod = btn.dataset.perfPeriod;
      renderApp({ keepScroll: true, skipCountUps: false, noEnter: true });
    });
  });

  // Stacked chart series toggles
  stage.querySelector("#toggle-series-profit")?.addEventListener("click", () => {
    state.ui.showProfitSeries = !state.ui.showProfitSeries;
    renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
  });
  stage.querySelector("#toggle-series-spend")?.addEventListener("click", () => {
    state.ui.showSpendSeries = !state.ui.showSpendSeries;
    renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
  });

  // Interactive Donut slice / row highlight
  stage.querySelectorAll("[data-donut-idx]").forEach((el) => {
    el.addEventListener("click", () => {
      const idx = Number(el.dataset.donutIdx);
      const prefix = el.dataset.donutPrefix;
      if (prefix === "invest") {
        state.ui.activeInvestDonutIdx = state.ui.activeInvestDonutIdx === idx ? null : idx;
      } else {
        state.ui.activeSpendDonutIdx = state.ui.activeSpendDonutIdx === idx ? null : idx;
      }
      renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
    });
  });

  // Toggle Routine Done (Dashboard & Routines view)
  stage.querySelectorAll("[data-toggle-routine]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = Number(btn.dataset.toggleRoutine);
      const item = findItem("routine", id);
      if (!item) return;
      try {
        await api.updateRoutine(id, { completed_today: !item.completed_today });
        showToast(!item.completed_today ? `Completed: ${item.title}` : "Marked pending", !item.completed_today ? "success" : "info");
        await refreshBootstrap(true);
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  });

  // Inline Quick-Add Routine inside dark card
  stage.querySelector("#inline-routine-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = stage.querySelector("#inline-routine-input");
    const title = input?.value.trim();
    if (!title) return;
    try {
      await api.createRoutine({ title, block: "Work", time_label: "Today", priority: "Normal", is_habit: true });
      showToast(`Added routine: ${title}`, "success");
      await refreshBootstrap(true);
    } catch (err) {
      showToast(err.message || "Could not add routine", "error");
    }
  });

  // Habit 7-day dot toggles (Routines view)
  stage.querySelectorAll("[data-toggle-habit-day]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = Number(btn.dataset.toggleHabitDay);
      const dIdx = Number(btn.dataset.dayIdx);
      const item = findItem("routine", id);
      if (!item) return;
      const hist = [...(item.week_history || [false, false, false, false, false, false, false])];
      hist[dIdx] = !hist[dIdx];
      try {
        await api.updateRoutine(id, { week_history: hist });
        await refreshBootstrap(true);
      } catch (err) {
        showToast(err.message || "Could not update streak", "error");
      }
    });
  });

  // Quick Spend Form (Daily Spending view)
  stage.querySelector("#quick-spend-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api.createExpense({
        title: fd.get("title"),
        amount: fd.get("amount"),
        category: fd.get("category"),
        expense_date: state.data.today || todayISO(),
        is_essential: fd.get("category") === "Bills & Rent" || fd.get("category") === "School & Books",
      });
      showToast(`Logged expense: ${fd.get("title")}`, "success");
      await refreshBootstrap(true);
    } catch (err) {
      showToast(err.message || "Could not log expense", "error");
    }
  });

  // Category Filters (Sales, Spending, Calendar)
  stage.querySelectorAll("[data-sales-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ui.salesCatFilter = btn.dataset.salesCat;
      renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
    });
  });
  stage.querySelectorAll("[data-spend-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ui.spendCatFilter = btn.dataset.spendCat;
      renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
    });
  });
  stage.querySelectorAll("[data-cal-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ui.calCatFilter = btn.dataset.calCat;
      renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
    });
  });

  // School Kanban actions
  stage.querySelectorAll("[data-study-advance]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const id = Number(btn.dataset.studyAdvance);
      const nextStatus = btn.dataset.nextStatus;
      try {
        await api.updateStudy(id, { status: nextStatus });
        showToast(`Moved to ${nextStatus}`, "success");
        await refreshBootstrap(true);
      } catch (err) {
        showToast(err.message || "Could not update study status", "error");
      }
    });
  });
  stage.querySelectorAll("[data-study-focus-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = Number(btn.dataset.studyFocusId);
      const items = (state.data.study_items || []).filter((s) => s.status !== "Completed");
      const foundIdx = items.findIndex((s) => Number(s.id) === id);
      if (foundIdx >= 0) state.focus.queueIdx = foundIdx;
      if (!state.focus.active) focusHandlers.togglePlayPause();
      else renderApp({ keepScroll: true, skipCountUps: true });
    });
  });

  // Savings Goal instant deposits & Saving Rules toggles
  stage.querySelectorAll("[data-deposit-goal]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const gid = Number(btn.dataset.depositGoal);
      const amt = Number(btn.dataset.amount);
      try {
        await api.depositGoal(gid, amt);
        showToast(`Deposited +$${amt} to savings goal!`, "success");
        await refreshBootstrap(true);
      } catch (err) {
        showToast(err.message || "Could not record deposit", "error");
      }
    });
  });
  stage.querySelectorAll("[data-delete-goal]").forEach((btn) => {
    btn.addEventListener("click", () => actions.deleteEntity("goal", Number(btn.dataset.deleteGoal)));
  });
  stage.querySelectorAll("[data-toggle-rule]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = Number(btn.dataset.toggleRule);
      const next = btn.dataset.enabled !== "1";
      try {
        await api.updateRule(id, { enabled: next });
        showToast(next ? "Saving rule enabled" : "Saving rule paused", "info");
        await refreshBootstrap(true);
      } catch (err) {
        showToast(err.message || "Could not toggle rule", "error");
      }
    });
  });

  // Investment Compound Simulator Sliders (60fps in-place update without DOM rebuild!)
  const updateCompoundInPlace = () => {
    const sim = state.ui.investSim;
    const pts = computeCompoundSeries(sim.principal, sim.monthly, sim.rate, sim.years);
    const fin = pts[pts.length - 1];
    const gain = Math.max(0, fin.total - fin.contributed);
    const set = (id, text) => {
      const n = stage.querySelector(id);
      if (n) n.textContent = text;
    };
    set("#sim-val-principal", fmtUSD(sim.principal));
    set("#sim-val-monthly", `${fmtUSD(sim.monthly)}/mo`);
    set("#sim-val-rate", `${sim.rate}% / yr`);
    set("#sim-val-years", `${sim.years} years`);
    set("#sim-pill-total", `${fmtUSD(fin.total)} in ${sim.years} yrs`);
    set("#sim-kpi-label", `Projected in ${sim.years} Yrs`);
    set("#sim-kpi-val", fmtUSD(fin.total, true));
    set("#sim-kpi-gain", `+${fmtUSD(gain, true)} growth`);
    set("#sim-kpi-rate", `At ${sim.rate}% / yr`);
    const chartSlot = stage.querySelector("#sim-chart-slot");
    if (chartSlot) chartSlot.innerHTML = renderCompoundCurveSVG(pts, false);
    const sumSlot = stage.querySelector("#sim-summary-slot");
    if (sumSlot) {
      sumSlot.innerHTML = `
        <span>You put in: <strong>${fmtUSD(fin.contributed)}</strong></span>
        <span style="color:var(--emerald-ink)">Free compound growth: <strong>+${fmtUSD(gain)}</strong></span>
        <span>Projected total: <strong>${fmtUSD(fin.total)}</strong></span>`;
    }
  };

  const simBind = (sel, key) => {
    const el = stage.querySelector(sel);
    if (!el) return;
    el.addEventListener("input", (e) => {
      state.ui.investSim[key] = Number(e.target.value);
      updateCompoundInPlace();
    });
  };
  simBind("#sim-principal", "principal");
  simBind("#sim-monthly", "monthly");
  simBind("#sim-rate", "rate");
  simBind("#sim-years", "years");

  stage.querySelectorAll("[data-risk-profile]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const rp = btn.dataset.riskProfile;
      await api.updateSettings({ risk_profile: rp });
      showToast(`Risk profile set to ${rp}`, "success");
      await refreshBootstrap(true);
    });
  });

  // Settings View bindings
  stage.querySelectorAll("[data-swatch]").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const accent = btn.dataset.swatch;
      applyThemeWithLiquidSpill(() => {
        document.documentElement.dataset.accent = accent;
        if (state.data?.settings) state.data.settings.accent = accent;
        renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
      }, e);
      await api.updateSettings({ accent });
    });
  });

  stage.querySelectorAll("[data-zoom]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const zoom = Number(btn.dataset.zoom);
      document.documentElement.style.setProperty("--z", String(zoom));
      await api.updateSettings({ zoom });
      await refreshBootstrap(true);
      requestAnimationFrame(() => positionNavIndicator(true));
    });
  });

  stage.querySelector("#toggle-glass-mode")?.addEventListener("click", async (e) => {
    const next = state.data.settings.glass_mode === "crystal" ? "aura" : "crystal";
    applyThemeWithLiquidSpill(() => {
      document.documentElement.dataset.glass = next;
      state.data.settings.glass_mode = next;
      renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
    }, e);
    await api.updateSettings({ glass_mode: next });
  });

  stage.querySelector("#toggle-reduced-motion")?.addEventListener("click", async () => {
    const next = state.data.settings.reduced_motion ? 0 : 1;
    await api.updateSettings({ reduced_motion: next });
    await refreshBootstrap(true);
  });

  stage.querySelector("#btn-replay-entrance")?.addEventListener("click", () => {
    state.settled = false;
    state.route = "dashboard";
    renderApp({ fullEntrance: true });
    setTimeout(() => {
      state.settled = true;
      document.querySelector(".main-stage")?.classList.add("settled");
    }, 1100);
  });

  stage.querySelector("#finance-rules-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const patch = Object.fromEntries(fd.entries());
    try {
      await api.updateSettings(patch);
      showToast("Personal finance rules updated", "success");
      await refreshBootstrap(true);
    } catch (err) {
      showToast(err.message || "Could not save rules", "error");
    }
  });

  stage.querySelector("#credentials-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    try {
      const res = await api.updateCredentials(payload);
      state.user = res.user;
      showToast("Account & security updated!", "success");
      await refreshBootstrap(true);
    } catch (err) {
      showToast(err.message || "Could not update credentials", "error");
    }
  });

  stage.querySelector("#btn-logout-settings")?.addEventListener("click", () => actions.logout());
  stage.querySelector("#btn-export-json")?.addEventListener("click", () => actions.exportJSON());
  stage.querySelector("#btn-clear-data")?.addEventListener("click", async () => {
    try {
      const res = await api.clearData();
      state.data = res.bootstrap;
      state.ui.activeCapsuleIdx = null;
      state.ui.activeStemIdx = null;
      state.ui.activeSpendDonutIdx = null;
      state.ui.activeInvestDonutIdx = null;
      state.ui.investSim.principal = 0;
      showToast("Workspace cleared — ready for your own personal data!", "success");
      renderApp({ keepScroll: false, skipCountUps: true, noEnter: true });
    } catch (err) {
      showToast(err.message || "Could not clear data", "error");
    }
  });
  stage.querySelectorAll("[data-platform-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ui.platformTab = btn.dataset.platformTab;
      renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
    });
  });

  stage.querySelector("#btn-pwa-install")?.addEventListener("click", async () => {
    if (!state.pwaPrompt) return;
    try {
      state.pwaPrompt.prompt();
      await state.pwaPrompt.userChoice;
      state.pwaPrompt = null;
      renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
    } catch (_) {}
  });

  stage.querySelector("#btn-copy-lan")?.addEventListener("click", async (e) => {
    const url = e.currentTarget.dataset.url;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Mobile Wi-Fi link copied!", "success");
    } catch (_) {
      showToast(url, "info");
    }
  });
  stage.querySelector("#btn-reset-demo")?.addEventListener("click", async () => {
    try {
      const res = await api.resetDemo();
      state.data = res.bootstrap;
      const invVal = (res.bootstrap.investments || []).reduce((a, i) => a + Number(i.current_value || 0), 0);
      state.ui.investSim.principal = Math.round(invVal / 500) * 500;
      showToast("Sample demo data loaded", "info");
      renderApp({ fullEntrance: true });
    } catch (err) {
      showToast(err.message || "Could not load demo data", "error");
    }
  });
}

// Global Click-Outside to dismiss topbar popovers
document.addEventListener("click", (e) => {
  if (!state.openPopover) return;
  if (e.target.closest(".pop-anchor")) return;
  state.openPopover = null;
  renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
});

// Global Keyboard Shortcuts (⌘K, /, N, 1-8, Esc)
document.addEventListener("keydown", (e) => {
  if (!state.authenticated) return;
  const tag = (e.target?.tagName || "").toLowerCase();
  const typing = tag === "input" || tag === "textarea" || tag === "select";

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    actions.openPalette();
    return;
  }
  if (e.key === "Escape") {
    if (state.modal) actions.closeModal();
    else if (state.sheet) actions.closeSheet();
    else if (state.openPopover) {
      state.openPopover = null;
      renderApp({ keepScroll: true, skipCountUps: true });
    }
    return;
  }
  if (typing) return;

  if (e.key === "/") {
    e.preventDefault();
    actions.openPalette();
  } else if (e.key.toLowerCase() === "n") {
    e.preventDefault();
    actions.openQuickAdd("sale");
  } else if (e.key >= "1" && e.key <= "8") {
    const item = NAV_ITEMS[Number(e.key) - 1];
    if (item) actions.navigate(item.id);
  }
});

window.addEventListener("resize", () => positionNavIndicator(true));

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  state.pwaPrompt = e;
  if (state.authenticated && state.route === "settings") {
    renderApp({ keepScroll: true, skipCountUps: true, noEnter: true });
  }
});

if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

boot();
