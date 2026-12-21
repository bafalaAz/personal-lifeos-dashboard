#!/usr/bin/env python3
"""Personal LifeOS Dashboard — Full-Stack Local Server (Python 3 + SQLite)."""

import json
import mimetypes
import os
import re
import socket
import sys
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

from auth import (
    create_session,
    get_user_by_session,
    hash_password,
    make_set_cookie_header,
    parse_session_cookie,
    revoke_session,
    verify_password,
)
from db import build_bootstrap_payload, get_conn, init_blank_user_data, init_db, seed_user_data

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
HOST = os.environ.get("LIFEOS_HOST", "127.0.0.1")
PORT = int(os.environ.get("LIFEOS_PORT", "8787"))

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/svg+xml", ".svg")


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _safe_float(val, default=0.0) -> float:
    try:
        return round(float(val), 2)
    except Exception:
        return default


def _safe_int(val, default=0) -> int:
    try:
        return int(val)
    except Exception:
        return default


def _get_lan_ips():
    ips = []
    # Try macOS/Linux ipconfig or hostname lookup without needing internet access
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.settimeout(0.2)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        if ip and not ip.startswith("127."):
            ips.append(ip)
    except Exception:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith("127.") and ip not in ips:
                ips.append(ip)
    except Exception:
        pass
    return ips


