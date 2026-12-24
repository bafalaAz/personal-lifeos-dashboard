/**
 * Browser-Local Storage Backend for Personal LifeOS Dashboard
 * Mirrors server.py + db.py + auth.py so LifeOS runs 100% statically on GitHub Pages
 * with per-browser localStorage persistence, salted PBKDF2-HMAC-SHA256 auth,
 * starter demo data, private blank accounts, and full CRUD parity.
 */

const DB_STORAGE_KEY = "lifeos_local_db_v1";
const LOCAL_SESSION_KEY = "lifeos_local_session_v1";
const SESSION_DAYS = 30;
const PBKDF2_ITERATIONS = 100_000;

function pad2(n) {
  return String(n).padStart(2, "0");
}

function localDateISO(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function isoDay(offsetDays = 0) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return localDateISO(d);
}

function monthDay(monthsAgo, dayOfMonth = 12) {
  const today = new Date();
  let y = today.getFullYear();
  let m = today.getMonth() + 1 - monthsAgo;
  while (m <= 0) {
    m += 12;
    y -= 1;
  }
  const day = Math.min(dayOfMonth, 28);
  return `${y}-${pad2(m)}-${pad2(day)}`;
}

function nowISO() {
  return new Date().toISOString();
}

function safeFloat(val, fallback = 0.0) {
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : fallback;
}

function safeInt(val, fallback = 0) {
  const n = parseInt(val, 10);
  return Number.isFinite(n) ? n : fallback;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(numBytes = 16) {
  const arr = new Uint8Array(numBytes);
  if (globalThis.crypto && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < numBytes; i += 1) arr[i] = Math.floor(Math.random() * 256);
  }
  return bytesToHex(arr);
}

