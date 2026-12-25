"""Regression tests for PR4/5/6/7/8 behavior; mock providers not real fact checks."""

from io import BytesIO
from unittest.mock import Mock
from pathlib import Path
import httpx
import numpy as np
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont
from kruchok.api import create_app
from kruchok.bootstrap import get_scan_service
from kruchok.domain.entities import (
    TextBlock,
    BlockKind,
    TechniqueScore,
    Cue,
    Publication,
    OcrLine,
    Verdict,
    FactResult,
    Evidence,
    Stance,
)
from kruchok.domain.ports import (
    NoTextFound,
    ModelUnavailable,
    SearchPort,
    SearchResponse,
    SearchUnavailable,
)
from kruchok.services.scan import ScanService
from kruchok.services.factcheck import FactChecker, compare
from kruchok.adapters.publications import (
    PublicSourceReader,
    SourceReadError,
    approved_url,
    parse_publication,
)
from kruchok.analysis.advertising import review_advertising
from kruchok.analysis.conditions import analyze_conditions


def white_png():
    out = BytesIO()
    Image.new("RGB", (100, 80), "white").save(out, "PNG")
    return out.getvalue()


def test_pr4_no_text_is_failure():
    with TestClient(create_app()) as c:
        response = c.post(
            "/api/v1/analyze",
            content=white_png(),
            headers={"Content-Type": "image/png"},
        )
    assert (
        response.status_code == 422
        and "Индекс не рассчитан" in response.json()["detail"]
    )
    assert "awmi" not in response.json()


def test_pr4_missing_model_fails_before_ocr():
    ocr = Mock()
    classifier = Mock()
    classifier.ready.return_value = False
    att = Mock()
    service = ScanService(ocr, classifier, att)
    with pytest.raises(ModelUnavailable):
        service.analyze(white_png())
    ocr.recognize.assert_not_called()


def test_pr5_scan_port_injection_and_timestamps():
    ocr = Mock()
    ocr.recognize.return_value = [
        OcrLine("Купить сейчас", (0, 0, 50, 40), 90, ("1", "1"))
    ]
    classifier = Mock()
    classifier.ready.return_value = True
    classifier.classify.return_value = []
    att = Mock()
    att.ready.return_value = True
    att.attention_map.return_value = np.ones((10, 10)) / 100
    att.render.return_value = "data:image/png;base64,FAKE"
    result = ScanService(ocr, classifier, att).analyze(white_png())
    assert result.awmi == 0 and result.blocks[0].kind == BlockKind.BUTTON_CANDIDATE
    assert (
        result.checked_at <= result.completed_at
        and result.to_dict()["completedAt"] == result.completed_at
    )
    assert 0 < result.blocks[0].attention <= 1
    classifier.classify.assert_called_once_with("Купить сейчас")


def test_pr5_duplicate_techniques_rejected():
    b = TextBlock("b1", "text", (0, 0, 1, 1), BlockKind.PARAGRAPH, 0.9)
    score = TechniqueScore(
        "K1", "name", 0.5, 0.4, (Cue(0, 4, "text"),), "rule", "why", "advice", "signal"
    )
    with pytest.raises(ValueError):
        b.score_with([score, score])
    b.score_with([score])
    assert (
        b.strength == 0.5
        and b.explain()["techniques"][0]["evidence"][0]["text"] == "text"
    )


ARTICLE = """<html><head><title>Test article</title><meta name="author" content="TEST author"><meta property="article:published_time" content="2026-01-01">
<script type="application/ld+json">{"@type":"ClaimReview","claimReviewed":"The example claim is true.","reviewRating":{"alternateName":"False"}}</script></head>
<body><nav>Ignore nav</nav><main><article><p>The example claim is true was tested in the original sample.</p><p><a href="https://example.org/study?track=2">Study</a> is the primary reference.</p><form><p>The example claim is true secret form</p></form></article></main></body></html>"""
URL = "https://www.factcheck.org/test-article/"


