

import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from typing import Optional
from auth_utils import get_optional_user
from cache import cache_get, cache_set
from db import get_db

router = APIRouter(prefix="/api/v1", tags=["intelligence"])


@router.get("/cities")
def list_cities():
    cached = cache_get("cities:all")
    if cached is not None:
        return cached
    conn = get_db()
    rows = conn.execute("SELECT * FROM cities").fetchall()
    conn.close()
    data = [dict(r) for r in rows]
    cache_set("cities:all", data, ttl_seconds=300)
    return data


@router.get("/fares")
def list_fares(
    city: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
):
    cache_key = f"fares:{(city or 'all').lower()}:{(q or '').lower()}"
    cached = cache_get(cache_key)
    if cached is not None:
        return cached

    conn = get_db()
    sql = "SELECT * FROM fare_benchmarks WHERE 1=1"
    params: list = []
    if city:
        sql += " AND LOWER(city_id) = LOWER(?)"
        params.append(city)
    if q:
        sql += " AND (LOWER(from_place) LIKE ? OR LOWER(to_place) LIKE ? OR LOWER(mode) LIKE ?)"
        like = f"%{q.lower()}%"
        params.extend([like, like, like])
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    data = [dict(r) for r in rows]
    cache_set(cache_key, data, ttl_seconds=120)
    return data


@router.get("/essentials")
def list_essentials(city: Optional[str] = Query("pune")):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM nearby_essentials WHERE LOWER(city_id) = LOWER(?)",
        (city or "pune",),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@router.get("/phrases")
def list_quick_phrases():
    cached = cache_get("phrases:all")
    if cached is not None:
        return cached
    conn = get_db()
    rows = conn.execute("SELECT * FROM quick_phrases").fetchall()
    conn.close()
    data = [dict(r) for r in rows]
    cache_set("phrases:all", data, ttl_seconds=300)
    return data


class AssistantRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=400)
    city_id: str = Field(default="pune")


def _log_assistant(user: Optional[dict], city_id: str, question: str, resp: dict) -> dict:
    conn = get_db()
    conn.execute(
        "INSERT INTO local_assistant_logs VALUES (?,?,?,?,?,?,?)",
        (
            f"alog-{uuid.uuid4().hex[:8]}",
            user["id"] if user else "guest",
            city_id,
            question,
            resp["answer_title"],
            resp["detail"],
            datetime.now(timezone.utc).isoformat(),
        ),
    )
    conn.commit()
    conn.close()
    return resp


@router.post("/assistant/ask")
def ask_assistant(req: AssistantRequest, user: Optional[dict] = Depends(get_optional_user)):
    q = req.question.lower()
    conn = get_db()

    # Check fare benchmarks in SQLite
    fares = conn.execute(
        "SELECT * FROM fare_benchmarks WHERE LOWER(city_id) = LOWER(?)",
        (req.city_id,),
    ).fetchall()
    essentials = conn.execute(
        "SELECT * FROM nearby_essentials WHERE LOWER(city_id) = LOWER(?)",
        (req.city_id,),
    ).fetchall()
    conn.close()

    # Grounded response matching
    if any(w in q for w in ["university", "college", "station", "auto", "fare", "kitna", "metro", "kothrud", "temple", "dadar", "indiranagar"]):
        matched = fares[0] if fares else None
        for f in fares:
            if f["to_place"].lower().split()[0] in q or f["from_place"].lower().split()[0] in q:
                matched = f
                break
        if matched:
            metro_text = f" · Metro: ₹{matched['metro_fare']} ({matched['duration_min'] + 5} min)." if matched["metro_fare"] else "."
            return _log_assistant(user, req.city_id, req.question, {
                "answer_title": f"Auto: ₹{matched['fare_min']}–₹{matched['fare_max']} ({matched['duration_min']} min){metro_text}",
                "detail": f"Route: {matched['from_place']} → {matched['to_place']} (~{matched['distance_km']} km). Tip: Ask the driver for meter rate near Gate 1.",
                "badge": "City-Wise Benchmark",
                "suggested_route_id": matched["id"],
                "actions": ["map", "voice"],
            })

    if any(w in q for w in ["medical", "pharmacy", "hospital", "doctor", "atm", "bank", "market"]):
        matched_ess = [
            dict(e)
            for e in essentials
            if e["category"].lower() in q or any(k in q for k in ["medical", "pharmacy"]) and e["category"] in ("Pharmacy", "Hospital")
        ]
        if not matched_ess:
            matched_ess = [dict(e) for e in essentials[:2]]
        top = matched_ess[0]
        return _log_assistant(user, req.city_id, req.question, {
            "answer_title": f"{top['name']} ({top['category']}) · {top['distance_label']} away",
            "detail": f"Located at {top['area']}. Reported hours: {top['hours_note']}. Verify locally if urgent.",
            "badge": "Nearby Essential",
            "actions": ["map", "voice"],
        })

    if any(w in q for w in ["mango", "tomato", "vegetable", "fruit", "price", "sabzi", "water"]):
        return _log_assistant(user, req.city_id, req.question, {
            "answer_title": "Mandai Market Benchmark: Tomatoes ₹35–₹45/kg · Alphonso Mango ₹450–₹650/doz",
            "detail": "Prices vary by morning mandi supply and grade. Check the Price Alerts tab for recent local quotes.",
            "badge": "Market Observation",
            "actions": ["alerts", "voice"],
        })

    return _log_assistant(user, req.city_id, req.question, {
        "answer_title": "Ask about auto fares, metro routes, nearby ATMs/medical stores, or market prices.",
        "detail": f"Currently showing grounded local data for {req.city_id.title()}. You can also switch to Voice Bridge to speak directly with a local.",
        "badge": "Safe Demo Mode",
        "actions": ["map", "voice"],
    })
