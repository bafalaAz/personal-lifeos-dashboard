/** Quick-Add Entry Modal & Command Palette (⌘K) */

import { icon } from "../icons.js";
import { esc, fmtUSD, todayISO } from "../utils.js";

export function renderModals(state, actions) {
  const root = document.getElementById("modal-root");
  if (!root) return;
  if (!state.modal) {
    root.innerHTML = "";
    return;
  }

  if (state.modal.type === "palette") {
    renderCommandPalette(root, state, actions);
    return;
  }

  if (state.modal.type === "quick-add") {
    renderQuickAddModal(root, state, actions);
  }
}

function renderCommandPalette(root, state, actions) {
  let query = "";
  let selectedIdx = 0;

  function buildResults(q) {
    const term = q.trim().toLowerCase();
    const pages = [
      { kind: "nav", id: "dashboard", title: "Dashboard Home", sub: "Overview bento grid & financial pulse", tag: "Page" },
      { kind: "nav", id: "sales", title: "Sales & Profit", sub: "Weekly sales, product profit margins & ledger", tag: "Page" },
      { kind: "nav", id: "spending", title: "Daily Spending", sub: "Everyday expenses, daily cap & category guardrails", tag: "Page" },
      { kind: "nav", id: "routines", title: "Routines & Habits", sub: "Morning, work, study, evening checklist & streaks", tag: "Page" },
      { kind: "nav", id: "school", title: "School & Study", sub: "Exams, assignments, courses & focus timer queue", tag: "Page" },
      { kind: "nav", id: "calendar", title: "Work Important Days & Calendar", sub: "Shifts, deadlines, school classes & weekly grid", tag: "Page" },
      { kind: "nav", id: "savings", title: "How to Save Money", sub: "50/30/20 allocator, savings goals & daily rules", tag: "Page" },
      { kind: "nav", id: "invest", title: "How to Invest", sub: "Compound growth simulator, holdings & wealth ladder", tag: "Page" },
      { kind: "nav", id: "settings", title: "Settings & Security", sub: "Liquid theme, zoom, glass aura, username & password", tag: "Page" },
    ];
    const creates = [
      { kind: "create", tab: "sale", title: "+ Log New Sale", sub: "Record product revenue, unit cost & net profit", tag: "New" },
      { kind: "create", tab: "expense", title: "+ Log Daily Expense", sub: "Track what you spent money on today", tag: "New" },
      { kind: "create", tab: "routine", title: "+ Add Routine / Task", sub: "Add a daily habit or task", tag: "New" },
      { kind: "create", tab: "event", title: "+ Add Work / School Event", sub: "Pin an important day, shift, or exam", tag: "New" },
      { kind: "create", tab: "study", title: "+ Add Study / Exam Item", sub: "Schedule course exam, assignment, or study goal", tag: "New" },
    ];
    const salesHits = (state.data.sales || []).slice(0, 8).map((s) => ({
      kind: "sheet",
      entity: "sale",
      item: s,
      title: s.product_name,
      sub: `Sale · ${s.category} · ${fmtUSD(s.profit)} profit`,
      tag: fmtUSD(s.revenue),
    }));
    const eventHits = (state.data.calendar_events || []).slice(0, 6).map((ev) => ({
      kind: "sheet",
      entity: "event",
      item: ev,
      title: ev.title,
      sub: `${ev.category} · ${ev.event_date} ${ev.start_time}`,
      tag: ev.is_important ? "Important" : "Event",
    }));
    const studyHits = (state.data.study_items || []).slice(0, 6).map((st) => ({
      kind: "sheet",
      entity: "study",
      item: st,
      title: `${st.course}: ${st.title}`,
      sub: `${st.item_type} · Due ${st.due_date}`,
      tag: st.status,
    }));

    const all = term ? [...salesHits, ...eventHits, ...studyHits, ...pages, ...creates] : [...creates.slice(0, 3), ...salesHits.slice(0, 3), ...pages];
    return all.filter((x) => !term || `${x.title} ${x.sub} ${x.tag}`.toLowerCase().includes(term)).slice(0, 10);
  }

  function runResult(r) {
    actions.closeModal();
    if (r.kind === "nav") actions.navigate(r.id);
    else if (r.kind === "create") actions.openQuickAdd(r.tab);
    else if (r.kind === "sheet") actions.openSheet(r.entity, r.item);
  }

  function paint() {
    const results = buildResults(query);
    if (selectedIdx >= results.length) selectedIdx = 0;

    root.innerHTML = `
      <div class="modal-veil" id="palette-veil" style="align-items:start;padding-top:11vh">
        <div class="palette" role="dialog" aria-modal="true" aria-label="Command Search">
          <div class="palette-input-row">
            <span style="color:var(--muted)">${icon("search", 18)}</span>
            <input class="palette-input" id="palette-input" placeholder="Search sales, expenses, exams, work shifts, or jump to a page..." value="${esc(query)}" autofocus/>
            <span class="kbd-chip" style="min-width:auto;font-size:11px">esc</span>
          </div>
          <div class="palette-list">
            ${
              results.length
                ? results
                    .map(
                      (r, i) => `
                  <button type="button" class="palette-item ${i === selectedIdx ? "selected" : ""}" data-pi="${i}">
                    <div>
                      <div style="font-size:13.5px;font-weight:600">${esc(r.title)}</div>
                      <div class="palette-sub">${esc(r.sub)}</div>
                    </div>
                    <span class="pill-ghost" style="font-size:11px">${esc(r.tag)}</span>
                  </button>`
                    )
                    .join("")
                : `<div style="padding:24px;text-align:center;color:var(--muted)">No matching items found.</div>`
            }
          </div>
          <div style="display:flex;gap:14px;padding:10px 10px 2px;font-size:11px;color:var(--muted);border-top:1px solid rgba(35,34,32,0.08);margin-top:8px">
            <span>↑↓ move</span><span>↵ open</span><span><strong>N</strong> quick add anywhere</span>
          </div>
        </div>
      </div>
    `;

    const input = root.querySelector("#palette-input");
    input?.focus();
    input?.setSelectionRange(query.length, query.length);

    root.querySelector("#palette-veil")?.addEventListener("click", (e) => {
      if (e.target.id === "palette-veil") actions.closeModal();
    });

    input?.addEventListener("input", (e) => {
      query = e.target.value;
      selectedIdx = 0;
      paint();
    });

    input?.addEventListener("keydown", (e) => {
      const list = buildResults(query);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        selectedIdx = (selectedIdx + 1) % Math.max(1, list.length);
        paint();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        selectedIdx = (selectedIdx - 1 + Math.max(1, list.length)) % Math.max(1, list.length);
        paint();
      } else if (e.key === "Enter" && list[selectedIdx]) {
        e.preventDefault();
        runResult(list[selectedIdx]);
      }
    });

    root.querySelectorAll("[data-pi]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const list = buildResults(query);
        const r = list[Number(btn.dataset.pi)];
        if (r) runResult(r);
      });
    });
  }

  paint();
}

