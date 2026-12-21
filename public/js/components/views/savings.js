/** "How to Save Money" Interactive Playbook, 50/30/20 Allocator & Savings Goals */

import { icon } from "../../icons.js";
import { computeAnalytics, esc, fmtUSD, formatShortDate } from "../../utils.js";

export function renderSavingsView(state) {
  const { data } = state;
  const a = computeAnalytics(data, "month");
  const s = data.settings || {};
  const goals = data.savings_goals || [];
  const rules = data.saving_rules || [];

  const needsPct = Number(s.needs_pct || 50);
  const wantsPct = Number(s.wants_pct || 30);
  const savePct = Number(s.save_pct || 20);

  // Use actual 30-day net profit when logged; show honest $0 on blank accounts
  const hasProfit = a.monthProfit > 0;
  const monthlyIncome = hasProfit ? a.monthProfit : 0;
  const targetNeeds = (monthlyIncome * needsPct) / 100;
  const targetWants = (monthlyIncome * wantsPct) / 100;
  const targetSave = (monthlyIncome * savePct) / 100;

  const actualNeeds = (data.expenses || [])
    .filter((e) => e.is_essential && e.expense_date >= a.today.slice(0, 7))
    .reduce((acc, e) => acc + Number(e.amount || 0), 0);
  const actualWants = (data.expenses || [])
    .filter((e) => !e.is_essential && e.expense_date >= a.today.slice(0, 7))
    .reduce((acc, e) => acc + Number(e.amount || 0), 0);

  const activeRuleSavingsMo = rules
    .filter((r) => r.enabled)
    .reduce((acc, r) => acc + Number(r.estimated_monthly_save || 0), 0);

  const overallGoalPct =
    a.totalSavedTarget > 0 ? Math.min(100, Math.round((a.totalSaved / a.totalSavedTarget) * 100)) : 0;

  return `
    <div class="view-header rv" style="--r:0">
      <div>
        <div class="eyebrow">HOW TO SAVE MONEY EFFECTIVELY</div>
        <h1 class="view-title">Smart Saving Blueprint &amp; Goals</h1>
        <p class="view-sub">Personalized 50/30/20 budget targets calculated live from your profit &amp; spending, plus actionable daily saving rules.</p>
      </div>
      <button type="button" class="cta-dark-pill" data-open-qa="goal">
        <span class="cta-plus-circle">${icon("plus", 14)}</span>
        <span>New Savings Goal</span>
      </button>
    </div>

    <div class="kpi-row-4">
      <div class="stat hot anim-card" style="--d:40ms">
        <div class="stat-glow glow-in"></div>
        <div class="stat-top"><span class="stat-label">Total Cash Saved</span><span class="stat-badge-sq">${icon("piggy", 15)}</span></div>
        <div class="stat-val" data-count-target="${Math.round(a.totalSaved)}" data-count-mode="usd">${fmtUSD(a.totalSaved)}</div>
        <div class="stat-foot"><span class="delta up">${overallGoalPct}% of targets</span><span class="stat-period">Goal ${fmtUSD(a.totalSavedTarget)}</span></div>
      </div>

      <div class="stat anim-card" style="--d:80ms">
        <div class="stat-top"><span class="stat-label">Monthly Target to Save</span><span class="stat-badge-sq">${icon("shield", 15)}</span></div>
        <div class="stat-val">${fmtUSD(targetSave)}</div>
        <div class="stat-foot"><span class="delta up">${savePct}% Pay Yourself First</span><span class="stat-period">Every month</span></div>
      </div>

      <div class="stat anim-card" style="--d:120ms">
        <div class="stat-top"><span class="stat-label">Active Rules Impact</span><span class="stat-badge-sq">${icon("spark", 15)}</span></div>
        <div class="stat-val">+${fmtUSD(activeRuleSavingsMo)}/mo</div>
        <div class="stat-foot"><span class="delta up">${fmtUSD(activeRuleSavingsMo * 12)}/yr saved</span><span class="stat-period">${rules.filter((r) => r.enabled).length} rules on</span></div>
      </div>

      <div class="stat anim-card" style="--d:160ms">
        <div class="stat-top"><span class="stat-label">Emergency Runway</span><span class="stat-badge-sq">${icon("clock", 15)}</span></div>
        <div class="stat-val">${a.monthSpend > 0 ? `${(a.totalSaved / a.monthSpend).toFixed(1)} mo` : a.totalSaved > 0 ? "6.0+ mo" : "0.0 mo"}</div>
        <div class="stat-foot"><span class="delta warn">Target: 6.0 months</span><span class="stat-period">Safety cushion</span></div>
      </div>
    </div>

    <!-- Live 50/30/20 Smart Allocator -->
    <div class="grid-2-wide">
      <article class="card card-gold-glow anim-card" style="--d:180ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">Your Live ${needsPct}/${wantsPct}/${savePct} Money Split</h3>
            <div class="card-sub">${hasProfit ? `Based on ${fmtUSD(monthlyIncome)} live 30-day net profit — compare actual spend vs targets` : "Log sales in Sales & Profit to auto-calculate your live dollar targets"}</div>
          </div>
          <span class="pill-dark">${fmtUSD(monthlyIncome)}/mo</span>
        </div>

        <div style="display:flex;height:28px;border-radius:99px;overflow:hidden;margin:10px 0 18px;border:1px solid var(--edge)">
          <div style="width:${needsPct}%;background:var(--charcoal);color:#fff;font-size:11px;font-weight:700;display:grid;place-items:center">Needs ${needsPct}%</div>
          <div style="width:${wantsPct}%;background:rgba(255,255,255,0.75);color:var(--ink);font-size:11px;font-weight:700;display:grid;place-items:center">Wants ${wantsPct}%</div>
          <div style="width:${savePct}%;background:var(--yellow);color:var(--accent-ink);font-size:11px;font-weight:700;display:grid;place-items:center">Save ${savePct}%</div>
        </div>

        <div class="grid-3" style="margin-bottom:14px">
          <div class="sheet-light-box">
            <div class="eyebrow">Essential Needs (${needsPct}%)</div>
            <div style="font-family:var(--font-display);font-size:22px;font-weight:600;margin:4px 0">${fmtUSD(targetNeeds)}</div>
            <div style="font-size:11.5px;color:var(--muted)">Actual this mo: <strong>${fmtUSD(actualNeeds)}</strong></div>
          </div>
          <div class="sheet-light-box">
            <div class="eyebrow">Wants &amp; Dining (${wantsPct}%)</div>
            <div style="font-family:var(--font-display);font-size:22px;font-weight:600;margin:4px 0">${fmtUSD(targetWants)}</div>
            <div style="font-size:11.5px;color:${actualWants > targetWants ? "var(--crimson-ink)" : "var(--emerald-ink)"}">Actual this mo: <strong>${fmtUSD(actualWants)}</strong></div>
          </div>
          <div class="sheet-dark-box">
            <div class="eyebrow" style="color:rgba(255,255,255,0.68)">Save &amp; Invest (${savePct}%)</div>
            <div style="font-family:var(--font-display);font-size:22px;font-weight:600;color:var(--yellow);margin:4px 0">${fmtUSD(targetSave)}</div>
            <div style="font-size:11.5px;opacity:.8">Move first on payday!</div>
          </div>
        </div>

        <div class="setting-row" style="margin:0">
          <div>
            <div class="setting-row-title">Quick Blueprint Tip for Today</div>
            <div class="setting-row-desc">
              ${
                a.todaySpend <= a.dailySpendLimit
                  ? `You're ${fmtUSD(a.dailySpendLimit - a.todaySpend)} under your daily cap today. Transfer that difference right into your Emergency HYSA!`
                  : `You're slightly over your ${fmtUSD(a.dailySpendLimit)} daily cap today. Try a No-Spend Day tomorrow to rebalance your weekly average.`
              }
            </div>
          </div>
          <span class="pill-gold">Daily Coach</span>
        </div>
      </article>

      <!-- Actionable Money-Saving Rules -->
      <article class="card anim-card" style="--d:220ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">How to Save: Proven Rules</h3>
            <div class="card-sub">Toggle rules you commit to — watch annual savings stack up</div>
          </div>
          <span class="pill-gold">+${fmtUSD(activeRuleSavingsMo * 12)}/yr</span>
        </div>

        <div style="display:flex;flex-direction:column;gap:9px">
          ${
            rules.length
              ? rules
                  .map(
                    (rule) => `
                  <div class="setting-row" style="margin:0">
                    <div style="min-width:0">
                      <div class="setting-row-title">${esc(rule.title)}</div>
                      <div class="setting-row-desc">${esc(rule.description)}</div>
                      <div style="font-size:11px;font-weight:700;color:var(--emerald-ink);margin-top:4px">Est. +${fmtUSD(rule.estimated_monthly_save)}/month</div>
                    </div>
                    <button
                      type="button"
                      class="toggle-switch ${rule.enabled ? "on" : ""}"
                      data-toggle-rule="${rule.id}"
                      data-enabled="${rule.enabled ? "1" : "0"}"
                      aria-label="Toggle ${esc(rule.title)}"
                    ></button>
                  </div>`
                  )
                  .join("")
              : `<div class="setting-row" style="margin:0;flex-direction:column;align-items:flex-start;gap:6px">
                  <div class="setting-row-title">Core Rules for Saving Money</div>
                  <div class="setting-row-desc">1. Pay yourself first: move 20% of weekly sales profit into savings immediately.<br/>2. Respect your ${fmtUSD(a.dailySpendLimit)}/day spending guardrail.<br/>3. Use the 24-hour wait rule on any optional purchase over $35.</div>
                </div>`
          }
        </div>
      </article>
    </div>

    <!-- Savings Goals Cards with Instant Deposits -->
    <div class="section-head-row" style="margin-top:6px">
      <div>
        <div class="eyebrow">ACTIVE SAVINGS BUCKETS</div>
        <h2 class="section-title">Your Savings Goals</h2>
      </div>
    </div>

    <div class="grid-2">
      ${
        goals.length
          ? goals
              .map((g, idx) => {
                const pct = Math.min(100, Math.round((g.current_amount / Math.max(1, g.target_amount)) * 100));
                const left = Math.max(0, g.target_amount - g.current_amount);
                const monthsLeft = g.monthly_contribution > 0 ? Math.ceil(left / g.monthly_contribution) : "—";
                return `
                  <article class="card anim-card" style="--d:${240 + idx * 45}ms">
                    <div class="card-head">
                      <div>
                        <span class="pill-ghost" style="font-size:10.5px;margin-bottom:6px">${esc(g.category)} · Target ${formatShortDate(g.target_date)}</span>
                        <h3 class="card-title">${esc(g.title)}</h3>
                        <div class="card-sub">${esc(g.auto_rule || g.notes)}</div>
                      </div>
                      <span class="pill-dark">${pct}%</span>
                    </div>

                    <div style="display:flex;align-items:baseline;justify-content:space-between;margin:6px 0 8px">
                      <span style="font-family:var(--font-display);font-size:28px;font-weight:500">${fmtUSD(g.current_amount)}</span>
                      <span style="font-size:13px;color:var(--muted)">of <strong>${fmtUSD(g.target_amount)}</strong> (${monthsLeft} mo left)</span>
                    </div>

                    <div class="progress-track" style="height:12px;margin-bottom:14px">
                      <div class="progress-fill ${pct >= 100 ? "emerald" : ""}" style="width:${pct}%"></div>
                    </div>

                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                      <div style="display:flex;gap:6px">
                        <button type="button" class="btn-gold" style="padding:7px 13px;font-size:12px" data-deposit-goal="${g.id}" data-amount="50">+$50</button>
                        <button type="button" class="btn-primary" style="padding:7px 13px;font-size:12px" data-deposit-goal="${g.id}" data-amount="100">+$100</button>
                        <button type="button" class="btn-soft" style="padding:7px 13px;font-size:12px" data-deposit-goal="${g.id}" data-amount="250">+$250</button>
                      </div>
                      <button type="button" class="btn-danger-soft" style="padding:6px 11px;font-size:11.5px" data-delete-goal="${g.id}">Remove</button>
                    </div>
                  </article>`;
              })
              .join("")
          : `<article class="card" style="grid-column:1/-1;text-align:center;padding:28px">
              <h3 class="card-title" style="margin-bottom:6px">No savings goals yet</h3>
              <p style="font-size:13px;color:var(--muted);margin-bottom:14px">Create your first goal (such as an Emergency Fund, School Tuition, or Business Reserve) to track progress and quick deposits.</p>
              <button type="button" class="btn-gold" data-open-qa="goal">${icon("plus", 14)} Create First Savings Goal</button>
            </article>`
      }
    </div>
  `;
}
