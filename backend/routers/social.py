

import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from auth_utils import get_current_user, get_optional_user
from db import get_db

router = APIRouter(prefix="/api/v1", tags=["social"])


# ── Saved Routes ──
class SaveRouteRequest(BaseModel):
    city_id: str = Field(default="pune")
    from_place: str = Field(..., min_length=2, max_length=100)
    to_place: str = Field(..., min_length=2, max_length=100)
    notes: str = Field(default="", max_length=200)


@router.get("/routes")
def list_saved_routes(user: dict = Depends(get_current_user)):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM saved_routes WHERE user_id = ? ORDER BY created_at DESC",
        (user["id"],),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@router.post("/routes", status_code=201)
def create_saved_route(req: SaveRouteRequest, user: dict = Depends(get_current_user)):
    route_id = f"route-{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    conn = get_db()
    conn.execute(
        "INSERT INTO saved_routes VALUES (?,?,?,?,?,?,?)",
        (route_id, user["id"], req.city_id.lower(), req.from_place.strip(), req.to_place.strip(), req.notes.strip(), now),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM saved_routes WHERE id = ?", (route_id,)).fetchone()
    conn.close()
    return dict(row)


@router.delete("/routes/{route_id}")
def delete_saved_route(route_id: str, user: dict = Depends(get_current_user)):
    conn = get_db()
    cur = conn.execute(
        "DELETE FROM saved_routes WHERE id = ? AND user_id = ?",
        (route_id, user["id"]),
    )
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        raise HTTPException(status_code=404, detail="Route not found")
    return {"deleted": route_id}


# ── Voice History & Assistant Logs ──
@router.get("/history/voice")
def get_voice_history(user: dict = Depends(get_current_user)):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM voice_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 30",
        (user["id"],),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@router.get("/history/assistant")
def get_assistant_history(user: dict = Depends(get_current_user)):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM local_assistant_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 30",
        (user["id"],),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


# ── Friends & Family Connections ──
class FriendRequestBody(BaseModel):
    recipient_username: str = Field(..., min_length=2, max_length=32)
    relation_type: str = Field(default="Friend", pattern="^(Friend|Family|Local Guide)$")


class FriendRespondBody(BaseModel):
    action: str = Field(..., pattern="^(accept|reject)$")


@router.get("/friends")
def list_friends(user: dict = Depends(get_current_user)):
    conn = get_db()
    rows = conn.execute(
        """
        SELECT fc.id, fc.requester_id, fc.recipient_id, fc.relation_type, fc.status, fc.created_at,
               u1.username AS requester_username, u1.display_name AS requester_name, u1.home_city AS requester_city,
               u2.username AS recipient_username, u2.display_name AS recipient_name, u2.home_city AS recipient_city
        FROM friend_connections fc
        JOIN users u1 ON u1.id = fc.requester_id
        JOIN users u2 ON u2.id = fc.recipient_id
        WHERE fc.requester_id = ? OR fc.recipient_id = ?
        ORDER BY fc.created_at DESC
        """,
        (user["id"], user["id"]),
    ).fetchall()
    conn.close()

    results = []
    for r in rows:
        is_incoming = r["recipient_id"] == user["id"]
        results.append({
            "id": r["id"],
            "direction": "incoming" if is_incoming else "outgoing",
            "peer_id": r["requester_id"] if is_incoming else r["recipient_id"],
            "peer_username": r["requester_username"] if is_incoming else r["recipient_username"],
            "peer_name": r["requester_name"] if is_incoming else r["recipient_name"],
            "peer_city": r["requester_city"] if is_incoming else r["recipient_city"],
            "relation_type": r["relation_type"],
            "status": r["status"],
            "created_at": r["created_at"],
        })
    return results


@router.post("/friends/request", status_code=201)
def send_friend_request(req: FriendRequestBody, user: dict = Depends(get_current_user)):
    uname = req.recipient_username.strip().lower()
    conn = get_db()
    target = conn.execute("SELECT id, username, display_name FROM users WHERE LOWER(username) = ?", (uname,)).fetchone()
    if not target:
        conn.close()
        raise HTTPException(status_code=404, detail="User not found.")
    if target["id"] == user["id"]:
        conn.close()
        raise HTTPException(status_code=400, detail="Cannot connect with yourself.")

    existing = conn.execute(
        """
        SELECT id FROM friend_connections
        WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)
        """,
        (user["id"], target["id"], target["id"], user["id"]),
    ).fetchone()
    if existing:
        conn.close()
        raise HTTPException(status_code=409, detail="Connection already exists.")

    conn_id = f"conn-{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    conn.execute(
        "INSERT INTO friend_connections VALUES (?,?,?,?,?,?)",
        (conn_id, user["id"], target["id"], req.relation_type, "pending", now),
    )
    conn.commit()
    conn.close()
    return {"id": conn_id, "status": "pending", "peer_username": target["username"], "peer_name": target["display_name"], "relation_type": req.relation_type}