function renderQuickAddModal(root, state, actions) {
  let activeTab = state.modal.tab || "sale";
  const today = state.data.today || todayISO();

  const tabs = [
    { id: "sale", label: "Sale" },
    { id: "expense", label: "Daily Spend" },
    { id: "routine", label: "Routine" },
    { id: "study", label: "School/Study" },
    { id: "event", label: "Work/Cal" },
    { id: "goal", label: "Save Goal" },
    { id: "investment", label: "Invest" },
  ];

  function formFields(tab) {
    if (tab === "sale") {
      return `
        <div class="field-group">
          <label class="field-label">Product / Item Sold</label>
          <input class="glass-input" name="product_name" placeholder="e.g. Wireless Earbuds Pro" required/>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Category</label>
            <select class="glass-select" name="category">
              <option>Tech</option><option>Apparel</option><option>Home</option>
              <option>Beauty</option><option>Digital</option><option>Accessories</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label">Channel</label>
            <select class="glass-select" name="channel">
              <option>Online Store</option><option>Instagram</option><option>Marketplace</option><option>Local / Direct</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Quantity</label>
            <input class="glass-input" type="number" min="1" name="quantity" value="1" required/>
          </div>
          <div class="field-group">
            <label class="field-label">Sale Date</label>
            <input class="glass-input" type="date" name="sale_date" value="${today}" required/>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Unit Cost ($)</label>
            <input class="glass-input" type="number" step="0.01" min="0" name="unit_cost" value="20" required/>
          </div>
          <div class="field-group">
            <label class="field-label">Sale Price ($)</label>
            <input class="glass-input" type="number" step="0.01" min="0" name="sale_price" value="55" required/>
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">Notes</label>
          <input class="glass-input" name="notes" placeholder="Optional buyer or profit margin note"/>
        </div>
      `;
    }
    if (tab === "expense") {
      return `
        <div class="field-group">
          <label class="field-label">What did you spend on?</label>
          <input class="glass-input" name="title" placeholder="e.g. Lunch, Gas refill, Textbook" required/>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Amount ($)</label>
            <input class="glass-input" type="number" step="0.01" min="0.01" name="amount" placeholder="14.50" required/>
          </div>
          <div class="field-group">
            <label class="field-label">Date</label>
            <input class="glass-input" type="date" name="expense_date" value="${today}" required/>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Category</label>
            <select class="glass-select" name="category">
              <option>Food &amp; Dining</option><option>Transport &amp; Gas</option><option>Bills &amp; Rent</option>
              <option>School &amp; Books</option><option>Shopping &amp; Fun</option><option>Health &amp; Gym</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label">Essential or Optional?</label>
            <select class="glass-select" name="is_essential">
              <option value="1">Essential Need</option>
              <option value="0">Discretionary Want</option>
            </select>
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">Payment Method</label>
          <select class="glass-select" name="payment_method">
            <option>Debit Card</option><option>Credit Card</option><option>Cash</option>
          </select>
        </div>
      `;
    }
    if (tab === "routine") {
      return `
        <div class="field-group">
          <label class="field-label">Routine or Daily Task</label>
          <input class="glass-input" name="title" placeholder="e.g. 45 min focused revision" required/>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Time Block</label>
            <select class="glass-select" name="block">
              <option>Morning</option><option>Work</option><option>Study</option><option>Evening</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label">Scheduled Time</label>
            <input class="glass-input" name="time_label" value="08:00 AM"/>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Priority</label>
            <select class="glass-select" name="priority"><option>High</option><option>Normal</option></select>
          </div>
          <div class="field-group">
            <label class="field-label">Track Daily Streak?</label>
            <select class="glass-select" name="is_habit"><option value="1">Yes — Daily Habit</option><option value="0">One-off Task</option></select>
          </div>
        </div>
      `;
    }
    if (tab === "study") {
      return `
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Course / Subject</label>
            <input class="glass-input" name="course" placeholder="e.g. Applied Calculus II" required/>
          </div>
          <div class="field-group">
            <label class="field-label">Type</label>
            <select class="glass-select" name="item_type">
              <option>Exam</option><option>Assignment</option><option>Study Session</option><option>Project</option>
            </select>
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">Topic / School Event</label>
          <input class="glass-input" name="title" placeholder="e.g. Midterm Review Problems" required/>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Due Date</label>
            <input class="glass-input" type="date" name="due_date" value="${today}" required/>
          </div>
          <div class="field-group">
            <label class="field-label">Target Study Minutes</label>
            <input class="glass-input" type="number" min="15" name="target_minutes" value="60"/>
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">Grade Weight / Notes</label>
          <input class="glass-input" name="grade_weight" value="15%" placeholder="e.g. 20%"/>
        </div>
      `;
    }
    if (tab === "event") {
      return `
        <div class="field-group">
          <label class="field-label">Event / Work Shift Title</label>
          <input class="glass-input" name="title" placeholder="e.g. Important Work Review / Exam" required/>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Category</label>
            <select class="glass-select" name="category">
              <option>Work Important</option><option>Work Shift</option>
              <option>School Exam</option><option>School Class</option><option>Personal</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label">Date</label>
            <input class="glass-input" type="date" name="event_date" value="${today}" required/>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Start Time</label>
            <input class="glass-input" type="time" name="start_time" value="14:00"/>
          </div>
          <div class="field-group">
            <label class="field-label">End Time</label>
            <input class="glass-input" type="time" name="end_time" value="16:00"/>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Location</label>
            <input class="glass-input" name="location" placeholder="Office / Campus Room / Zoom"/>
          </div>
          <div class="field-group">
            <label class="field-label">Highlight as Important?</label>
            <select class="glass-select" name="is_important">
              <option value="1">Yes — Pin Important</option>
              <option value="0">Standard</option>
            </select>
          </div>
        </div>
      `;
    }
    if (tab === "goal") {
      return `
        <div class="field-group">
          <label class="field-label">Savings Goal Name</label>
          <input class="glass-input" name="title" placeholder="e.g. 6-Month Emergency Fund" required/>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Target Amount ($)</label>
            <input class="glass-input" type="number" min="10" name="target_amount" value="2000" required/>
          </div>
          <div class="field-group">
            <label class="field-label">Already Saved ($)</label>
            <input class="glass-input" type="number" min="0" name="current_amount" value="250"/>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group">
            <label class="field-label">Monthly Auto-Save ($)</label>
            <input class="glass-input" type="number" min="0" name="monthly_contribution" value="200"/>
          </div>
          <div class="field-group">
            <label class="field-label">Target Date</label>
            <input class="glass-input" type="date" name="target_date" value="${today}"/>
          </div>
        </div>
        <div class="field-group">
          <label class="field-label">Saving Rule</label>
          <input class="glass-input" name="auto_rule" placeholder="e.g. Move 15% of weekly profit every Sunday"/>
        </div>
      `;
    }
    return `
      <div class="form-grid-2">
        <div class="field-group">
          <label class="field-label">Investment Name</label>
          <input class="glass-input" name="asset_name" placeholder="e.g. Vanguard S&amp;P 500 ETF" required/>
        </div>
        <div class="field-group">
          <label class="field-label">Ticker / Symbol</label>
          <input class="glass-input" name="ticker" placeholder="VOO"/>
        </div>
      </div>
      <div class="form-grid-2">
        <div class="field-group">
          <label class="field-label">Asset Class</label>
          <select class="glass-select" name="asset_class">
            <option>Index ETFs</option><option>High-Yield Cash</option><option>Growth Stocks</option>
            <option>Crypto</option><option>Business Equity</option>
          </select>
        </div>
        <div class="field-group">
          <label class="field-label">Risk Level</label>
          <select class="glass-select" name="risk_level"><option>Low</option><option selected>Medium</option><option>High</option></select>
        </div>
      </div>
      <div class="form-grid-2">
        <div class="field-group">
          <label class="field-label">Invested Amount ($)</label>
          <input class="glass-input" type="number" step="0.01" min="0" name="invested_amount" value="500" required/>
        </div>
        <div class="field-group">
          <label class="field-label">Current Value ($)</label>
          <input class="glass-input" type="number" step="0.01" min="0" name="current_value" value="500" required/>
        </div>
      </div>
      <div class="form-grid-2">
        <div class="field-group">
          <label class="field-label">Monthly DCA ($)</label>
          <input class="glass-input" type="number" min="0" name="monthly_dca" value="100"/>
        </div>
        <div class="field-group">
          <label class="field-label">Expected Annual Return %</label>
          <input class="glass-input" type="number" step="0.1" min="0" name="expected_return_pct" value="9.0"/>
        </div>
      </div>
    `;
  }

  function paint() {
    root.innerHTML = `
      <div class="modal-veil" id="qa-veil">
        <div class="modal" role="dialog" aria-modal="true">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
            <div>
              <h2 style="font-size:22px">Quick Personal Entry</h2>
              <div style="font-size:12.5px;color:var(--muted)">Saved instantly to your local SQLite database</div>
            </div>
            <button type="button" class="dial-circle-btn" id="qa-close" style="width:34px;height:34px">${icon("x", 15)}</button>
          </div>

          <div class="chip-row" style="margin-bottom:16px">
            ${tabs
              .map(
                (t) => `
              <button type="button" class="filter-chip ${activeTab === t.id ? "active" : ""}" data-qa-tab="${t.id}">
                ${esc(t.label)}
              </button>`
              )
              .join("")}
          </div>

          <form id="qa-form">
            ${formFields(activeTab)}
            <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:16px">
              <button type="button" class="btn-soft" id="qa-cancel">Cancel</button>
              <button type="submit" class="btn-gold">${icon("plus", 14)} Add to Dashboard</button>
            </div>
          </form>
        </div>
      </div>
    `;

    root.querySelector("#qa-veil")?.addEventListener("click", (e) => {
      if (e.target.id === "qa-veil") actions.closeModal();
    });
    root.querySelector("#qa-close")?.addEventListener("click", actions.closeModal);
    root.querySelector("#qa-cancel")?.addEventListener("click", actions.closeModal);
    root.querySelectorAll("[data-qa-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.qaTab;
        paint();
      });
    });

    root.querySelector("#qa-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {};
      for (const [k, v] of fd.entries()) {
        if (k === "is_essential" || k === "is_habit" || k === "is_important") payload[k] = v === "1";
        else payload[k] = v;
      }
      await actions.createEntity(activeTab, payload);
    });
  }

  paint();
}