@pytest.mark.parametrize(
    "bad",
    [
        "http://www.factcheck.org/test",
        "https://127.0.0.1/test",
        "https://169.254.169.254/metadata",
        "https://localhost/a",
        "https://www.factcheck.org.evil.test/a",
        "https://www.factcheck.org@evil.test/a",
        "https://www.factcheck.org:8080/a",
        "https://www.factcheck.org/a?private=1",
        "https://www.factcheck.org/a#token",
        "file:///etc/passwd",
    ],
)
def test_source_reader_ssrf_allowlist(bad):
    with pytest.raises(SourceReadError):
        approved_url(bad)


def test_publication_extract_only_short_relevant_paragraphs_and_references():
    source = parse_publication(ARTICLE, URL, "The example claim is true.")
    assert (
        source.title == "Test article"
        and source.author == "TEST author"
        and source.date == "2026-01-01"
    )
    assert source.origins == ("https://example.org/study",)
    assert source.fragments and all(len(q) <= 180 for q in source.fragments)
    assert all("secret form" not in q for q in source.fragments)
    assert (
        source.source_kind == "claim_review"
        and source.review["mapped_verdict"] == "contradicted"
    )
    paraphrase = parse_publication(ARTICLE, URL, "The example claim is not true.")
    assert paraphrase.review is None


def test_reader_no_redirect_or_arbitrary_type():
    for response in (
        httpx.Response(302, headers={"Location": "https://127.0.0.1/"}),
        httpx.Response(
            200, headers={"content-type": "application/json"}, content=b"{}"
        ),
    ):
        with httpx.Client(
            transport=httpx.MockTransport(lambda req: response)
        ) as client:
            with pytest.raises(SourceReadError):
                PublicSourceReader(client).read(URL, "test claim")


def test_reader_explicit_public_article():
    calls = []

    def handler(req):
        calls.append(str(req.url))
        return httpx.Response(200, headers={"Content-Type": "text/html"}, text=ARTICLE)

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        r = PublicSourceReader(client).read(URL, "The example claim is true.")
    assert r.review and calls == [URL]  # claim itself not sent to publisher


class StaticSearch(SearchPort):
    def __init__(self, result):
        self.result = result
        self.calls = []

    def find(self, query):
        self.calls.append(query)
        return SearchResponse(self.result, [])


def test_pr6_fact_checker_source_and_verdict_from_real_schema():
    p = parse_publication(ARTICLE, URL, "The example claim is true.")
    search = StaticSearch([p])
    checker = FactChecker(search)
    result = checker.check("The example claim is true.", allow_search=True)
    assert (
        result["verdict"] == "contradicted"
        and result["evidence"][0]["stance"] == "contradicts"
    )
    assert result["evidence"][0]["url"] in {s["url"] for s in result["sources"]}
    assert result["checkedAt"] <= result["completedAt"]
    assert search.calls == ["The example claim is true."]
    assert (
        checker.check("The example claim is not true.", allow_search=True)["verdict"]
        == "unverified"
    )


def test_user_source_cannot_fake_review_and_requires_explicit_access():
    fake = parse_publication(ARTICLE, URL, "The example claim is true.").to_dict()
    reader = Mock()
    reader.read.return_value = Publication.from_dict(fake)
    checker = FactChecker(StaticSearch([]), reader)
    result = checker.check("The example claim is true.", sources=[fake])
    assert result["verdict"] == "unverified"
    reader.read.assert_not_called()
    result = checker.check(
        "The example claim is true.", origin={"url": URL}, allow_source_read=True
    )
    reader.read.assert_called_once_with(URL, "The example claim is true.")
    assert result["verdict"] == "contradicted" and result["origin"]["origins"] == [
        "https://example.org/study"
    ]


def test_pr6_missing_source_metadata_and_failed_search():
    checker = FactChecker(StaticSearch([]))
    r = checker.check(
        "test claim", origin={"url": "https://example.org"}, allow_search=True
    )
    assert r["verdict"] == "unverified" and any("автор" in w for w in r["warnings"])

    class Failure(SearchPort):
        def find(self, query):
            raise SearchUnavailable("temporarily unavailable")

    with pytest.raises(SearchUnavailable):
        FactChecker(Failure()).check("test claim", allow_search=True)


