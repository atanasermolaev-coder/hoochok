"""Русское утверждение: ключевые слова, нужное место статьи и понятный ответ."""

import httpx
import pytest

from kruchok import config
from kruchok.adapters import search as search_module
from kruchok.adapters.search import search
from kruchok.adapters.wikipedia import alike, coverage, passages, shorten, terms
from kruchok.domain.entities import Publication
from kruchok.domain.ports import SearchPort, SearchResponse
from kruchok.services.factcheck import FactChecker

MOON = "Высадку на Луну сняли в павильоне"
INTRO = "«Лу́нный за́говор» (англ. Moon hoax) — ряд теорий о том, что высадку на Луну подделали. Учёные эти теории опровергают."
ARTICLE = (
    INTRO
    + "\nПрограмма «Аполлон» продолжалась несколько лет, и в ней участвовали сотни тысяч человек.\n"
    + "Одна из стойких теорий утверждает, что высадку на Луну сняли в павильоне под руководством Кубрика. Доказательств этому нет.\n"
)


def wiki_client(seen, status=200):
    def handler(request):
        seen.append(request)
        if status != 200:
            return httpx.Response(status)
        params = request.url.params
        if params.get("generator") == "search":
            pages = [
                {"pageid": 7, "index": 2, "title": "Кролики", "extract": "Кролики живут в норах."},
                {"pageid": 5, "index": 1, "title": "Лунный заговор", "extract": INTRO},
            ]
        else:
            pages = [{"pageid": 5, "extract": ARTICLE}]
        return httpx.Response(200, json={"query": {"pages": pages}})

    return httpx.Client(transport=httpx.MockTransport(handler))


def test_terms_keep_meaning_words():
    assert terms(MOON) == ["высадку", "луну", "сняли", "павильоне"]
    assert terms("Это правда, что мы не были там?") == []
    assert alike("луну", "луна") and alike("мед", "меда") and not alike("луна", "лужа")
    assert coverage(["10", "мозг"], "мозга хватает на 100") == 0.5


def test_passage_is_the_one_about_the_claim():
    found = passages(MOON, terms(MOON), ARTICLE)
    assert "Кубрика" in found[0][1] and len(found) <= 2
    assert shorten(INTRO, 90) == "«Лунный заговор» — ряд теорий о том, что высадку на Луну подделали."


def test_russian_claim_goes_only_to_russian_sources(monkeypatch):
    monkeypatch.delenv("GOOGLE_FACTCHECK_API_KEY", raising=False)
    seen = []
    with wiki_client(seen) as client:
        found, errors = search(MOON, client)
    assert not errors and {r.url.host for r in seen} == {"ru.wikipedia.org"}
    assert len(seen) <= 3
    assert [s["title"] for s in found] == ["Лунный заговор"]
    assert "Кубрика" in " ".join(found[0]["fragments"])


def test_english_claim_uses_english_archive(monkeypatch):
    monkeypatch.delenv("GOOGLE_FACTCHECK_API_KEY", raising=False)
    hosts = set()

    def handler(request):
        hosts.add(request.url.host)
        if request.url.host == "www.factcheck.org":
            return httpx.Response(200, json=[])
        if request.url.host == "api.crossref.org":
            return httpx.Response(200, json={"message": {"items": []}})
        return httpx.Response(200, json={"query": {"pages": []}})

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        search("The Moon landing was faked", client)
    assert hosts == {"www.factcheck.org", "en.wikipedia.org", "api.crossref.org"}


def test_google_gets_the_language_and_the_key_in_a_header(monkeypatch):
    monkeypatch.setenv("GOOGLE_FACTCHECK_API_KEY", "TEST_ONLY_KEY")
    asked = []

    def handler(request):
        if request.url.host == "factchecktools.googleapis.com":
            asked.append(request)
            return httpx.Response(200, json={})
        return httpx.Response(200, json={"query": {"pages": []}})

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        search(MOON, client)
    assert asked[0].url.params["languageCode"] == "ru"
    assert "TEST_ONLY_KEY" not in str(asked[0].url)
    assert asked[0].headers["X-Goog-Api-Key"] == "TEST_ONLY_KEY"


def test_busy_wikipedia_is_a_clear_error(monkeypatch):
    monkeypatch.delenv("GOOGLE_FACTCHECK_API_KEY", raising=False)
    with wiki_client([], 429) as client:
        with pytest.raises(search_module.SearchUnavailable, match="через минуту"):
            search(MOON, client)


def test_key_is_read_from_env_file_without_restart(monkeypatch, tmp_path):
    monkeypatch.delenv("GOOGLE_FACTCHECK_API_KEY", raising=False)
    file = tmp_path / ".env"
    monkeypatch.setattr(config, "ENV_FILE", file)
    assert not config.google_enabled()
    file.write_text('# ключ\nGOOGLE_FACTCHECK_API_KEY="abc"\n', encoding="utf-8")
    assert config.google_key() == "abc"


class Found(SearchPort):
    def __init__(self, *rows):
        self.rows = list(rows)

    def find(self, query):
        return SearchResponse(self.rows, [])


def test_answers_are_different_for_each_outcome():
    article = Publication(title="Лунный заговор", url="https://example.org/a", snippet=INTRO, source_kind="reference")
    review = Publication(
        title="Разбор",
        url="https://example.org/b",
        source_kind="claim_review",
        review={"claim": "Высадку на Луну снял Кубрик", "rating": "Ложь", "publisher": "Редакция", "mapped_verdict": "contradicted"},
    )
    say = lambda *rows: FactChecker(Found(*rows)).check(MOON, allow_search=True)
    assert "Прочитайте отрывки" in say(article)["explanation"]
    assert "разбирали похожие" in say(article, review)["explanation"]
    assert say(article, review)["verdict"] == "unverified"
    assert "Напишите короче" in say()["explanation"]
    assert say()["warnings"] == []


def test_two_texts_can_be_compared_without_links():
    result = FactChecker(Found()).check(
        "Сравнение",
        mode="compare",
        sources=[
            {"snippet": "В исследовании участвовали 193 человека из России."},
            {"snippet": "В исследовании участвовали 194 человека из России."},
        ],
    )
    assert len(result["sources"]) == 2 and len(result["comparison"]) == 1
    assert "числа" in result["comparison"][0]["relation"]
    assert result["comparison"][0]["differences"][0]["claim_values"] == ["193"]


def test_wikipedia_is_left_alone_after_a_refusal(monkeypatch):
    from kruchok.adapters import wikipedia as wiki

    asked = []

    def refuse(request):
        asked.append(request)
        return httpx.Response(429, headers={"retry-after": "32"})

    monkeypatch.setattr(wiki, "_closed_until", 0.0)
    client = httpx.Client(transport=httpx.MockTransport(refuse))
    with pytest.raises(httpx.HTTPStatusError):
        wiki.wikipedia(client, "Земля плоская", "ru")
    with pytest.raises(ValueError):
        wiki.wikipedia(client, "Земля плоская", "en")
    assert len(asked) == 1
