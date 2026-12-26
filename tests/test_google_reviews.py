"""Google Fact Check: ищем фразу, потом главные слова, и показываем только разборы по теме."""

import httpx
import pytest

from kruchok.adapters.fact_sources import google_reviews, main_words
from kruchok.adapters.search import clean
from kruchok.analysis.evidence import normalize_claim, review_verdict

CLAIM = "Молния не бьёт дважды в одно место"


def review(claim, rating="Ложь", publisher="Лапша Медиа"):
    return {
        "text": claim,
        "claimReview": [
            {
                "publisher": {"name": publisher},
                "url": f"https://example.org/{abs(hash(claim))}",
                "title": claim,
                "reviewDate": "2024-02-02T00:00:00Z",
                "textualRating": rating,
            }
        ],
    }


def google(answers, asked):
    def handler(request):
        asked.append(request.url.params["query"])
        return httpx.Response(200, json={"claims": answers.get(asked[-1], [])})

    return httpx.Client(transport=httpx.MockTransport(handler))


@pytest.fixture(autouse=True)
def key(monkeypatch):
    monkeypatch.setenv("GOOGLE_FACTCHECK_API_KEY", "TEST_ONLY_KEY")


def test_main_words_leave_out_verbs():
    assert main_words("Быки злятся на красный цвет") == "быки красный"
    assert main_words("Человек использует мозг только на 10 процентов") == "10 процентов"


def test_second_question_is_asked_only_when_needed():
    asked = []
    with google({CLAIM: [review(CLAIM)]}, asked) as client:
        assert len(google_reviews(client, CLAIM, clean, "ru")) == 1
    assert asked == [CLAIM]
    asked.clear()
    other = "Правда ли, что молния не ударяет в одно и то же место дважды?"
    with google({main_words(CLAIM): [review(other, "Неправда")]}, asked) as client:
        found = google_reviews(client, CLAIM, clean, "ru")
    assert asked == [CLAIM, main_words(CLAIM)]
    assert found[0]["review"]["match"] == "related"


def test_reviews_about_something_else_are_dropped():
    with google({CLAIM: [review("Молния ударила в самолёт над Сочи")]}, []) as client:
        assert google_reviews(client, CLAIM, clean, "ru") == []


def test_match_is_about_the_claim_and_not_about_the_short_question():
    short = main_words(CLAIM)
    with google({short: [review(short), review(CLAIM)]}, []) as client:
        found = google_reviews(client, CLAIM, clean, "ru")
    assert [r["review"]["match"] for r in found if r["review"]["claim"] == short] in ([], ["related"])
    assert found[0]["review"]["match"] == "exact"


def test_question_and_yo_are_the_same_claim_but_negation_is_not():
    assert normalize_claim("Правда ли, что " + CLAIM + "?") == normalize_claim(CLAIM.replace("ё", "е"))
    assert normalize_claim("Молния бьёт дважды") != normalize_claim("Молния не бьёт дважды")


@pytest.mark.parametrize(
    "rating,verdict",
    [("Фейк", "contradicted"), ("Ложь", "contradicted"), ("Большей частью правда", "partially_supported"), ("Легенда", "unverified")],
)
def test_russian_ratings(rating, verdict):
    with google({CLAIM: [review("Правда ли, что " + CLAIM + "?", rating)]}, []) as client:
        found = google_reviews(client, CLAIM, clean, "ru")
    assert review_verdict(CLAIM, found)[0] == verdict


def test_long_rating_is_shortened():
    with google({CLAIM: [review(CLAIM, "На самом деле это не так. " * 30)]}, []) as client:
        assert len(google_reviews(client, CLAIM, clean, "ru")[0]["review"]["rating"]) <= 161


def test_weak_articles_are_hidden_next_to_a_review(monkeypatch):
    from kruchok.adapters import search as module

    def article(title, text):
        return {"title": title, "url": f"https://ru.wikipedia.org/?curid={len(title)}", "snippet": text, "fragments": [], "source_kind": "reference"}

    weak, strong = article("Гроза", "Во время грозы сверкает молния."), article("Молния", "Молния часто бьёт в одно место дважды.")
    monkeypatch.setattr(module, "wikipedia", lambda *_: [weak, strong])
    with google({CLAIM: [review(CLAIM)]}, []) as client:
        assert [s["title"] for s in module.search(CLAIM, client)[0]] == [CLAIM, "Молния"]
    with google({}, []) as client:
        assert len(module.search(CLAIM, client)[0]) == 2
