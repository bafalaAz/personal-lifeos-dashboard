/** Work Important Days/Times & School Events Full Calendar View */

import { icon } from "../../icons.js";
import {
  addDaysISO,
  esc,
  formatMonthYear,
  formatShortDate,
  formatTime12,
  getWeekStartISO,
  parseISO,
  todayISO,
} from "../../utils.js";

export function renderCalendarView(state) {
  const { data, ui } = state;
  const today = data.today || todayISO();
  const weekStart = getWeekStartISO(today, ui.calWeekOffset);
  const catFilter = ui.calCatFilter || "All";

  const days = Array.from({ length: 7 }, (_, i) => {
    const iso = addDaysISO(weekStart, i);
    const dt = parseISO(iso);
    return {
      iso,
      name: dt.toLocaleDateString("en-US", { weekday: "short" }),
      num: dt.getDate(),
      isToday: iso === today,
    };
  });

  const allEvents = (data.calendar_events || []).filter(
    (ev) => catFilter === "All" || ev.category === catFilter
  );

  const timeBlocks = [
    { label: "09:00 AM", startH: 6, endH: 11 },
    { label: "11:00 AM", startH: 11, endH: 13 },
    { label: "01:00 PM", startH: 13, endH: 15 },
    { label: "03:00 PM", startH: 15, endH: 18 },
    { label: "06:00 PM", startH: 18, endH: 24 },
  ];

  // Current hour position for live red now-line
  const now = new Date();
  const nowHour = now.getHours() + now.getMinutes() / 60;
  const nowPct = Math.min(92, Math.max(12, ((nowHour - 8) / 13) * 100));

  const importantUpcoming = (data.calendar_events || [])
    .filter((ev) => ev.event_date >= today)
    .sort((x, y) => `${x.event_date}${x.start_time}`.localeCompare(`${y.event_date}${y.start_time}`));

  const categories = ["All", "Work Important", "Work Shift", "School Exam", "School Class", "Personal"];

  return `
    <div class="view-header rv" style="--r:0">
      <div>
        <div class="eyebrow">WORK IMPORTANT DAYS &amp; SCHOOL SCHEDULE</div>
        <h1 class="view-title">Calendar, Shifts &amp; Important Times</h1>
        <p class="view-sub">Never miss a critical work shift, payday review, exam hall, or assignment deadline. Click any event pill to inspect or edit.</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <button type="button" class="btn-soft" id="cal-prev-week">← Last week</button>
        <button type="button" class="btn-soft" id="cal-today-week">Today</button>
        <button type="button" class="btn-soft" id="cal-next-week">Next week →</button>
        <button type="button" class="cta-dark-pill" data-open-qa="event">
          <span class="cta-plus-circle">${icon("plus", 14)}</span>
          <span>Schedule Event</span>
        </button>
      </div>
    </div>

    <div class="filter-bar rv" style="--r:1">
      <div style="font-family:var(--font-display);font-size:20px;font-weight:500">${formatMonthYear(parseISO(weekStart))}</div>
      <div class="chip-row">
        ${categories
          .map(
            (c) => `
          <button type="button" class="filter-chip ${catFilter === c ? "active" : ""}" data-cal-cat="${esc(c)}">${esc(c)}</button>`
          )
          .join("")}
      </div>
    </div>

    <div class="grid-2-wide" style="grid-template-columns:1.85fr 1fr">
      <!-- 7-Day Full Calendar Grid -->
      <article class="card anim-card" style="--d:100ms;padding:16px">
        <div class="full-cal-grid">
          <div class="full-cal-head" style="font-size:11px;font-weight:700;color:var(--muted);display:grid;place-items:center">TIME</div>
          ${days
            .map(
              (d) => `
            <div class="full-cal-head ${d.isToday ? "today" : ""}">
              <div style="font-size:11px;font-weight:600;opacity:.8">${esc(d.name)}</div>
              <div style="font-family:var(--font-display);font-size:16px;font-weight:700">${d.num}</div>
            </div>`
            )
            .join("")}

          <div class="now-line" style="top:${nowPct.toFixed(0)}%"></div>

          ${timeBlocks
            .map((tb) => {
              const cells = days
                .map((d) => {
                  const slotEvents = allEvents.filter((ev) => {
                    if (ev.event_date !== d.iso) return false;
                    const h = Number(String(ev.start_time || "09:00").split(":")[0]);
                    return h >= tb.startH && h < tb.endH;
                  });
                  return `
                    <div class="full-cal-cell">
                      ${slotEvents
                        .map((ev) => {
                          const isWork = ev.category.includes("Work");
                          const isSchool = ev.category.includes("School");
                          const bg = isWork
                            ? "background:var(--charcoal);color:#fff"
                            : isSchool
                            ? "background:rgba(255,255,255,0.92);color:var(--ink);border:1px solid var(--edge)"
                            : "background:var(--yellow);color:var(--accent-ink)";
                          return `
                            <button
                              type="button"
                              style="text-align:left;padding:7px 9px;border-radius:12px;${bg};box-shadow:0 6px 14px -10px rgba(0,0,0,0.45)"
                              data-open-sheet="event"
                              data-id="${ev.id}"
                            >
                              <div style="font-size:11.5px;font-weight:700;line-height:1.2">${ev.is_important ? "★ " : ""}${esc(ev.title)}</div>
                              <div style="font-size:10px;opacity:.76;margin-top:2px">${formatTime12(ev.start_time)}</div>
                            </button>`;
                        })
                        .join("")}
                    </div>`;
                })
                .join("");
              return `
                <div class="full-cal-cell" style="justify-content:center;align-items:center;font-size:10.5px;color:var(--muted);background:rgba(255,255,255,0.2)">
                  ${esc(tb.label)}
                </div>
                ${cells}`;
            })
            .join("")}
        </div>
      </article>

      <!-- Pinned Important Work Days & Upcoming Agenda -->
      <article class="card card-gold-glow anim-card" style="--d:160ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">Important Agenda</h3>
            <div class="card-sub">Upcoming work shifts, deadlines &amp; exams</div>
          </div>
          <span class="pill-dark">${importantUpcoming.length}</span>
        </div>

        <div style="display:flex;flex-direction:column;gap:9px;max-height:430px;overflow-y:auto;padding-bottom:14px">
          ${
            importantUpcoming.length
              ? importantUpcoming
                  .map((ev) => {
                    const isWork = ev.category.includes("Work");
                    return `
                      <div class="acc-item" style="padding:11px 12px" data-open-sheet="event" data-id="${ev.id}">
                        <span class="acc-item-icon">${icon(isWork ? "briefcase" : "book", 15)}</span>
                        <div class="acc-item-meta">
                          <div class="acc-item-title">${ev.is_important ? "★ " : ""}${esc(ev.title)}</div>
                          <div class="acc-item-sub">${formatShortDate(ev.event_date)} · ${formatTime12(ev.start_time)} – ${formatTime12(ev.end_time)}</div>
                          ${ev.location ? `<div style="font-size:10.5px;color:var(--faint);margin-top:1px">${esc(ev.location)}</div>` : ""}
                        </div>
                        <span class="pill-ghost" style="font-size:10px;padding:3px 8px">${isWork ? "Work" : ev.category.includes("School") ? "School" : "Personal"}</span>
                      </div>`;
                  })
                  .join("")
              : `<div style="padding:18px 8px;text-align:center;font-size:12.5px;color:var(--muted)">No upcoming work shifts or school events scheduled yet. Click <strong>+ Schedule Event</strong> to add one.</div>`
          }
        </div>
      </article>
    </div>
  `;
}