@router.post("/friends/{conn_id}/respond")
def respond_friend_request(conn_id: str, req: FriendRespondBody, user: dict = Depends(get_current_user)):
    conn = get_db()
    row = conn.execute("SELECT * FROM friend_connections WHERE id = ?", (conn_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Connection not found.")
    if row["recipient_id"] != user["id"]:
        conn.close()
        raise HTTPException(status_code=403, detail="Only the recipient can respond to this request.")

    new_status = "accepted" if req.action == "accept" else "rejected"
    conn.execute("UPDATE friend_connections SET status = ? WHERE id = ?", (new_status, conn_id))
    conn.commit()
    conn.close()
    return {"id": conn_id, "status": new_status}


# ── Communities & Q&A ──
class CreateCommunityBody(BaseModel):
    name: str = Field(..., min_length=3, max_length=80)
    city_id: str = Field(default="pune")
    category: str = Field(default="Travel", max_length=30)
    description: str = Field(..., min_length=5, max_length=250)


class CreatePostBody(BaseModel):
    title: str = Field(..., min_length=3, max_length=120)
    body: str = Field(..., min_length=3, max_length=600)
    is_question: bool = True


@router.get("/communities")
def list_communities(city: Optional[str] = Query(None), user: Optional[dict] = Depends(get_optional_user)):
    conn = get_db()
    sql = "SELECT * FROM communities"
    params: list = []
    if city:
        sql += " WHERE LOWER(city_id) = LOWER(?)"
        params.append(city)
    sql += " ORDER BY member_count DESC, created_at DESC"
    rows = conn.execute(sql, params).fetchall()

    joined_ids: set[str] = set()
    if user:
        mrows = conn.execute(
            "SELECT community_id FROM community_members WHERE user_id = ?",
            (user["id"],),
        ).fetchall()
        joined_ids = {m["community_id"] for m in mrows}
    conn.close()

    return [{**dict(r), "joined": r["id"] in joined_ids} for r in rows]


@router.post("/communities", status_code=201)
def create_community(req: CreateCommunityBody, user: dict = Depends(get_current_user)):
    comm_id = f"comm-{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    conn = get_db()
    conn.execute(
        "INSERT INTO communities VALUES (?,?,?,?,?,?,?,?)",
        (comm_id, req.name.strip(), req.city_id.lower(), req.category.strip(), req.description.strip(), user["id"], 1, now),
    )
    conn.execute("INSERT OR IGNORE INTO community_members VALUES (?,?,?)", (comm_id, user["id"], now))
    conn.commit()
    row = conn.execute("SELECT * FROM communities WHERE id = ?", (comm_id,)).fetchone()
    conn.close()
    return {**dict(row), "joined": True}


@router.post("/communities/{comm_id}/join")
def join_community(comm_id: str, user: dict = Depends(get_current_user)):
    conn = get_db()
    comm = conn.execute("SELECT * FROM communities WHERE id = ?", (comm_id,)).fetchone()
    if not comm:
        conn.close()
        raise HTTPException(status_code=404, detail="Community not found.")

    existing = conn.execute(
        "SELECT 1 FROM community_members WHERE community_id = ? AND user_id = ?",
        (comm_id, user["id"]),
    ).fetchone()
    if not existing:
        now = datetime.now(timezone.utc).isoformat()
        conn.execute("INSERT INTO community_members VALUES (?,?,?)", (comm_id, user["id"], now))
        conn.execute("UPDATE communities SET member_count = member_count + 1 WHERE id = ?", (comm_id,))
        conn.commit()
    updated = conn.execute("SELECT * FROM communities WHERE id = ?", (comm_id,)).fetchone()
    conn.close()
    return {**dict(updated), "joined": True}


@router.get("/communities/{comm_id}/posts")
def list_community_posts(comm_id: str):
    conn = get_db()
    rows = conn.execute(
        "SELECT * FROM community_posts WHERE community_id = ? ORDER BY upvotes DESC, created_at DESC",
        (comm_id,),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@router.post("/communities/{comm_id}/posts", status_code=201)
def create_community_post(comm_id: str, req: CreatePostBody, user: dict = Depends(get_current_user)):
    conn = get_db()
    comm = conn.execute("SELECT id FROM communities WHERE id = ?", (comm_id,)).fetchone()
    if not comm:
        conn.close()
        raise HTTPException(status_code=404, detail="Community not found.")

    post_id = f"post-{uuid.uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    conn.execute(
        "INSERT INTO community_posts VALUES (?,?,?,?,?,?,?,?,?)",
        (post_id, comm_id, user["id"], user["display_name"], req.title.strip(), req.body.strip(), 1 if req.is_question else 0, 1, now),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM community_posts WHERE id = ?", (post_id,)).fetchone()
    conn.close()
    return dict(row)


@router.post("/communities/posts/{post_id}/upvote")
def upvote_community_post(post_id: str, user: dict = Depends(get_current_user)):
    conn = get_db()
    row = conn.execute("SELECT * FROM community_posts WHERE id = ?", (post_id,)).fetchone()
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Post not found.")

    now = datetime.now(timezone.utc).isoformat()
    cur = conn.execute(
        "INSERT OR IGNORE INTO post_upvotes (post_id, user_id, created_at) VALUES (?,?,?)",
        (post_id, user["id"], now),
    )
    if cur.rowcount == 0:
        conn.close()
        raise HTTPException(status_code=409, detail="You have already upvoted this post.")

    conn.execute("UPDATE community_posts SET upvotes = upvotes + 1 WHERE id = ?", (post_id,))
    conn.commit()
    updated = conn.execute("SELECT * FROM community_posts WHERE id = ?", (post_id,)).fetchone()
    conn.close()
    return dict(updated)
