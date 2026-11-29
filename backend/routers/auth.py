

import json
import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from auth_utils import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from db import get_db

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=32, pattern="^[a-zA-Z0-9_.-]+$")
    password: str = Field(..., min_length=6, max_length=128)
    display_name: str = Field(..., min_length=2, max_length=60)
    home_city: str = Field(default="Ahmedabad", min_length=2, max_length=50)
    preferred_language: str = Field(default="hi-IN")


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=32)
    password: str = Field(..., min_length=1, max_length=128)


class UpdateProfileRequest(BaseModel):
    display_name: Optional[str] = Field(None, min_length=2, max_length=60)
    home_city: Optional[str] = Field(None, min_length=2, max_length=50)
    preferred_language: Optional[str] = None
    avatar_url: Optional[str] = Field(None, max_length=200000)


@router.post("/register", status_code=201)
def register(req: RegisterRequest):
    uname = req.username.strip().lower()
    conn = get_db()
    existing = conn.execute("SELECT id FROM users WHERE LOWER(username) = ?", (uname,)).fetchone()
    if existing:
        conn.close()
        raise HTTPException(status_code=409, detail="Username already taken.")

    user_id = f"user-{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    pw_hash = hash_password(req.password)

    conn.execute(
        "INSERT INTO users VALUES (?,?,?,?,?,?,?,?)",
        (user_id, uname, req.display_name.strip(), req.home_city.strip(), req.preferred_language, pw_hash, now, ""),
    )
    conn.execute(
        "INSERT OR IGNORE INTO user_preferences VALUES (?,?,?,?,?,?,?)",
        (user_id, req.preferred_language, json.dumps(["en-IN"]), "pune", json.dumps(["Pune"]), json.dumps([]), 0.92),
    )
    conn.commit()
    user_row = conn.execute(
        "SELECT id, username, display_name, home_city, preferred_language, avatar_url, created_at FROM users WHERE id = ?",
        (user_id,),
    ).fetchone()
    conn.close()

    token = create_access_token(user_id, uname)
    return {"access_token": token, "token_type": "bearer", "user": dict(user_row)}


@router.post("/login")
def login(req: LoginRequest):
    uname = req.username.strip().lower()
    conn = get_db()
    row = conn.execute("SELECT * FROM users WHERE LOWER(username) = ?", (uname,)).fetchone()
    conn.close()
    if not row or not verify_password(req.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid username or password.")

    safe_user = {
        "id": row["id"],
        "username": row["username"],
        "display_name": row["display_name"],
        "home_city": row["home_city"],
        "preferred_language": row["preferred_language"],
        "avatar_url": row["avatar_url"] if "avatar_url" in row.keys() else "",
        "created_at": row["created_at"],
    }
    token = create_access_token(row["id"], row["username"])
    return {"access_token": token, "token_type": "bearer", "user": safe_user}


@router.get("/me")
def get_me(user: dict = Depends(get_current_user)):
    return user


@router.put("/me")
def update_me(req: UpdateProfileRequest, user: dict = Depends(get_current_user)):
    display_name = (req.display_name or user["display_name"]).strip()
    home_city = (req.home_city or user["home_city"]).strip()
    preferred_language = req.preferred_language or user["preferred_language"]
    avatar_url = req.avatar_url if req.avatar_url is not None else user.get("avatar_url", "")

    conn = get_db()
    conn.execute(
        "UPDATE users SET display_name = ?, home_city = ?, preferred_language = ?, avatar_url = ? WHERE id = ?",
        (display_name, home_city, preferred_language, avatar_url, user["id"]),
    )
    conn.commit()
    updated = conn.execute(
        "SELECT id, username, display_name, home_city, preferred_language, avatar_url, created_at FROM users WHERE id = ?",
        (user["id"],),
    ).fetchone()
    conn.close()
    return dict(updated)


@router.get("/users/search")
def search_users(q: str = Query("", max_length=40), user: dict = Depends(get_current_user)):
    conn = get_db()
    like = f"%{q.strip().lower()}%"
    rows = conn.execute(
        """
        SELECT id, username, display_name, home_city, preferred_language
        FROM users
        WHERE id != ? AND (LOWER(username) LIKE ? OR LOWER(display_name) LIKE ?)
        LIMIT 20
        """,
        (user["id"], like, like),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]
