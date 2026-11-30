

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Optional

from fastapi import Depends, Header, HTTPException
from db import DB_PATH, get_db

try:
    import jwt  # type: ignore
except ImportError:
    jwt = None  # type: ignore


def _resolve_jwt_secret() -> str:
    env_secret = os.environ.get("JWT_SECRET")
    if env_secret and env_secret.strip():
        return env_secret.strip()
    # Zero-secret hackathon boot: generate a random per-volume secret instead of hardcoding one.
    secret_file = os.path.join(os.path.dirname(os.path.abspath(DB_PATH)), ".runtime_jwt_secret")
    try:
        if os.path.exists(secret_file):
            with open(secret_file, "r", encoding="utf-8") as f:
                saved = f.read().strip()
                if saved:
                    return saved
        generated = secrets.token_urlsafe(32)
        with open(secret_file, "w", encoding="utf-8") as f:
            f.write(generated)
        return generated
    except OSError:
        return secrets.token_urlsafe(32)


JWT_SECRET = _resolve_jwt_secret()
JWT_ALGO = "HS256"
TOKEN_TTL_SECONDS = 7 * 24 * 3600


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return hmac.compare_digest(dk.hex(), expected_hex)


def create_access_token(user_id: str, username: str) -> str:
    payload = {
        "sub": user_id,
        "username": username,
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    if jwt is not None:
        return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)

    # Pure-Python HS256 fallback if PyJWT is absent
    header_b64 = base64.urlsafe_b64encode(b'{"alg":"HS256","typ":"JWT"}').rstrip(b"=").decode()
    body_b64 = base64.urlsafe_b64encode(json.dumps(payload).encode()).rstrip(b"=").decode()
    sig = hmac.new(JWT_SECRET.encode(), f"{header_b64}.{body_b64}".encode(), hashlib.sha256).digest()
    sig_b64 = base64.urlsafe_b64encode(sig).rstrip(b"=").decode()
    return f"{header_b64}.{body_b64}.{sig_b64}"


def decode_access_token(token: str) -> dict:
    if jwt is not None:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])

    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Invalid token")
    header_b64, body_b64, sig_b64 = parts
    expected = hmac.new(
        JWT_SECRET.encode(), f"{header_b64}.{body_b64}".encode(), hashlib.sha256
    ).digest()
    expected_b64 = base64.urlsafe_b64encode(expected).rstrip(b"=").decode()
    if not hmac.compare_digest(sig_b64, expected_b64):
        raise ValueError("Invalid signature")
    padded = body_b64 + "=" * (-len(body_b64) % 4)
    payload = json.loads(base64.urlsafe_b64decode(padded))
    if payload.get("exp", 0) < time.time():
        raise ValueError("Token expired")
    return payload


def _fetch_safe_user(user_id: str) -> Optional[dict]:
    conn = get_db()
    row = conn.execute(
        "SELECT id, username, display_name, home_city, preferred_language, avatar_url, created_at FROM users WHERE id = ?",
        (user_id,),
    ).fetchone()
    conn.close()
    return dict(row) if row else None


def get_optional_user(authorization: Optional[str] = Header(None)) -> Optional[dict]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    if not token:
        return None
    try:
        payload = decode_access_token(token)
        user_id = payload.get("sub")
        if not user_id:
            return None
        return _fetch_safe_user(user_id)
    except Exception:
        return None


def get_current_user(user: Optional[dict] = Depends(get_optional_user)) -> dict:
    if user is None:
        raise HTTPException(status_code=401, detail="Authentication required. Please sign in.")
    return user
