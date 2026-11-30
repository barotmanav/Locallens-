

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

    fares = conn.execute(
        "SELECT * FROM fare_benchmarks WHERE LOWER(city_id) = LOWER(?)",
        (req.city_id,),
    ).fetchall()
    essentials = conn.execute(
        "SELECT * FROM nearby_essentials WHERE LOWER(city_id) = LOWER(?)",
        (req.city_id,),
    ).fetchall()
    alerts = conn.execute(
        "SELECT * FROM price_alerts WHERE LOWER(city_id) = LOWER(?) ORDER BY created_at DESC",
        (req.city_id,),
    ).fetchall()
    conn.close()

    # 1. VERIFIED INFORMATION: Require an actual route/landmark match (never blindly fall back to fares[0])
    city_lower = req.city_id.lower()
    matched_fare = None
    for f in fares:
        to_tokens = [t for t in f["to_place"].lower().split() if len(t) > 2 and t not in ("gate", "stand", "road", city_lower)]
        from_tokens = [t for t in f["from_place"].lower().split() if len(t) > 2 and t not in ("station", "gate", city_lower)]
        if any(t in q for t in to_tokens) or any(t in q for t in from_tokens):
            matched_fare = f
            break

    if matched_fare:
        metro_text = (
            f" · Metro: ₹{matched_fare['metro_fare']} ({matched_fare['duration_min'] + 5} min)."
            if matched_fare["metro_fare"]
            else "."
        )
        return _log_assistant(user, req.city_id, req.question, {
            "answer_title": f"Auto: ₹{matched_fare['fare_min']}–₹{matched_fare['fare_max']} ({matched_fare['duration_min']} min){metro_text}",
            "detail": f"Verified Route ({matched_fare['source_type']}): {matched_fare['from_place']} → {matched_fare['to_place']} (~{matched_fare['distance_km']} km).",
            "badge": "Verified Information",
            "suggested_route_id": matched_fare["id"],
            "actions": ["map", "voice"],
        })

    # 2. COMMUNITY-REPORTED INFORMATION: Match against price_alerts observations
    for a in alerts:
        item_tokens = [
            t for t in a["route_or_item"].lower().replace("→", " ").split()
            if len(t) > 3 and t not in ("station", "gate", "stand", "road", city_lower)
        ]
        if any(t in q for t in item_tokens) or (a["category"].lower() in q and a["category"].lower() != "auto"):
            badge = "Verified Information" if a["status"] == "Verified" else "Community-Reported"
            return _log_assistant(user, req.city_id, req.question, {
                "answer_title": f"{a['route_or_item']} · Quoted ₹{a['quoted_amount']} (Benchmark: {a['benchmark_range']})",
                "detail": f"Status: {a['status']} ({a['confirmations']} confirmations). {a['notes']}",
                "badge": badge,
                "actions": ["alerts", "voice"],
            })

    # 3. STATIC DEMONSTRATION DATA: Nearby essentials & sample market rates
    if any(w in q for w in ["medical", "pharmacy", "hospital", "doctor", "atm", "bank", "market"]):
        matched_ess = [
            dict(e)
            for e in essentials
            if e["category"].lower() in q or (any(k in q for k in ["medical", "pharmacy"]) and e["category"] in ("Pharmacy", "Hospital"))
        ]
        if matched_ess:
            top = matched_ess[0]
            return _log_assistant(user, req.city_id, req.question, {
                "answer_title": f"{top['name']} ({top['category']}) · {top['distance_label']} away",
                "detail": f"Sample demo directory at {top['area']} (Hours: {top['hours_note']}). Verify locally if urgent.",
                "badge": "Static Demo Data",
                "actions": ["map", "voice"],
            })

    if any(w in q for w in ["mango", "tomato", "vegetable", "fruit", "sabzi", "water"]):
        return _log_assistant(user, req.city_id, req.question, {
            "answer_title": "Sample Market Benchmark: Tomatoes ₹35–₹45/kg · Alphonso Mango ₹450–₹650/doz",
            "detail": "Static demonstration data for reference only. Check Price Alerts for live community reports.",
            "badge": "Static Demo Data",
            "actions": ["alerts", "voice"],
        })

    # 4. INFORMATION CURRENTLY UNAVAILABLE: Honest response instead of misleading fallback
    available_routes = ", ".join(f"{f['from_place']} → {f['to_place']}" for f in fares[:3]) or "none seeded"
    return _log_assistant(user, req.city_id, req.question, {
        "answer_title": f"Information currently unavailable for that specific query in {req.city_id.title()}.",
        "detail": f"Available verified routes in {req.city_id.title()}: {available_routes}. Use Voice Bridge to ask a local directly.",
        "badge": "Information Unavailable",
        "actions": ["map", "voice"],
    })
