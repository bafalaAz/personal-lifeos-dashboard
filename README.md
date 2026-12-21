# LifeOS — Personal Admin & Wealth Dashboard

A private, full-stack personal dashboard inspired by the sunlit glassmorphism design and spring motion choreography of `glassy-dashboard-v58`.

## Quick Start

```bash
cd /Users/imacpro/.gemini/antigravity/scratch/personal-lifeos-dashboard
python3 server.py
```

Then open **http://127.0.0.1:8787** in your browser.

- **Default Login**: username `admin` / password `lifeos2026`
- You can create your own account on the **Create Account** tab or change your display name, brand title, username, and password anytime in **Setting → Login Account & Security**.
- All data is stored locally in `data/lifeos.db` (SQLite) with salted PBKDF2-HMAC-SHA256 password hashing and HTTP-only session cookies.

## Modules Included

- **Dashboard**: Hero KPIs, 4 clickable split progress pills, Sales & Profit category capsules, 7-day Weekly Sales stems, Live Study Focus Dial + floating session dock, 3-layer stacked dark Routine Tasks card, Accordion quick inspector, Weekly Work & School schedule, and Lower Cashflow Intelligence (2×2 stats, 6-month Profit vs Spending bars, Spending Attribution donut).
- **Sales & Profit**: Product revenue, unit cost, net profit, margin %, weekly velocity, and full editable ledger.
- **Daily Spend**: Everyday expense logging, daily spending cap progress bar, essential vs want split, and category attribution.
- **Routines**: Morning / Work / Study / Evening blocks with animated completion toggles and interactive 7-day habit streaks.
- **School & Study**: Course study-hour trackers, 3-column Kanban (`Upcoming` / `Studying` / `Completed`), and live focus timer integration.
- **Work & Cal**: Full 7-day weekly calendar with live red `now-line`, Work Important shifts/deadlines, School exams/classes, and agenda sidebar.
- **How to Save**: Live 50/30/20 allocator wired to your actual income & spending, Savings Goals with instant deposits, and toggleable money-saving rules.
- **How to Invest**: Interactive Compound Growth & What-If Simulator (sliders + live curve), Risk Profile asset allocation guide, Portfolio Holdings tracker, and 5-Step Personal Wealth Ladder.
- **Setting**: 6 Liquid Accent themes (View Transitions circular spill), Viewport Zoom (`76%–100%`), Sunlit Gold Aura vs Crystal Frost mode, Reduced Motion, Replay Entrance, Finance Rules, Account Security, and JSON Export / Demo Reset.

## Keyboard Shortcuts

- `⌘K` or `/` — Open Command Palette search
- `N` — Quick Personal Entry modal
- `1`–`8` — Switch top navigation views
- `Esc` — Close any sheet, modal, or popover