function fallbackHashHex(input) {
  // Pure-JS deterministic fallback only if Web Crypto SubtleCrypto is unavailable (e.g. non-HTTPS LAN)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}

async function derivePbkdf2Hex(password, salt, iterations) {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: enc.encode(salt),
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

async function hashPassword(password) {
  const salt = randomHex(16);
  if (globalThis.crypto && crypto.subtle) {
    const digest = await derivePbkdf2Hex(password, salt, PBKDF2_ITERATIONS);
    return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${salt}$${digest}`;
  }
  return `fallback_v1$1$${salt}$${fallbackHashHex(`${salt}:${password}`)}`;
}

async function verifyPassword(password, storedHash) {
  try {
    const parts = String(storedHash || "").split("$");
    if (parts.length !== 4) return false;
    const [scheme, iterStr, salt, expected] = parts;
    if (scheme === "pbkdf2_sha256" && globalThis.crypto && crypto.subtle) {
      const digest = await derivePbkdf2Hex(password, salt, parseInt(iterStr, 10) || PBKDF2_ITERATIONS);
      return digest === expected;
    }
    if (scheme === "fallback_v1") {
      return fallbackHashHex(`${salt}:${password}`) === expected;
    }
    return false;
  } catch (_) {
    return false;
  }
}

function makeError(message, status = 400) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function emptyDb() {
  return {
    nextIds: {
      users: 1,
      sales: 1,
      expenses: 1,
      routines: 1,
      study_items: 1,
      calendar_events: 1,
      savings_goals: 1,
      saving_rules: 1,
      investments: 1,
      notifications: 1,
    },
    users: [],
    sessions: [],
    user_settings: {},
    sales: [],
    expenses: [],
    routines: [],
    study_items: [],
    calendar_events: [],
    savings_goals: [],
    saving_rules: [],
    investments: [],
    notifications: [],
  };
}

function allocId(db, table) {
  const id = db.nextIds[table] || 1;
  db.nextIds[table] = id + 1;
  return id;
}

function defaultSettings(userId, overrides = {}) {
  return {
    user_id: userId,
    accent: "gold",
    glass_mode: "aura",
    zoom: 0.84,
    reduced_motion: 0,
    daily_spend_limit: 55.0,
    monthly_sales_goal: 5500.0,
    weekly_sales_goal: 1450.0,
    needs_pct: 50,
    wants_pct: 30,
    save_pct: 20,
    auto_save_profit_pct: 20,
    risk_profile: "balanced",
    currency: "USD",
    ...overrides,
  };
}

function clearUserDomainRows(db, uid) {
  for (const table of [
    "sales",
    "expenses",
    "routines",
    "study_items",
    "calendar_events",
    "savings_goals",
    "saving_rules",
    "investments",
    "notifications",
  ]) {
    db[table] = db[table].filter((r) => r.user_id !== uid);
  }
}

function seedUserData(db, uid) {
  const now = nowISO();
  db.user_settings[String(uid)] = defaultSettings(uid);
  clearUserDomainRows(db, uid);

  const salesRows = [
    ["Wireless Earbuds Pro", "Tech", 4, 34.0, 79.0, "Online Store", "Completed", isoDay(0), "Express bundle order — high margin."],
    ["Minimalist Leather Tote", "Apparel", 2, 28.0, 74.0, "Instagram", "Completed", isoDay(0), "DM repeat buyer."],
    ["Smart Desk Lamp LED", "Home", 3, 22.0, 58.0, "Online Store", "Shipped", isoDay(-1), "Peak Monday afternoon flash promo."],
    ["MagSafe Power Bank 10K", "Tech", 5, 19.0, 49.0, "Marketplace", "Completed", isoDay(-1), "Best-seller restock batch."],
    ["Hydra Glow Serum Set", "Beauty", 4, 14.0, 42.0, "Instagram", "Completed", isoDay(-2), "Creator story mention."],
    ["Notion Study & Finance Kit", "Digital", 6, 0.0, 24.0, "Online Store", "Completed", isoDay(-2), "100% net profit digital download."],
    ["Oversized Heavy Hoodie", "Apparel", 3, 21.0, 62.0, "Local / Direct", "Completed", isoDay(-3), "Campus pop-up preorders."],
    ["Mechanical Keycap Set", "Tech", 2, 18.0, 52.0, "Online Store", "Completed", isoDay(-4), "Custom tactile kit."],
    ["Ceramic Pour-Over Dripper", "Home", 3, 15.0, 44.0, "Marketplace", "Completed", isoDay(-5), "Weekend coffee lovers drop."],
    ["Blue-Light Studio Glasses", "Accessories", 4, 9.0, 32.0, "Instagram", "Completed", isoDay(-6), "Student exam week promo."],
    ["Portable SSD Enclosure", "Tech", 4, 20.0, 54.0, "Online Store", "Completed", isoDay(-8), "Creator desk setup bundle."],
    ["Linen Lounge Set", "Apparel", 3, 26.0, 68.0, "Instagram", "Completed", isoDay(-10), "Warm beige edition."],
    ["Digital Budget Spreadsheet", "Digital", 8, 0.0, 19.0, "Online Store", "Completed", isoDay(-11), "Zero COGS passive sale."],
    ["Matcha Whisk Starter Kit", "Home", 5, 12.0, 36.0, "Marketplace", "Pending", isoDay(-12), "Awaiting carrier scan."],
    ["Aroma Diffuser Stone", "Home", 3, 16.0, 48.0, "Local / Direct", "Completed", isoDay(-13), "Direct studio pickup."],
    ["Tech & Desk Batch (M-1)", "Tech", 26, 22.0, 64.0, "Online Store", "Completed", monthDay(1, 14), "Strong November BFCM push."],
    ["Apparel Winter Drop (M-1)", "Apparel", 22, 24.0, 66.0, "Instagram", "Completed", monthDay(1, 20), "Sold out in 48h."],
    ["Digital Templates Pack (M-1)", "Digital", 32, 0.0, 22.0, "Online Store", "Completed", monthDay(1, 24), "High-margin recurring sales."],
    ["Autumn Tech Bundle (M-2)", "Tech", 24, 23.0, 62.0, "Online Store", "Completed", monthDay(2, 10), "Back-to-school desk setups."],
    ["Beauty & Wellness Trio (M-2)", "Beauty", 28, 13.0, 39.0, "Instagram", "Completed", monthDay(2, 18), "Influencer collab."],
    ["Home Minimalist Drop (M-2)", "Home", 18, 17.0, 49.0, "Marketplace", "Completed", monthDay(2, 25), "Steady organic traffic."],
    ["Campus Essentials Drop (M-3)", "Apparel", 25, 20.0, 56.0, "Local / Direct", "Completed", monthDay(3, 12), "Semester kickoff sales."],
    ["Tech Accessories Pack (M-3)", "Tech", 21, 18.0, 51.0, "Online Store", "Completed", monthDay(3, 21), "Consistent daily orders."],
    ["Summer Clearance & Tech (M-4)", "Tech", 20, 21.0, 59.0, "Online Store", "Completed", monthDay(4, 15), "Good August momentum."],
    ["Digital & Accessories (M-4)", "Accessories", 34, 9.0, 34.0, "Instagram", "Completed", monthDay(4, 22), "High conversion reels."],
    ["Mid-Year Store Launch (M-5)", "Home", 24, 18.0, 52.0, "Online Store", "Completed", monthDay(5, 11), "First major restock."],
    ["Starter Merch Batch (M-5)", "Apparel", 18, 22.0, 58.0, "Local / Direct", "Completed", monthDay(5, 19), "Community launch."],
  ];
  for (const [product_name, category, quantity, unit_cost, sale_price, channel, status, sale_date, notes] of salesRows) {
    const revenue = Math.round(quantity * sale_price * 100) / 100;
    const profit = Math.round((sale_price - unit_cost) * quantity * 100) / 100;
    db.sales.push({
      id: allocId(db, "sales"),
      user_id: uid,
      product_name,
      category,
      quantity,
      unit_cost,
      sale_price,
      revenue,
      profit,
      channel,
      status,
      sale_date,
      notes,
      created_at: now,
    });
  }

  const expenseRows = [
    ["Iced Oat Latte & Croissant", "Food & Dining", 9.5, "Debit Card", isoDay(0), 0, "Morning study fuel before lecture."],
    ["Campus Grocery & Fresh Fruit", "Food & Dining", 24.8, "Debit Card", isoDay(0), 1, "Meal prep for 3 days."],
    ["Metro & Transit Reload", "Transport & Gas", 12.0, "Debit Card", isoDay(0), 1, "Weekly commute pass."],
    ["Chicken Bowl Lunch", "Food & Dining", 14.75, "Debit Card", isoDay(-1), 0, "Between work shift and class."],
    ["Gas Station Refill", "Transport & Gas", 38.0, "Credit Card", isoDay(-1), 1, "Full tank for the week."],
    ["Statistics Textbook & Notes", "School & Books", 42.0, "Credit Card", isoDay(-2), 1, "Required midterm problem workbook."],
    ["Gym & Recovery Smoothie", "Health & Gym", 8.5, "Debit Card", isoDay(-2), 0, "Post-workout snack."],
    ["Phone & Fiber Internet Split", "Bills & Rent", 68.0, "Debit Card", isoDay(-3), 1, "Monthly essential utility."],
    ["Shipping Poly Mailers & Tape", "Shopping & Fun", 21.4, "Debit Card", isoDay(-3), 1, "Packaging supplies for orders."],
    ["Dinner with Study Group", "Food & Dining", 29.0, "Credit Card", isoDay(-4), 0, "Friday celebration dinner."],
    ["Movie Tickets & Snacks", "Shopping & Fun", 26.5, "Credit Card", isoDay(-5), 0, "Weekend break."],
    ["Monthly Rent Contribution", "Bills & Rent", 620.0, "Debit Card", isoDay(-10), 1, "Fixed monthly housing budget."],
    ["Gym Membership", "Health & Gym", 35.0, "Debit Card", isoDay(-11), 1, "Recurring health investment."],
    ["Cloud Storage & Study App", "School & Books", 14.99, "Credit Card", isoDay(-12), 1, "Course notes + PDF sync."],
    ["Weekly Groceries Run", "Food & Dining", 84.2, "Debit Card", isoDay(-8), 1, "Cooked at home 5 nights."],
    ["Monthly Living & Bills (M-1)", "Bills & Rent", 760.0, "Debit Card", monthDay(1, 5), 1, "Rent + utilities."],
    ["Monthly Food & Dining (M-1)", "Food & Dining", 345.0, "Debit Card", monthDay(1, 15), 1, "Groceries + dining."],
    ["Transport & School (M-1)", "Transport & Gas", 215.0, "Credit Card", monthDay(1, 21), 1, "Fuel + books."],
    ["Lifestyle & Shopping (M-1)", "Shopping & Fun", 185.0, "Credit Card", monthDay(1, 26), 0, "Personal treats."],
    ["Monthly Living & Bills (M-2)", "Bills & Rent", 755.0, "Debit Card", monthDay(2, 5), 1, "Rent + utilities."],
    ["Monthly Food & Dining (M-2)", "Food & Dining", 390.0, "Debit Card", monthDay(2, 16), 1, "Groceries + coffee."],
    ["School & Supplies (M-2)", "School & Books", 260.0, "Credit Card", monthDay(2, 19), 1, "Midterm materials."],
    ["Lifestyle & Transit (M-2)", "Transport & Gas", 240.0, "Debit Card", monthDay(2, 24), 0, "Transit + outings."],
    ["Monthly Living & Bills (M-3)", "Bills & Rent", 750.0, "Debit Card", monthDay(3, 5), 1, "Rent + utilities."],
    ["Monthly Food & Dining (M-3)", "Food & Dining", 360.0, "Debit Card", monthDay(3, 14), 1, "Groceries + campus."],
    ["Semester Books & Tech (M-3)", "School & Books", 310.0, "Credit Card", monthDay(3, 18), 1, "Start of semester."],
    ["Monthly Living & Bills (M-4)", "Bills & Rent", 745.0, "Debit Card", monthDay(4, 5), 1, "Housing & bills."],
    ["Food, Fuel & Fun (M-4)", "Food & Dining", 495.0, "Debit Card", monthDay(4, 18), 0, "Summer social + food."],
    ["Monthly Living & Bills (M-5)", "Bills & Rent", 740.0, "Debit Card", monthDay(5, 5), 1, "Housing & bills."],
    ["Food & Transport (M-5)", "Food & Dining", 450.0, "Debit Card", monthDay(5, 19), 1, "Groceries & commute."],
  ];
  for (const [title, category, amount, payment_method, expense_date, is_essential, notes] of expenseRows) {
    db.expenses.push({
      id: allocId(db, "expenses"),
      user_id: uid,
      title,
      category,
      amount,
      payment_method,
      expense_date,
      is_essential,
      notes,
      created_at: now,
    });
  }

  const routineRows = [
    ["Morning Hydration, Stretch & Plan Top 3", "Morning", "07:00 AM", "High", 1, 14, 1, [true, true, true, true, true, true, true], "Start the day calm before checking phone."],
    ["Check Store Orders & Ship Packages", "Work", "08:30 AM", "High", 1, 9, 1, [true, true, true, false, true, true, true], "Fulfill overnight sales and send tracking."],
    ["Deep Study Block — Calculus & Stats (90m)", "Study", "10:30 AM", "High", 1, 6, 0, [true, true, false, true, true, true, false], "Phone in another room, Pomodoro 25/5."],
    ["Log Every Dollar Spent Today", "Evening", "08:30 PM", "High", 1, 12, 0, [true, true, true, true, true, false, false], "Keep daily spending under $55 cap."],
    ["Prepare Work Shift Briefing & Checklist", "Work", "01:30 PM", "Normal", 0, 4, 0, [true, false, true, true, true, false, false], "Confirm supervisor priorities for afternoon shift."],
    ["Gym Strength Training (45 min)", "Evening", "06:00 PM", "Normal", 1, 5, 1, [true, false, true, true, false, true, true], "Upper body + 15 min incline walk."],
    ["Read 20 Pages — Personal Finance & Investing", "Evening", "09:45 PM", "Normal", 1, 8, 0, [true, true, true, false, true, true, false], "Currently reading The Simple Path to Wealth."],
    ["Review Weekly Profit Margin & Restock List", "Work", "05:00 PM", "Normal", 0, 3, 0, [false, true, false, true, true, false, false], "Verify supplier costs before next reorder."],
  ];
  for (const [title, block, time_label, priority, is_habit, streak, completed_today, week_history, notes] of routineRows) {
    db.routines.push({
      id: allocId(db, "routines"),
      user_id: uid,
      title,
      block,
      time_label,
      priority,
      is_habit,
      streak,
      completed_today,
      week_history,
      notes,
      created_at: now,
    });
  }

  const studyRows = [
    ["Applied Calculus II", "Final Exam Practice Problems", "Exam", isoDay(2), "09:30", "Studying", 120, 75, "30%", "Focus on integration by parts & series convergence."],
    ["Data Structures & Algos", "Graph Traversal Lab Submission", "Assignment", isoDay(1), "23:59", "Studying", 90, 60, "15%", "BFS/DFS shortest path benchmarks + clean README."],
    ["Macroeconomics", "Monetary Policy & Inflation Quiz", "Exam", isoDay(4), "13:00", "Upcoming", 60, 20, "10%", "Review central bank rate curves & CPI formulas."],
    ["Business Finance 201", "DCF Valuation Case Study Deck", "Project", isoDay(6), "17:00", "Upcoming", 150, 45, "20%", "Build 5-year free cash flow table with team."],
    ["Applied Calculus II", "Lecture Notes Review & Flashcards", "Study Session", isoDay(0), "19:00", "Completed", 45, 45, "5%", "Completed 35 Anki cards with 94% recall."],
    ["Data Structures & Algos", "Dynamic Programming Drill", "Study Session", isoDay(3), "16:00", "Upcoming", 75, 25, "10%", "Practice knapsack, LIS, and memoization patterns."],
  ];
  for (const [course, title, item_type, due_date, due_time, status, target_minutes, logged_minutes, grade_weight, notes] of studyRows) {
    db.study_items.push({
      id: allocId(db, "study_items"),
      user_id: uid,
      course,
      title,
      item_type,
      due_date,
      due_time,
      status,
      target_minutes,
      logged_minutes,
      grade_weight,
      notes,
      created_at: now,
    });
  }

  const eventRows = [
    ["Important Work Shift · Inventory Audit", "Work Important", isoDay(0), "14:00", "17:30", "Main Studio / Office", 1, "Manager review + quarterly stock reconciliation."],
    ["Applied Calculus II Lecture", "School Class", isoDay(0), "10:00", "11:30", "Science Hall Rm 204", 0, "Final exam review Q&A with professor."],
    ["Data Structures Lab Deadline", "School Exam", isoDay(1), "16:00", "17:30", "CS Lab B / Portal", 1, "Submit code + live demo checkoff."],
    ["Work Shift · Client Support & Dispatch", "Work Shift", isoDay(1), "09:00", "13:00", "Downtown Office", 0, "Peak morning dispatch window."],
    ["Calculus II Final Exam", "School Exam", isoDay(2), "09:30", "11:30", "Exam Auditorium A", 1, "Bring scientific calculator & student ID!"],
    ["Work Payday & Bonus Review", "Work Important", isoDay(3), "15:00", "16:00", "HR / Manager Sync", 1, "Quarterly performance check-in + schedule next month."],
    ["Macroeconomics Quiz", "School Exam", isoDay(4), "13:00", "14:00", "Business Bldg 110", 1, "Chapters 8–11 closed book."],
    ["Work Shift · Weekend Operations", "Work Shift", isoDay(4), "15:00", "19:00", "Main Studio", 0, "Prepare weekend online promotions."],
    ["Sunday Money Reset & Investing Check", "Personal", isoDay(5), "11:00", "12:00", "Home Study Desk", 1, "Transfer 20% weekly profit to HYSA & S&P 500 ETF."],
    ["Supplier Restock Call", "Work Important", isoDay(-1), "11:00", "12:00", "Zoom / Phone", 1, "Negotiated 8% lower unit cost on earbuds."],
  ];
  for (const [title, category, event_date, start_time, end_time, location, is_important, notes] of eventRows) {
    db.calendar_events.push({
      id: allocId(db, "calendar_events"),
      user_id: uid,
      title,
      category,
      event_date,
      start_time,
      end_time,
      location,
      is_important,
      notes,
      created_at: now,
    });
  }

  const goalRows = [
    ["6-Month Emergency Fund (HYSA)", "Emergency", 6000.0, 3450.0, 400.0, isoDay(180), "Auto-transfer 15% of net profit every Sunday", "Held at 4.5% APY high-yield savings — untouchable safety net."],
    ["Business Inventory Scaling Reserve", "Business", 2500.0, 1620.0, 250.0, isoDay(90), "Reinvest 20% of top-seller profits", "Bulk order discount unlocks +11% margin."],
    ["Next Semester Tuition & Books", "School", 3200.0, 1980.0, 300.0, isoDay(120), "Set aside $75 every Friday from work shift", "Stay debt-free through graduation."],
    ["Mac Studio & Creator Desk Upgrade", "Lifestyle", 1800.0, 740.0, 150.0, isoDay(210), "Round-up daily spare change + unused dining budget", "Only buy once 100% funded in cash."],
  ];
  for (const [title, category, target_amount, current_amount, monthly_contribution, target_date, auto_rule, notes] of goalRows) {
    db.savings_goals.push({
      id: allocId(db, "savings_goals"),
      user_id: uid,
      title,
      category,
      target_amount,
      current_amount,
      monthly_contribution,
      target_date,
      auto_rule,
      notes,
      created_at: now,
    });
  }

  const ruleRows = [
    ["Pay Yourself First (20% Profit Split)", "Automatically sweep 20% of every weekly sales profit into your Emergency HYSA before spending a dime.", "automation", 380.0, 1],
    ["Daily Spending Guardrail ($55 Cap)", "Keep everyday discretionary spending under $55/day; move any unspent daily remainder to savings on Sunday.", "guardrail", 195.0, 1],
    ["24-Hour Impulse Purchase Freeze", "Wait 24 full hours before buying any non-essential item over $35 — cuts impulse buys by ~60%.", "habit", 140.0, 1],
    ["Meal Prep 4 Days / Week", "Prep lunches Sunday & Wednesday instead of $15 takeout — saves ~$160/mo while eating healthier.", "habit", 160.0, 1],
    ["Subscription Audit Every 1st of Month", "Cancel unused streaming, SaaS, or gym add-ons; keep recurring wants under 5% of monthly income.", "audit", 55.0, 0],
  ];
  for (const [title, description, rule_type, estimated_monthly_save, enabled] of ruleRows) {
    db.saving_rules.push({
      id: allocId(db, "saving_rules"),
      user_id: uid,
      title,
      description,
      rule_type,
      estimated_monthly_save,
      enabled,
    });
  }

  const invRows = [
    ["Vanguard S&P 500 ETF", "VOO", "Index ETFs", 2200.0, 2640.0, 250.0, 9.5, "Medium", "Core long-term wealth engine via weekly dollar-cost averaging."],
    ["Total World Stock ETF", "VT", "Index ETFs", 950.0, 1085.0, 100.0, 8.2, "Medium", "Global diversification across 9,000+ companies."],
    ["High-Yield Treasury / HYSA", "SGOV", "High-Yield Cash", 1500.0, 1568.0, 120.0, 4.6, "Low", "Liquid, state-tax-advantaged short-term Treasury yield."],
    ["Quality Tech Growth Basket", "QQQM", "Growth Stocks", 700.0, 842.0, 80.0, 11.5, "High", "Long-horizon compounding sleeve (<=15% of portfolio)."],
    ["Bitcoin Cold Storage Sleeve", "BTC", "Crypto", 300.0, 385.0, 35.0, 14.0, "High", "Capped strictly at <=6% of net worth for asymmetric upside."],
  ];
  for (const [asset_name, ticker, asset_class, invested_amount, current_value, monthly_dca, expected_return_pct, risk_level, notes] of invRows) {
    db.investments.push({
      id: allocId(db, "investments"),
      user_id: uid,
      asset_name,
      ticker,
      asset_class,
      invested_amount,
      current_value,
      monthly_dca,
      expected_return_pct,
      risk_level,
      notes,
      created_at: now,
    });
  }

  const notifRows = [
    ["Weekly Sales Milestone Hit!", "You crossed $1,360 in weekly sales with a 62.4% profit margin.", "sale", 0],
    ["Calculus II Final in 2 Days", "You logged 75/120 target study minutes — run one more 25m focus session today.", "school", 0],
    ["Important Work Shift Today · 2:00 PM", "Inventory audit & manager review at Main Studio.", "work", 0],
    ["Under Your $55 Daily Spend Cap", "Today's spending is $46.30 — $8.70 below budget. Sweep it to Savings!", "save", 1],
  ];
  for (const [title, body, kind, is_read] of notifRows) {
    db.notifications.push({
      id: allocId(db, "notifications"),
      user_id: uid,
      title,
      body,
      kind,
      is_read,
      created_at: now,
    });
  }
}

function initBlankUserData(db, uid, preserveSettings = false) {
  const now = nowISO();
  if (!preserveSettings || !db.user_settings[String(uid)]) {
    db.user_settings[String(uid)] = defaultSettings(uid, {
      monthly_sales_goal: 3000.0,
      weekly_sales_goal: 750.0,
    });
  }
  clearUserDomainRows(db, uid);
  db.notifications.push({
    id: allocId(db, "notifications"),
    user_id: uid,
    title: "Welcome to your clean LifeOS workspace",
    body: "Start fresh! Click Quick Entry (or press N) to add your own routines, sales, daily spending, school events, and goals.",
    kind: "system",
    is_read: 0,
    created_at: now,
  });
}

let memoryDb = null;

async function loadDb() {
  if (!memoryDb) {
    try {
      const raw = localStorage.getItem(DB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.users)) {
          memoryDb = parsed;
        }
      }
    } catch (_) {}
  }
  if (!memoryDb) {
    memoryDb = emptyDb();
  }
  if (memoryDb.users.length === 0) {
    const now = nowISO();
    const uid = allocId(memoryDb, "users");
    memoryDb.users.push({
      id: uid,
      username: "admin",
      display_name: "Alex",
      brand_name: "LifeOS",
      role_title: "Founder · Student · Builder",
      password_hash: await hashPassword("lifeos2026"),
      created_at: now,
    });
    seedUserData(memoryDb, uid);
    saveDb(memoryDb);
  }
  return memoryDb;
}

function saveDb(db) {
  memoryDb = db;
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch (_) {}
}

function getLocalSessionToken() {
  try {
    return localStorage.getItem(LOCAL_SESSION_KEY) || "";
  } catch (_) {
    return "";
  }
}

function setLocalSessionToken(token) {
  try {
    if (token) localStorage.setItem(LOCAL_SESSION_KEY, token);
    else localStorage.removeItem(LOCAL_SESSION_KEY);
  } catch (_) {}
}

function publicUser(u) {
  return {
    id: u.id,
    username: u.username,
    display_name: u.display_name,
    brand_name: u.brand_name,
    role_title: u.role_title,
    created_at: u.created_at,
  };
}

function createSession(db, userId) {
  const token = randomHex(24);
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86400 * 1000);
  db.sessions.push({
    token,
    user_id: userId,
    expires_at: expires.toISOString(),
    created_at: now.toISOString(),
  });
  saveDb(db);
  setLocalSessionToken(token);
  return token;
}

function getSessionUser(db) {
  const token = getLocalSessionToken();
  if (!token) return null;
  const sess = db.sessions.find((s) => s.token === token);
  if (!sess) return null;
  if (Date.parse(sess.expires_at) < Date.now()) {
    db.sessions = db.sessions.filter((s) => s.token !== token);
    saveDb(db);
    setLocalSessionToken("");
    return null;
  }
  const u = db.users.find((x) => x.id === sess.user_id);
  return u ? publicUser(u) : null;
}

function requireUser(db) {
  const user = getSessionUser(db);
  if (!user) throw makeError("Authentication required", 401);
  return user;
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function buildBootstrapPayload(db, user) {
  const uid = user.id;
  const settings = clone(db.user_settings[String(uid)] || defaultSettings(uid));

  const sales = clone(db.sales.filter((r) => r.user_id === uid)).sort((a, b) =>
    b.sale_date.localeCompare(a.sale_date) || b.id - a.id
  );
  const expenses = clone(db.expenses.filter((r) => r.user_id === uid)).sort((a, b) =>
    b.expense_date.localeCompare(a.expense_date) || b.id - a.id
  );
  const routines = clone(db.routines.filter((r) => r.user_id === uid))
    .sort((a, b) => a.id - b.id)
    .map((r) => ({
      ...r,
      week_history: Array.isArray(r.week_history)
        ? r.week_history
        : [true, true, false, true, true, false, false],
    }));
  const study_items = clone(db.study_items.filter((r) => r.user_id === uid)).sort((a, b) =>
    a.due_date.localeCompare(b.due_date) || b.id - a.id
  );
  const calendar_events = clone(db.calendar_events.filter((r) => r.user_id === uid)).sort((a, b) =>
    a.event_date.localeCompare(b.event_date) || a.start_time.localeCompare(b.start_time)
  );
  const savings_goals = clone(db.savings_goals.filter((r) => r.user_id === uid)).sort((a, b) => a.id - b.id);
  const saving_rules = clone(db.saving_rules.filter((r) => r.user_id === uid)).sort((a, b) => a.id - b.id);
  const investments = clone(db.investments.filter((r) => r.user_id === uid)).sort(
    (a, b) => b.current_value - a.current_value
  );
  const notifications = clone(db.notifications.filter((r) => r.user_id === uid))
    .sort((a, b) => b.id - a.id)
    .slice(0, 20);

  return {
    user: clone(user),
    settings,
    today: localDateISO(),
    sales,
    expenses,
    routines,
    study_items,
    calendar_events,
    savings_goals,
    saving_rules,
    investments,
    notifications,
  };
}

export async function handleLocalRequest(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const path = url.split("?")[0];
  let data = {};
  if (options.body) {
    data = typeof options.body === "string" ? JSON.parse(options.body || "{}") : options.body;
  }

  const db = await loadDb();

  // ---------------- GET ----------------
  if (method === "GET") {
    if (path === "/api/auth/me") {
      const user = getSessionUser(db);
      return user ? { authenticated: true, user } : { authenticated: false, user: null };
    }

    const user = requireUser(db);

    if (path === "/api/bootstrap") {
      return buildBootstrapPayload(db, user);
    }

    if (path === "/api/device-info") {
      const pageUrl = window.location.href.split("#")[0].split("?")[0];
      return {
        host: window.location.hostname,
        port: window.location.port || (window.location.protocol === "https:" ? 443 : 80),
        lan_enabled: true,
        lan_urls: [pageUrl],
        local_url: pageUrl,
        storage_mode: "browser",
      };
    }

    if (path === "/api/export") {
      const payload = buildBootstrapPayload(db, user);
      payload.exported_at = nowISO();
      return payload;
    }

    throw makeError("Unknown API endpoint", 404);
  }

  // ---------------- POST ----------------
  if (method === "POST") {
    if (path === "/api/auth/login") {
      const username = String(data.username || "").trim().toLowerCase();
      const password = String(data.password || "");
      if (!username || !password) throw makeError("Please enter both username and password.", 400);
      const row = db.users.find((u) => u.username.toLowerCase() === username);
      if (!row || !(await verifyPassword(password, row.password_hash))) {
        throw makeError("Invalid username or password.", 401);
      }
      const token = createSession(db, row.id);
      return { ok: true, user: publicUser(row), session_token: token };
    }

    if (path === "/api/auth/register") {
      const username = String(data.username || "").trim().toLowerCase();
      const password = String(data.password || "");
      const display_name =
        String(data.display_name || "").trim() ||
        username.replace(/^./, (c) => c.toUpperCase());
      const brand_name = String(data.brand_name || "").trim() || "LifeOS";
      if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
        throw makeError("Username must be 3–32 characters (letters, numbers, ., _, -).", 400);
      }
      if (password.length < 6) {
        throw makeError("Password must be at least 6 characters.", 400);
      }
      if (db.users.some((u) => u.username.toLowerCase() === username)) {
        throw makeError("That username is already taken.", 409);
      }
      const now = nowISO();
      const uid = allocId(db, "users");
      const newUser = {
        id: uid,
        username,
        display_name,
        brand_name,
        role_title: "Personal Workspace",
        password_hash: await hashPassword(password),
        created_at: now,
      };
      db.users.push(newUser);
      initBlankUserData(db, uid, false);
      const token = createSession(db, uid);
      return { ok: true, user: publicUser(newUser), session_token: token };
    }

    if (path === "/api/auth/logout") {
      const token = getLocalSessionToken();
      if (token) {
        db.sessions = db.sessions.filter((s) => s.token !== token);
        saveDb(db);
      }
      setLocalSessionToken("");
      return { ok: true };
    }

    const user = requireUser(db);
    const uid = user.id;
    const now = nowISO();
    const todayStr = localDateISO();

    if (path === "/api/sales") {
      const quantity = Math.max(1, safeInt(data.quantity, 1));
      const unit_cost = Math.max(0, safeFloat(data.unit_cost, 0));
      const sale_price = Math.max(0, safeFloat(data.sale_price, 0));
      const item = {
        id: allocId(db, "sales"),
        user_id: uid,
        product_name: String(data.product_name || "New Product").trim() || "New Product",
        category: String(data.category || "Tech").trim() || "Tech",
        quantity,
        unit_cost,
        sale_price,
        revenue: Math.round(quantity * sale_price * 100) / 100,
        profit: Math.round((sale_price - unit_cost) * quantity * 100) / 100,
        channel: String(data.channel || "Online Store").trim() || "Online Store",
        status: String(data.status || "Completed").trim() || "Completed",
        sale_date: String(data.sale_date || todayStr).trim() || todayStr,
        notes: String(data.notes || "").trim(),
        created_at: now,
      };
      db.sales.push(item);
      saveDb(db);
      return { ok: true, item: clone(item) };
    }

    if (path === "/api/expenses") {
      const item = {
        id: allocId(db, "expenses"),
        user_id: uid,
        title: String(data.title || "Daily Expense").trim() || "Daily Expense",
        category: String(data.category || "Food & Dining").trim() || "Food & Dining",
        amount: Math.max(0, safeFloat(data.amount, 0)),
        payment_method: String(data.payment_method || "Debit Card").trim() || "Debit Card",
        expense_date: String(data.expense_date || todayStr).trim() || todayStr,
        is_essential: data.is_essential !== undefined ? (data.is_essential ? 1 : 0) : 1,
        notes: String(data.notes || "").trim(),
        created_at: now,
      };
      db.expenses.push(item);
      saveDb(db);
      return { ok: true, item: clone(item) };
    }

    if (path === "/api/routines") {
      const done = data.completed_today ? 1 : 0;
      const item = {
        id: allocId(db, "routines"),
        user_id: uid,
        title: String(data.title || "New Routine").trim() || "New Routine",
        block: String(data.block || "Morning").trim() || "Morning",
        time_label: String(data.time_label || "09:00 AM").trim() || "09:00 AM",
        priority: String(data.priority || "Normal").trim() || "Normal",
        is_habit: data.is_habit !== undefined ? (data.is_habit ? 1 : 0) : 1,
        streak: Math.max(0, safeInt(data.streak, 1)),
        completed_today: done,
        week_history: [false, false, false, false, false, false, Boolean(done)],
        notes: String(data.notes || "").trim(),
        created_at: now,
      };
      db.routines.push(item);
      saveDb(db);
      return { ok: true, item: clone(item) };
    }

    if (path === "/api/study") {
      const item = {
        id: allocId(db, "study_items"),
        user_id: uid,
        course: String(data.course || "General Study").trim() || "General Study",
        title: String(data.title || "Study Session").trim() || "Study Session",
        item_type: String(data.item_type || "Study Session").trim() || "Study Session",
        due_date: String(data.due_date || todayStr).trim() || todayStr,
        due_time: String(data.due_time || "18:00").trim() || "18:00",
        status: String(data.status || "Upcoming").trim() || "Upcoming",
        target_minutes: Math.max(10, safeInt(data.target_minutes, 60)),
        logged_minutes: Math.max(0, safeInt(data.logged_minutes, 0)),
        grade_weight: String(data.grade_weight || "10%").trim() || "10%",
        notes: String(data.notes || "").trim(),
        created_at: now,
      };
      db.study_items.push(item);
      saveDb(db);
      return { ok: true, item: clone(item) };
    }

    if (path === "/api/events") {
      const item = {
        id: allocId(db, "calendar_events"),
        user_id: uid,
        title: String(data.title || "Scheduled Event").trim() || "Scheduled Event",
        category: String(data.category || "Work Shift").trim() || "Work Shift",
        event_date: String(data.event_date || todayStr).trim() || todayStr,
        start_time: String(data.start_time || "10:00").trim() || "10:00",
        end_time: String(data.end_time || "11:30").trim() || "11:30",
        location: String(data.location || "").trim(),
        is_important: data.is_important ? 1 : 0,
        notes: String(data.notes || "").trim(),
        created_at: now,
      };
      db.calendar_events.push(item);
      saveDb(db);
      return { ok: true, item: clone(item) };
    }

    if (path === "/api/savings-goals") {
      const item = {
        id: allocId(db, "savings_goals"),
        user_id: uid,
        title: String(data.title || "New Savings Goal").trim() || "New Savings Goal",
        category: String(data.category || "Emergency").trim() || "Emergency",
        target_amount: Math.max(1.0, safeFloat(data.target_amount, 1000.0)),
        current_amount: Math.max(0.0, safeFloat(data.current_amount, 0.0)),
        monthly_contribution: Math.max(0.0, safeFloat(data.monthly_contribution, 150.0)),
        target_date: String(data.target_date || todayStr).trim() || todayStr,
        auto_rule: String(data.auto_rule || "").trim(),
        notes: String(data.notes || "").trim(),
        created_at: now,
      };
      db.savings_goals.push(item);
      saveDb(db);
      return { ok: true, item: clone(item) };
    }

    const depMatch = path.match(/^\/api\/savings-goals\/(\d+)\/deposit$/);
    if (depMatch) {
      const gid = Number(depMatch[1]);
      const amt = safeFloat(data.amount, 0);
      const goal = db.savings_goals.find((g) => g.id === gid && g.user_id === uid);
      if (!goal) throw makeError("Goal not found", 404);
      goal.current_amount = Math.max(0, Math.round((goal.current_amount + amt) * 100) / 100);
      saveDb(db);
      return { ok: true, item: clone(goal) };
    }

    if (path === "/api/investments") {
      const invested_amount = Math.max(0, safeFloat(data.invested_amount, 0));
      const current_value = Math.max(0, safeFloat(data.current_value, invested_amount));
      const item = {
        id: allocId(db, "investments"),
        user_id: uid,
        asset_name: String(data.asset_name || "New Investment").trim() || "New Investment",
        ticker: String(data.ticker || "").trim().toUpperCase(),
        asset_class: String(data.asset_class || "Index ETFs").trim() || "Index ETFs",
        invested_amount,
        current_value,
        monthly_dca: Math.max(0, safeFloat(data.monthly_dca, 100.0)),
        expected_return_pct: Math.max(0, safeFloat(data.expected_return_pct, 8.5)),
        risk_level: String(data.risk_level || "Medium").trim() || "Medium",
        notes: String(data.notes || "").trim(),
        created_at: now,
      };
      db.investments.push(item);
      saveDb(db);
      return { ok: true, item: clone(item) };
    }

    if (path === "/api/notifications/read-all") {
      db.notifications.forEach((n) => {
        if (n.user_id === uid) n.is_read = 1;
      });
      saveDb(db);
      return { ok: true };
    }

    if (path === "/api/reset-demo") {
      seedUserData(db, uid);
      saveDb(db);
      return { ok: true, bootstrap: buildBootstrapPayload(db, user) };
    }

    if (path === "/api/clear-data") {
      initBlankUserData(db, uid, true);
      saveDb(db);
      return { ok: true, bootstrap: buildBootstrapPayload(db, user) };
    }

    throw makeError("Unknown API endpoint", 404);
  }

  // ---------------- PUT ----------------
  if (method === "PUT") {
    const user = requireUser(db);
    const uid = user.id;

    if (path === "/api/settings") {
      const floatKeys = new Set(["zoom", "daily_spend_limit", "monthly_sales_goal", "weekly_sales_goal"]);
      const intKeys = new Set(["reduced_motion", "needs_pct", "wants_pct", "save_pct", "auto_save_profit_pct"]);
      const strKeys = new Set(["accent", "glass_mode", "risk_profile", "currency"]);
      const cur = db.user_settings[String(uid)] || defaultSettings(uid);
      for (const [k, v] of Object.entries(data)) {
        if (floatKeys.has(k)) cur[k] = safeFloat(v, 0.0);
        else if (intKeys.has(k)) cur[k] = safeInt(v, 0);
        else if (strKeys.has(k)) cur[k] = String(v).trim();
      }
      db.user_settings[String(uid)] = cur;
      saveDb(db);
      return { ok: true, settings: clone(cur) };
    }

    if (path === "/api/auth/credentials") {
      const curRow = db.users.find((u) => u.id === uid);
      if (!curRow) throw makeError("User not found", 404);
      const newDisplay = String(data.display_name ?? curRow.display_name).trim() || curRow.display_name;
      const newBrand = String(data.brand_name ?? curRow.brand_name).trim() || curRow.brand_name;
      const newRole = String(data.role_title ?? curRow.role_title).trim() || curRow.role_title;
      const newUsername = String(data.username ?? curRow.username).trim().toLowerCase();
      const newPassword = String(data.new_password || "");
      const currentPassword = String(data.current_password || "");

      const changingSensitive = newUsername !== curRow.username || Boolean(newPassword);
      if (changingSensitive) {
        if (!(await verifyPassword(currentPassword, curRow.password_hash))) {
          throw makeError("Current password is incorrect.", 401);
        }
        if (!/^[a-z0-9._-]{3,32}$/.test(newUsername)) {
          throw makeError("Username must be 3–32 characters (letters, numbers, ., _, -).", 400);
        }
        if (
          newUsername !== curRow.username &&
          db.users.some((u) => u.username.toLowerCase() === newUsername && u.id !== uid)
        ) {
          throw makeError("That username is already in use.", 409);
        }
        if (newPassword && newPassword.length < 6) {
          throw makeError("New password must be at least 6 characters.", 400);
        }
      }

      curRow.username = newUsername;
      curRow.display_name = newDisplay;
      curRow.brand_name = newBrand;
      curRow.role_title = newRole;
      if (newPassword) curRow.password_hash = await hashPassword(newPassword);
      saveDb(db);
      return { ok: true, user: publicUser(curRow) };
    }

    const match = path.match(
      /^\/api\/(sales|expenses|routines|study|events|savings-goals|saving-rules|investments)\/(\d+)$/
    );
    if (!match) throw makeError("Unknown API endpoint", 404);
    const entity = match[1];
    const rid = Number(match[2]);

    if (entity === "sales") {
      const ex = db.sales.find((r) => r.id === rid && r.user_id === uid);
      if (!ex) throw makeError("Sale not found", 404);
      const qty = Math.max(1, safeInt(data.quantity ?? ex.quantity, ex.quantity));
      const cost = Math.max(0, safeFloat(data.unit_cost ?? ex.unit_cost, ex.unit_cost));
      const price = Math.max(0, safeFloat(data.sale_price ?? ex.sale_price, ex.sale_price));
      ex.product_name = String(data.product_name ?? ex.product_name).trim();
      ex.category = String(data.category ?? ex.category).trim();
      ex.quantity = qty;
      ex.unit_cost = cost;
      ex.sale_price = price;
      ex.revenue = Math.round(qty * price * 100) / 100;
      ex.profit = Math.round((price - cost) * qty * 100) / 100;
      ex.channel = String(data.channel ?? ex.channel).trim();
      ex.status = String(data.status ?? ex.status).trim();
      ex.sale_date = String(data.sale_date ?? ex.sale_date).trim();
      ex.notes = String(data.notes ?? ex.notes).trim();
      saveDb(db);
      return { ok: true, item: clone(ex) };
    }

    if (entity === "expenses") {
      const ex = db.expenses.find((r) => r.id === rid && r.user_id === uid);
      if (!ex) throw makeError("Expense not found", 404);
      ex.title = String(data.title ?? ex.title).trim();
      ex.category = String(data.category ?? ex.category).trim();
      ex.amount = Math.max(0, safeFloat(data.amount ?? ex.amount, ex.amount));
      ex.payment_method = String(data.payment_method ?? ex.payment_method).trim();
      ex.expense_date = String(data.expense_date ?? ex.expense_date).trim();
      ex.is_essential = (data.is_essential ?? ex.is_essential) ? 1 : 0;
      ex.notes = String(data.notes ?? ex.notes).trim();
      saveDb(db);
      return { ok: true, item: clone(ex) };
    }

    if (entity === "routines") {
      const ex = db.routines.find((r) => r.id === rid && r.user_id === uid);
      if (!ex) throw makeError("Routine not found", 404);
      let hist = Array.isArray(ex.week_history) ? [...ex.week_history] : [false, false, false, false, false, false, false];
      if (Array.isArray(data.week_history) && data.week_history.length === 7) {
        hist = data.week_history.map(Boolean);
      }
      const done = (data.completed_today ?? ex.completed_today) ? 1 : 0;
      let streak = safeInt(data.streak ?? ex.streak, ex.streak);
      if ("completed_today" in data && done !== ex.completed_today) {
        hist[hist.length - 1] = Boolean(done);
        streak = done ? Math.max(1, ex.streak + 1) : Math.max(0, ex.streak - 1);
      }
      ex.title = String(data.title ?? ex.title).trim();
      ex.block = String(data.block ?? ex.block).trim();
      ex.time_label = String(data.time_label ?? ex.time_label).trim();
      ex.priority = String(data.priority ?? ex.priority).trim();
      ex.is_habit = (data.is_habit ?? ex.is_habit) ? 1 : 0;
      ex.streak = streak;
      ex.completed_today = done;
      ex.week_history = hist;
      ex.notes = String(data.notes ?? ex.notes).trim();
      saveDb(db);
      return { ok: true, item: clone(ex) };
    }

    if (entity === "study") {
      const ex = db.study_items.find((r) => r.id === rid && r.user_id === uid);
      if (!ex) throw makeError("Study item not found", 404);
      const addMins = safeInt(data.add_minutes, 0);
      const logged = Math.max(0, safeInt(data.logged_minutes ?? ex.logged_minutes, ex.logged_minutes) + addMins);
      ex.course = String(data.course ?? ex.course).trim();
      ex.title = String(data.title ?? ex.title).trim();
      ex.item_type = String(data.item_type ?? ex.item_type).trim();
      ex.due_date = String(data.due_date ?? ex.due_date).trim();
      ex.due_time = String(data.due_time ?? ex.due_time).trim();
      ex.status = String(data.status ?? ex.status).trim();
      ex.target_minutes = Math.max(10, safeInt(data.target_minutes ?? ex.target_minutes, ex.target_minutes));
      ex.logged_minutes = logged;
      ex.grade_weight = String(data.grade_weight ?? ex.grade_weight).trim();
      ex.notes = String(data.notes ?? ex.notes).trim();
      saveDb(db);
      return { ok: true, item: clone(ex) };
    }

    if (entity === "events") {
      const ex = db.calendar_events.find((r) => r.id === rid && r.user_id === uid);
      if (!ex) throw makeError("Event not found", 404);
      ex.title = String(data.title ?? ex.title).trim();
      ex.category = String(data.category ?? ex.category).trim();
      ex.event_date = String(data.event_date ?? ex.event_date).trim();
      ex.start_time = String(data.start_time ?? ex.start_time).trim();
      ex.end_time = String(data.end_time ?? ex.end_time).trim();
      ex.location = String(data.location ?? ex.location).trim();
      ex.is_important = (data.is_important ?? ex.is_important) ? 1 : 0;
      ex.notes = String(data.notes ?? ex.notes).trim();
      saveDb(db);
      return { ok: true, item: clone(ex) };
    }

    if (entity === "savings-goals") {
      const ex = db.savings_goals.find((r) => r.id === rid && r.user_id === uid);
      if (!ex) throw makeError("Goal not found", 404);
      ex.title = String(data.title ?? ex.title).trim();
      ex.category = String(data.category ?? ex.category).trim();
      ex.target_amount = Math.max(1.0, safeFloat(data.target_amount ?? ex.target_amount, ex.target_amount));
      ex.current_amount = Math.max(0.0, safeFloat(data.current_amount ?? ex.current_amount, ex.current_amount));
      ex.monthly_contribution = Math.max(0.0, safeFloat(data.monthly_contribution ?? ex.monthly_contribution, ex.monthly_contribution));
      ex.target_date = String(data.target_date ?? ex.target_date).trim();
      ex.auto_rule = String(data.auto_rule ?? ex.auto_rule).trim();
      ex.notes = String(data.notes ?? ex.notes).trim();
      saveDb(db);
      return { ok: true, item: clone(ex) };
    }

    if (entity === "saving-rules") {
      const ex = db.saving_rules.find((r) => r.id === rid && r.user_id === uid);
      if (!ex) throw makeError("Rule not found", 404);
      ex.enabled = (data.enabled ?? ex.enabled) ? 1 : 0;
      ex.estimated_monthly_save = Math.max(
        0,
        safeFloat(data.estimated_monthly_save ?? ex.estimated_monthly_save, ex.estimated_monthly_save)
      );
      saveDb(db);
      return { ok: true, item: clone(ex) };
    }

    if (entity === "investments") {
      const ex = db.investments.find((r) => r.id === rid && r.user_id === uid);
      if (!ex) throw makeError("Investment not found", 404);
      ex.asset_name = String(data.asset_name ?? ex.asset_name).trim();
      ex.ticker = String(data.ticker ?? ex.ticker).trim().toUpperCase();
      ex.asset_class = String(data.asset_class ?? ex.asset_class).trim();
      ex.invested_amount = Math.max(0, safeFloat(data.invested_amount ?? ex.invested_amount, ex.invested_amount));
      ex.current_value = Math.max(0, safeFloat(data.current_value ?? ex.current_value, ex.current_value));
      ex.monthly_dca = Math.max(0, safeFloat(data.monthly_dca ?? ex.monthly_dca, ex.monthly_dca));
      ex.expected_return_pct = Math.max(
        0,
        safeFloat(data.expected_return_pct ?? ex.expected_return_pct, ex.expected_return_pct)
      );
      ex.risk_level = String(data.risk_level ?? ex.risk_level).trim();
      ex.notes = String(data.notes ?? ex.notes).trim();
      saveDb(db);
      return { ok: true, item: clone(ex) };
    }

    throw makeError("Unknown API endpoint", 404);
  }

  // ---------------- DELETE ----------------
  if (method === "DELETE") {
    const user = requireUser(db);
    const uid = user.id;
    const tableMap = {
      sales: "sales",
      expenses: "expenses",
      routines: "routines",
      study: "study_items",
      events: "calendar_events",
      "savings-goals": "savings_goals",
      investments: "investments",
    };
    const match = path.match(/^\/api\/(sales|expenses|routines|study|events|savings-goals|investments)\/(\d+)$/);
    if (!match) throw makeError("Unknown API endpoint", 404);
    const table = tableMap[match[1]];
    const rid = Number(match[2]);
    db[table] = db[table].filter((r) => !(r.id === rid && r.user_id === uid));
    saveDb(db);
    return { ok: true, deleted_id: rid };
  }

  throw makeError("Method not allowed", 405);
}