class LifeOSHandler(BaseHTTPRequestHandler):
    server_version = "LifeOS/1.0"

    def log_message(self, fmt, *args):
        sys.stderr.write(f"[LifeOS] {self.address_string()} - {fmt % args}\n")

    def _is_secure_request(self) -> bool:
        return self.headers.get("X-Forwarded-Proto", "").lower() == "https"

    def _cors_headers(self):
        origin = self.headers.get("Origin")
        if not origin:
            return []
        return [
            ("Access-Control-Allow-Origin", origin),
            ("Access-Control-Allow-Credentials", "true"),
            ("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS"),
            ("Access-Control-Allow-Headers", "Content-Type, Authorization"),
            ("Vary", "Origin"),
        ]

    def _extract_token(self) -> str:
        auth_hdr = self.headers.get("Authorization", "")
        if auth_hdr.lower().startswith("bearer "):
            tok = auth_hdr[7:].strip()
            if tok:
                return tok
        return parse_session_cookie(self.headers.get("Cookie", ""))

    def _read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0 or length > 5_000_000:
            return {}
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
            return data if isinstance(data, dict) else {}
        except Exception:
            return {}

    def _send_json(self, payload: dict, status: int = 200, extra_headers=None):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in self._cors_headers():
            self.send_header(k, v)
        if extra_headers:
            for k, v in extra_headers:
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _require_user(self, conn):
        token = self._extract_token()
        user = get_user_by_session(conn, token)
        if not user:
            self._send_json({"error": "Authentication required"}, status=401)
            return None, token
        return user, token

    def do_OPTIONS(self):
        self.send_response(HTTPStatus.NO_CONTENT)
        for k, v in self._cors_headers():
            self.send_header(k, v)
        self.end_headers()

    def _serve_static(self, path: str):
        clean = path.split("?", 1)[0]
        if clean in ("", "/"):
            clean = "/index.html"
        rel = os.path.normpath(clean.lstrip("/"))
        if rel.startswith("..") or os.path.isabs(rel):
            self._send_json({"error": "Forbidden"}, status=403)
            return
        full_path = os.path.join(PUBLIC_DIR, rel)
        if not os.path.isfile(full_path):
            # SPA fallback for non-API routes
            if not clean.startswith("/api/"):
                full_path = os.path.join(PUBLIC_DIR, "index.html")
            else:
                self._send_json({"error": "Not found"}, status=404)
                return
        ctype, _ = mimetypes.guess_type(full_path)
        ctype = ctype or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype = f"{ctype}; charset=utf-8"
        with open(full_path, "rb") as f:
            content = f.read()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(content)))
        if rel.startswith("assets/"):
            self.send_header("Cache-Control", "public, max-age=86400")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(content)

    # ---------------- HTTP METHODS ----------------

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/health":
            return self._send_json({"ok": True, "service": "LifeOS", "port": PORT})

        if not path.startswith("/api/"):
            return self._serve_static(path)

        conn = get_conn()
        try:
            if path == "/api/auth/me":
                token = self._extract_token()
                user = get_user_by_session(conn, token)
                if not user:
                    return self._send_json({"authenticated": False, "user": None}, status=200)
                return self._send_json({"authenticated": True, "user": user}, status=200)

            user, _ = self._require_user(conn)
            if not user:
                return

            if path == "/api/bootstrap":
                return self._send_json(build_bootstrap_payload(conn, user))

            if path == "/api/device-info":
                lan_ips = _get_lan_ips()
                return self._send_json(
                    {
                        "host": HOST,
                        "port": PORT,
                        "lan_enabled": HOST in ("0.0.0.0", "::"),
                        "lan_urls": [f"http://{ip}:{PORT}" for ip in lan_ips],
                        "local_url": f"http://127.0.0.1:{PORT}",
                    }
                )

            if path == "/api/export":
                payload = build_bootstrap_payload(conn, user)
                payload["exported_at"] = _now_iso()
                return self._send_json(payload)

            self._send_json({"error": "Unknown API endpoint"}, status=404)
        finally:
            conn.close()

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        data = self._read_json()

        conn = get_conn()
        try:
            # Public auth endpoints
            if path == "/api/auth/login":
                username = str(data.get("username", "")).strip().lower()
                password = str(data.get("password", ""))
                if not username or not password:
                    return self._send_json({"error": "Please enter both username and password."}, status=400)
                row = conn.execute("SELECT * FROM users WHERE lower(username) = ?", (username,)).fetchone()
                if not row or not verify_password(password, row["password_hash"]):
                    return self._send_json({"error": "Invalid username or password."}, status=401)
                token = create_session(conn, row["id"])
                user = {
                    "id": row["id"],
                    "username": row["username"],
                    "display_name": row["display_name"],
                    "brand_name": row["brand_name"],
                    "role_title": row["role_title"],
                    "created_at": row["created_at"],
                }
                return self._send_json(
                    {"ok": True, "user": user, "session_token": token},
                    status=200,
                    extra_headers=[("Set-Cookie", make_set_cookie_header(token, secure=self._is_secure_request()))],
                )

            if path == "/api/auth/register":
                username = str(data.get("username", "")).strip().lower()
                password = str(data.get("password", ""))
                display_name = str(data.get("display_name", "")).strip() or username.title()
                brand_name = str(data.get("brand_name", "")).strip() or "LifeOS"
                if not re.match(r"^[a-z0-9._-]{3,32}$", username):
                    return self._send_json(
                        {"error": "Username must be 3–32 characters (letters, numbers, ., _, -)."},
                        status=400,
                    )
                if len(password) < 6:
                    return self._send_json({"error": "Password must be at least 6 characters."}, status=400)
                exists = conn.execute("SELECT id FROM users WHERE lower(username) = ?", (username,)).fetchone()
                if exists:
                    return self._send_json({"error": "That username is already taken."}, status=409)
                now = _now_iso()
                cur = conn.execute(
                    """
                    INSERT INTO users (username, display_name, brand_name, role_title, password_hash, created_at)
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (username, display_name, brand_name, "Personal Workspace", hash_password(password), now),
                )
                conn.commit()
                uid = cur.lastrowid
                init_blank_user_data(conn, uid, preserve_settings=False)
                token = create_session(conn, uid)
                user = {
                    "id": uid,
                    "username": username,
                    "display_name": display_name,
                    "brand_name": brand_name,
                    "role_title": "Personal Workspace",
                    "created_at": now,
                }
                return self._send_json(
                    {"ok": True, "user": user, "session_token": token},
                    status=201,
                    extra_headers=[("Set-Cookie", make_set_cookie_header(token, secure=self._is_secure_request()))],
                )

            if path == "/api/auth/logout":
                token = self._extract_token()
                revoke_session(conn, token)
                return self._send_json(
                    {"ok": True},
                    status=200,
                    extra_headers=[("Set-Cookie", make_set_cookie_header("", clear=True, secure=self._is_secure_request()))],
                )

            # Protected endpoints
            user, _ = self._require_user(conn)
            if not user:
                return
            uid = user["id"]
            now = _now_iso()

            if path == "/api/sales":
                qty = max(1, _safe_int(data.get("quantity"), 1))
                cost = max(0.0, _safe_float(data.get("unit_cost"), 0.0))
                price = max(0.0, _safe_float(data.get("sale_price"), 0.0))
                rev = round(qty * price, 2)
                prof = round((price - cost) * qty, 2)
                cur = conn.execute(
                    """
                    INSERT INTO sales (
                        user_id, product_name, category, quantity, unit_cost, sale_price,
                        revenue, profit, channel, status, sale_date, notes, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        uid,
                        str(data.get("product_name", "New Product")).strip() or "New Product",
                        str(data.get("category", "Tech")).strip() or "Tech",
                        qty,
                        cost,
                        price,
                        rev,
                        prof,
                        str(data.get("channel", "Online Store")).strip() or "Online Store",
                        str(data.get("status", "Completed")).strip() or "Completed",
                        str(data.get("sale_date", now[:10])).strip() or now[:10],
                        str(data.get("notes", "")).strip(),
                        now,
                    ),
                )
                conn.commit()
                row = dict(conn.execute("SELECT * FROM sales WHERE id = ?", (cur.lastrowid,)).fetchone())
                return self._send_json({"ok": True, "item": row}, status=201)

            if path == "/api/expenses":
                amt = max(0.0, _safe_float(data.get("amount"), 0.0))
                cur = conn.execute(
                    """
                    INSERT INTO expenses (
                        user_id, title, category, amount, payment_method, expense_date,
                        is_essential, notes, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        uid,
                        str(data.get("title", "Daily Expense")).strip() or "Daily Expense",
                        str(data.get("category", "Food & Dining")).strip() or "Food & Dining",
                        amt,
                        str(data.get("payment_method", "Debit Card")).strip() or "Debit Card",
                        str(data.get("expense_date", now[:10])).strip() or now[:10],
                        1 if data.get("is_essential", True) else 0,
                        str(data.get("notes", "")).strip(),
                        now,
                    ),
                )
                conn.commit()
                row = dict(conn.execute("SELECT * FROM expenses WHERE id = ?", (cur.lastrowid,)).fetchone())
                return self._send_json({"ok": True, "item": row}, status=201)

            if path == "/api/routines":
                hist = json.dumps([False, False, False, False, False, False, bool(data.get("completed_today", False))])
                cur = conn.execute(
                    """
                    INSERT INTO routines (
                        user_id, title, block, time_label, priority, is_habit, streak,
                        completed_today, week_history, notes, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        uid,
                        str(data.get("title", "New Routine")).strip() or "New Routine",
                        str(data.get("block", "Morning")).strip() or "Morning",
                        str(data.get("time_label", "09:00 AM")).strip() or "09:00 AM",
                        str(data.get("priority", "Normal")).strip() or "Normal",
                        1 if data.get("is_habit", True) else 0,
                        max(0, _safe_int(data.get("streak"), 1)),
                        1 if data.get("completed_today", False) else 0,
                        hist,
                        str(data.get("notes", "")).strip(),
                        now,
                    ),
                )
                conn.commit()
                row = dict(conn.execute("SELECT * FROM routines WHERE id = ?", (cur.lastrowid,)).fetchone())
                row["week_history"] = json.loads(row["week_history"])
                return self._send_json({"ok": True, "item": row}, status=201)

            if path == "/api/study":
                cur = conn.execute(
                    """
                    INSERT INTO study_items (
                        user_id, course, title, item_type, due_date, due_time, status,
                        target_minutes, logged_minutes, grade_weight, notes, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        uid,
                        str(data.get("course", "General Study")).strip() or "General Study",
                        str(data.get("title", "Study Session")).strip() or "Study Session",
                        str(data.get("item_type", "Study Session")).strip() or "Study Session",
                        str(data.get("due_date", now[:10])).strip() or now[:10],
                        str(data.get("due_time", "18:00")).strip() or "18:00",
                        str(data.get("status", "Upcoming")).strip() or "Upcoming",
                        max(10, _safe_int(data.get("target_minutes"), 60)),
                        max(0, _safe_int(data.get("logged_minutes"), 0)),
                        str(data.get("grade_weight", "10%")).strip() or "10%",
                        str(data.get("notes", "")).strip(),
                        now,
                    ),
                )
                conn.commit()
                row = dict(conn.execute("SELECT * FROM study_items WHERE id = ?", (cur.lastrowid,)).fetchone())
                return self._send_json({"ok": True, "item": row}, status=201)

            if path == "/api/events":
                cur = conn.execute(
                    """
                    INSERT INTO calendar_events (
                        user_id, title, category, event_date, start_time, end_time,
                        location, is_important, notes, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        uid,
                        str(data.get("title", "Scheduled Event")).strip() or "Scheduled Event",
                        str(data.get("category", "Work Shift")).strip() or "Work Shift",
                        str(data.get("event_date", now[:10])).strip() or now[:10],
                        str(data.get("start_time", "10:00")).strip() or "10:00",
                        str(data.get("end_time", "11:30")).strip() or "11:30",
                        str(data.get("location", "")).strip(),
                        1 if data.get("is_important", False) else 0,
                        str(data.get("notes", "")).strip(),
                        now,
                    ),
                )
                conn.commit()
                row = dict(conn.execute("SELECT * FROM calendar_events WHERE id = ?", (cur.lastrowid,)).fetchone())
                return self._send_json({"ok": True, "item": row}, status=201)

            if path == "/api/savings-goals":
                cur = conn.execute(
                    """
                    INSERT INTO savings_goals (
                        user_id, title, category, target_amount, current_amount,
                        monthly_contribution, target_date, auto_rule, notes, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        uid,
                        str(data.get("title", "New Savings Goal")).strip() or "New Savings Goal",
                        str(data.get("category", "Emergency")).strip() or "Emergency",
                        max(1.0, _safe_float(data.get("target_amount"), 1000.0)),
                        max(0.0, _safe_float(data.get("current_amount"), 0.0)),
                        max(0.0, _safe_float(data.get("monthly_contribution"), 150.0)),
                        str(data.get("target_date", now[:10])).strip() or now[:10],
                        str(data.get("auto_rule", "")).strip(),
                        str(data.get("notes", "")).strip(),
                        now,
                    ),
                )
                conn.commit()
                row = dict(conn.execute("SELECT * FROM savings_goals WHERE id = ?", (cur.lastrowid,)).fetchone())
                return self._send_json({"ok": True, "item": row}, status=201)

            m_dep = re.match(r"^/api/savings-goals/(\d+)/deposit$", path)
            if m_dep:
                gid = int(m_dep.group(1))
                amt = _safe_float(data.get("amount"), 0.0)
                existing = conn.execute(
                    "SELECT * FROM savings_goals WHERE id = ? AND user_id = ?", (gid, uid)
                ).fetchone()
                if not existing:
                    return self._send_json({"error": "Goal not found"}, status=404)
                new_val = max(0.0, round(existing["current_amount"] + amt, 2))
                conn.execute("UPDATE savings_goals SET current_amount = ? WHERE id = ?", (new_val, gid))
                conn.commit()
                row = dict(conn.execute("SELECT * FROM savings_goals WHERE id = ?", (gid,)).fetchone())
                return self._send_json({"ok": True, "item": row})

            if path == "/api/investments":
                inv_amt = max(0.0, _safe_float(data.get("invested_amount"), 0.0))
                curr_val = _safe_float(data.get("current_value"), inv_amt)
                cur = conn.execute(
                    """
                    INSERT INTO investments (
                        user_id, asset_name, ticker, asset_class, invested_amount,
                        current_value, monthly_dca, expected_return_pct, risk_level, notes, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        uid,
                        str(data.get("asset_name", "New Investment")).strip() or "New Investment",
                        str(data.get("ticker", "")).strip().upper(),
                        str(data.get("asset_class", "Index ETFs")).strip() or "Index ETFs",
                        inv_amt,
                        max(0.0, curr_val),
                        max(0.0, _safe_float(data.get("monthly_dca"), 100.0)),
                        max(0.0, _safe_float(data.get("expected_return_pct"), 8.5)),
                        str(data.get("risk_level", "Medium")).strip() or "Medium",
                        str(data.get("notes", "")).strip(),
                        now,
                    ),
                )
                conn.commit()
                row = dict(conn.execute("SELECT * FROM investments WHERE id = ?", (cur.lastrowid,)).fetchone())
                return self._send_json({"ok": True, "item": row}, status=201)

            if path == "/api/notifications/read-all":
                conn.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (uid,))
                conn.commit()
                return self._send_json({"ok": True})

            if path == "/api/reset-demo":
                seed_user_data(conn, uid)
                return self._send_json({"ok": True, "bootstrap": build_bootstrap_payload(conn, user)})

            if path == "/api/clear-data":
                init_blank_user_data(conn, uid, preserve_settings=True)
                return self._send_json({"ok": True, "bootstrap": build_bootstrap_payload(conn, user)})

            self._send_json({"error": "Unknown API endpoint"}, status=404)
        finally:
            conn.close()

    def do_PUT(self):
        parsed = urlparse(self.path)
        path = parsed.path
        data = self._read_json()

        conn = get_conn()
        try:
            user, _ = self._require_user(conn)
            if not user:
                return
            uid = user["id"]

            if path == "/api/settings":
                allowed = {
                    "accent",
                    "glass_mode",
                    "zoom",
                    "reduced_motion",
                    "daily_spend_limit",
                    "monthly_sales_goal",
                    "weekly_sales_goal",
                    "needs_pct",
                    "wants_pct",
                    "save_pct",
                    "auto_save_profit_pct",
                    "risk_profile",
                    "currency",
                }
                updates = []
                params = []
                for k, v in data.items():
                    if k not in allowed:
                        continue
                    if k in ("zoom", "daily_spend_limit", "monthly_sales_goal", "weekly_sales_goal"):
                        v = _safe_float(v, 0.0)
                    elif k in ("reduced_motion", "needs_pct", "wants_pct", "save_pct", "auto_save_profit_pct"):
                        v = _safe_int(v, 0)
                    else:
                        v = str(v).strip()
                    updates.append(f"{k} = ?")
                    params.append(v)
                if updates:
                    params.append(uid)
                    conn.execute(f"UPDATE user_settings SET {', '.join(updates)} WHERE user_id = ?", params)
                    conn.commit()
                row = dict(conn.execute("SELECT * FROM user_settings WHERE user_id = ?", (uid,)).fetchone())
                return self._send_json({"ok": True, "settings": row})

            if path == "/api/auth/credentials":
                cur_row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
                new_display = str(data.get("display_name", cur_row["display_name"])).strip() or cur_row["display_name"]
                new_brand = str(data.get("brand_name", cur_row["brand_name"])).strip() or cur_row["brand_name"]
                new_role = str(data.get("role_title", cur_row["role_title"])).strip() or cur_row["role_title"]
                new_username = str(data.get("username", cur_row["username"])).strip().lower()
                new_password = str(data.get("new_password", ""))
                current_password = str(data.get("current_password", ""))

                changing_sensitive = (new_username != cur_row["username"]) or bool(new_password)
                if changing_sensitive:
                    if not verify_password(current_password, cur_row["password_hash"]):
                        return self._send_json({"error": "Current password is incorrect."}, status=401)
                    if not re.match(r"^[a-z0-9._-]{3,32}$", new_username):
                        return self._send_json({"error": "Username must be 3–32 characters (letters, numbers, ., _, -)."}, status=400)
                    if new_username != cur_row["username"]:
                        dup = conn.execute(
                            "SELECT id FROM users WHERE lower(username) = ? AND id != ?", (new_username, uid)
                        ).fetchone()
                        if dup:
                            return self._send_json({"error": "That username is already in use."}, status=409)
                    if new_password and len(new_password) < 6:
                        return self._send_json({"error": "New password must be at least 6 characters."}, status=400)

                pw_hash = hash_password(new_password) if new_password else cur_row["password_hash"]
                conn.execute(
                    """
                    UPDATE users
                    SET username = ?, display_name = ?, brand_name = ?, role_title = ?, password_hash = ?
                    WHERE id = ?
                    """,
                    (new_username, new_display, new_brand, new_role, pw_hash, uid),
                )
                conn.commit()
                updated = conn.execute(
                    "SELECT id, username, display_name, brand_name, role_title, created_at FROM users WHERE id = ?",
                    (uid,),
                ).fetchone()
                return self._send_json({"ok": True, "user": dict(updated)})

            # Dynamic entity updates
            m = re.match(
                r"^/api/(sales|expenses|routines|study|events|savings-goals|saving-rules|investments)/(\d+)$",
                path,
            )
            if not m:
                return self._send_json({"error": "Unknown API endpoint"}, status=404)
            entity, rid = m.group(1), int(m.group(2))

            if entity == "sales":
                ex = conn.execute("SELECT * FROM sales WHERE id = ? AND user_id = ?", (rid, uid)).fetchone()
                if not ex:
                    return self._send_json({"error": "Sale not found"}, status=404)
                qty = max(1, _safe_int(data.get("quantity", ex["quantity"]), ex["quantity"]))
                cost = max(0.0, _safe_float(data.get("unit_cost", ex["unit_cost"]), ex["unit_cost"]))
                price = max(0.0, _safe_float(data.get("sale_price", ex["sale_price"]), ex["sale_price"]))
                rev = round(qty * price, 2)
                prof = round((price - cost) * qty, 2)
                conn.execute(
                    """
                    UPDATE sales SET product_name=?, category=?, quantity=?, unit_cost=?, sale_price=?,
                    revenue=?, profit=?, channel=?, status=?, sale_date=?, notes=?
                    WHERE id=? AND user_id=?
                    """,
                    (
                        str(data.get("product_name", ex["product_name"])).strip(),
                        str(data.get("category", ex["category"])).strip(),
                        qty,
                        cost,
                        price,
                        rev,
                        prof,
                        str(data.get("channel", ex["channel"])).strip(),
                        str(data.get("status", ex["status"])).strip(),
                        str(data.get("sale_date", ex["sale_date"])).strip(),
                        str(data.get("notes", ex["notes"])).strip(),
                        rid,
                        uid,
                    ),
                )
                conn.commit()
                return self._send_json({"ok": True, "item": dict(conn.execute("SELECT * FROM sales WHERE id=?", (rid,)).fetchone())})

            if entity == "expenses":
                ex = conn.execute("SELECT * FROM expenses WHERE id = ? AND user_id = ?", (rid, uid)).fetchone()
                if not ex:
                    return self._send_json({"error": "Expense not found"}, status=404)
                conn.execute(
                    """
                    UPDATE expenses SET title=?, category=?, amount=?, payment_method=?,
                    expense_date=?, is_essential=?, notes=? WHERE id=? AND user_id=?
                    """,
                    (
                        str(data.get("title", ex["title"])).strip(),
                        str(data.get("category", ex["category"])).strip(),
                        max(0.0, _safe_float(data.get("amount", ex["amount"]), ex["amount"])),
                        str(data.get("payment_method", ex["payment_method"])).strip(),
                        str(data.get("expense_date", ex["expense_date"])).strip(),
                        1 if data.get("is_essential", ex["is_essential"]) else 0,
                        str(data.get("notes", ex["notes"])).strip(),
                        rid,
                        uid,
                    ),
                )
                conn.commit()
                return self._send_json({"ok": True, "item": dict(conn.execute("SELECT * FROM expenses WHERE id=?", (rid,)).fetchone())})

            if entity == "routines":
                ex = conn.execute("SELECT * FROM routines WHERE id = ? AND user_id = ?", (rid, uid)).fetchone()
                if not ex:
                    return self._send_json({"error": "Routine not found"}, status=404)
                try:
                    hist = json.loads(ex["week_history"])
                except Exception:
                    hist = [False] * 7
                if isinstance(data.get("week_history"), list) and len(data["week_history"]) == 7:
                    hist = [bool(x) for x in data["week_history"]]
                done = 1 if data.get("completed_today", ex["completed_today"]) else 0
                streak = _safe_int(data.get("streak", ex["streak"]), ex["streak"])
                if "completed_today" in data and done != ex["completed_today"]:
                    hist[-1] = bool(done)
                    if done:
                        streak = max(1, ex["streak"] + 1)
                    else:
                        streak = max(0, ex["streak"] - 1)
                conn.execute(
                    """
                    UPDATE routines SET title=?, block=?, time_label=?, priority=?, is_habit=?,
                    streak=?, completed_today=?, week_history=?, notes=? WHERE id=? AND user_id=?
                    """,
                    (
                        str(data.get("title", ex["title"])).strip(),
                        str(data.get("block", ex["block"])).strip(),
                        str(data.get("time_label", ex["time_label"])).strip(),
                        str(data.get("priority", ex["priority"])).strip(),
                        1 if data.get("is_habit", ex["is_habit"]) else 0,
                        streak,
                        done,
                        json.dumps(hist),
                        str(data.get("notes", ex["notes"])).strip(),
                        rid,
                        uid,
                    ),
                )
                conn.commit()
                row = dict(conn.execute("SELECT * FROM routines WHERE id=?", (rid,)).fetchone())
                row["week_history"] = json.loads(row["week_history"])
                return self._send_json({"ok": True, "item": row})

            if entity == "study":
                ex = conn.execute("SELECT * FROM study_items WHERE id = ? AND user_id = ?", (rid, uid)).fetchone()
                if not ex:
                    return self._send_json({"error": "Study item not found"}, status=404)
                add_mins = _safe_int(data.get("add_minutes"), 0)
                logged = max(0, _safe_int(data.get("logged_minutes", ex["logged_minutes"]), ex["logged_minutes"]) + add_mins)
                conn.execute(
                    """
                    UPDATE study_items SET course=?, title=?, item_type=?, due_date=?, due_time=?,
                    status=?, target_minutes=?, logged_minutes=?, grade_weight=?, notes=?
                    WHERE id=? AND user_id=?
                    """,
                    (
                        str(data.get("course", ex["course"])).strip(),
                        str(data.get("title", ex["title"])).strip(),
                        str(data.get("item_type", ex["item_type"])).strip(),
                        str(data.get("due_date", ex["due_date"])).strip(),
                        str(data.get("due_time", ex["due_time"])).strip(),
                        str(data.get("status", ex["status"])).strip(),
                        max(10, _safe_int(data.get("target_minutes", ex["target_minutes"]), ex["target_minutes"])),
                        logged,
                        str(data.get("grade_weight", ex["grade_weight"])).strip(),
                        str(data.get("notes", ex["notes"])).strip(),
                        rid,
                        uid,
                    ),
                )
                conn.commit()
                return self._send_json({"ok": True, "item": dict(conn.execute("SELECT * FROM study_items WHERE id=?", (rid,)).fetchone())})

            if entity == "events":
                ex = conn.execute("SELECT * FROM calendar_events WHERE id = ? AND user_id = ?", (rid, uid)).fetchone()
                if not ex:
                    return self._send_json({"error": "Event not found"}, status=404)
                conn.execute(
                    """
                    UPDATE calendar_events SET title=?, category=?, event_date=?, start_time=?, end_time=?,
                    location=?, is_important=?, notes=? WHERE id=? AND user_id=?
                    """,
                    (
                        str(data.get("title", ex["title"])).strip(),
                        str(data.get("category", ex["category"])).strip(),
                        str(data.get("event_date", ex["event_date"])).strip(),
                        str(data.get("start_time", ex["start_time"])).strip(),
                        str(data.get("end_time", ex["end_time"])).strip(),
                        str(data.get("location", ex["location"])).strip(),
                        1 if data.get("is_important", ex["is_important"]) else 0,
                        str(data.get("notes", ex["notes"])).strip(),
                        rid,
                        uid,
                    ),
                )
                conn.commit()
                return self._send_json({"ok": True, "item": dict(conn.execute("SELECT * FROM calendar_events WHERE id=?", (rid,)).fetchone())})

            if entity == "savings-goals":
                ex = conn.execute("SELECT * FROM savings_goals WHERE id = ? AND user_id = ?", (rid, uid)).fetchone()
                if not ex:
                    return self._send_json({"error": "Goal not found"}, status=404)
                conn.execute(
                    """
                    UPDATE savings_goals SET title=?, category=?, target_amount=?, current_amount=?,
                    monthly_contribution=?, target_date=?, auto_rule=?, notes=? WHERE id=? AND user_id=?
                    """,
                    (
                        str(data.get("title", ex["title"])).strip(),
                        str(data.get("category", ex["category"])).strip(),
                        max(1.0, _safe_float(data.get("target_amount", ex["target_amount"]), ex["target_amount"])),
                        max(0.0, _safe_float(data.get("current_amount", ex["current_amount"]), ex["current_amount"])),
                        max(0.0, _safe_float(data.get("monthly_contribution", ex["monthly_contribution"]), ex["monthly_contribution"])),
                        str(data.get("target_date", ex["target_date"])).strip(),
                        str(data.get("auto_rule", ex["auto_rule"])).strip(),
                        str(data.get("notes", ex["notes"])).strip(),
                        rid,
                        uid,
                    ),
                )
                conn.commit()
                return self._send_json({"ok": True, "item": dict(conn.execute("SELECT * FROM savings_goals WHERE id=?", (rid,)).fetchone())})

            if entity == "saving-rules":
                ex = conn.execute("SELECT * FROM saving_rules WHERE id = ? AND user_id = ?", (rid, uid)).fetchone()
                if not ex:
                    return self._send_json({"error": "Rule not found"}, status=404)
                conn.execute(
                    "UPDATE saving_rules SET enabled = ?, estimated_monthly_save = ? WHERE id = ? AND user_id = ?",
                    (
                        1 if data.get("enabled", ex["enabled"]) else 0,
                        max(0.0, _safe_float(data.get("estimated_monthly_save", ex["estimated_monthly_save"]), ex["estimated_monthly_save"])),
                        rid,
                        uid,
                    ),
                )
                conn.commit()
                return self._send_json({"ok": True, "item": dict(conn.execute("SELECT * FROM saving_rules WHERE id=?", (rid,)).fetchone())})

            if entity == "investments":
                ex = conn.execute("SELECT * FROM investments WHERE id = ? AND user_id = ?", (rid, uid)).fetchone()
                if not ex:
                    return self._send_json({"error": "Investment not found"}, status=404)
                conn.execute(
                    """
                    UPDATE investments SET asset_name=?, ticker=?, asset_class=?, invested_amount=?,
                    current_value=?, monthly_dca=?, expected_return_pct=?, risk_level=?, notes=?
                    WHERE id=? AND user_id=?
                    """,
                    (
                        str(data.get("asset_name", ex["asset_name"])).strip(),
                        str(data.get("ticker", ex["ticker"])).strip().upper(),
                        str(data.get("asset_class", ex["asset_class"])).strip(),
                        max(0.0, _safe_float(data.get("invested_amount", ex["invested_amount"]), ex["invested_amount"])),
                        max(0.0, _safe_float(data.get("current_value", ex["current_value"]), ex["current_value"])),
                        max(0.0, _safe_float(data.get("monthly_dca", ex["monthly_dca"]), ex["monthly_dca"])),
                        max(0.0, _safe_float(data.get("expected_return_pct", ex["expected_return_pct"]), ex["expected_return_pct"])),
                        str(data.get("risk_level", ex["risk_level"])).strip(),
                        str(data.get("notes", ex["notes"])).strip(),
                        rid,
                        uid,
                    ),
                )
                conn.commit()
                return self._send_json({"ok": True, "item": dict(conn.execute("SELECT * FROM investments WHERE id=?", (rid,)).fetchone())})
        finally:
            conn.close()

    def do_DELETE(self):
        parsed = urlparse(self.path)
        path = parsed.path
        conn = get_conn()
        try:
            user, _ = self._require_user(conn)
            if not user:
                return
            uid = user["id"]

            table_map = {
                "sales": "sales",
                "expenses": "expenses",
                "routines": "routines",
                "study": "study_items",
                "events": "calendar_events",
                "savings-goals": "savings_goals",
                "investments": "investments",
            }
            m = re.match(
                r"^/api/(sales|expenses|routines|study|events|savings-goals|investments)/(\d+)$",
                path,
            )
            if not m:
                return self._send_json({"error": "Unknown API endpoint"}, status=404)
            table = table_map[m.group(1)]
            rid = int(m.group(2))
            conn.execute(f"DELETE FROM {table} WHERE id = ? AND user_id = ?", (rid, uid))
            conn.commit()
            return self._send_json({"ok": True, "deleted_id": rid})
        finally:
            conn.close()


def main():
    init_db()
    server = ThreadingHTTPServer((HOST, PORT), LifeOSHandler)
    print(f"LifeOS Dashboard running at http://{HOST}:{PORT}", flush=True)
    print("Default login -> username: admin | password: lifeos2026", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down LifeOS server...")
        server.server_close()


if __name__ == "__main__":
    main()
