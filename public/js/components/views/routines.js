/** Daily Routines & Habit Streaks View */

import { icon } from "../../icons.js";
import { computeAnalytics, esc } from "../../utils.js";

export function renderRoutinesView(state) {
  const { data } = state;
  const a = computeAnalytics(data, "month");
  const routines = data.routines || [];
  const blocks = ["Morning", "Work", "Study", "Evening"];
  const dayLetters = ["M", "T", "W", "T", "F", "S", "S"];
  const bestStreak = Math.max(0, ...routines.map((r) => Number(r.streak || 0)));

  return `
    <div class="view-header rv" style="--r:0">
      <div>
        <div class="eyebrow">CONSISTENCY &amp; DAILY STRUCTURE</div>
        <h1 class="view-title">Routine Tasks &amp; Habit Streaks</h1>
        <p class="view-sub">Build unstoppable momentum across morning energy, work output, study blocks, and evening money check-ins.</p>
      </div>
      <button type="button" class="cta-dark-pill" data-open-qa="routine">
        <span class="cta-plus-circle">${icon("plus", 14)}</span>
        <span>New Routine</span>
      </button>
    </div>

    <div class="kpi-row-4">
      <div class="stat hot anim-card" style="--d:40ms">
        <div class="stat-glow glow-in"></div>
        <div class="stat-top"><span class="stat-label">Completed Today</span><span class="stat-badge-sq">${icon("check", 15)}</span></div>
        <div class="stat-val">${a.routinesDone} / ${a.routinesTotal}</div>
        <div class="stat-foot"><span class="delta up">${a.routinesPct}% done</span><span class="stat-period">Daily score</span></div>
      </div>

      <div class="stat anim-card" style="--d:80ms">
        <div class="stat-top"><span class="stat-label">Longest Active Streak</span><span class="stat-badge-sq">${icon("flame", 15)}</span></div>
        <div class="stat-val">${bestStreak} days</div>
        <div class="stat-foot"><span class="delta up">Don't break the chain</span><span class="stat-period">Personal best</span></div>
      </div>

      <div class="stat anim-card" style="--d:120ms">
        <div class="stat-top"><span class="stat-label">High-Priority Habits</span><span class="stat-badge-sq">${icon("star", 15)}</span></div>
        <div class="stat-val">${routines.filter((r) => r.priority === "High").length}</div>
        <div class="stat-foot"><span class="delta warn">Non-negotiables</span><span class="stat-period">Core pillars</span></div>
      </div>

      <div class="stat anim-card" style="--d:160ms">
        <div class="stat-top"><span class="stat-label">Weekly Habit Rate</span><span class="stat-badge-sq">${icon("spark", 15)}</span></div>
        <div class="stat-val">
          ${(() => {
            const flat = routines.flatMap((r) => r.week_history || []);
            const hit = flat.filter(Boolean).length;
            return flat.length ? `${Math.round((hit / flat.length) * 100)}%` : "0%";
          })()}
        </div>
        <div class="stat-foot"><span class="delta up">7-day consistency</span><span class="stat-period">Tap dots below</span></div>
      </div>
    </div>

    <div class="grid-2">
      ${blocks
        .map((block, bIdx) => {
          const items = routines.filter((r) => r.block === block);
          const doneCount = items.filter((r) => r.completed_today).length;
          return `
            <article class="card anim-card" style="--d:${180 + bIdx * 55}ms">
              <div class="card-head">
                <div>
                  <h3 class="card-title">${esc(block)} Block</h3>
                  <div class="card-sub">${doneCount} of ${items.length} completed today</div>
                </div>
                <span class="${doneCount === items.length && items.length ? "pill-gold" : "pill-ghost"}">${doneCount}/${items.length}</span>
              </div>

              <div style="display:flex;flex-direction:column;gap:10px">
                ${
                  items.length
                    ? items
                        .map((r) => {
                          const hist = Array.isArray(r.week_history) ? r.week_history : [false, false, false, false, false, false, false];
                          return `
                            <div class="setting-row" style="margin:0;flex-direction:column;align-items:stretch;gap:10px">
                              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
                                <div style="display:flex;align-items:center;gap:11px;min-width:0">
                                  <button
                                    type="button"
                                    class="check-circle ${r.completed_today ? "checked" : ""}"
                                    style="border-color:rgba(35,34,32,0.3)"
                                    data-toggle-routine="${r.id}"
                                  >
                                    ${r.completed_today ? icon("check", 12) : ""}
                                  </button>
                                  <div style="min-width:0;cursor:pointer" data-open-sheet="routine" data-id="${r.id}">
                                    <div style="font-weight:600;font-size:13.5px;${r.completed_today ? "text-decoration:line-through;opacity:.55" : ""}">${esc(r.title)}</div>
                                    <div style="font-size:11.5px;color:var(--muted)">${esc(r.time_label)} · ${esc(r.priority)} priority</div>
                                  </div>
                                </div>
                                <span class="pill-dark" style="font-size:11px;padding:4px 10px">🔥 ${r.streak}d</span>
                              </div>

                              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:6px;border-top:1px dashed rgba(35,34,32,0.12)">
                                <span style="font-size:11px;color:var(--muted)">7-day streak map</span>
                                <div class="habit-dots">
                                  ${hist
                                    .map(
                                      (hit, dIdx) => `
                                    <button
                                      type="button"
                                      class="habit-dot ${hit ? "done" : ""}"
                                      data-toggle-habit-day="${r.id}"
                                      data-day-idx="${dIdx}"
                                      title="Toggle ${dayLetters[dIdx]}"
                                    >${dayLetters[dIdx]}</button>`
                                    )
                                    .join("")}
                                </div>
                              </div>
                            </div>`;
                        })
                        .join("")
                    : `<div style="font-size:12.5px;color:var(--muted);padding:12px 4px">No routines scheduled in ${esc(block)} yet.</div>`
                }
              </div>
            </article>`;
        })
        .join("")}
    </div>
  `;
}
