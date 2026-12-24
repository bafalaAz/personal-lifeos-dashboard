/** Sunlit Glassmorphism Login & Sign-Up Screen */

import { api, getServerUrl, isLocalBrowserMode, setServerUrl } from "../api.js";
import { icon } from "../icons.js";
import { esc, showToast } from "../utils.js";

export function renderLoginScreen(container, onSuccess) {
  let mode = "login"; // 'login' | 'register'
  let showPw = false;
  let showServerBox = Boolean(getServerUrl());
  let errorMsg = "";
  let loading = false;
  let firstPaint = true;

  function draw() {
    const enterCls = firstPaint ? "enter" : "";
    firstPaint = false;
    container.innerHTML = `
      <main class="login-stage">
        <section class="login-shell ${enterCls}" id="login-card">
          <div class="login-brand-row">
            <div class="login-pill-badge">
              <span class="dot"></span>
              <span>LifeOS Personal</span>
            </div>
            <div class="login-mode-tabs" role="tablist">
              <button type="button" data-mode="login" class="${mode === "login" ? "active" : ""}">Sign In</button>
              <button type="button" data-mode="register" class="${mode === "register" ? "active" : ""}">Create Account</button>
            </div>
          </div>

          <h1 class="login-title">${mode === "login" ? "Welcome back." : "Create your space."}</h1>
          <p class="login-subtitle">
            ${
              mode === "login"
                ? "Sign in with your username and password to access your private sales, spending, study, work & wealth dashboard."
                : "Set up your own private username & password stored locally with PBKDF2 encryption."
            }
          </p>

          ${errorMsg ? `<div class="login-error">${esc(errorMsg)}</div>` : ""}

          <form id="auth-form" autocomplete="on">
            ${
              mode === "register"
                ? `
              <div class="form-grid-2">
                <div class="field-group">
                  <label class="field-label" for="auth-display">Your Name</label>
                  <input class="glass-input" id="auth-display" name="display_name" placeholder="e.g. Alex" required />
                </div>
                <div class="field-group">
                  <label class="field-label" for="auth-brand">Brand Pill</label>
                  <input class="glass-input" id="auth-brand" name="brand_name" placeholder="LifeOS" value="LifeOS" />
                </div>
              </div>`
                : ""
            }

            <div class="field-group">
              <label class="field-label" for="auth-user">Username</label>
              <input
                class="glass-input"
                id="auth-user"
                name="username"
                placeholder="Enter your username"
                autocomplete="username"
                required
              />
            </div>

            <div class="field-group">
              <label class="field-label" for="auth-pass">Password</label>
              <div class="glass-input-wrap">
                <input
                  class="glass-input"
                  id="auth-pass"
                  name="password"
                  type="${showPw ? "text" : "password"}"
                  placeholder="${mode === "login" ? "Enter your password" : "At least 6 characters"}"
                  autocomplete="${mode === "login" ? "current-password" : "new-password"}"
                  style="padding-right: 44px"
                  required
                />
                <button type="button" class="input-eye-btn" id="toggle-pw" aria-label="Toggle password visibility">
                  ${icon(showPw ? "eyeOff" : "eye", 16)}
                </button>
              </div>
            </div>

            <button type="submit" class="login-submit-btn" ${loading ? "disabled" : ""}>
              <span class="badge-circle">${icon("lock", 13)}</span>
              <span>${loading ? "Unlocking workspace..." : mode === "login" ? "Unlock Personal Dashboard" : "Create & Enter Dashboard"}</span>
            </button>
          </form>

          ${
            mode === "login"
              ? `
            <div class="login-hint-box">
              <div>
                Starter demo: <code>admin</code> / <code>lifeos2026</code><br/>
                <span style="font-size:11px;opacity:0.8">${
                  isLocalBrowserMode()
                    ? "Saved privately in this browser — or create your own blank account above."
                    : "Or create your own private blank account above."
                }</span>
              </div>
              <button type="button" class="fill-demo-btn" id="fill-demo">Auto-fill</button>
            </div>`
              : ""
          }

          <div style="margin-top:14px;text-align:center">
            <button type="button" class="pop-link" id="toggle-server-box" style="font-size:11.5px">
              ${showServerBox ? "Hide server connection" : "Connecting from mobile app / another device?"}
            </button>
            ${
              showServerBox
                ? `
              <div style="margin-top:8px;text-align:left;padding:12px;border-radius:16px;background:rgba(255,255,255,0.52);border:1px solid var(--edge-soft)">
                <label class="field-label" for="auth-server-url">LifeOS Server URL (leave blank for this host)</label>
                <div style="display:flex;gap:6px;margin-top:5px">
                  <input class="glass-input" id="auth-server-url" placeholder="https://lifeos.yourdomain.com or http://192.168.1.5:8787" value="${esc(getServerUrl())}" style="padding:8px 12px;font-size:12.5px"/>
                  <button type="button" class="btn-soft" id="save-server-url" style="padding:8px 12px">Save</button>
                </div>
              </div>`
                : ""
            }
          </div>
        </section>
      </main>
    `;

    container.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mode = btn.dataset.mode;
        errorMsg = "";
        draw();
      });
    });

    const togglePwBtn = container.querySelector("#toggle-pw");
    if (togglePwBtn) {
      togglePwBtn.addEventListener("click", () => {
        const uVal = container.querySelector("#auth-user")?.value || "";
        const pVal = container.querySelector("#auth-pass")?.value || "";
        showPw = !showPw;
        draw();
        if (container.querySelector("#auth-user")) container.querySelector("#auth-user").value = uVal;
        if (container.querySelector("#auth-pass")) container.querySelector("#auth-pass").value = pVal;
      });
    }

    const fillBtn = container.querySelector("#fill-demo");
    if (fillBtn) {
      fillBtn.addEventListener("click", () => {
        container.querySelector("#auth-user").value = "admin";
        container.querySelector("#auth-pass").value = "lifeos2026";
        container.querySelector("#auth-pass").focus();
      });
    }

    container.querySelector("#toggle-server-box")?.addEventListener("click", () => {
      showServerBox = !showServerBox;
      draw();
    });

    container.querySelector("#save-server-url")?.addEventListener("click", () => {
      const val = container.querySelector("#auth-server-url")?.value || "";
      setServerUrl(val);
      showToast(
        val.trim()
          ? `Server set to ${val.trim()}`
          : isLocalBrowserMode()
            ? "Using browser-local mode"
            : "Using local server",
        "success"
      );
    });

    const form = container.querySelector("#auth-form");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (loading) return;
      const username = container.querySelector("#auth-user").value.trim();
      const password = container.querySelector("#auth-pass").value;
      const display_name = container.querySelector("#auth-display")?.value.trim() || "";
      const brand_name = container.querySelector("#auth-brand")?.value.trim() || "LifeOS";

      loading = true;
      errorMsg = "";
      draw();
      // Preserve typed values during submit
      if (container.querySelector("#auth-user")) container.querySelector("#auth-user").value = username;
      if (container.querySelector("#auth-pass")) container.querySelector("#auth-pass").value = password;

      try {
        if (mode === "login") {
          await api.login(username, password);
        } else {
          await api.register(username, password, display_name, brand_name);
        }
        showToast("Workspace unlocked", "success");
        await onSuccess();
      } catch (err) {
        loading = false;
        errorMsg = err.message || "Authentication failed";
        draw();
        if (container.querySelector("#auth-user")) container.querySelector("#auth-user").value = username;
        const card = container.querySelector("#login-card");
        if (card) {
          card.classList.remove("shake");
          void card.offsetWidth;
          card.classList.add("shake");
        }
      }
    });
  }

  draw();
}
