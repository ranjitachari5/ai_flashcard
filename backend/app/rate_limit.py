import math
import os
import threading
import time
from collections import defaultdict, deque
from fastapi import HTTPException, Request, status

_buckets: dict[str, deque[float]] = defaultdict(deque)
_lock = threading.Lock()


def _get_client_ip(request: Request) -> str:
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        return forwarded_for.split(",")[0].strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def clear_rate_limits() -> None:
    """Clear all in-memory rate limit buckets (useful in tests)."""
    with _lock:
        _buckets.clear()


def rate_limit(scope: str, max_requests: int, window_seconds: int = 60):
    """FastAPI dependency enforcing a sliding-window per-IP rate limit."""

    def dependency(request: Request) -> None:
        if os.getenv("RATE_LIMIT_ENABLED", "true").lower() == "false":
            return

        now = time.monotonic()
        cutoff = now - window_seconds
        key = f"{scope}:{_get_client_ip(request)}"

        with _lock:
            bucket = _buckets[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= max_requests:
                retry_after = max(1, math.ceil(window_seconds - (now - bucket[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Too many requests. Please try again in {retry_after}s.",
                    headers={"Retry-After": str(retry_after)},
                )

            bucket.append(now)

    return dependency
