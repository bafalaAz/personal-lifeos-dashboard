/** 420px Frosted Glass Slide-Over Detail Sheet (.sheet) */

import { icon } from "../icons.js";
import { esc, fmtUSD, fmtExactUSD, formatShortDate, formatTime12 } from "../utils.js";

export function renderDetailSheet(state, actions) {
  const root = document.getElementById("sheet-root");
  if (!root) return;
  const sheet = state.sheet;
  if (!sheet) {
    root.innerHTML = "";
    return;
  }

  let bodyHTML = "";
  const { kind, item } = sheet;

  if (kind === "sale") {
    const margin = item.revenue > 0 ? Math.round((item.profit / item.revenue) * 100) : 0;
    bodyHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;--si:0">
        <div style="display:flex;align-items:center;gap:11px">
          <div class="avatar-circle">${icon("bag", 17)}</div>
          <div>
            <h2 style="font-size:20px">${esc(item.product_name)}</h2>
            <div style="font-size:12px;color:var(--muted)">${esc(item.category)} · ${esc(item.channel)}</div>
          </div>
        </div>
        <button type="button" class="dial-circle-btn" id="sheet-close" style="width:34px;height:34px">${icon("x", 15)}</button>
      </div>

      <div class="sheet-hero-cards" style="--si:1">
        <div class="sheet-dark-box">
          <div style="font-size:11px;opacity:.68">Net Profit</div>
          <div style="font-family:var(--font-display);font-size:26px;font-weight:500;color:var(--yellow);margin-top:4px">${fmtExactUSD(item.profit)}</div>
          <div style="font-size:11px;opacity:.7;margin-top:3px">${margin}% profit margin</div>
        </div>
        <div class="sheet-light-box">
          <div style="font-size:11px;color:var(--muted)">Gross Revenue</div>
          <div style="font-family:var(--font-display);font-size:24px;font-weight:500;margin-top:4px">${fmtExactUSD(item.revenue)}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:3px">${item.quantity} × ${fmtExactUSD(item.sale_price)}</div>
        </div>
      </div>

      <form id="sheet-edit-form" style="display:flex;flex-direction:column;gap:10px;--si:2">
        <div class="field-group" style="margin:0">
          <label class="field-label">Product Name</label>
          <input class="glass-input" name="product_name" value="${esc(item.product_name)}" required/>
        </div>
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Quantity</label>
            <input class="glass-input" type="number" min="1" name="quantity" value="${item.quantity}"/>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">Status</label>
            <select class="glass-select" name="status">
              ${["Completed", "Shipped", "Pending"].map((s) => `<option ${item.status === s ? "selected" : ""}>${s}</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Unit Cost ($)</label>
            <input class="glass-input" type="number" step="0.01" min="0" name="unit_cost" value="${item.unit_cost}"/>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">Sale Price ($)</label>
            <input class="glass-input" type="number" step="0.01" min="0" name="sale_price" value="${item.sale_price}"/>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Category</label>
            <select class="glass-select" name="category">
              ${["Tech", "Apparel", "Home", "Beauty", "Digital", "Accessories"].map((c) => `<option ${item.category === c ? "selected" : ""}>${c}</option>`).join("")}
            </select>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">Sale Date</label>
            <input class="glass-input" type="date" name="sale_date" value="${esc(item.sale_date)}"/>
          </div>
        </div>
        <div class="field-group" style="margin:0">
          <label class="field-label">Notes</label>
          <textarea class="glass-textarea" rows="3" name="notes">${esc(item.notes)}</textarea>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
          <button type="button" class="btn-danger-soft" id="sheet-delete">${icon("trash", 14)} Delete</button>
          <button type="submit" class="btn-gold">${icon("check", 14)} Save Changes</button>
        </div>
      </form>
    `;
  } else if (kind === "expense") {
    bodyHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;--si:0">
        <div style="display:flex;align-items:center;gap:11px">
          <div class="avatar-circle">${icon("wallet", 17)}</div>
          <div>
            <h2 style="font-size:20px">${esc(item.title)}</h2>
            <div style="font-size:12px;color:var(--muted)">${esc(item.category)} · ${formatShortDate(item.expense_date)}</div>
          </div>
        </div>
        <button type="button" class="dial-circle-btn" id="sheet-close" style="width:34px;height:34px">${icon("x", 15)}</button>
      </div>

      <div class="sheet-hero-cards" style="--si:1">
        <div class="sheet-dark-box">
          <div style="font-size:11px;opacity:.68">Amount Spent</div>
          <div style="font-family:var(--font-display);font-size:28px;font-weight:500;color:var(--yellow);margin-top:4px">${fmtExactUSD(item.amount)}</div>
        </div>
        <div class="sheet-light-box">
          <div style="font-size:11px;color:var(--muted)">Classification</div>
          <div style="font-family:var(--font-display);font-size:18px;font-weight:600;margin-top:6px">${item.is_essential ? "Essential Need" : "Discretionary Want"}</div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px">${esc(item.payment_method)}</div>
        </div>
      </div>

      <form id="sheet-edit-form" style="display:flex;flex-direction:column;gap:10px;--si:2">
        <div class="field-group" style="margin:0">
          <label class="field-label">Expense Description</label>
          <input class="glass-input" name="title" value="${esc(item.title)}" required/>
        </div>
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Amount ($)</label>
            <input class="glass-input" type="number" step="0.01" min="0" name="amount" value="${item.amount}"/>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">Date</label>
            <input class="glass-input" type="date" name="expense_date" value="${esc(item.expense_date)}"/>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Category</label>
            <select class="glass-select" name="category">
              ${["Food & Dining", "Transport & Gas", "Bills & Rent", "School & Books", "Shopping & Fun", "Health & Gym"]
                .map((c) => `<option ${item.category === c ? "selected" : ""}>${c}</option>`)
                .join("")}
            </select>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">Type</label>
            <select class="glass-select" name="is_essential">
              <option value="1" ${item.is_essential ? "selected" : ""}>Essential (Need)</option>
              <option value="0" ${!item.is_essential ? "selected" : ""}>Optional (Want)</option>
            </select>
          </div>
        </div>
        <div class="field-group" style="margin:0">
          <label class="field-label">Notes</label>
          <textarea class="glass-textarea" rows="3" name="notes">${esc(item.notes)}</textarea>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
          <button type="button" class="btn-danger-soft" id="sheet-delete">${icon("trash", 14)} Delete</button>
          <button type="submit" class="btn-gold">${icon("check", 14)} Save Changes</button>
        </div>
      </form>
    `;
  } else if (kind === "study") {
    const pct = Math.min(100, Math.round((item.logged_minutes / Math.max(1, item.target_minutes)) * 100));
    bodyHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;--si:0">
        <div style="display:flex;align-items:center;gap:11px">
          <div class="avatar-circle">${icon("book", 17)}</div>
          <div>
            <h2 style="font-size:20px">${esc(item.course)}</h2>
            <div style="font-size:12px;color:var(--muted)">${esc(item.item_type)} · Due ${formatShortDate(item.due_date)}</div>
          </div>
        </div>
        <button type="button" class="dial-circle-btn" id="sheet-close" style="width:34px;height:34px">${icon("x", 15)}</button>
      </div>

      <div class="sheet-hero-cards" style="--si:1">
        <div class="sheet-dark-box">
          <div style="font-size:11px;opacity:.68">Study Progress</div>
          <div style="font-family:var(--font-display);font-size:28px;font-weight:500;color:var(--yellow);margin-top:4px">${pct}%</div>
          <div style="font-size:11px;opacity:.75">${item.logged_minutes} / ${item.target_minutes} min</div>
        </div>
        <div class="sheet-light-box">
          <div style="font-size:11px;color:var(--muted)">Grade Weight</div>
          <div style="font-family:var(--font-display);font-size:24px;font-weight:500;margin-top:4px">${esc(item.grade_weight)}</div>
          <div style="font-size:11px;color:var(--muted)">Status: ${esc(item.status)}</div>
        </div>
      </div>

      <form id="sheet-edit-form" style="display:flex;flex-direction:column;gap:10px;--si:2">
        <div class="field-group" style="margin:0">
          <label class="field-label">Topic / Title</label>
          <input class="glass-input" name="title" value="${esc(item.title)}" required/>
        </div>
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Status</label>
            <select class="glass-select" name="status">
              ${["Upcoming", "Studying", "Completed"].map((s) => `<option ${item.status === s ? "selected" : ""}>${s}</option>`).join("")}
            </select>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">Logged Minutes</label>
            <input class="glass-input" type="number" min="0" name="logged_minutes" value="${item.logged_minutes}"/>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Target Minutes</label>
            <input class="glass-input" type="number" min="15" name="target_minutes" value="${item.target_minutes}"/>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">Due Date</label>
            <input class="glass-input" type="date" name="due_date" value="${esc(item.due_date)}"/>
          </div>
        </div>
        <div class="field-group" style="margin:0">
          <label class="field-label">Study Notes</label>
          <textarea class="glass-textarea" rows="3" name="notes">${esc(item.notes)}</textarea>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
          <button type="button" class="btn-danger-soft" id="sheet-delete">${icon("trash", 14)} Delete</button>
          <button type="submit" class="btn-gold">${icon("check", 14)} Save Study Plan</button>
        </div>
      </form>
    `;
  } else if (kind === "event") {
    bodyHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;--si:0">
        <div style="display:flex;align-items:center;gap:11px">
          <div class="avatar-circle">${icon("calendar", 17)}</div>
          <div>
            <h2 style="font-size:20px">${esc(item.title)}</h2>
            <div style="font-size:12px;color:var(--muted)">${esc(item.category)} · ${formatShortDate(item.event_date)}</div>
          </div>
        </div>
        <button type="button" class="dial-circle-btn" id="sheet-close" style="width:34px;height:34px">${icon("x", 15)}</button>
      </div>

      <div class="sheet-hero-cards" style="--si:1">
        <div class="sheet-dark-box">
          <div style="font-size:11px;opacity:.68">Schedule Time</div>
          <div style="font-family:var(--font-display);font-size:18px;font-weight:500;color:var(--yellow);margin-top:5px">${formatTime12(item.start_time)} – ${formatTime12(item.end_time)}</div>
        </div>
        <div class="sheet-light-box">
          <div style="font-size:11px;color:var(--muted)">Location</div>
          <div style="font-size:14px;font-weight:600;margin-top:6px">${esc(item.location || "Not specified")}</div>
        </div>
      </div>

      <form id="sheet-edit-form" style="display:flex;flex-direction:column;gap:10px;--si:2">
        <div class="field-group" style="margin:0">
          <label class="field-label">Event Title</label>
          <input class="glass-input" name="title" value="${esc(item.title)}" required/>
        </div>
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Category</label>
            <select class="glass-select" name="category">
              ${["Work Important", "Work Shift", "School Exam", "School Class", "Personal"]
                .map((c) => `<option ${item.category === c ? "selected" : ""}>${c}</option>`)
                .join("")}
            </select>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">Date</label>
            <input class="glass-input" type="date" name="event_date" value="${esc(item.event_date)}"/>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Start Time</label>
            <input class="glass-input" type="time" name="start_time" value="${esc(item.start_time)}"/>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">End Time</label>
            <input class="glass-input" type="time" name="end_time" value="${esc(item.end_time)}"/>
          </div>
        </div>
        <div class="field-group" style="margin:0">
          <label class="field-label">Location</label>
          <input class="glass-input" name="location" value="${esc(item.location)}"/>
        </div>
        <div class="field-group" style="margin:0">
          <label class="field-label">Notes</label>
          <textarea class="glass-textarea" rows="3" name="notes">${esc(item.notes)}</textarea>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
          <button type="button" class="btn-danger-soft" id="sheet-delete">${icon("trash", 14)} Delete</button>
          <button type="submit" class="btn-gold">${icon("check", 14)} Update Event</button>
        </div>
      </form>
    `;
  } else if (kind === "routine") {
    bodyHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;--si:0">
        <div style="display:flex;align-items:center;gap:11px">
          <div class="avatar-circle">${icon("flame", 17)}</div>
          <div>
            <h2 style="font-size:20px">${esc(item.title)}</h2>
            <div style="font-size:12px;color:var(--muted)">${esc(item.block)} Block · ${esc(item.time_label)}</div>
          </div>
        </div>
        <button type="button" class="dial-circle-btn" id="sheet-close" style="width:34px;height:34px">${icon("x", 15)}</button>
      </div>
      <div class="sheet-hero-cards" style="--si:1">
        <div class="sheet-dark-box">
          <div style="font-size:11px;opacity:.68">Current Streak</div>
          <div style="font-family:var(--font-display);font-size:28px;font-weight:500;color:var(--yellow);margin-top:4px">${item.streak} days</div>
        </div>
        <div class="sheet-light-box">
          <div style="font-size:11px;color:var(--muted)">Today</div>
          <div style="font-family:var(--font-display);font-size:18px;font-weight:600;margin-top:6px">${item.completed_today ? "Completed" : "Pending"}</div>
        </div>
      </div>
      <form id="sheet-edit-form" style="display:flex;flex-direction:column;gap:10px;--si:2">
        <div class="field-group" style="margin:0">
          <label class="field-label">Routine / Task Title</label>
          <input class="glass-input" name="title" value="${esc(item.title)}" required/>
        </div>
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Day Block</label>
            <select class="glass-select" name="block">
              ${["Morning", "Work", "Study", "Evening"].map((b) => `<option ${item.block === b ? "selected" : ""}>${b}</option>`).join("")}
            </select>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">Time Label</label>
            <input class="glass-input" name="time_label" value="${esc(item.time_label)}"/>
          </div>
        </div>
        <div class="field-group" style="margin:0">
          <label class="field-label">Notes</label>
          <textarea class="glass-textarea" rows="3" name="notes">${esc(item.notes)}</textarea>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
          <button type="button" class="btn-danger-soft" id="sheet-delete">${icon("trash", 14)} Delete</button>
          <button type="submit" class="btn-gold">${icon("check", 14)} Save Routine</button>
        </div>
      </form>
    `;
  } else if (kind === "investment") {
    const gain = item.current_value - item.invested_amount;
    const gainPct = item.invested_amount > 0 ? ((gain / item.invested_amount) * 100).toFixed(1) : "0.0";
    bodyHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;--si:0">
        <div style="display:flex;align-items:center;gap:11px">
          <div class="avatar-circle">${esc(item.ticker || "IN")}</div>
          <div>
            <h2 style="font-size:20px">${esc(item.asset_name)}</h2>
            <div style="font-size:12px;color:var(--muted)">${esc(item.asset_class)} · Risk: ${esc(item.risk_level)}</div>
          </div>
        </div>
        <button type="button" class="dial-circle-btn" id="sheet-close" style="width:34px;height:34px">${icon("x", 15)}</button>
      </div>
      <div class="sheet-hero-cards" style="--si:1">
        <div class="sheet-dark-box">
          <div style="font-size:11px;opacity:.68">Current Value</div>
          <div style="font-family:var(--font-display);font-size:26px;font-weight:500;color:var(--yellow);margin-top:4px">${fmtUSD(item.current_value)}</div>
          <div style="font-size:11px;opacity:.78">${gain >= 0 ? "+" : ""}${fmtUSD(gain)} (${gainPct}%)</div>
        </div>
        <div class="sheet-light-box">
          <div style="font-size:11px;color:var(--muted)">Monthly Auto-Invest</div>
          <div style="font-family:var(--font-display);font-size:24px;font-weight:500;margin-top:4px">${fmtUSD(item.monthly_dca)}/mo</div>
          <div style="font-size:11px;color:var(--muted)">Est. ${item.expected_return_pct}% / yr</div>
        </div>
      </div>
      <form id="sheet-edit-form" style="display:flex;flex-direction:column;gap:10px;--si:2">
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Invested Cost ($)</label>
            <input class="glass-input" type="number" step="0.01" name="invested_amount" value="${item.invested_amount}"/>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">Current Value ($)</label>
            <input class="glass-input" type="number" step="0.01" name="current_value" value="${item.current_value}"/>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="field-group" style="margin:0">
            <label class="field-label">Monthly DCA ($)</label>
            <input class="glass-input" type="number" step="1" name="monthly_dca" value="${item.monthly_dca}"/>
          </div>
          <div class="field-group" style="margin:0">
            <label class="field-label">Expected Return %</label>
            <input class="glass-input" type="number" step="0.1" name="expected_return_pct" value="${item.expected_return_pct}"/>
          </div>
        </div>
        <div class="field-group" style="margin:0">
          <label class="field-label">Strategy Notes</label>
          <textarea class="glass-textarea" rows="3" name="notes">${esc(item.notes)}</textarea>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px">
          <button type="button" class="btn-danger-soft" id="sheet-delete">${icon("trash", 14)} Remove</button>
          <button type="submit" class="btn-gold">${icon("check", 14)} Update Holding</button>
        </div>
      </form>
    `;
  }

  root.innerHTML = `
    <div class="sheet-veil" id="sheet-veil"></div>
    <aside class="sheet" role="dialog" aria-modal="true">
      <div class="sheet-body">${bodyHTML}</div>
    </aside>
  `;

  root.querySelector("#sheet-veil")?.addEventListener("click", actions.closeSheet);
  root.querySelector("#sheet-close")?.addEventListener("click", actions.closeSheet);
  root.querySelector("#sheet-delete")?.addEventListener("click", () => actions.deleteEntity(kind, item.id));
  root.querySelector("#sheet-edit-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {};
    for (const [k, v] of fd.entries()) {
      if (k === "is_essential") payload[k] = v === "1";
      else payload[k] = v;
    }
    actions.updateEntity(kind, item.id, payload);
  });
}
