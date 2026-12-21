/** Floating Topbar with Sliding Dark Pill Indicator, Popovers & Lock Menu */

import { icon } from "../icons.js";
import { esc } from "../utils.js";

export const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "sales", label: "Sales & Profit" },
  { id: "spending", label: "Daily Spend" },
  { id: "routines", label: "Routines", badgeKey: "pendingRoutines" },
  { id: "school", label: "School & Study", badgeKey: "upcomingStudy" },
  { id: "calendar", label: "Work & Cal" },
  { id: "savings", label: "How to Save" },
  { id: "invest", label: "How to Invest" },
];

export function renderTopbarHTML(state) {
  const { user, route, data, openPopover } = state;
  const pendingRoutines = (data.routines || []).filter((r) => !r.completed_today).length;
  const upcomingStudy = (data.study_items || []).filter((s) => s.status !== "Completed").length;
  const unreadNotifs = (data.notifications || []).filter((n) => !n.is_read).length;

  const badgeVals = { pendingRoutines, upcomingStudy };
  const initials = (user?.display_name || "A")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return `
    <header class="crextio-topbar">
      <button type="button" class="brand-pill pop-in" style="--pd:60ms" data-nav="dashboard">
        <span class="brand-dot"></span>
        <span>${esc(user?.brand_name || "LifeOS")}</span>
      </button>

      <div class="topbar-right-cluster">
        <nav class="crextio-nav pop-in" style="--pd:110ms" aria-label="Primary Navigation">
          <span class="nav-ind" id="nav-ind"></span>
          ${NAV_ITEMS.map((item) => {
            const b = item.badgeKey ? badgeVals[item.badgeKey] : 0;
            return `
              <button
                type="button"
                class="nav-btn ${route === item.id ? "active" : ""}"
                data-nav="${item.id}"
              >
                <span>${esc(item.label)}</span>
                ${b > 0 ? `<span class="nav-badge">${b}</span>` : ""}
              </button>`;
          }).join("")}
        </nav>

        <button
          type="button"
          class="setting-pill pop-in ${route === "settings" ? "active" : ""}"
          style="--pd:160ms"
          data-nav="settings"
        >
          ${icon("settings", 15)}
          <span>Setting</span>
        </button>

        <button
          type="button"
          class="top-icon-btn pop-in"
          style="--pd:200ms"
          id="btn-open-palette"
          title="Search &amp; Quick Jump (⌘K or /)"
          aria-label="Open command search"
        >
          ${icon("search", 16)}
        </button>

        <div class="pop-anchor">
          <button
            type="button"
            class="top-icon-btn pop-in"
            style="--pd:240ms"
            id="btn-toggle-notifs"
            title="Notifications"
            aria-label="Notifications"
          >
            ${icon("bell", 16)}
            ${unreadNotifs > 0 ? `<span class="unread-dot"></span>` : ""}
          </button>

          ${
            openPopover === "notifs"
              ? `
            <div class="pop" id="popover-notifs">
              <div class="pop-head">
                <span class="pop-title">Updates &amp; Reminders</span>
                <button type="button" class="pop-link" id="btn-read-all">Mark all read</button>
              </div>
              <div class="notif-list">
                ${(data.notifications || [])
                  .map(
                    (n) => `
                  <div class="notif-item ${n.is_read ? "" : "unread"}">
                    <span class="notif-dot"></span>
                    <div>
                      <div class="notif-title">${esc(n.title)}</div>
                      <div class="notif-body">${esc(n.body)}</div>
                    </div>
                  </div>`
                  )
                  .join("")}
              </div>
            </div>`
              : ""
          }
        </div>

        <div class="pop-anchor">
          <button
            type="button"
            class="top-icon-btn pop-in"
            style="--pd:280ms"
            id="btn-toggle-user"
            title="Account &amp; Lock"
            aria-label="Account menu"
          >
            ${icon("user", 16)}
          </button>

          ${
            openPopover === "user"
              ? `
            <div class="pop pop-sm" id="popover-user">
              <div class="user-menu-head">
                <div class="avatar-circle">${esc(initials)}</div>
                <div style="min-width:0">
                  <div style="font-weight:700;font-size:14px">${esc(user?.display_name || "Alex")}</div>
                  <div style="font-size:11.5px;color:var(--muted)">@${esc(user?.username || "admin")}</div>
                </div>
              </div>
              <button type="button" class="menu-action" data-nav="settings">
                ${icon("settings", 15)} <span>Workspace &amp; Security</span>
              </button>
              <button type="button" class="menu-action" id="btn-replay-entrance-menu">
                ${icon("refresh", 15)} <span>Replay Entrance Animation</span>
              </button>
              <button type="button" class="menu-action" id="btn-export-menu">
                ${icon("download", 15)} <span>Export Personal JSON</span>
              </button>
              <button type="button" class="menu-action danger" id="btn-logout">
                ${icon("logout", 15)} <span>Lock &amp; Sign Out</span>
              </button>
            </div>`
              : ""
          }
        </div>
      </div>
    </header>
  `;
}

