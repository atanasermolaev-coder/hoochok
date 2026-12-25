import httpx
import pytest
from kruchok.adapters.fact_sources import (
    extract_google,
    review_verdict,
    normalize_claim,
    publisher_articles,
    google_claims,
)
from kruchok.adapters.search import clean, search, SearchUnavailable
from kruchok.bootstrap import check
from kruchok.services.factcheck import compare
from kruchok.analysis.conditions import analyze_conditions
from kruchok.analysis.advertising import review_advertising

CLAIM = "The Moon is made of green cheese."


def sample(
    claim=CLAIM,
    rating="False",
    publisher="Synthetic Test Publisher",
    url="https://example.org/review",
):
    return {
        "claims": [
            {
                "text": claim,
                "claimant": "Test speaker",
                "claimDate": "2025-01-01T00:00:00Z",
                "claimReview": [
                    {
                        "publisher": {"name": publisher},
                        "url": url,
                        "title": "TEST ONLY",
                        "reviewDate": "2025-01-03T00:00:00Z",
                        "textualRating": rating,
                    }
                ],
            }
        ]
    }


@pytest.mark.parametrize(
    "rating,expected",
    [
        ("False", "contradicted"),
        ("True", "supported"),
        ("Half True", "partially_supported"),
        ("Misleading", "unverified"),
        ("Not enough evidence", "unverified"),
        ("Mostly False", "unverified"),
        ("", "unverified"),
    ],
)
def test_exact_claim_review(rating, expected):
    src = extract_google(sample(rating=rating), CLAIM, clean)
    v, e, msg = review_verdict(CLAIM, src)
    assert v == expected
    assert bool(e) == (expected != "unverified")
    assert src[0]["review"]["rating"] == (rating or "Не указана")


@pytest.mark.parametrize(
    "different",
    [
        "The Moon is not made of green cheese.",
        "The Moon is made of cheese.",
        "The Moon is made of green cheese in 2024.",
        "The Moon is made of green cheese, and it is edible.",
        "The Moon is made of green cheese? Really?",
    ],
)
def test_no_semantic_overclaim(different):
    src = extract_google(sample(), different, clean)
    assert src[0]["review"]["match"] == "related"
    assert review_verdict(different, src)[0] == "unverified"


def test_conflicting_reviews():
    src = extract_google(sample(rating="False"), CLAIM, clean) + extract_google(
        sample(
            rating="True",
            publisher="Second TEST Publisher",
            url="https://example.net/review",
        ),
        CLAIM,
        clean,
    )
    assert review_verdict(CLAIM, src)[0] == "unverified"
    assert len(review_verdict(CLAIM, src)[1]) == 2


def test_exact_numeric_distinctions():
    assert normalize_claim("Price 4.5%") != normalize_claim("Price 45%")
    assert normalize_claim("Cost -10") != normalize_claim("Cost 10")
    assert normalize_claim(" THE Moon is made of green cheese.") == normalize_claim(
        CLAIM
    )


def test_google_optional_authenticated(monkeypatch):
    monkeypatch.setenv("GOOGLE_FACTCHECK_API_KEY", "TEST_ONLY_KEY")

    def handler(req):
        assert req.url.host == "factchecktools.googleapis.com"
        assert req.headers["X-Goog-Api-Key"] == "TEST_ONLY_KEY"
        assert "key" not in req.url.params
        assert req.url.params["query"] == CLAIM
        return httpx.Response(200, json=sample())

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        src = google_claims(client, CLAIM, clean)
        assert review_verdict(CLAIM, src)[0] == "contradicted"


def test_google_no_key_no_call(monkeypatch):
    monkeypatch.delenv("GOOGLE_FACTCHECK_API_KEY", raising=False)
    with httpx.Client(
        transport=httpx.MockTransport(lambda r: pytest.fail("API called without key"))
    ) as c:
        assert google_claims(c, CLAIM, clean) == []


