"""Public publisher APIs and Google's documented ClaimReview search endpoint.

Publisher archive hits are articles, never automatic truth labels. Google is an
optional authenticated API; the key remains server-side and is never returned.
"""

from __future__ import annotations

import re

from kruchok.adapters.wikipedia import coverage, shorten, terms
from kruchok.config import google_enabled, google_key  # noqa: F401
from kruchok.analysis.evidence import (
    public_url,
    normalize_claim,
    RATINGS,
    publisher_query,
    review_verdict,
)

GOOGLE_ENDPOINT = "https://factchecktools.googleapis.com/v1alpha1/claims:search"
# Архивы редакций ищут только на своём языке, поэтому русское утверждение туда не отправляем.
PUBLISHERS = {
    "FactCheck.org": "https://www.factcheck.org/wp-json/wp/v2/posts",
    "Chequeado": "https://chequeado.com/wp-json/wp/v2/posts",
}


PUBLISHER_LANGUAGE = {"FactCheck.org": "en", "Chequeado": "es"}


def extract_google(response: dict, query: str, clean) -> list[dict]:
    if not isinstance(response, dict) or not isinstance(
        response.get("claims", []), list
    ):
        raise ValueError("Invalid ClaimReview response")
    results = []
    for item in response.get("claims", [])[:10]:
        if not isinstance(item, dict):
            continue
        reviewed = clean(item.get("text"))
        if not reviewed:
            continue
        for review in (item.get("claimReview") or [])[:5]:
            if not isinstance(review, dict):
                continue
            url = review.get("url", "")
            if not isinstance(url, str) or not public_url(url):
                continue
            rating = clean(review.get("textualRating"))
            pub = review.get("publisher") or {}
            author = clean(pub.get("name")) if isinstance(pub, dict) else ""
            exact = normalize_claim(reviewed) == normalize_claim(query)
            results.append(
                {
                    "title": clean(review.get("title")) or reviewed[:200],
                    "url": url,
                    "snippet": "",
                    "author": author or "Издатель не указан",
                    "date": clean(review.get("reviewDate"))[:10],
                    "provider": "Google Fact Check Tools",
                    "source_type": "опубликованный фактчек (ClaimReview)",
                    "source_kind": "claim_review",
                    "review": {
                        "claim": reviewed,
                        "rating": rating or "Не указана",
                        "publisher": author,
                        "claimant": clean(item.get("claimant")),
                        "claim_date": clean(item.get("claimDate"))[:10],
                        "match": "exact" if exact else "related",
                        "mapped_verdict": RATINGS.get(
                            normalize_claim(rating), "unverified"
                        ),
                    },
                }
            )
            if len(results) >= 20:
                return results
    return results


def google_claims(client, query: str, clean, language: str = "") -> list[dict]:
    key = google_key()
    if not key:
        return []
    # Header avoids including the key in URL/proxy access logs.
    response = client.get(
        GOOGLE_ENDPOINT,
        params={
            "query": query,
            "pageSize": 10,
            # По-русски отвечаем русскими разборами: остальные человек может не прочитать.
            **({"languageCode": language} if language else {}),
        },
        headers={"X-Goog-Api-Key": key, "Accept": "application/json"},
    )
    response.raise_for_status()
    return extract_google(response.json(), query, clean)


# Глаголы в разборе почти всегда другие: «бьёт» и «ударяет», «растут» и «становятся».
VERB = re.compile(
    r"(?:ет|ит|ют|ут|ат|ят|ал|ала|али|ел|ели|ил|ила|или|ыл|ыла|ться|тся|ать|ить|еть)$"
)


def main_words(claim: str, count: int = 2) -> str:
    """Числа и самые длинные слова, кроме глаголов, в том же порядке."""
    found = terms(claim)
    named = [w for w in found if w.isdigit() or not VERB.search(w)] or found
    best = sorted(named, key=lambda w: (not w.isdigit(), -len(w)))[:count]
    return " ".join(w for w in named if w in best)


def google_reviews(client, claim: str, clean, language: str = "") -> list[dict]:
    """Разборы этой фразы и близких к ней. Целая фраза находит мало, тогда спрашиваем двумя словами."""
    wanted = terms(claim)

    def near(row: dict) -> float:
        review = row["review"]
        return 2 if review["match"] == "exact" else coverage(wanted, review["claim"])

    for query in dict.fromkeys([claim, main_words(claim)]):
        if not query:
            continue
        rows = google_claims(client, query, clean, language)
        for row in rows:
            review = row["review"]
            same = normalize_claim(review["claim"]) == normalize_claim(claim)
            review["match"] = "exact" if same else "related"
            # Некоторые издания вместо оценки присылают целый абзац.
            review["rating"] = shorten(review["rating"], 160)
        # Google отдаёт и то, где совпало одно слово: такие разборы только путают.
        close = sorted((r for r in rows if near(r) >= 0.6), key=near, reverse=True)
        if close:
            return close[:5]
    return []


def publisher_articles(client, publisher: str, query: str, clean) -> list[dict]:
    endpoint = PUBLISHERS[publisher]
    response = client.get(
        endpoint,
        params={
            "search": publisher_query(query),
            "per_page": 5,
            "orderby": "relevance",
            "_fields": "title,link,date,excerpt",
        },
    )
    response.raise_for_status()
    rows = response.json()
    if not isinstance(rows, list):
        raise ValueError("Invalid public publisher response")
    result = []
    for item in rows[:5]:
        if not isinstance(item, dict):
            continue
        url = item.get("link", "")
        if not isinstance(url, str) or not public_url(url):
            continue
        # Return only metadata and a short excerpt, never whole articles.
        title = item.get("title") or {}
        excerpt = item.get("excerpt") or {}
        result.append(
            {
                "title": clean(title.get("rendered"))
                if isinstance(title, dict)
                else "",
                "url": url,
                "snippet": (
                    clean(excerpt.get("rendered"))[:180]
                    if isinstance(excerpt, dict)
                    else ""
                ),
                "author": publisher,
                "date": clean(item.get("date"))[:10],
                "provider": publisher,
                "source_type": "материал фактчекинговой редакции (проверить содержание)",
                "source_kind": "publisher_article",
            }
        )
    return result
