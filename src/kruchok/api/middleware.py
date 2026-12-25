"""Local-only API access and bounded request handling."""

from fastapi import Request
from fastapi.responses import JSONResponse
from kruchok.config import MAX_BYTES, extra_hosts, extra_origins, allowed_extension_ids
import re


async def privacy_headers(request: Request, call_next):
    # Local-only browser origins; no credential storage. Extension has explicit host permission.
    if (
        request.url.hostname
        not in {"127.0.0.1", "localhost", "testserver", "::1"} | extra_hosts()
    ):
        return JSONResponse(
            {"detail": "Адрес не разрешён конфигурацией сервиса."}, status_code=403
        )
    origin = request.headers.get("origin", "")
    match = re.fullmatch(r"chrome-extension://([a-p]{32})", origin)
    uuid_origin = re.fullmatch(r"(?:safari-web-extension|moz-extension)://([0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12})", origin)
    extensions = {value.lower() for value in allowed_extension_ids()}
    extension_id = match.group(1) if match else uuid_origin.group(1).lower() if uuid_origin else ""
    ext_ok = bool(extension_id and (not extensions or extension_id in extensions))
    ok = (
        not origin
        or origin
        in {"http://127.0.0.1:8000", "http://localhost:8000"} | extra_origins()
        or ext_ok
    )
    if not ok and request.url.path.startswith("/api"):
        return JSONResponse(
            {"detail": "Недопустимый источник запроса."}, status_code=403
        )
    if request.method == "OPTIONS" and request.url.path.startswith("/api"):
        resp = JSONResponse({}, status_code=200)
    else:
        length = request.headers.get("content-length")
        if length and length.isdigit() and int(length) > MAX_BYTES + 65536:
            return JSONResponse({"detail": "Запрос слишком большой."}, status_code=413)
        resp = await call_next(request)
    resp.headers["Cache-Control"] = "no-store"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if not request.url.path.startswith(("/docs", "/redoc", "/openapi.json")):
        resp.headers["Content-Security-Policy"] = (
            "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'"
        )
    if origin and ok:
        resp.headers["Access-Control-Allow-Origin"] = origin
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type"
        resp.headers["Vary"] = "Origin"
    return resp


class JsonBodyLimit:
    """Bound JSON even without Content-Length, before FastAPI/Pydantic parses it."""

    def __init__(self, app, limit: int = 256 * 1024):
        self.app = app
        self.limit = limit

    async def __call__(self, scope, receive, send):
        path = scope.get("path", "")
        if (
            scope["type"] != "http"
            or scope.get("method") != "POST"
            or not path.startswith("/api/v1/")
            or path in ("/api/v1/analyze", "/api/v1/scan")
        ):
            return await self.app(scope, receive, send)
        body = bytearray()
        while True:
            msg = await receive()
            if msg["type"] == "http.disconnect":
                return
            if msg["type"] != "http.request":
                continue
            body.extend(msg.get("body", b""))
            if len(body) > self.limit:
                return await JSONResponse(
                    {"detail": "JSON-запрос слишком большой."},
                    status_code=413,
                    headers={"Cache-Control": "no-store"},
                )(scope, receive, send)
            if not msg.get("more_body", False):
                break
        first = True

        async def replay():
            nonlocal first
            if first:
                first = False
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        return await self.app(scope, replay, send)
