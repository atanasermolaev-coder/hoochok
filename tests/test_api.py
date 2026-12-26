from pathlib import Path
import pytest, httpx
from fastapi.testclient import TestClient
from kruchok.api import app
from kruchok.adapters.search import search, SearchUnavailable

ROOT = Path(__file__).resolve().parents[1]
c = TestClient(app)


@pytest.mark.parametrize(
    "path",
    [
        "/health",
        "/api/v1/health",
        "/model-info",
        "/api/v1/model-info",
        "/taxonomy",
        "/api/v1/taxonomy",
        "/",
        "/demo/pressure.png",
        "/demo/shop.html",
    ],
)
def test_get(path):
    r = c.get(path)
    assert r.status_code == 200 and r.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("path", ["/api/v1/analyze", "/api/v1/scan"])
def test_upload(path):
    r = c.post(
        path,
        files={
            "file": ("a.png", (ROOT / "demo/pressure.png").read_bytes(), "image/png")
        },
    )
    assert r.status_code == 200 and r.json()["awmi"] > 0


def test_raw():
    r = c.post(
        "/api/v1/analyze",
        content=(ROOT / "demo/neutral.png").read_bytes(),
        headers={"Content-Type": "image/png"},
    )
    assert r.status_code == 200 and r.json()["awmi"] == 0


@pytest.mark.parametrize(
    "data,expected", [(b"a", 422), (b"", 422), (b"a" * (8 * 1024 * 1024 + 1), 413)]
)
def test_bad_image(data, expected):
    assert (
        c.post(
            "/api/v1/analyze", content=data, headers={"Content-Type": "image/png"}
        ).status_code
        == expected
    )


def test_multipart_missing():
    assert c.post("/api/v1/scan", files={"x": ("x", b"123")}).status_code == 400


def test_multipart_multiple():
    assert (
        c.post(
            "/api/v1/scan", files=[("file", ("a", b"1")), ("image", ("b", b"2"))]
        ).status_code
        == 400
    )


def test_ocr_error(monkeypatch):
    from kruchok.adapters.ocr import OcrError

    def fail(_):
        raise OcrError("OCR недоступен")

    from kruchok.bootstrap import get_scan_service

    monkeypatch.setattr(get_scan_service(), "analyze", fail)
    assert c.post("/api/v1/scan", content=b"x").status_code == 503


@pytest.mark.parametrize("path", ["/text", "/conditions", "/privacy"])
def test_text_api(path):
    assert (
        c.post(
            "/api/v1" + path, json={"text": "Только сегодня. Автоматическое продление."}
        ).status_code
        == 200
    )


@pytest.mark.parametrize(
    "body", [{}, {"text": ""}, {"text": "x" * 20001}, {"text": None}]
)
def test_invalid_text(body):
    assert c.post("/api/v1/text", json=body).status_code == 422


@pytest.mark.parametrize(
    "body",
    [
        {"claim": "", "mode": "verify"},
        {"claim": "abc", "mode": "fake"},
        {"claim": "password: secret", "allow_search": True},
        {"claim": "test@example.com", "allow_search": True},
        {"claim": "1234567890123456", "allow_search": True},
        {"claim": "abc", "allow_search": "true"},
    ],
)
def test_check_invalid(body):
    assert c.post("/api/v1/check", json=body).status_code == 422


def test_check_unverified():
    r = c.post("/api/v1/check", json={"claim": "Невероятное утверждение"})
    assert r.status_code == 200 and r.json()["verdict"] == "unverified"


def test_bad_origin():
    assert (
        c.post(
            "/api/v1/check",
            headers={"Origin": "https://evil.org"},
            json={"claim": "hi"},
        ).status_code
        == 403
    )


def test_bad_host():
    assert c.get("/health", headers={"Host": "evil.org"}).status_code == 403


def test_extension_cors():
    r = c.options(
        "/api/v1/check",
        headers={"Origin": "chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"},
    )
    assert r.status_code == 200 and r.headers["access-control-allow-origin"].startswith(
        "chrome-extension://"
    )


def test_sanitized_validation():
    r = c.post("/api/v1/check", json={"claim": "some secret", "mode": "bad"})
    assert r.status_code == 422 and "some secret" not in r.text


def test_search_mock(monkeypatch):
    monkeypatch.delenv("GOOGLE_FACTCHECK_API_KEY", raising=False)

    def handler(req):
        if req.url.host.endswith("wikipedia.org"):
            return httpx.Response(
                200,
                json={
                    "query": {
                        "pages": [
                            {
                                "title": "Test",
                                "pageid": 123,
                                "index": 1,
                                "extract": "A test is an examination.",
                            }
                        ]
                    }
                },
            )
        if "wp-json" in str(req.url):
            return httpx.Response(
                200,
                json=[
                    {
                        "title": {"rendered": "Example article"},
                        "link": f"https://{req.url.host}/review",
                        "date": "2025-01-01",
                        "excerpt": {"rendered": "<p>Article</p>"},
                    }
                ],
            )
        return httpx.Response(
            200,
            json={
                "message": {
                    "items": [
                        {
                            "DOI": "10.1234/abc",
                            "title": ["A test paper"],
                            "author": [{"given": "A", "family": "B"}],
                            "published": {"date-parts": [[2020]]},
                            "abstract": "<p>Text</p>",
                        }
                    ]
                }
            },
        )

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        src, errors = search("test", client)
    assert (
        len(src) == 3
        and not errors
        and any(
            s["provider"] == "Википедия" and s["snippet"].startswith("A test")
            for s in src
        )
        and any(s["url"].startswith("https://doi.org/") for s in src)
        and len([s for s in src if s["source_kind"] == "publisher_article"]) == 1
    )


def test_search_error():
    with httpx.Client(
        transport=httpx.MockTransport(lambda r: httpx.Response(503))
    ) as client:
        with pytest.raises(SearchUnavailable):
            search("test", client)


def test_advertising_mode():
    r = c.post(
        "/api/v1/check",
        json={
            "claim": "На 50% быстрее",
            "mode": "advertising",
            "origin": {"url": "https://example.org"},
        },
    )
    assert r.status_code == 200 and len(r.json()["advertising_review"]) >= 2
    assert r.json()["origin"]["url"] == "https://example.org"
