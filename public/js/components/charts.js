/** Interactive Charts matching glassy-dashboard-v58 aesthetics */

import { esc, fmtUSD } from "../utils.js";

/** 6-Column Vertical Capsule Bars (Sales & Profit by Category) */
export function renderCapsuleChartHTML(byCategory, activeIdx) {
  const maxRev = Math.max(1, ...byCategory.map((c) => c.revenue));
  return `
    <div class="capsule-bars">
      ${byCategory
        .map((c, idx) => {
          const pct = Math.max(18, Math.round((c.revenue / maxRev) * 100));
          const isActive = idx === activeIdx;
          return `
            <button
              type="button"
              class="capsule-col ${isActive ? "active" : ""}"
              data-capsule-idx="${idx}"
              title="${esc(c.category)}: ${fmtUSD(c.revenue)} sales · ${fmtUSD(c.profit)} profit"
            >
              <span class="capsule-track">
                <span class="capsule-fill bar-grow" style="height:${pct}%;--bi:${idx}"></span>
              </span>
              <span class="capsule-lbl">${esc(c.short)}</span>
            </button>`;
        })
        .join("")}
    </div>
  `;
}

/** 7-Day Weekly Sales Velocity Vertical Stems with Dot Caps & Floating Gold Callout */
export function renderWeeklyStemsHTML(weeklyDays, activeIdx) {
  const maxRev = Math.max(1, ...weeklyDays.map((d) => d.revenue));
  return `
    <div class="stem-chart">
      ${weeklyDays
        .map((d, idx) => {
          const pct = Math.max(14, Math.round((d.revenue / maxRev) * 100));
          const isActive = idx === activeIdx;
          return `
            <button
              type="button"
              class="stem-col ${d.isWeekend ? "weekend" : ""} ${isActive ? "active" : ""}"
              data-stem-idx="${idx}"
              title="${esc(d.shortName)} (${d.iso}): ${fmtUSD(d.revenue)} sales · ${fmtUSD(d.profit)} profit"
            >
              ${isActive ? `<span class="stem-callout">${fmtUSD(d.revenue, true)}</span>` : ""}
              <span class="stem-bar-wrap">
                <span class="stem-bar bar-grow" style="height:${pct}%;--bi:${idx}"></span>
              </span>
              <span class="stem-dot"></span>
              <span class="stem-lbl">${esc(d.letter)}</span>
            </button>`;
        })
        .join("")}
    </div>
  `;
}

/** 6-Month Stacked Bar Chart (Sales / Profit vs Daily Spending) with Hover Tooltip */
export function renderStackedMonthsHTML(months, showProfit = true, showSpend = true) {
  const maxTotal = Math.max(
    1,
    ...months.map((m) => (showProfit ? m.profit : 0) + (showSpend ? m.spending : 0))
  );
  return `
    <div class="stacked-bars-stage">
      ${months
        .map((m, idx) => {
          const profH = showProfit ? Math.max(m.profit > 0 ? 10 : 0, Math.round((m.profit / maxTotal) * 112)) : 0;
          const spendH = showSpend ? Math.max(m.spending > 0 ? 10 : 0, Math.round((m.spending / maxTotal) * 112)) : 0;
          return `
            <div class="stacked-col" data-month-idx="${idx}">
              <div class="chart-tip">
                <div style="font-weight:700;margin-bottom:2px">${esc(m.label)} Summary</div>
                <div>Sales: <strong>${fmtUSD(m.sales)}</strong></div>
                <div style="color:var(--yellow)">Net Profit: <strong>${fmtUSD(m.profit)}</strong></div>
                <div style="opacity:.82">Spending: <strong>${fmtUSD(m.spending)}</strong></div>
              </div>
              <div class="stacked-pair">
                ${
                  showProfit
                    ? `<span class="stack-seg gold bar-grow" style="height:${profH}px;--bi:${idx}"></span>`
                    : ""
                }
                ${
                  showSpend
                    ? `<span class="stack-seg dark bar-grow" style="height:${spendH}px;--bi:${idx + 1}"></span>`
                    : ""
                }
              </div>
              <span class="stacked-lbl">${esc(m.label)}</span>
            </div>`;
        })
        .join("")}
    </div>
  `;
}