def test_pr5_evidence_must_reference_studied_publication():
    p = Publication("A", "https://example.org/a")
    other = Publication("B", "https://example.net/b")
    with pytest.raises(ValueError):
        FactResult(
            checked_at="a",
            completed_at="b",
            claim="x",
            verdict=Verdict.SUPPORTED,
            explanation="test",
            source=p,
            publications=[p],
            evidence=[Evidence("x", Stance.SUPPORTS, other, "test")],
        )


def test_shared_primary_link_and_dates():
    a = {
        "url": "https://example.org/a",
        "snippet": "This study included the same sample",
        "date": "2024",
        "origins": ["https://primary.test/report"],
    }
    b = {
        "url": "https://example.net/b",
        "snippet": "Another report describes the study",
        "date": "2025",
        "origins": ["https://primary.test/report"],
    }
    value = compare([a, b])[0]
    assert (
        value["common_origins"] == ["https://primary.test/report"]
        and "общая ссылка" in value["relation"]
        and value["dates_b"] == "2025"
    )


def test_numeric_difference_prioritised_over_duplicate():
    a = {
        "url": "https://example.org/a",
        "snippet": "The controlled study reported 30 percent improvement for the selected population.",
    }
    b = {
        "url": "https://example.net/b",
        "snippet": "The controlled study reported 40 percent improvement for the selected population.",
    }
    assert "числа" in compare([a, b])[0]["relation"]


def test_purchase_money_period_and_nullable_options():
    r = analyze_conditions("Через 7 дней — 299 рублей в месяц.", "purchase")
    q = next(c["quotes"][0] for c in r["categories"] if c["code"] == "recurring")
    assert "299" in q["amount_text"] and q["period_text"] and r["optionsRead"] is None
    assert r["terms"][0]["selected"] is None and r["checkedAt"] <= r["completedAt"]


def test_ad_evidence_per_statement():
    r = review_advertising(
        "Эффективность 99%. Через 5 дней эффект. Выборка 400 человек."
    )
    numeric = [a for a in r if a["kind"] == "Числовое обещание"]
    assert any("99%" in a["statement"] for a in numeric) and all(
        not a["provided_hint"] for a in numeric
    )
    item = review_advertising("Эффективность 99%, выборка 400 человек.")[0]
    assert item["sample_size"] == 400 and item["provided_hint"]


def test_json_limit_and_public_source_consent():
    with TestClient(create_app()) as c:
        r = c.post(
            "/api/v1/source", json={"url": URL, "claim": "test", "allow_read": False}
        )
        assert r.status_code == 422
        r = c.post(
            "/api/v1/source",
            json={
                "url": "https://127.0.0.1/private",
                "claim": "test",
                "allow_read": True,
            },
        )
        assert r.status_code == 422
        r = c.post(
            "/api/v1/check",
            content=b'{"claim":"' + b"x" * 300000 + b'"}',
            headers={"Content-Type": "application/json"},
        )
        assert r.status_code == 413
        schema = c.get("/openapi.json").json()
        assert (
            "ScanResponse" in schema["components"]["schemas"]
            and "FactResponse" in schema["components"]["schemas"]
        )


def test_production_hosts_explicit_not_wildcard(monkeypatch):
    monkeypatch.setenv("KRUCHOK_ALLOWED_HOSTS", "kruchok.example.org")
    monkeypatch.setenv("KRUCHOK_ALLOWED_ORIGINS", "https://kruchok.example.org")
    monkeypatch.setenv("KRUCHOK_EXTENSION_IDS", "a" * 32)
    with TestClient(create_app(), base_url="https://kruchok.example.org") as client:
        assert client.get("/health").status_code == 200
        assert (
            client.post(
                "/api/v1/text",
                headers={"Origin": "https://kruchok.example.org"},
                json={"text": "today only"},
            ).status_code
            == 200
        )
        assert (
            client.post(
                "/api/v1/text",
                headers={"Origin": "chrome-extension://" + "b" * 32},
                json={"text": "today only"},
            ).status_code
            == 403
        )
        assert (
            client.post(
                "/api/v1/text",
                headers={"Origin": "chrome-extension://" + "a" * 32},
                json={"text": "today only"},
            ).status_code
            == 200
        )
        assert (
            client.get("/health", headers={"Host": "bad.example.org"}).status_code
            == 403
        )
