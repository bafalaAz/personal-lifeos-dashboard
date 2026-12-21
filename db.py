"""SQLite database initialization, schema, and personal demo seed data."""

import json
import os
import sqlite3
from datetime import date, datetime, timedelta, timezone

from auth import hash_password

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.environ.get("LIFEOS_DATA_DIR") or os.path.join(BASE_DIR, "data")
DB_PATH = os.path.join(DATA_DIR, "lifeos.db")


def get_conn() -> sqlite3.Connection:
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL DEFAULT 'Alex',
    brand_name TEXT NOT NULL DEFAULT 'LifeOS',
    role_title TEXT NOT NULL DEFAULT 'Founder · Student · Builder',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_settings (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    accent TEXT NOT NULL DEFAULT 'gold',
    glass_mode TEXT NOT NULL DEFAULT 'aura',
    zoom REAL NOT NULL DEFAULT 0.84,
    reduced_motion INTEGER NOT NULL DEFAULT 0,
    daily_spend_limit REAL NOT NULL DEFAULT 55.0,
    monthly_sales_goal REAL NOT NULL DEFAULT 5500.0,
    weekly_sales_goal REAL NOT NULL DEFAULT 1400.0,
    needs_pct INTEGER NOT NULL DEFAULT 50,
    wants_pct INTEGER NOT NULL DEFAULT 30,
    save_pct INTEGER NOT NULL DEFAULT 20,
    auto_save_profit_pct INTEGER NOT NULL DEFAULT 20,
    risk_profile TEXT NOT NULL DEFAULT 'balanced',
    currency TEXT NOT NULL DEFAULT 'USD'
);

CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Tech',
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_cost REAL NOT NULL DEFAULT 0,
    sale_price REAL NOT NULL DEFAULT 0,
    revenue REAL NOT NULL DEFAULT 0,
    profit REAL NOT NULL DEFAULT 0,
    channel TEXT NOT NULL DEFAULT 'Online Store',
    status TEXT NOT NULL DEFAULT 'Completed',
    sale_date TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Food & Dining',
    amount REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'Debit Card',
    expense_date TEXT NOT NULL,
    is_essential INTEGER NOT NULL DEFAULT 1,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS routines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    block TEXT NOT NULL DEFAULT 'Morning',
    time_label TEXT NOT NULL DEFAULT '08:00 AM',
    priority TEXT NOT NULL DEFAULT 'Normal',
    is_habit INTEGER NOT NULL DEFAULT 1,
    streak INTEGER NOT NULL DEFAULT 1,
    completed_today INTEGER NOT NULL DEFAULT 0,
    week_history TEXT NOT NULL DEFAULT '[true,true,true,true,false,true,false]',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS study_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course TEXT NOT NULL,
    title TEXT NOT NULL,
    item_type TEXT NOT NULL DEFAULT 'Study Session',
    due_date TEXT NOT NULL,
    due_time TEXT NOT NULL DEFAULT '18:00',
    status TEXT NOT NULL DEFAULT 'Upcoming',
    target_minutes INTEGER NOT NULL DEFAULT 60,
    logged_minutes INTEGER NOT NULL DEFAULT 0,
    grade_weight TEXT NOT NULL DEFAULT '15%',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS calendar_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Work Shift',
    event_date TEXT NOT NULL,
    start_time TEXT NOT NULL DEFAULT '09:00',
    end_time TEXT NOT NULL DEFAULT '11:00',
    location TEXT NOT NULL DEFAULT '',
    is_important INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS savings_goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Emergency',
    target_amount REAL NOT NULL DEFAULT 1000,
    current_amount REAL NOT NULL DEFAULT 0,
    monthly_contribution REAL NOT NULL DEFAULT 200,
    target_date TEXT NOT NULL,
    auto_rule TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS saving_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    rule_type TEXT NOT NULL DEFAULT 'habit',
    estimated_monthly_save REAL NOT NULL DEFAULT 50,
    enabled INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS investments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    asset_name TEXT NOT NULL,
    ticker TEXT NOT NULL DEFAULT '',
    asset_class TEXT NOT NULL DEFAULT 'Index ETFs',
    invested_amount REAL NOT NULL DEFAULT 0,
    current_value REAL NOT NULL DEFAULT 0,
    monthly_dca REAL NOT NULL DEFAULT 100,
    expected_return_pct REAL NOT NULL DEFAULT 9.0,
    risk_level TEXT NOT NULL DEFAULT 'Medium',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'system',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);
