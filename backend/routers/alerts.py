

import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field
from db import get_db

router = APIRouter(prefix="/api/v1/alerts", tags=["alerts"])


class CreateAlertRequest(BaseModel):
    city_id: str = Field(default="pune")
    category: str = Field(default="Auto")
    route_or_item: str = Field(..., min_length=2, max_length=120)
    quoted_amount: int = Field(..., gt=0, lt=50000)
    notes: Optional[str] = Field(default="")


class FeedbackRequest(BaseModel):
    action: str = Field(..., pattern="^(confirm|flag)$")


@router.get("")
def list_alerts(
    category: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
):
    conn = get_db()
    sql = "SELECT * FROM price_alerts WHERE 1=1"
    params: list = []
    if category and category != "All":
        sql += " AND LOWER(category) = LOWER(?)"
        params.append(category)
    if city:
        sql += " AND LOWER(city_id) = LOWER(?)"
        params.append(city)
    sql += " ORDER BY created_at DESC"
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@router.post("", status_code=201)
def create_alert(req: CreateAlertRequest):
    alert_id = f"alert-{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    note_text = (req.notes or "").strip() or "Locally reported observation awaiting benchmark check."

    # Simple benchmark lookup hint
    benchmark = "City-wise benchmark"
    if req.category == "Auto":
        benchmark = "₹60–₹150 (Meter Est.)"
    elif req.category == "Vegetables":
        benchmark = "₹35–₹60"
    elif req.category == "Kirana":
        benchmark = "MRP Check"

    conn = get_db()
    conn.execute(
        "INSERT INTO price_alerts VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        (
            alert_id,
            req.city_id.lower(),
            req.category,
            req.route_or_item.strip(),
            req.quoted_amount,
            benchmark,
            note_text,
            "Reported",
            1,
            0,
            now,
        ),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM price_alerts WHERE id = ?", (alert_id,)).fetchone()
    conn.close()
    return dict(row)


@router.get("/{alert_id}")
def get_alert(alert_id: str):
    conn = get_db()
    row = conn.execute("SELECT * FROM price_alerts WHERE id = ?", (alert_id,)).fetchone()
    conn.close()
    if not row:
        raise HTTPException(status_code=404, detail="Alert not found")
    return dict(row)


@router.post("/{alert_id}/feedback")
def submit_feedback(alert_id: str, req: FeedbackRequest):
    conn = get_db()
    row = conn.execute("SELECT * FROM price_alerts WHERE id = ?", (alert_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Alert not found")

    confirmations = row["confirmations"]
    flags = row["flags"]
    status = row["status"]

    if req.action == "confirm":
        confirmations += 1
        if confirmations >= 3 and flags == 0:
            status = "Verified"
    elif req.action == "flag":
        flags += 1
        status = "Under Review"

    conn.execute(
        "UPDATE price_alerts SET confirmations = ?, flags = ?, status = ? WHERE id = ?",
        (confirmations, flags, status, alert_id),
    )
    conn.commit()
    updated = conn.execute("SELECT * FROM price_alerts WHERE id = ?", (alert_id,)).fetchone()
    conn.close()
    return dict(updated)
