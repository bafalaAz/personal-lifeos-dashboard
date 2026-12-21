/** Live Study & Deep-Work Focus Circular Dial + Bottom Floating Session Dock */

import { icon } from "../icons.js";
import { esc } from "../utils.js";

export function formatTimerMMSS(totalSecs) {
  const s = Math.max(0, Math.floor(totalSecs));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function renderStudyDialCardHTML(state) {
  const items = state.data.study_items || [];
  const queue = items.filter((s) => s.status !== "Completed");
  const activeList = queue.length ? queue : items;
  const idx = activeList.length ? state.focus.queueIdx % activeList.length : 0;
  const current = activeList[idx] || {
    id: null,
    course: "Add Study Goal",
    title: "Focused Session",
    target_minutes: 25,
    logged_minutes: 0,
  };

  const completedCount = items.filter((s) => s.status === "Completed").length;
  const totalCount = items.length;

  const r = 64;
  const C = 2 * Math.PI * r;
  const isRunningOrActive = state.focus.active;
  const progressFrac = isRunningOrActive
    ? Math.min(1, state.focus.elapsedSec / Math.max(60, state.focus.targetSec))
    : totalCount > 0
    ? Math.max(0.18, completedCount / totalCount)
    : 0.08;
  const offset = C * (1 - progressFrac);

  const readout = isRunningOrActive
    ? formatTimerMMSS(state.focus.elapsedSec)
    : `${completedCount}/${totalCount}`;

  const statusLabel = isRunningOrActive
    ? state.focus.paused
      ? "Paused"
      : "Focusing"
    : "Next Up";
  const courseShort = String(current.course || "Deep Study").split("&")[0].trim();

  return `
    <article class="card bento-dialer anim-card" style="--d:170ms">
      <div class="card-head" style="margin-bottom:0">
        <div>
          <h3 class="card-title">Study Focus Dial</h3>
        </div>
        <button type="button" class="corner-arrow-btn" data-nav="school" title="Open School &amp; Study Hub">
          ${icon("arrowUpRight", 15)}
        </button>
      </div>

      <div class="dial-center">
        <svg class="dial-svg" viewBox="0 0 158 158">
          <circle cx="79" cy="79" r="${r}" class="dial-ticks"/>
          <circle
            cx="79" cy="79" r="${r}"
            class="dial-arc"
            stroke-dasharray="${C.toFixed(1)}"
            stroke-dashoffset="${offset.toFixed(1)}"
            style="--arc-total:${C.toFixed(1)};--arc-offset:${offset.toFixed(1)}"
          />
        </svg>
        <div class="dial-inner">
          <div class="dial-readout" id="dial-readout">${esc(readout)}</div>
          <div style="font-size:9.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--muted);margin-top:2px">${esc(statusLabel)}</div>
          <div class="dial-sub" style="margin-top:1px;font-weight:600;color:var(--ink-2)" title="${esc(current.course)} · ${esc(current.title)}">${esc(courseShort)}</div>
        </div>
      </div>

      <div class="dial-controls">
        <div class="dial-btn-group">
          <button
            type="button"
            class="dial-circle-btn"
            id="btn-focus-play"
            title="${!isRunningOrActive ? "Start 25m Focus Session" : state.focus.paused ? "Resume" : "Pause"}"
          >
            ${icon(isRunningOrActive && !state.focus.paused ? "pause" : "play", 15)}
          </button>
          <button
            type="button"
            class="dial-circle-btn"
            id="btn-focus-next"
            title="Next study subject"
          >
            ${icon("skip", 14)}
          </button>
        </div>

        <button
          type="button"
          class="dial-circle-btn ${isRunningOrActive ? "danger" : "dark"}"
          id="btn-focus-finish"
          title="${isRunningOrActive ? "Finish & log study minutes" : "Quick +25m study log"}"
        >
          ${icon(isRunningOrActive ? "stop" : "timer", 15)}
        </button>
      </div>
    </article>
  `;
}

export function renderFocusDock(state, handlers) {
  const root = document.getElementById("dock-root");
  if (!root) return;
  if (!state.focus.active) {
    root.innerHTML = "";
    return;
  }

  const items = state.data.study_items || [];
  const queue = items.filter((s) => s.status !== "Completed");
  const activeList = queue.length ? queue : items;
  const current = activeList[state.focus.queueIdx % Math.max(1, activeList.length)] || {
    course: "Deep Study",
    title: "Focus Block",
  };
  const initials = (current.course || "ST")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  root.innerHTML = `
    <div class="call-dock" role="region" aria-label="Active study session">
      <div class="avatar-circle" style="width:34px;height:34px;font-size:12px;background:var(--yellow);color:var(--accent-ink)">
        ${esc(initials)}
      </div>
      <div>
        <div style="font-size:13px;font-weight:600;line-height:1.15">${esc(current.course)}</div>
        <div style="font-size:11px;opacity:.68;max-width:170px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(current.title)}</div>
      </div>
      <span class="dock-live-dot" style="${state.focus.paused ? "animation:none;background:var(--yellow)" : ""}"></span>
      <span class="dock-timer" id="dock-timer">${formatTimerMMSS(state.focus.elapsedSec)}</span>
      <button type="button" class="dial-circle-btn" style="width:34px;height:34px;background:rgba(255,255,255,0.14);border-color:transparent;color:#fff" id="dock-toggle-pause" title="${state.focus.paused ? "Resume" : "Pause"}">
        ${icon(state.focus.paused ? "play" : "pause", 14)}
      </button>
      <button type="button" class="dial-circle-btn danger" style="width:34px;height:34px" id="dock-finish" title="Finish &amp; log minutes">
        ${icon("check", 15)}
      </button>
    </div>
  `;

  root.querySelector("#dock-toggle-pause")?.addEventListener("click", handlers.togglePlayPause);
  root.querySelector("#dock-finish")?.addEventListener("click", handlers.finishSession);
}