/** Interactive Ring Donut synced on hover/click with category rows */
export function renderDonutHTML(items, activeIdx = null, centerLabel = "All categories", idPrefix = "spend") {
  if (!items || items.length === 0) {
    return `
      <div class="donut-layout">
        <div class="donut-wrap">
          <svg class="donut-svg" viewBox="0 0 136 136" aria-label="${esc(centerLabel)}">
            <circle cx="68" cy="68" r="52" fill="none" stroke="rgba(35,34,32,0.10)" stroke-width="17" stroke-dasharray="6 6"/>
          </svg>
          <div class="donut-center">
            <span class="donut-center-lbl">${esc(centerLabel)}</span>
            <span class="donut-center-val">$0</span>
            <span class="donut-center-sub">No entries yet</span>
          </div>
        </div>
        <div class="donut-rows">
          <div style="font-size:12.5px;color:var(--muted);line-height:1.45">
            No items logged yet. Add your first entry using <strong>Quick Entry</strong> (or press <strong>N</strong>) and your breakdown will appear here automatically.
          </div>
        </div>
      </div>
    `;
  }
  const total = items.reduce((a, x) => a + Number(x.amount || 0), 0);
  const r = 52;
  const C = 2 * Math.PI * r;
  let offsetAcc = 0;

  const activeItem = activeIdx !== null && items[activeIdx] ? items[activeIdx] : null;
  const maxAmt = Math.max(1, ...items.map((x) => x.amount));

  const segs = items
    .map((item, idx) => {
      const frac = total > 0 ? item.amount / total : 0;
      const len = Math.max(4, frac * C - 3);
      const dashArray = `${len.toFixed(1)} ${(C - len).toFixed(1)}`;
      const dashOffset = (-offsetAcc).toFixed(1);
      offsetAcc += frac * C;
      const isAct = activeIdx === idx;
      const isDim = activeIdx !== null && !isAct;
      return `
        <circle
          cx="68" cy="68" r="${r}"
          class="donut-seg ${isAct ? "active" : ""} ${isDim ? "dim" : ""}"
          stroke="${esc(item.color)}"
          stroke-dasharray="${dashArray}"
          stroke-dashoffset="${dashOffset}"
          data-donut-prefix="${idPrefix}"
          data-donut-idx="${idx}"
        />`;
    })
    .join("");

  return `
    <div class="donut-layout">
      <div class="donut-wrap">
        <svg class="donut-svg" viewBox="0 0 136 136" aria-label="${esc(centerLabel)}">
          <circle cx="68" cy="68" r="${r}" fill="none" stroke="rgba(35,34,32,0.08)" stroke-width="17"/>
          ${segs}
        </svg>
        <div class="donut-center">
          <span class="donut-center-lbl">${esc(activeItem ? activeItem.name : centerLabel)}</span>
          <span class="donut-center-val">${fmtUSD(activeItem ? activeItem.amount : total, true)}</span>
          <span class="donut-center-sub">${activeItem ? `${activeItem.pct}% share` : `${items.length} groups`}</span>
        </div>
      </div>

      <div class="donut-rows">
        ${items
          .slice(0, 5)
          .map((item, idx) => {
            const w = Math.max(6, Math.round((item.amount / maxAmt) * 100));
            const isAct = activeIdx === idx;
            return `
              <div
                class="donut-row ${isAct ? "active" : ""}"
                data-donut-prefix="${idPrefix}"
                data-donut-idx="${idx}"
              >
                <div class="donut-row-top">
                  <span class="donut-row-name">
                    <span class="legend-dot" style="background:${esc(item.color)}"></span>
                    <span>${esc(item.name)}</span>
                  </span>
                  <span class="tabular">${fmtUSD(item.amount)}</span>
                </div>
                <div class="donut-row-bar">
                  <div class="donut-row-fill fill-in" style="width:${w}%;background:${esc(item.color)};--fi:${idx}"></div>
                </div>
              </div>`;
          })
          .join("")}
      </div>
    </div>
  `;
}

/** Smooth Dual-Line SVG Chart (for Compound Investment Growth Forecast) */
export function renderCompoundCurveSVG(points, animateLine = true) {
  const W = 560;
  const H = 190;
  const padL = 48;
  const padR = 18;
  const padT = 16;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const maxV = Math.max(100, ...points.map((p) => p.total));

  const xPos = (i) => padL + (i / Math.max(1, points.length - 1)) * innerW;
  const yPos = (v) => padT + innerH - (v / maxV) * innerH;

  const toPath = (key) =>
    points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${xPos(i).toFixed(1)} ${yPos(p[key]).toFixed(1)}`)
      .join(" ");

  const totalPath = toPath("total");
  const contribPath = toPath("contributed");
  const areaPath = `${totalPath} L ${xPos(points.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${padL} ${(padT + innerH).toFixed(1)} Z`;

  const gridLines = [0, 0.33, 0.66, 1].map((t) => {
    const val = maxV * t;
    const y = yPos(val);
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(35,34,32,0.10)" stroke-dasharray="3 4"/>
      <text x="${padL - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="#7a7368" font-size="10">${fmtUSD(val, true)}</text>
    `;
  });

  const step = Math.max(1, Math.floor(points.length / 5));
  const xLabels = points
    .filter((_, i) => i % step === 0 || i === points.length - 1)
    .map((p) => {
      const idx = points.indexOf(p);
      return `<text x="${xPos(idx).toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="#7a7368" font-size="10">Yr ${p.year}</text>`;
    });

  return `
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
      <defs>
        <linearGradient id="compoundGoldGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--yellow)" stop-opacity="0.44"/>
          <stop offset="100%" stop-color="var(--yellow)" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      ${gridLines.join("")}
      <path d="${areaPath}" fill="url(#compoundGoldGrad)"/>
      <path d="${contribPath}" fill="none" stroke="#6f6a62" stroke-width="2.2" stroke-dasharray="5 5"/>
      <path
        d="${totalPath}"
        fill="none"
        stroke="#232220"
        stroke-width="2.8"
        stroke-linecap="round"
        style="${animateLine ? "--line-len:900;stroke-dasharray:900;animation:lineDraw 1.2s var(--ease) both" : ""}"
      />
      <circle cx="${xPos(points.length - 1).toFixed(1)}" cy="${yPos(points[points.length - 1].total).toFixed(1)}" r="5" fill="var(--yellow)" stroke="#232220" stroke-width="2"/>
      ${xLabels.join("")}
    </svg>
  `;
}