"""


def _iso_day(offset_days: int = 0) -> str:
    return (date.today() + timedelta(days=offset_days)).isoformat()


def _month_day(months_ago: int, day_of_month: int = 12) -> str:
    today = date.today()
    y = today.year
    m = today.month - months_ago
    while m <= 0:
        m += 12
        y -= 1
    d = min(day_of_month, 28)
    return date(y, m, d).isoformat()


def seed_user_data(conn: sqlite3.Connection, user_id: int) -> None:
    """Populate realistic personal life, sales, spending, study, work, savings & investing data."""
    now = datetime.now(timezone.utc).isoformat()

    conn.execute(
        """
        INSERT OR REPLACE INTO user_settings (
            user_id, accent, glass_mode, zoom, reduced_motion,
            daily_spend_limit, monthly_sales_goal, weekly_sales_goal,
            needs_pct, wants_pct, save_pct, auto_save_profit_pct,
            risk_profile, currency
        ) VALUES (?, 'gold', 'aura', 0.84, 0, 55.0, 5500.0, 1450.0, 50, 30, 20, 20, 'balanced', 'USD')
        """,
        (user_id,),
    )

    # Clear existing domain tables for clean reset
    for table in [
        "sales",
        "expenses",
        "routines",
        "study_items",
        "calendar_events",
        "savings_goals",
        "saving_rules",
        "investments",
        "notifications",
    ]:
        conn.execute(f"DELETE FROM {table} WHERE user_id = ?", (user_id,))

    # 1. SALES (This week + this month + past 5 months for 6-month trend chart)
    sales_rows = [
        # This week (recent 7 days)
        ("Wireless Earbuds Pro", "Tech", 4, 34.0, 79.0, "Online Store", "Completed", _iso_day(0), "Express bundle order — high margin."),
        ("Minimalist Leather Tote", "Apparel", 2, 28.0, 74.0, "Instagram", "Completed", _iso_day(0), "DM repeat buyer."),
        ("Smart Desk Lamp LED", "Home", 3, 22.0, 58.0, "Online Store", "Shipped", _iso_day(-1), "Peak Monday afternoon flash promo."),
        ("MagSafe Power Bank 10K", "Tech", 5, 19.0, 49.0, "Marketplace", "Completed", _iso_day(-1), "Best-seller restock batch."),
        ("Hydra Glow Serum Set", "Beauty", 4, 14.0, 42.0, "Instagram", "Completed", _iso_day(-2), "Creator story mention."),
        ("Notion Study & Finance Kit", "Digital", 6, 0.0, 24.0, "Online Store", "Completed", _iso_day(-2), "100% net profit digital download."),
        ("Oversized Heavy Hoodie", "Apparel", 3, 21.0, 62.0, "Local / Direct", "Completed", _iso_day(-3), "Campus pop-up preorders."),
        ("Mechanical Keycap Set", "Tech", 2, 18.0, 52.0, "Online Store", "Completed", _iso_day(-4), "Custom tactile kit."),
        ("Ceramic Pour-Over Dripper", "Home", 3, 15.0, 44.0, "Marketplace", "Completed", _iso_day(-5), "Weekend coffee lovers drop."),
        ("Blue-Light Studio Glasses", "Accessories", 4, 9.0, 32.0, "Instagram", "Completed", _iso_day(-6), "Student exam week promo."),
        # Earlier this month (days -8 to -14)
        ("Portable SSD Enclosure", "Tech", 4, 20.0, 54.0, "Online Store", "Completed", _iso_day(-8), "Creator desk setup bundle."),
        ("Linen Lounge Set", "Apparel", 3, 26.0, 68.0, "Instagram", "Completed", _iso_day(-10), "Warm beige edition."),
        ("Digital Budget Spreadsheet", "Digital", 8, 0.0, 19.0, "Online Store", "Completed", _iso_day(-11), "Zero COGS passive sale."),
        ("Matcha Whisk Starter Kit", "Home", 5, 12.0, 36.0, "Marketplace", "Pending", _iso_day(-12), "Awaiting carrier scan."),
        ("Aroma Diffuser Stone", "Home", 3, 16.0, 48.0, "Local / Direct", "Completed", _iso_day(-13), "Direct studio pickup."),
        # Past 5 months history (for 6-month Sales vs Expenses bar chart)
        ("Tech & Desk Batch (M-1)", "Tech", 26, 22.0, 64.0, "Online Store", "Completed", _month_day(1, 14), "Strong November BFCM push."),
        ("Apparel Winter Drop (M-1)", "Apparel", 22, 24.0, 66.0, "Instagram", "Completed", _month_day(1, 20), "Sold out in 48h."),
        ("Digital Templates Pack (M-1)", "Digital", 32, 0.0, 22.0, "Online Store", "Completed", _month_day(1, 24), "High-margin recurring sales."),
        ("Autumn Tech Bundle (M-2)", "Tech", 24, 23.0, 62.0, "Online Store", "Completed", _month_day(2, 10), "Back-to-school desk setups."),
        ("Beauty & Wellness Trio (M-2)", "Beauty", 28, 13.0, 39.0, "Instagram", "Completed", _month_day(2, 18), "Influencer collab."),
        ("Home Minimalist Drop (M-2)", "Home", 18, 17.0, 49.0, "Marketplace", "Completed", _month_day(2, 25), "Steady organic traffic."),
        ("Campus Essentials Drop (M-3)", "Apparel", 25, 20.0, 56.0, "Local / Direct", "Completed", _month_day(3, 12), "Semester kickoff sales."),
        ("Tech Accessories Pack (M-3)", "Tech", 21, 18.0, 51.0, "Online Store", "Completed", _month_day(3, 21), "Consistent daily orders."),
        ("Summer Clearance & Tech (M-4)", "Tech", 20, 21.0, 59.0, "Online Store", "Completed", _month_day(4, 15), "Good August momentum."),
        ("Digital & Accessories (M-4)", "Accessories", 34, 9.0, 34.0, "Instagram", "Completed", _month_day(4, 22), "High conversion reels."),
        ("Mid-Year Store Launch (M-5)", "Home", 24, 18.0, 52.0, "Online Store", "Completed", _month_day(5, 11), "First major restock."),
        ("Starter Merch Batch (M-5)", "Apparel", 18, 22.0, 58.0, "Local / Direct", "Completed", _month_day(5, 19), "Community launch."),
    ]
    for prod, cat, qty, cost, price, chan, status, sdate, notes in sales_rows:
        rev = round(qty * price, 2)
        prof = round((price - cost) * qty, 2)
        conn.execute(
            """
            INSERT INTO sales (
                user_id, product_name, category, quantity, unit_cost, sale_price,
                revenue, profit, channel, status, sale_date, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (user_id, prod, cat, qty, cost, price, rev, prof, chan, status, sdate, notes, now),
        )

    # 2. DAILY SPENDING / EXPENSES (Today + this week + this month + past 5 months)
    expense_rows = [
        # Today
        ("Iced Oat Latte & Croissant", "Food & Dining", 9.50, "Debit Card", _iso_day(0), 0, "Morning study fuel before lecture."),
        ("Campus Grocery & Fresh Fruit", "Food & Dining", 24.80, "Debit Card", _iso_day(0), 1, "Meal prep for 3 days."),
        ("Metro & Transit Reload", "Transport & Gas", 12.00, "Debit Card", _iso_day(0), 1, "Weekly commute pass."),
        # Yesterday & this week
        ("Chicken Bowl Lunch", "Food & Dining", 14.75, "Debit Card", _iso_day(-1), 0, "Between work shift and class."),
        ("Gas Station Refill", "Transport & Gas", 38.00, "Credit Card", _iso_day(-1), 1, "Full tank for the week."),
        ("Statistics Textbook & Notes", "School & Books", 42.00, "Credit Card", _iso_day(-2), 1, "Required midterm problem workbook."),
        ("Gym & Recovery Smoothie", "Health & Gym", 8.50, "Debit Card", _iso_day(-2), 0, "Post-workout snack."),
        ("Phone & Fiber Internet Split", "Bills & Rent", 68.00, "Debit Card", _iso_day(-3), 1, "Monthly essential utility."),
        ("Shipping Poly Mailers & Tape", "Shopping & Fun", 21.40, "Debit Card", _iso_day(-3), 1, "Packaging supplies for orders."),
        ("Dinner with Study Group", "Food & Dining", 29.00, "Credit Card", _iso_day(-4), 0, "Friday celebration dinner."),
        ("Movie Tickets & Snacks", "Shopping & Fun", 26.50, "Credit Card", _iso_day(-5), 0, "Weekend break."),
        ("Monthly Rent Contribution", "Bills & Rent", 620.00, "Debit Card", _iso_day(-10), 1, "Fixed monthly housing budget."),
        ("Gym Membership", "Health & Gym", 35.00, "Debit Card", _iso_day(-11), 1, "Recurring health investment."),
        ("Cloud Storage & Study App", "School & Books", 14.99, "Credit Card", _iso_day(-12), 1, "Course notes + PDF sync."),
        ("Weekly Groceries Run", "Food & Dining", 84.20, "Debit Card", _iso_day(-8), 1, "Cooked at home 5 nights."),
        # Past 5 months summary expenses for 6-month trend
        ("Monthly Living & Bills (M-1)", "Bills & Rent", 760.0, "Debit Card", _month_day(1, 5), 1, "Rent + utilities."),
        ("Monthly Food & Dining (M-1)", "Food & Dining", 345.0, "Debit Card", _month_day(1, 15), 1, "Groceries + dining."),
        ("Transport & School (M-1)", "Transport & Gas", 215.0, "Credit Card", _month_day(1, 21), 1, "Fuel + books."),
        ("Lifestyle & Shopping (M-1)", "Shopping & Fun", 185.0, "Credit Card", _month_day(1, 26), 0, "Personal treats."),
        ("Monthly Living & Bills (M-2)", "Bills & Rent", 755.0, "Debit Card", _month_day(2, 5), 1, "Rent + utilities."),
        ("Monthly Food & Dining (M-2)", "Food & Dining", 390.0, "Debit Card", _month_day(2, 16), 1, "Groceries + coffee."),
        ("School & Supplies (M-2)", "School & Books", 260.0, "Credit Card", _month_day(2, 19), 1, "Midterm materials."),
        ("Lifestyle & Transit (M-2)", "Transport & Gas", 240.0, "Debit Card", _month_day(2, 24), 0, "Transit + outings."),
        ("Monthly Living & Bills (M-3)", "Bills & Rent", 750.0, "Debit Card", _month_day(3, 5), 1, "Rent + utilities."),
        ("Monthly Food & Dining (M-3)", "Food & Dining", 360.0, "Debit Card", _month_day(3, 14), 1, "Groceries + campus."),
        ("Semester Books & Tech (M-3)", "School & Books", 310.0, "Credit Card", _month_day(3, 18), 1, "Start of semester."),
        ("Monthly Living & Bills (M-4)", "Bills & Rent", 745.0, "Debit Card", _month_day(4, 5), 1, "Housing & bills."),
        ("Food, Fuel & Fun (M-4)", "Food & Dining", 495.0, "Debit Card", _month_day(4, 18), 0, "Summer social + food."),
        ("Monthly Living & Bills (M-5)", "Bills & Rent", 740.0, "Debit Card", _month_day(5, 5), 1, "Housing & bills."),
        ("Food & Transport (M-5)", "Food & Dining", 450.0, "Debit Card", _month_day(5, 19), 1, "Groceries & commute."),
    ]
    for title, cat, amt, method, edate, ess, notes in expense_rows:
        conn.execute(
            """
            INSERT INTO expenses (
                user_id, title, category, amount, payment_method, expense_date,
                is_essential, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (user_id, title, cat, amt, method, edate, ess, notes, now),
        )

    # 3. DAILY ROUTINES & TASKS (Morning, Work, Study, Evening)
    routine_rows = [
        ("Morning Hydration, Stretch & Plan Top 3", "Morning", "07:00 AM", "High", 1, 14, 1, "[true,true,true,true,true,true,true]", "Start the day calm before checking phone."),
        ("Check Store Orders & Ship Packages", "Work", "08:30 AM", "High", 1, 9, 1, "[true,true,true,false,true,true,true]", "Fulfill overnight sales and send tracking."),
        ("Deep Study Block — Calculus & Stats (90m)", "Study", "10:30 AM", "High", 1, 6, 0, "[true,true,false,true,true,true,false]", "Phone in another room, Pomodoro 25/5."),
        ("Log Every Dollar Spent Today", "Evening", "08:30 PM", "High", 1, 12, 0, "[true,true,true,true,true,false,false]", "Keep daily spending under $55 cap."),
        ("Prepare Work Shift Briefing & Checklist", "Work", "01:30 PM", "Normal", 0, 4, 0, "[true,false,true,true,true,false,false]", "Confirm supervisor priorities for afternoon shift."),
        ("Gym Strength Training (45 min)", "Evening", "06:00 PM", "Normal", 1, 5, 1, "[true,false,true,true,false,true,true]", "Upper body + 15 min incline walk."),
        ("Read 20 Pages — Personal Finance & Investing", "Evening", "09:45 PM", "Normal", 1, 8, 0, "[true,true,true,false,true,true,false]", "Currently reading The Simple Path to Wealth."),
        ("Review Weekly Profit Margin & Restock List", "Work", "05:00 PM", "Normal", 0, 3, 0, "[false,true,false,true,true,false,false]", "Verify supplier costs before next reorder."),
    ]
    for title, block, tlabel, prio, is_hab, streak, done, hist, notes in routine_rows:
        conn.execute(
            """
            INSERT INTO routines (
                user_id, title, block, time_label, priority, is_habit, streak,
                completed_today, week_history, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (user_id, title, block, tlabel, prio, is_hab, streak, done, hist, notes, now),
        )

    # 4. SCHOOL EVENTS & STUDY ITEMS
    study_rows = [
        ("Applied Calculus II", "Final Exam Practice Problems", "Exam", _iso_day(2), "09:30", "Studying", 120, 75, "30%", "Focus on integration by parts & series convergence."),
        ("Data Structures & Algos", "Graph Traversal Lab Submission", "Assignment", _iso_day(1), "23:59", "Studying", 90, 60, "15%", "BFS/DFS shortest path benchmarks + clean README."),
        ("Macroeconomics", "Monetary Policy & Inflation Quiz", "Exam", _iso_day(4), "13:00", "Upcoming", 60, 20, "10%", "Review central bank rate curves & CPI formulas."),
        ("Business Finance 201", "DCF Valuation Case Study Deck", "Project", _iso_day(6), "17:00", "Upcoming", 150, 45, "20%", "Build 5-year free cash flow table with team."),
        ("Applied Calculus II", "Lecture Notes Review & Flashcards", "Study Session", _iso_day(0), "19:00", "Completed", 45, 45, "5%", "Completed 35 Anki cards with 94% recall."),
        ("Data Structures & Algos", "Dynamic Programming Drill", "Study Session", _iso_day(3), "16:00", "Upcoming", 75, 25, "10%", "Practice knapsack, LIS, and memoization patterns."),
    ]
    for course, title, itype, ddate, dtime, status, tmin, lmin, weight, notes in study_rows:
        conn.execute(
            """
            INSERT INTO study_items (
                user_id, course, title, item_type, due_date, due_time, status,
                target_minutes, logged_minutes, grade_weight, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (user_id, course, title, itype, ddate, dtime, status, tmin, lmin, weight, notes, now),
        )

    # 5. WORK IMPORTANT DAYS/TIMES & SCHOOL CALENDAR EVENTS
    event_rows = [
        ("Important Work Shift · Inventory Audit", "Work Important", _iso_day(0), "14:00", "17:30", "Main Studio / Office", 1, "Manager review + quarterly stock reconciliation."),
        ("Applied Calculus II Lecture", "School Class", _iso_day(0), "10:00", "11:30", "Science Hall Rm 204", 0, "Final exam review Q&A with professor."),
        ("Data Structures Lab Deadline", "School Exam", _iso_day(1), "16:00", "17:30", "CS Lab B / Portal", 1, "Submit code + live demo checkoff."),
        ("Work Shift · Client Support & Dispatch", "Work Shift", _iso_day(1), "09:00", "13:00", "Downtown Office", 0, "Peak morning dispatch window."),
        ("Calculus II Final Exam", "School Exam", _iso_day(2), "09:30", "11:30", "Exam Auditorium A", 1, "Bring scientific calculator & student ID!"),
        ("Work Payday & Bonus Review", "Work Important", _iso_day(3), "15:00", "16:00", "HR / Manager Sync", 1, "Quarterly performance check-in + schedule next month."),
        ("Macroeconomics Quiz", "School Exam", _iso_day(4), "13:00", "14:00", "Business Bldg 110", 1, "Chapters 8–11 closed book."),
        ("Work Shift · Weekend Operations", "Work Shift", _iso_day(4), "15:00", "19:00", "Main Studio", 0, "Prepare weekend online promotions."),
        ("Sunday Money Reset & Investing Check", "Personal", _iso_day(5), "11:00", "12:00", "Home Study Desk", 1, "Transfer 20% weekly profit to HYSA & S&P 500 ETF."),
        ("Supplier Restock Call", "Work Important", _iso_day(-1), "11:00", "12:00", "Zoom / Phone", 1, "Negotiated 8% lower unit cost on earbuds."),
    ]
    for title, cat, edate, stime, etime, loc, imp, notes in event_rows:
        conn.execute(
            """
            INSERT INTO calendar_events (
                user_id, title, category, event_date, start_time, end_time,
                location, is_important, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (user_id, title, cat, edate, stime, etime, loc, imp, notes, now),
        )

    # 6. SAVINGS GOALS ("How to Save Money")
    goal_rows = [
        ("6-Month Emergency Fund (HYSA)", "Emergency", 6000.0, 3450.0, 400.0, _iso_day(180), "Auto-transfer 15% of net profit every Sunday", "Held at 4.5% APY high-yield savings — untouchable safety net."),
        ("Business Inventory Scaling Reserve", "Business", 2500.0, 1620.0, 250.0, _iso_day(90), "Reinvest 20% of top-seller profits", "Bulk order discount unlocks +11% margin."),
        ("Next Semester Tuition & Books", "School", 3200.0, 1980.0, 300.0, _iso_day(120), "Set aside $75 every Friday from work shift", "Stay debt-free through graduation."),
        ("Mac Studio & Creator Desk Upgrade", "Lifestyle", 1800.0, 740.0, 150.0, _iso_day(210), "Round-up daily spare change + unused dining budget", "Only buy once 100% funded in cash."),
    ]
    for title, cat, target, curr, monthly, tdate, rule, notes in goal_rows:
        conn.execute(
            """
            INSERT INTO savings_goals (
                user_id, title, category, target_amount, current_amount,
                monthly_contribution, target_date, auto_rule, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (user_id, title, cat, target, curr, monthly, tdate, rule, notes, now),
        )

    # 7. ACTIONABLE MONEY-SAVING RULES
    rule_rows = [
        ("Pay Yourself First (20% Profit Split)", "Automatically sweep 20% of every weekly sales profit into your Emergency HYSA before spending a dime.", "automation", 380.0, 1),
        ("Daily Spending Guardrail ($55 Cap)", "Keep everyday discretionary spending under $55/day; move any unspent daily remainder to savings on Sunday.", "guardrail", 195.0, 1),
        ("24-Hour Impulse Purchase Freeze", "Wait 24 full hours before buying any non-essential item over $35 — cuts impulse buys by ~60%.", "habit", 140.0, 1),
        ("Meal Prep 4 Days / Week", "Prep lunches Sunday & Wednesday instead of $15 takeout — saves ~$160/mo while eating healthier.", "habit", 160.0, 1),
        ("Subscription Audit Every 1st of Month", "Cancel unused streaming, SaaS, or gym add-ons; keep recurring wants under 5% of monthly income.", "audit", 55.0, 0),
    ]
    for title, desc, rtype, est, en in rule_rows:
        conn.execute(
            """
            INSERT INTO saving_rules (
                user_id, title, description, rule_type, estimated_monthly_save, enabled
            ) VALUES (?, ?, ?, ?, ?, ?)
            """,
            (user_id, title, desc, rtype, est, en),
        )

    # 8. INVESTMENTS & PORTFOLIO ("How to Invest")
    inv_rows = [
        ("Vanguard S&P 500 ETF", "VOO", "Index ETFs", 2200.0, 2640.0, 250.0, 9.5, "Medium", "Core long-term wealth engine via weekly dollar-cost averaging."),
        ("Total World Stock ETF", "VT", "Index ETFs", 950.0, 1085.0, 100.0, 8.2, "Medium", "Global diversification across 9,000+ companies."),
        ("High-Yield Treasury / HYSA", "SGOV", "High-Yield Cash", 1500.0, 1568.0, 120.0, 4.6, "Low", "Liquid, state-tax-advantaged short-term Treasury yield."),
        ("Quality Tech Growth Basket", "QQQM", "Growth Stocks", 700.0, 842.0, 80.0, 11.5, "High", "Long-horizon compounding sleeve (<=15% of portfolio)."),
        ("Bitcoin Cold Storage Sleeve", "BTC", "Crypto", 300.0, 385.0, 35.0, 14.0, "High", "Capped strictly at <=6% of net worth for asymmetric upside."),
    ]
    for name, ticker, aclass, inv_amt, curr_val, dca, ret, risk, notes in inv_rows:
        conn.execute(
            """
            INSERT INTO investments (
                user_id, asset_name, ticker, asset_class, invested_amount, current_value,
                monthly_dca, expected_return_pct, risk_level, notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (user_id, name, ticker, aclass, inv_amt, curr_val, dca, ret, risk, notes, now),
        )

    # 9. NOTIFICATIONS
    notif_rows = [
        ("Weekly Sales Milestone Hit!", "You crossed $1,360 in weekly sales with a 62.4% profit margin.", "sale", 0),
        ("Calculus II Final in 2 Days", "You logged 75/120 target study minutes — run one more 25m focus session today.", "school", 0),
        ("Important Work Shift Today · 2:00 PM", "Inventory audit & manager review at Main Studio.", "work", 0),
        ("Under Your $55 Daily Spend Cap", "Today's spending is $46.30 — $8.70 below budget. Sweep it to Savings!", "save", 1),
    ]
    for title, body, kind, is_read in notif_rows:
        conn.execute(
            """
            INSERT INTO notifications (user_id, title, body, kind, is_read, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (user_id, title, body, kind, is_read, now),
        )

    conn.commit()


def init_blank_user_data(conn: sqlite3.Connection, user_id: int, preserve_settings: bool = False) -> None:
    """Initialize or wipe a user's workspace to a completely blank, personal-only state."""
    now = datetime.now(timezone.utc).isoformat()

    if not preserve_settings:
        conn.execute(
            """
            INSERT OR IGNORE INTO user_settings (
                user_id, accent, glass_mode, zoom, reduced_motion,
                daily_spend_limit, monthly_sales_goal, weekly_sales_goal,
                needs_pct, wants_pct, save_pct, auto_save_profit_pct,
                risk_profile, currency
            ) VALUES (?, 'gold', 'aura', 0.84, 0, 55.0, 3000.0, 750.0, 50, 30, 20, 20, 'balanced', 'USD')
            """,
            (user_id,),
        )

    for table in [
        "sales",
        "expenses",
        "routines",
        "study_items",
        "calendar_events",
        "savings_goals",
        "saving_rules",
        "investments",
        "notifications",
    ]:
        conn.execute(f"DELETE FROM {table} WHERE user_id = ?", (user_id,))

    conn.execute(
        """
        INSERT INTO notifications (user_id, title, body, kind, is_read, created_at)
        VALUES (?, ?, ?, 'system', 0, ?)
        """,
        (
            user_id,
            "Welcome to your clean LifeOS workspace",
            "Start fresh! Click Quick Entry (or press N) to add your own routines, sales, daily spending, school events, and goals.",
            now,
        ),
    )
    conn.commit()


def init_db() -> None:
    conn = get_conn()
    try:
        conn.executescript(SCHEMA_SQL)
        conn.commit()

        # Only create the starter demo admin account when the database has zero users
        count_row = conn.execute("SELECT COUNT(*) AS cnt FROM users").fetchone()
        if count_row and count_row["cnt"] == 0:
            now = datetime.now(timezone.utc).isoformat()
            cur = conn.execute(
                """
                INSERT INTO users (username, display_name, brand_name, role_title, password_hash, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                ("admin", "Alex", "LifeOS", "Founder · Student · Builder", hash_password("lifeos2026"), now),
            )
            conn.commit()
            seed_user_data(conn, cur.lastrowid)
    finally:
        conn.close()


def rows_to_dicts(rows):
    return [dict(r) for r in rows]


def build_bootstrap_payload(conn: sqlite3.Connection, user: dict) -> dict:
    uid = user["id"]
    settings_row = conn.execute("SELECT * FROM user_settings WHERE user_id = ?", (uid,)).fetchone()
    settings = dict(settings_row) if settings_row else {}

    sales = rows_to_dicts(
        conn.execute("SELECT * FROM sales WHERE user_id = ? ORDER BY sale_date DESC, id DESC", (uid,)).fetchall()
    )
    expenses = rows_to_dicts(
        conn.execute("SELECT * FROM expenses WHERE user_id = ? ORDER BY expense_date DESC, id DESC", (uid,)).fetchall()
    )
    routines_raw = rows_to_dicts(
        conn.execute("SELECT * FROM routines WHERE user_id = ? ORDER BY id ASC", (uid,)).fetchall()
    )
    for r in routines_raw:
        try:
            r["week_history"] = json.loads(r["week_history"])
        except Exception:
            r["week_history"] = [True, True, False, True, True, False, False]

    study_items = rows_to_dicts(
        conn.execute("SELECT * FROM study_items WHERE user_id = ? ORDER BY due_date ASC, id DESC", (uid,)).fetchall()
    )
    calendar_events = rows_to_dicts(
        conn.execute(
            "SELECT * FROM calendar_events WHERE user_id = ? ORDER BY event_date ASC, start_time ASC",
            (uid,),
        ).fetchall()
    )
    savings_goals = rows_to_dicts(
        conn.execute("SELECT * FROM savings_goals WHERE user_id = ? ORDER BY id ASC", (uid,)).fetchall()
    )
    saving_rules = rows_to_dicts(
        conn.execute("SELECT * FROM saving_rules WHERE user_id = ? ORDER BY id ASC", (uid,)).fetchall()
    )
    investments = rows_to_dicts(
        conn.execute("SELECT * FROM investments WHERE user_id = ? ORDER BY current_value DESC", (uid,)).fetchall()
    )
    notifications = rows_to_dicts(
        conn.execute("SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 20", (uid,)).fetchall()
    )

    return {
        "user": user,
        "settings": settings,
        "today": date.today().isoformat(),
        "sales": sales,
        "expenses": expenses,
        "routines": routines_raw,
        "study_items": study_items,
        "calendar_events": calendar_events,
        "savings_goals": savings_goals,
        "saving_rules": saving_rules,
        "investments": investments,
        "notifications": notifications,
    }