/** Render mobile glassmorphism bottom tab bar (visible on phone screens <= 768px) */
export function renderMobileBottomNav(state, actions) {
  const root = document.getElementById("mobile-nav-root");
  if (!root) return;
  if (!state.authenticated) {
    root.innerHTML = "";
    return;
  }

  const primary = [
    { id: "dashboard", label: "Home", ic: "spark" },
    { id: "sales", label: "Sales", ic: "bag" },
    { id: "spending", label: "Spend", ic: "wallet" },
    { id: "routines", label: "Tasks", ic: "check" },
  ];
  const moreRoutes = [
    { id: "school", label: "School & Study", ic: "book" },
    { id: "calendar", label: "Work & Cal", ic: "calendar" },
    { id: "savings", label: "How to Save", ic: "piggy" },
    { id: "invest", label: "How to Invest", ic: "trending" },
    { id: "settings", label: "Settings", ic: "settings" },
  ];
  const inMore = moreRoutes.some((m) => m.id === state.route);

  root.innerHTML = `
    ${
      state.ui.mobileMoreOpen
        ? `
      <div class="mobile-more-veil" id="mobile-more-veil">
        <div class="mobile-more-sheet">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
            <span style="font-family:var(--font-display);font-size:16px;font-weight:600">All LifeOS Modules</span>
            <button type="button" class="dial-circle-btn" id="mobile-more-close" style="width:30px;height:30px">${icon("x", 14)}</button>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            ${moreRoutes
              .map(
                (m) => `
              <button type="button" class="mobile-more-item ${state.route === m.id ? "active" : ""}" data-mob-nav="${m.id}">
                <span>${icon(m.ic, 16)}</span>
                <span>${esc(m.label)}</span>
              </button>`
              )
              .join("")}
            <button type="button" class="mobile-more-item" id="mobile-quick-add" style="background:var(--yellow);color:var(--accent-ink)">
              <span>${icon("plus", 16)}</span>
              <span>Quick Entry</span>
            </button>
          </div>
        </div>
      </div>`
        : ""
    }
    <nav class="mobile-tabbar" aria-label="Mobile Navigation">
      ${primary
        .map(
          (p) => `
        <button type="button" class="mob-tab ${state.route === p.id ? "active" : ""}" data-mob-nav="${p.id}">
          ${icon(p.ic, 18)}
          <span>${esc(p.label)}</span>
        </button>`
        )
        .join("")}
      <button type="button" class="mob-tab ${inMore || state.ui.mobileMoreOpen ? "active" : ""}" id="mob-tab-more">
        ${icon("calendar", 18)}
        <span>More</span>
      </button>
    </nav>
  `;

  root.querySelectorAll("[data-mob-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.ui.mobileMoreOpen = false;
      actions.navigate(btn.dataset.mobNav);
    });
  });
  root.querySelector("#mob-tab-more")?.addEventListener("click", () => {
    state.ui.mobileMoreOpen = !state.ui.mobileMoreOpen;
    renderMobileBottomNav(state, actions);
  });
  root.querySelector("#mobile-more-close")?.addEventListener("click", () => {
    state.ui.mobileMoreOpen = false;
    renderMobileBottomNav(state, actions);
  });
  root.querySelector("#mobile-more-veil")?.addEventListener("click", (e) => {
    if (e.target.id === "mobile-more-veil") {
      state.ui.mobileMoreOpen = false;
      renderMobileBottomNav(state, actions);
    }
  });
  root.querySelector("#mobile-quick-add")?.addEventListener("click", () => {
    state.ui.mobileMoreOpen = false;
    renderMobileBottomNav(state, actions);
    actions.openQuickAdd("sale");
  });
}

/** Measure active tab & smoothly slide dark indicator pill (.nav-ind) */
export function positionNavIndicator(immediate = false) {
  const nav = document.querySelector(".crextio-nav");
  const ind = document.getElementById("nav-ind");
  if (!nav || !ind) return;
  const active = nav.querySelector(".nav-btn.active");
  if (!active) {
    ind.style.opacity = "0";
    return;
  }
  if (immediate) {
    const prevTransition = ind.style.transition;
    ind.style.transition = "none";
    ind.style.opacity = "1";
    ind.style.width = `${active.offsetWidth}px`;
    ind.style.transform = `translateX(${active.offsetLeft}px)`;
    void ind.offsetWidth;
    ind.style.transition = prevTransition;
  } else {
    ind.style.opacity = "1";
    ind.style.width = `${active.offsetWidth}px`;
    ind.style.transform = `translateX(${active.offsetLeft}px)`;
  }
}
