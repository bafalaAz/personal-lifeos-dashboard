"""Authentication & session helpers for Personal LifeOS Dashboard."""

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

PBKDF2_ITERATIONS = 200_000
SESSION_DAYS = 30
COOKIE_NAME = "lifeos_session"


def hash_password(password: str) -> str:
    """Hash a password with a random 16-byte salt using PBKDF2-HMAC-SHA256."""
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        PBKDF2_ITERATIONS,
    )
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2 hash in constant time."""
    try:
        scheme, iter_s, salt, digest_hex = stored_hash.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        iterations = int(iter_s)
        dk = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt.encode("utf-8"),
            iterations,
        )
        return hmac.compare_digest(dk.hex(), digest_hex)
    except Exception:
        return False


def create_session(conn, user_id: int) -> str:
    """Create a cryptographically strong session token stored in SQLite."""
    token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=SESSION_DAYS)
    conn.execute(
        "INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
        (token, user_id, expires.isoformat(), now.isoformat()),
    )
    conn.commit()
    return token


def get_user_by_session(conn, token: str):
    """Look up a non-expired session and return the public user dict or None."""
    if not token:
        return None
    row = conn.execute(
        """
        SELECT s.token, s.expires_at, u.id, u.username, u.display_name, u.brand_name, u.role_title, u.created_at
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ?
        """,
        (token,),
    ).fetchone()
    if not row:
        return None
    try:
        exp = datetime.fromisoformat(row["expires_at"])
        if exp < datetime.now(timezone.utc):
            conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
            conn.commit()
            return None
    except Exception:
        return None
    return {
        "id": row["id"],
        "username": row["username"],
        "display_name": row["display_name"],
        "brand_name": row["brand_name"],
        "role_title": row["role_title"],
        "created_at": row["created_at"],
    }


def revoke_session(conn, token: str) -> None:
    if not token:
        return
    conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
    conn.commit()


def parse_session_cookie(cookie_header: str) -> str:
    """Extract lifeos_session value from an HTTP Cookie header."""
    if not cookie_header:
        return ""
    for part in cookie_header.split(";"):
        part = part.strip()
        if "=" not in part:
            continue
        k, v = part.split("=", 1)
        if k.strip() == COOKIE_NAME:
            return v.strip()
    return ""


def make_set_cookie_header(token: str, clear: bool = False, secure: bool = False) -> str:
    sec = "; Secure" if secure else ""
    if clear:
        return f"{COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0{sec}"
    max_age = SESSION_DAYS * 86400
    return f"{COOKIE_NAME}={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={max_age}{sec}"
