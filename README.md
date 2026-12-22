# LifeOS — Personal Admin & Wealth Dashboard

![Zero Dependencies](https://img.shields.io/badge/Frontend-Zero%20Deps%20ES%20Modules-f2c94c?style=flat-square&labelColor=1c1917)
![Python + SQLite](https://img.shields.io/badge/Backend-Python%203%20%2B%20SQLite%20WAL-6fcf97?style=flat-square&labelColor=1c1917)
![Security](https://img.shields.io/badge/Auth-PBKDF2--HMAC--SHA256%20%2B%20HttpOnly-67c4f5?style=flat-square&labelColor=1c1917)
![License: MIT](https://img.shields.io/badge/License-MIT-eceae0?style=flat-square&labelColor=1c1917)

A private, local-first **Personal Admin, Cashflow, Study & Wealth Dashboard** built with a **zero-dependency ES Modules glassmorphism frontend**, spring motion choreography, a **Python 3 + SQLite WAL full-stack server**, **salted PBKDF2-HMAC-SHA256 authentication**, and native wrappers across **5 platforms (macOS, Windows, Linux, iOS, and Android)**.

> **Local-First Privacy & Starter Demo Data**
> All personal sales, daily spending, routines, study logs, calendar events, and portfolio holdings are stored locally on your machine in `data/lifeos.db` (excluded from version control). The default `admin` account ships with realistic starter demo data so you can explore every chart immediately — or create a clean, private blank account from the login screen in one click.

---

## Visual Showcase

### 1. Personal Dashboard Overview
Sunlit glassmorphism command deck featuring live 30-day Sales, Net Profit, and Saved & Invested hero KPIs, 4 interactive progress pills, Sales & Profit category bars, 7-day Sales in the Week stem chart, live **Study Focus Dial**, 3-layer **Daily Life Pulse & Routine Tasks** card, collapsible spending & rules panels, weekly **Work & School** calendar, and **Personal Wealth & Cashflow Intelligence** (6-month Profit vs. Daily Spending bars + interactive Spending Breakdown donut).

![LifeOS Personal Dashboard Overview](screenshots/dashboard-overview.png)

### 2. Investment Strategy & Compound Simulator
Model long-term net worth with the live **Compound Growth What-If Simulator** (interactive starting balance, monthly DCA, expected return, and time-horizon sliders with animated growth curve), inspect **Portfolio Mix** and **Conservative / Balanced / Growth** asset allocation guides, track holdings (`VOO`, `SGOV`, `VT`, `QQQM`, `BTC`), and follow the **5-Step Personal Wealth Ladder**.

![LifeOS Investment Strategy & Compound Simulator](screenshots/how-to-invest.png)

### 3. Smart Saving Blueprint & 50/30/20 Allocator
Automatically computes your **50% Essential Needs / 30% Wants / 20% Save & Invest** targets directly from live 30-day net profit and actual monthly spending, tracks **Emergency Runway** in months, offers toggleable money-saving rules with annualized impact totals, and manages **Savings Goals** with instant `+$50` / `+$100` / `+$250` deposit buttons.

![LifeOS Smart Saving Blueprint](screenshots/how-to-save.png)

### 4. School Events, Exams & Study Tracker
Keep academic courses, exams, and deep-work sprints on schedule with per-course **Study Hours** progress bars, a **3-column Kanban board** (`Upcoming` / `Studying` / `Completed`), and one-click integration with the live **Pomodoro Focus Dial**.

![LifeOS School & Study Tracker](screenshots/school-and-study.png)

### 5. Private Authentication Gateway
Protected by salted **PBKDF2-HMAC-SHA256** password hashing and **HttpOnly** session cookies (plus Bearer tokens for native mobile apps). Includes one-click starter demo auto-fill, private blank account registration, and LAN / mobile server pairing right from the login card.

![LifeOS Private Login Gateway](screenshots/login-gateway.png)

---

## Modules & Keyboard Shortcuts

| Key | Module | Highlights |
| --- | --- | --- |
| `1` | **Dashboard** | Hero KPIs, Sales & Profit bars, 7-day Weekly Sales stems, Study Focus Dial, Daily Life Pulse & Routine Tasks, Work & School calendar, and Cashflow Intelligence. |
| `2` | **Sales & Profit** | Product revenue, unit cost (COGS), net profit, margin %, weekly velocity chart, category breakdown, and full editable sales ledger. |
| `3` | **Daily Spend** | Everyday expense logging, daily spending cap guardrail bar, essential vs. want split, and interactive category attribution. |
| `4` | **Routines** | Morning / Work / Study / Evening blocks with animated completion toggles and 7-day habit streaks. |
| `5` | **School & Study** | Per-course study-hour progress bars, 3-column Kanban (`Upcoming` / `Studying` / `Completed`), and live focus timer launch. |
| `6` | **Work & Cal** | Full 7-day weekly calendar with live red `now-line`, Work shifts/deadlines, School exams/classes, and agenda inspector. |
| `7` | **How to Save** | Live 50/30/20 allocator wired to actual profit & spend, Emergency Runway meter, Savings Goals with instant deposits, and toggleable money-saving rules. |
| `8` | **How to Invest** | Interactive Compound Growth What-If Simulator, Risk Profile allocation guide, Portfolio Holdings tracker, and 5-Step Personal Wealth Ladder. |
| — | **Setting** | 6 Liquid Accent themes (View Transitions circular spill), Viewport Zoom (`76%–100%`), Sunlit Gold Aura vs. Crystal Frost, Phone Sync QR, Account Security, and JSON Export / Demo Reset. |
| `⌘K` / `/` | **Command Palette** | Instant fuzzy search to jump to any view, log entries, or inspect records. |
| `N` | **Quick Entry** | Opens the Quick Personal Entry modal to log a sale, expense, routine, study item, or event from anywhere. |
| `Esc` | **Dismiss** | Closes any open side sheet, modal, command palette, or popover. |

---

## Quick Start

No Node.js, npm, or external Python packages required for the local server — only standard Python 3:

```bash
# Run locally on http://127.0.0.1:8787
python3 server.py

# Or start on your home Wi-Fi LAN for instant phone & tablet sync
./start-lan.sh

# Or deploy anywhere with Docker Compose
docker compose up -d
```

Then open **http://127.0.0.1:8787** in your browser.

- **Default Starter Login:** username `admin` / password `lifeos2026` (or click **Auto-fill** on the login card).
- **Private Account:** Switch to the **Create Account** tab for a fresh blank workspace, or update credentials anytime under **Setting → Login Account & Security**.
- **Native Desktop & Mobile Builds:** See [PLATFORMS.md](PLATFORMS.md) for macOS (`.app`), Windows (`.vbs` / `.exe`), Linux (`.desktop` / `.AppImage`), Android (PWA & Capacitor `.apk`), and iOS (Home Screen PWA & Xcode).

---

## Project Structure

```text
personal-lifeos-dashboard/
├── server.py                      # Full-stack Python 3 HTTP server, REST API & static asset router
├── db.py                          # SQLite WAL schema, bootstrap payload builder & demo seed data
├── auth.py                        # Salted PBKDF2-HMAC-SHA256 password hashing & HttpOnly session cookies
├── start.sh                       # Local launch script (127.0.0.1:8787)
├── start-lan.sh                   # Wi-Fi LAN launch script (0.0.0.0:8787) for mobile pairing
├── public/
│   ├── index.html                 # SPA shell, glassmorphism backdrop & PWA metadata
│   ├── manifest.json              # Installable Web App / PWA manifest
│   ├── sw.js                      # Service worker for offline shell caching
│   ├── assets/                    # Sunlit architectural backdrop photography
│   ├── icons/                     # App icons (180px, 192px, 512px, 1024px)
│   ├── css/
│   │   ├── tokens.css             # Design tokens, sunlit gold & 6 Liquid Accent themes
│   │   ├── styles.css             # Glassmorphism layout, cards, tables, modals & responsive breakpoints
│   │   └── animations.css         # Spring choreography, count-ups & View Transitions reveals
│   └── js/
│       ├── app.js                 # Central state store, router, keyboard shortcuts & focus timer
│       ├── api.js                 # Typed Fetch wrapper with cookie & mobile Bearer token auth
│       ├── utils.js               # Currency, date, percentage & DOM sanitization helpers
│       ├── icons.js               # Inline Lucide-style SVG icon registry
│       ├── qr.js                  # Zero-dependency QR code generator for LAN phone pairing
│       └── components/
│           ├── topbar.js          # Floating glass topbar with sliding pill indicator & popovers
│           ├── login.js           # Private authentication gateway & mobile server setup
│           ├── charts.js          # Custom SVG/HTML bar, stem, donut & compound curve charts
│           ├── dialer.js          # Live Pomodoro Study Focus Dial & floating session dock
│           ├── modals.js          # Quick Entry modal & ⌘K Command Palette
│           ├── sheet.js           # Slide-over edit & detail inspector drawer
│           └── views/             # Modular views (dashboard, sales, spending, routines, school, calendar, savings, invest, settings)
├── desktop/
│   ├── macos/                     # Native Swift WKWebView macOS app & .icns icon builder
│   ├── windows/                   # Silent VBS/BAT launchers & PowerShell shortcut installers
│   ├── linux/                     # Desktop launcher & GNOME/KDE menu installer
│   └── electron/                  # Cross-platform Electron packager (DMG, EXE, AppImage)
├── mobile/                        # Capacitor config & web sync script for Android APK & iOS Xcode
├── screenshots/                   # Showcase screenshots for documentation
├── Dockerfile                     # Production container image
├── docker-compose.yml             # One-command self-hosted deployment with persistent SQLite volume
├── fly.toml / render.yaml         # Cloud deployment manifests (Fly.io & Render)
├── PLATFORMS.md                   # Complete 5-platform install & build guide
├── LICENSE                        # MIT License
└── README.md
```

---

## License

Released under the [MIT License](LICENSE).