def test_publisher_article_never_verdict():
    def handler(req):
        assert req.url.host == "www.factcheck.org"
        return httpx.Response(
            200,
            json=[
                {
                    "title": {"rendered": "False assertion"},
                    "link": "https://www.factcheck.org/test/",
                    "excerpt": {"rendered": "This claim is false"},
                    "date": "2025-01-01",
                }
            ],
        )

    with httpx.Client(transport=httpx.MockTransport(handler)) as c:
        src = publisher_articles(c, "FactCheck.org", CLAIM, clean)
    assert (
        src[0]["source_kind"] == "publisher_article"
        and review_verdict(CLAIM, src)[0] == "unverified"
    )


def test_api_verdict_changes_only_review(monkeypatch):
    src = extract_google(sample(), CLAIM, clean)
    monkeypatch.setattr("kruchok.bootstrap.search", lambda q: (src, []))
    assert check(CLAIM, allow_search=True)["verdict"] == "contradicted"
    assert check(CLAIM, allow_search=False)["verdict"] == "unverified"
    assert check(CLAIM, mode="search", allow_search=True)["verdict"] == "unverified"
    assert check(CLAIM, mode="compare", allow_search=True)["verdict"] == "unverified"


def test_user_cannot_inject_review():
    src = extract_google(sample(), CLAIM, clean)
    assert check(CLAIM, sources=src)["verdict"] == "unverified"


def test_missing_publisher_no_verdict():
    assert (
        review_verdict(CLAIM, extract_google(sample(publisher=""), CLAIM, clean))[0]
        == "unverified"
    )


def test_bad_url_ignored():
    assert extract_google(sample(url="javascript:alert(1)"), CLAIM, clean) == []


@pytest.mark.parametrize(
    "text",
    [
        "Через 7 дней — 299 рублей в месяц.",
        "Подписка стоит 499 ₽/мес.",
        "$9.99 per month",
        "15 USD per year",
    ],
)
def test_recurring_new(text):
    assert next(
        c
        for c in analyze_conditions(text, "purchase")["categories"]
        if c["code"] == "recurring"
    )["found"]


@pytest.mark.parametrize(
    "text", ["Гарантия 12 месяцев", "Цена 499 рублей", "Доставка за 7 дней"]
)
def test_recurring_negative(text):
    assert not next(
        c
        for c in analyze_conditions(text, "purchase")["categories"]
        if c["code"] == "recurring"
    )["found"]


def test_negation_compare():
    a = {
        "url": "https://example.org/a",
        "snippet": "В исследовании эффективность лекарства составила 40%.",
    }
    b = {
        "url": "https://example.net/b",
        "snippet": "В исследовании эффективность лекарства не составила 40%.",
    }
    assert "возможное противоречие" in compare([a, b])[0]["relation"]


def test_ad_superlative():
    assert any(
        x["kind"] == "Сравнительное обещание"
        for x in review_advertising("Самый безопасный продукт на рынке")
    )


def test_vague_study_not_method():
    assert not review_advertising("Эффективность 99% по исследованию")[0][
        "provided_hint"
    ]
    assert review_advertising("Эффективность 99%, выборка 400 человек")[0][
        "provided_hint"
    ]


def test_google_failed_one_provider_does_not_prevent_public_search(monkeypatch):
    monkeypatch.setenv("GOOGLE_FACTCHECK_API_KEY", "TEST_ONLY_KEY")

    def handler(req):
        if req.url.host == "factchecktools.googleapis.com":
            return httpx.Response(403, json={"error": "test only"})
        if req.url.host in ("www.factcheck.org", "chequeado.com"):
            return httpx.Response(200, json=[])
        if req.url.host.endswith("wikipedia.org"):
            return httpx.Response(200, json={"query": {"search": []}})
        return httpx.Response(200, json={"message": {"items": []}})

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        src, errors = search(CLAIM, client)
    assert src == [] and errors == ["Google Fact Check Tools"]
