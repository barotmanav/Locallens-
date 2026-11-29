

import json
from typing import List, Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from auth_utils import get_optional_user
from db import get_db

router = APIRouter(prefix="/api/v1/preferences", tags=["preferences"])


class UpdatePreferencesRequest(BaseModel):
    preferred_language: Optional[str] = None
    secondary_languages: Optional[List[str]] = None
    selected_city_id: Optional[str] = None
    favourite_cities: Optional[List[str]] = None
    saved_routes: Optional[List[str]] = None
    speech_rate: Optional[float] = None


def _serialize_prefs(row) -> dict:
    return {
        "id": row["id"],
        "preferred_language": row["preferred_language"],
        "secondary_languages": json.loads(row["secondary_languages"]),
        "selected_city_id": row["selected_city_id"],
        "favourite_cities": json.loads(row["favourite_cities"]),
        "saved_routes": json.loads(row["saved_routes"]),
        "speech_rate": row["speech_rate"],
    }


@router.get("")
def get_preferences(user: Optional[dict] = Depends(get_optional_user)):
    pref_id = user["id"] if user else "default-user"
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM user_preferences WHERE id = ?",
        (pref_id,),
    ).fetchone()
    if not row:
        row = conn.execute(
            "SELECT * FROM user_preferences WHERE id = 'default-user'"
        ).fetchone()
    conn.close()
    return _serialize_prefs(row)


@router.put("")
def update_preferences(req: UpdatePreferencesRequest, user: Optional[dict] = Depends(get_optional_user)):
    pref_id = user["id"] if user else "default-user"
    conn = get_db()
    row = conn.execute(
        "SELECT * FROM user_preferences WHERE id = ?",
        (pref_id,),
    ).fetchone()
    if not row:
        conn.execute(
            "INSERT OR IGNORE INTO user_preferences VALUES (?,?,?,?,?,?,?)",
            (pref_id, "hi-IN", json.dumps(["en-IN"]), "pune", json.dumps(["Pune"]), json.dumps([]), 0.92),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM user_preferences WHERE id = ?", (pref_id,)).fetchone()
    current = _serialize_prefs(row)

    preferred_language = req.preferred_language or current["preferred_language"]
    secondary_languages = (
        req.secondary_languages
        if req.secondary_languages is not None
        else current["secondary_languages"]
    )
    selected_city_id = req.selected_city_id or current["selected_city_id"]
    favourite_cities = (
        req.favourite_cities
        if req.favourite_cities is not None
        else current["favourite_cities"]
    )
    saved_routes = (
        req.saved_routes if req.saved_routes is not None else current["saved_routes"]
    )
    speech_rate = req.speech_rate if req.speech_rate is not None else current["speech_rate"]

    conn.execute(
        """
        UPDATE user_preferences
        SET preferred_language = ?, secondary_languages = ?, selected_city_id = ?,
            favourite_cities = ?, saved_routes = ?, speech_rate = ?
        WHERE id = ?
        """,
        (
            preferred_language,
            json.dumps(secondary_languages),
            selected_city_id,
            json.dumps(favourite_cities),
            json.dumps(saved_routes),
            speech_rate,
            pref_id,
        ),
    )
    conn.commit()
    updated = conn.execute(
        "SELECT * FROM user_preferences WHERE id = ?",
        (pref_id,),
    ).fetchone()
    conn.close()
    return _serialize_prefs(updated)
