

import json
import os
import time
from typing import Any, Optional

try:
    import redis  # type: ignore
except ImportError:
    redis = None  # type: ignore

REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")

_memory_store: dict[str, tuple[float, str]] = {}
_redis_client: Any = None
_redis_checked = False


def _get_redis():
    global _redis_client, _redis_checked
    if _redis_checked:
        return _redis_client
    _redis_checked = True
    if redis is None:
        return None
    try:
        client = redis.Redis.from_url(
            REDIS_URL,
            decode_responses=True,
            socket_connect_timeout=0.5,
            socket_timeout=0.5,
        )
        client.ping()
        _redis_client = client
    except Exception:
        _redis_client = None
    return _redis_client


def cache_get(key: str) -> Optional[Any]:
    client = _get_redis()
    if client is not None:
        try:
            raw = client.get(key)
            if raw is not None:
                return json.loads(raw)
        except Exception:
            pass

    entry = _memory_store.get(key)
    if entry is not None:
        expires_at, raw = entry
        if time.time() < expires_at:
            return json.loads(raw)
        _memory_store.pop(key, None)
    return None


def cache_set(key: str, value: Any, ttl_seconds: int = 120) -> None:
    raw = json.dumps(value)
    client = _get_redis()
    if client is not None:
        try:
            client.setex(key, ttl_seconds, raw)
            return
        except Exception:
            pass

    _memory_store[key] = (time.time() + ttl_seconds, raw)


def cache_status() -> str:
    # In Docker, Redis is shared across backend-1 and backend-2.
    # memory-ttl-single-instance is strictly for single-process local dev when Redis is offline.
    return "redis" if _get_redis() is not None else "memory-ttl-single-instance"
