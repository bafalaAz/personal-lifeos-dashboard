/** School Events, Exams & Deep Study Hub */

import { icon } from "../../icons.js";
import { computeAnalytics, esc, formatShortDate } from "../../utils.js";

export function renderSchoolView(state) {
  const { data } = state;
  const a = computeAnalytics(data, "month");
  const items = data.study_items || [];
  const statuses = ["Upcoming", "Studying", "Completed"];

  // Aggregate hours by course
  const courseMap = {};
  items.forEach((s) => {
    if (!courseMap[s.course]) courseMap[s.course] = { logged: 0, target: 0, count: 0 };
    courseMap[s.course].logged += Number(s.logged_minutes || 0);
    courseMap[s.course].target += Number(s.target_minutes || 0);
    courseMap[s.course].count += 1;
  });
  const courses = Object.entries(courseMap);

  return `
    <div class="view-header rv" style="--r:0">
      <div>
        <div class="eyebrow">ACADEMIC PERFORMANCE &amp; FOCUS</div>
        <h1 class="view-title">School Events, Exams &amp; Study Tracker</h1>
        <p class="view-sub">Organize exams, assignments, and focused study blocks. Launch the live Pomodoro Focus Dial on any subject.</p>
      </div>
      <button type="button" class="cta-dark-pill" data-open-qa="study">
        <span class="cta-plus-circle">${icon("plus", 14)}</span>
        <span>Add School / Study</span>
      </button>
    </div>

    <div class="kpi-row-4">
      <div class="stat hot anim-card" style="--d:40ms">
        <div class="stat-glow glow-in"></div>
        <div class="stat-top"><span class="stat-label">Study Goal Progress</span><span class="stat-badge-sq">${icon("book", 15)}</span></div>
        <div class="stat-val">${a.studyPct}%</div>
        <div class="stat-foot"><span class="delta up">${(a.studyLoggedMins / 60).toFixed(1)}h logged</span><span class="stat-period">of ${(a.studyTargetMins / 60).toFixed(1)}h target</span></div>
      </div>

      <div class="stat anim-card" style="--d:80ms">
        <div class="stat-top"><span class="stat-label">Active Courses</span><span class="stat-badge-sq">${icon("spark", 15)}</span></div>
        <div class="stat-val">${courses.length}</div>
        <div class="stat-foot"><span class="delta up">On track</span><span class="stat-period">This term</span></div>
      </div>

      <div class="stat anim-card" style="--d:120ms">
        <div class="stat-top"><span class="stat-label">Upcoming Deadlines</span><span class="stat-badge-sq">${icon("clock", 15)}</span></div>
        <div class="stat-val">${a.upcomingExams}</div>
        <div class="stat-foot"><span class="delta warn">Exams &amp; labs</span><span class="stat-period">Stay ahead</span></div>
      </div>

      <div class="stat anim-card" style="--d:160ms">
        <div class="stat-top"><span class="stat-label">Completed Sessions</span><span class="stat-badge-sq">${icon("check", 15)}</span></div>
        <div class="stat-val">${items.filter((i) => i.status === "Completed").length}</div>
        <div class="stat-foot"><span class="delta up">Ready for exams</span><span class="stat-period">Verified</span></div>
      </div>
    </div>

    <!-- Course Progress Strip -->
    <article class="card card-gold-glow anim-card" style="--d:180ms;margin-bottom:18px">
      <div class="card-head">
        <div>
          <h3 class="card-title">Study Hours by Course</h3>
          <div class="card-sub">Aim for steady daily 25-minute deep-work sprints rather than last-minute cramming</div>
        </div>
        <button type="button" class="btn-primary" id="btn-launch-study-dial">${icon("play", 13)} Start Focus Timer</button>
      </div>
      <div class="grid-2" style="margin-bottom:0">
        ${
          courses.length
            ? courses
                .map(([course, stats]) => {
                  const pct = Math.min(100, Math.round((stats.logged / Math.max(1, stats.target)) * 100));
                  return `
                    <div class="setting-row" style="margin:0;flex-direction:column;align-items:stretch;gap:7px">
                      <div style="display:flex;justify-content:space-between;align-items:center">
                        <span style="font-weight:600;font-size:13.5px">${esc(course)}</span>
                        <span class="tabular" style="font-size:12px;color:var(--muted)"><strong>${stats.logged}m</strong> / ${stats.target}m (${pct}%)</span>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill ${pct >= 80 ? "emerald" : ""}" style="width:${pct}%"></div>
                      </div>
                    </div>`;
                })
                .join("")
            : `<div style="grid-column:1/-1;font-size:12.5px;color:var(--muted);padding:8px 2px">No courses or study sessions added yet. Click <strong>+ Add School / Study</strong> above to add your classes, exams, or assignments.</div>`
        }
      </div>
    </article>

    <!-- 3-Column Study Kanban Board -->
    <div class="kanban-3 anim-card" style="--d:230ms">
      ${statuses
        .map((st) => {
          const list = items.filter((x) => x.status === st);
          return `
            <div class="kanban-col">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
                <span style="font-family:var(--font-display);font-size:16px;font-weight:600">${esc(st)}</span>
                <span class="${st === "Studying" ? "pill-gold" : "pill-ghost"}">${list.length}</span>
              </div>

              ${list
                .map((item) => {
                  const pct = Math.min(100, Math.round((item.logged_minutes / Math.max(1, item.target_minutes)) * 100));
                  const nextStatus = st === "Upcoming" ? "Studying" : st === "Studying" ? "Completed" : "Upcoming";
                  return `
                    <div class="study-card ${st === "Completed" ? "completed" : ""}">
                      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px">
                        <span class="pill-gold" style="font-size:10px;padding:3px 8px">${esc(item.item_type)} · ${esc(item.grade_weight)}</span>
                        <span style="font-size:11px;opacity:.75">${formatShortDate(item.due_date)}</span>
                      </div>
                      <div style="cursor:pointer" data-open-sheet="study" data-id="${item.id}">
                        <div style="font-weight:700;font-size:14px;margin-bottom:2px">${esc(item.title)}</div>
                        <div style="font-size:12px;opacity:.72;margin-bottom:10px">${esc(item.course)}</div>
                      </div>
                      <div class="progress-track" style="height:6px;margin-bottom:8px;background:${st === "Completed" ? "rgba(255,255,255,0.16)" : ""}">
                        <div class="progress-fill" style="width:${pct}%"></div>
                      </div>
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                        <span style="font-size:11px;opacity:.76">${item.logged_minutes}/${item.target_minutes} min</span>
                        <div style="display:flex;gap:5px">
                          <button
                            type="button"
                            class="btn-soft"
                            style="padding:4px 9px;font-size:11px;${st === "Completed" ? "background:rgba(255,255,255,0.14);color:#fff;border-color:transparent" : ""}"
                            data-study-focus-id="${item.id}"
                            title="Start Focus Timer on this subject"
                          >${icon("play", 11)} Focus</button>
                          <button
                            type="button"
                            class="btn-soft"
                            style="padding:4px 9px;font-size:11px;${st === "Completed" ? "background:rgba(255,255,255,0.14);color:#fff;border-color:transparent" : ""}"
                            data-study-advance="${item.id}"
                            data-next-status="${nextStatus}"
                          >${st === "Completed" ? "Reopen" : `→ ${nextStatus}`}</button>
                        </div>
                      </div>
                    </div>`;
                })
                .join("")}
            </div>`;
        })
        .join("")}
    </div>
  `;
}
