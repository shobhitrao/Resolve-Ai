import hashlib
import hmac
import time
from fastapi import Request, status
from fastapi.responses import JSONResponse
from app.core.config import get_settings

MAX_SIGNATURE_AGE_SECONDS = 300


def sign_internal_payload(secret: str, timestamp: str, body: bytes) -> str:
    """Compute HMAC-SHA256 signature over `<timestamp>.<body>`."""
    message = f"{timestamp}.".encode("utf-8") + body
    return hmac.new(secret.encode("utf-8"), message, hashlib.sha256).hexdigest()


async def internal_hmac_middleware(request: Request, call_next):
    """Protect all /api/v1/* endpoints with fresh HMAC-SHA256 verification.

    Reading `await request.body()` in HTTP middleware caches the raw bytes on
    Starlette's Request object so downstream JSON and multipart Form/File
    handlers can consume it cleanly without `Stream consumed` errors.
    """
    if not request.url.path.startswith("/api/v1"):
        return await call_next(request)

    ts_header = request.headers.get("x-resolveai-timestamp")
    sig_header = request.headers.get("x-resolveai-signature")
    if not ts_header or not sig_header:
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"detail": "Missing internal service authentication headers."},
        )

    try:
        ts = int(ts_header)
    except ValueError:
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"detail": "Invalid service timestamp header."},
        )

    if abs(int(time.time()) - ts) > MAX_SIGNATURE_AGE_SECONDS:
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"detail": "Expired internal service signature."},
        )

    body = await request.body()
    expected = sign_internal_payload(get_settings().ai_internal_secret, ts_header, body)
    if not hmac.compare_digest(expected, sig_header):
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"detail": "Invalid internal service signature."},
        )

    return await call_next(request)
