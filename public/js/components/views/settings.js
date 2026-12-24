/** Workspace Settings, Liquid Theme Swatches, Zoom, Glass Aura & Login Security */

import { isLocalBrowserMode } from "../../api.js";
import { icon } from "../../icons.js";
import { renderQRCodeSVG } from "../../qr.js";
import { esc } from "../../utils.js";

const SWATCHES = [
  { id: "gold", label: "Sunlit Gold", dot: "#f8d353" },
  { id: "honey", label: "Warm Honey", dot: "#f5b642" },
  { id: "lemon", label: "Soft Lemon", dot: "#f7e46b" },
  { id: "sand", label: "Desert Sand", dot: "#e5c687" },
  { id: "emerald", label: "Sage Mint", dot: "#59d38c" },
  { id: "rose", label: "Warm Rose", dot: "#f58ba9" },
];

const ZOOMS = [
  { val: 0.76, label: "76%" },
  { val: 0.80, label: "80%" },
  { val: 0.84, label: "84%" },
  { val: 0.92, label: "92%" },
  { val: 1.00, label: "100%" },
];

export function renderSettingsView(state) {
  const { user, data } = state;
  const s = data.settings || {};
  const counts = `${(data.sales || []).length} sales · ${(data.expenses || []).length} expenses · ${(data.routines || []).length} routines · ${(data.study_items || []).length} study items · ${(data.calendar_events || []).length} events`;

  return `
    <div class="view-header rv" style="--r:0">
      <div>
        <div class="eyebrow">WORKSPACE APPEARANCE, RULES &amp; SECURITY</div>
        <h1 class="view-title">Personal Workspace, Color &amp; Security Settings</h1>
        <p class="view-sub">Liquid accent transitions, viewport zoom, glass aura, personal finance caps, and username/password security.</p>
      </div>
      <button type="button" class="btn-primary" id="btn-replay-entrance">
        ${icon("refresh", 14)} Replay Entrance
      </button>
    </div>

    <div class="grid-2">
      <!-- Left: Liquid Accent Color, Zoom & Glass Aura -->
      <article class="card anim-card" style="--d:60ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">Liquid Accent Color &amp; Zoom Scale</h3>
            <div class="card-sub">Click any swatch — the new theme spills radially from where you clicked</div>
          </div>
        </div>

        <div class="swatch-row" style="margin-bottom:16px">
          ${SWATCHES.map(
            (sw) => `
            <button type="button" class="swatch-btn ${s.accent === sw.id ? "active" : ""}" data-swatch="${sw.id}">
              <span class="swatch-dot" style="background:${sw.dot}"></span>
              <span>${esc(sw.label)}</span>
            </button>`
          ).join("")}
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-row-title">Dashboard Viewport Zoom</div>
            <div class="setting-row-desc">Zoomed slightly out (84% default) so the whole sunlit glass board fits cleanly</div>
          </div>
          <div class="chip-row">
            ${ZOOMS.map(
              (z) => `
              <button type="button" class="filter-chip ${Math.abs(Number(s.zoom || 0.84) - z.val) < 0.01 ? "active" : ""}" data-zoom="${z.val}">
                ${z.label}
              </button>`
            ).join("")}
          </div>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-row-title">Sunlit Gold Glass Aura</div>
            <div class="setting-row-desc">Warm golden sunlight over the interior room (off = high-frost Crystal Glass)</div>
          </div>
          <button type="button" class="toggle-switch ${s.glass_mode !== "crystal" ? "on" : ""}" id="toggle-glass-mode"></button>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-row-title">Reduced Motion Mode</div>
            <div class="setting-row-desc">Skip staggered card entrances, bar springs, and liquid spill transitions</div>
          </div>
          <button type="button" class="toggle-switch ${s.reduced_motion ? "on" : ""}" id="toggle-reduced-motion"></button>
        </div>
      </article>

      <!-- Right: Personal Finance Rules -->
      <article class="card anim-card" style="--d:110ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">Personal Finance &amp; Budget Rules</h3>
            <div class="card-sub">These live numbers power your daily spending alerts, goals, and 50/30/20 allocator</div>
          </div>
        </div>

        <form id="finance-rules-form" style="display:flex;flex-direction:column;gap:10px">
          <div class="form-grid-2">
            <div class="field-group" style="margin:0">
              <label class="field-label">Daily Spending Cap ($)</label>
              <input class="glass-input" type="number" step="1" min="5" name="daily_spend_limit" value="${s.daily_spend_limit || 55}"/>
            </div>
            <div class="field-group" style="margin:0">
              <label class="field-label">Weekly Sales Goal ($)</label>
              <input class="glass-input" type="number" step="10" min="50" name="weekly_sales_goal" value="${s.weekly_sales_goal || 1450}"/>
            </div>
          </div>
          <div class="form-grid-2">
            <div class="field-group" style="margin:0">
              <label class="field-label">Monthly Sales Goal ($)</label>
              <input class="glass-input" type="number" step="50" min="100" name="monthly_sales_goal" value="${s.monthly_sales_goal || 5500}"/>
            </div>
            <div class="field-group" style="margin:0">
              <label class="field-label">Auto-Save Profit (%)</label>
              <input class="glass-input" type="number" step="1" min="0" max="80" name="auto_save_profit_pct" value="${s.auto_save_profit_pct || 20}"/>
            </div>
          </div>
          <div class="grid-3" style="margin:0;gap:10px">
            <div class="field-group" style="margin:0">
              <label class="field-label">Needs %</label>
              <input class="glass-input" type="number" min="10" max="80" name="needs_pct" value="${s.needs_pct || 50}"/>
            </div>
            <div class="field-group" style="margin:0">
              <label class="field-label">Wants %</label>
              <input class="glass-input" type="number" min="5" max="60" name="wants_pct" value="${s.wants_pct || 30}"/>
            </div>
            <div class="field-group" style="margin:0">
              <label class="field-label">Save/Invest %</label>
              <input class="glass-input" type="number" min="5" max="70" name="save_pct" value="${s.save_pct || 20}"/>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:6px">
            <button type="submit" class="btn-gold">${icon("check", 14)} Save Finance Rules</button>
          </div>
        </form>
      </article>
    </div>

    <div class="grid-2">
      <!-- Account, Display Name, Username & Password Security -->
      <article class="card card-gold-glow anim-card" style="--d:160ms">
        <div class="card-head">
          <div>
            <h3 class="card-title">Login Account &amp; Security</h3>
            <div class="card-sub">Personalize your greeting name or update your username &amp; password</div>
          </div>
          <span class="pill-dark">${icon("lock", 12)} PBKDF2 Secured</span>
        </div>

        <form id="credentials-form" style="display:flex;flex-direction:column;gap:10px">
          <div class="form-grid-2">
            <div class="field-group" style="margin:0">
              <label class="field-label">Your Display Name</label>
              <input class="glass-input" name="display_name" value="${esc(user?.display_name || "Alex")}" required/>
            </div>
            <div class="field-group" style="margin:0">
              <label class="field-label">Top-Left Brand Title</label>
              <input class="glass-input" name="brand_name" value="${esc(user?.brand_name || "LifeOS")}" required/>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="field-group" style="margin:0">
              <label class="field-label">Login Username</label>
              <input class="glass-input" name="username" value="${esc(user?.username || "admin")}" required/>
            </div>
            <div class="field-group" style="margin:0">
              <label class="field-label">Current Password (required for login edits)</label>
              <input class="glass-input" type="password" name="current_password" placeholder="••••••••"/>
            </div>
          </div>

          <div class="field-group" style="margin:0">
            <label class="field-label">New Password (leave blank to keep current)</label>
            <input class="glass-input" type="password" name="new_password" placeholder="At least 6 characters"/>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px">
            <button type="button" class="btn-danger-soft" id="btn-logout-settings">${icon("logout", 14)} Lock &amp; Sign Out</button>
            <button type="submit" class="btn-primary">${icon("lock", 14)} Update Account</button>
          </div>
        </form>
      </article>

      <!-- Keyboard Shortcuts & Local SQLite Data -->
      <div style="display:flex;flex-direction:column;gap:16px">
        <article class="card anim-card" style="--d:200ms">
          <div class="card-head" style="margin-bottom:8px">
            <h3 class="card-title">Keyboard Shortcuts</h3>
          </div>
          <div class="setting-row"><span class="kbd-chip">⌘K or /</span><span style="font-size:13px">Search sales, spending, exams, events &amp; jump pages</span></div>
          <div class="setting-row"><span class="kbd-chip">N</span><span style="font-size:13px">Open Quick Personal Entry from anywhere</span></div>
          <div class="setting-row"><span class="kbd-chip">1 – 8</span><span style="font-size:13px">Jump directly to any page in the top nav pill</span></div>
          <div class="setting-row"><span class="kbd-chip">Esc</span><span style="font-size:13px">Close any slide-over sheet, modal, or search palette</span></div>
        </article>

        <article class="card anim-card" style="--d:240ms">
          <div class="card-head" style="margin-bottom:6px">
            <div>
              <h3 class="card-title">${isLocalBrowserMode() ? "Browser-Local Workspace Data" : "Local SQLite Workspace Data"}</h3>
              <div class="card-sub">${esc(counts)}</div>
            </div>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">
            <button type="button" class="btn-danger-soft" id="btn-clear-data">${icon("trash", 14)} Clear All Data (Start Blank)</button>
            <button type="button" class="btn-soft" id="btn-export-json">${icon("download", 14)} Export all JSON</button>
            <button type="button" class="btn-soft" id="btn-reset-demo">${icon("refresh", 14)} Load sample demo data</button>
          </div>
        </article>

        <article class="card card-gold-glow anim-card" style="--d:280ms">
          <div class="card-head" style="margin-bottom:8px">
            <div>
              <h3 class="card-title">Use LifeOS Everyday on All 5 Systems</h3>
              <div class="card-sub">iOS · Android · macOS · Windows · Linux</div>
            </div>
            <span class="pill-dark">5 OS Ready</span>
          </div>

          ${(() => {
            const dev = state.deviceInfo || {};
            const activeTab = state.ui.platformTab || "ios";
            const connectUrl = dev.lan_urls?.[0] || window.location.href.split("#")[0];
            const lanReady = Boolean(dev.lan_enabled);
            const tabs = [
              { id: "ios", label: "iOS" },
              { id: "android", label: "Android" },
              { id: "macos", label: "macOS" },
              { id: "windows", label: "Windows" },
              { id: "linux", label: "Linux" },
              { id: "cloud", label: "24/7 Sync" },
            ];

            let panel = "";
            if (activeTab === "ios") {
              panel = `
                <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
                  <div style="flex-shrink:0">${renderQRCodeSVG(connectUrl, 134)}</div>
                  <div style="flex:1;min-width:190px;font-size:12.5px;line-height:1.5">
                    <div style="font-weight:700;margin-bottom:4px">Install on iPhone &amp; iPad (10 seconds)</div>
                    <div style="color:var(--muted)">
                      1. ${lanReady ? "Scan this QR code with your iPhone Camera" : "Run <code>./start-lan.sh</code> (or open LifeOS.app) so Wi-Fi is open, then scan this QR"}<br/>
                      2. Open in <strong>Safari</strong> → tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.<br/>
                      3. Launches full-screen with your gold LifeOS icon &amp; bottom tab bar!
                    </div>
                    <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
                      <button type="button" class="btn-soft" id="btn-copy-lan" data-url="${esc(connectUrl)}" style="padding:6px 12px;font-size:11.5px">Copy Link</button>
                      <span class="pill-ghost" style="font-size:10.5px">${esc(connectUrl)}</span>
                    </div>
                  </div>
                </div>`;
            } else if (activeTab === "android") {
              panel = `
                <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
                  <div style="flex-shrink:0">${renderQRCodeSVG(connectUrl, 134)}</div>
                  <div style="flex:1;min-width:190px;font-size:12.5px;line-height:1.5">
                    <div style="font-weight:700;margin-bottom:4px">Install on Android Phone / Tablet</div>
                    <div style="color:var(--muted)">
                      1. Scan the QR code in <strong>Chrome</strong> on Android.<br/>
                      2. Tap <strong>Install App</strong> (or Chrome menu <code>⋮</code> → <em>Add to Home screen</em>).<br/>
                      3. For a standalone <code>.apk</code>, build <code>mobile/</code> with Capacitor or GitHub Actions.
                    </div>
                    <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap">
                      ${
                        state.pwaPrompt
                          ? `<button type="button" class="btn-gold" id="btn-pwa-install" style="padding:6px 13px;font-size:11.5px">Install App Now</button>`
                          : ""
                      }
                      <button type="button" class="btn-soft" id="btn-copy-lan" data-url="${esc(connectUrl)}" style="padding:6px 12px;font-size:11.5px">Copy Link</button>
                    </div>
                  </div>
                </div>`;
            } else if (activeTab === "macos") {
              panel = `
                <div style="font-size:12.5px;line-height:1.55">
                  <div style="font-weight:700;margin-bottom:4px">Native macOS App + Auto-Start Everyday</div>
                  <div style="color:var(--muted)">
                    • <strong>Native App Ready:</strong> <code>desktop/macos/LifeOS.app</code> (drag to Applications or double-click).<br/>
                    • <strong>Everyday Auto-Start on Login:</strong> Run <code>./desktop/macos/install-macos.sh</code> once — installs <code>~/Applications/LifeOS.app</code> and a macOS LaunchAgent so your dashboard &amp; phone Wi-Fi sync stay online every day automatically!
                  </div>
                </div>`;
            } else if (activeTab === "windows") {
              panel = `
                <div style="font-size:12.5px;line-height:1.55">
                  <div style="font-weight:700;margin-bottom:4px">Windows 10 / 11 Everyday Desktop App</div>
                  <div style="color:var(--muted)">
                    • Copy <code>dist/LifeOS-Windows.zip</code> (or the project folder) to your Windows PC.<br/>
                    • Right-click <code>desktop/windows/install-windows-everyday.ps1</code> → <strong>Run with PowerShell</strong> to add Desktop, Start Menu, and Windows Startup auto-launch with the gold <code>lifeos.ico</code> icon.<br/>
                    • Or double-click <code>desktop/windows/LifeOS-Silent.vbs</code> anytime!
                  </div>
                </div>`;
            } else if (activeTab === "linux") {
              panel = `
                <div style="font-size:12.5px;line-height:1.55">
                  <div style="font-weight:700;margin-bottom:4px">Linux Desktop App + Auto-Start Service</div>
                  <div style="color:var(--muted)">
                    • Copy <code>dist/LifeOS-Linux.zip</code> to your Linux PC and run <code>./desktop/linux/install-linux.sh</code>.<br/>
                    • Adds <strong>LifeOS</strong> to GNOME/KDE Applications menu and enables a <code>systemd --user</code> service so it runs seamlessly every day on login.<br/>
                    • Or build an <code>.AppImage</code> / <code>.deb</code> from <code>desktop/electron/</code>.
                  </div>
                </div>`;
            } else {
              panel = `
                <div style="font-size:12.5px;line-height:1.55">
                  <div style="font-weight:700;margin-bottom:4px">Use Everywhere (School, Work, Travel) — Same Account</div>
                  <div style="color:var(--muted)">
                    To sync your iPhone, Android, Windows, Linux &amp; Mac <strong>outside home Wi-Fi</strong>:<br/>
                    • Push this folder to GitHub and deploy with <code>render.yaml</code>, <code>fly.toml</code> (<code>fly launch</code>), or <code>docker compose up -d</code>.<br/>
                    • Every device then signs into your single HTTPS URL with your encrypted username &amp; password!
                  </div>
                </div>`;
            }

            return `
              <div class="chip-row" style="margin-bottom:12px">
                ${tabs
                  .map(
                    (t) => `
                  <button type="button" class="filter-chip ${activeTab === t.id ? "active" : ""}" data-platform-tab="${t.id}">
                    ${esc(t.label)}
                  </button>`
                  )
                  .join("")}
              </div>
              <div class="setting-row" style="margin:0;display:block">
                ${panel}
              </div>
            `;
          })()}
        </article>
      </div>
    </div>
  `;
}
