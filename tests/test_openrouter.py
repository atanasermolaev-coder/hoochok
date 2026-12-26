"""Поиск за рубежом и перевод. В сеть тесты не ходят."""

import json

import httpx
import pytest

from kruchok.adapters import openrouter
from kruchok.adapters.openrouter import OpenRouterTranslator
from kruchok.domain.entities import Publication
from kruchok.domain.ports import TranslatorSilent, SearchPort, SearchResponse
from kruchok.services.factcheck import FactChecker

CLAIM = "Прививки вызывают аутизм"
WIKI = {"title": "Вакцинация", "url": "https://ru.wikipedia.org/?curid=1", "snippet": "Вакцины не вызывают аутизм, это показали 7 исследований.", "source_kind": "reference", "provider": "Википедия"}
SNOPES = {
    "title": "Do vaccines cause autism?", "url": "https://www.snopes.com/1", "author": "Snopes", "date": "2024-01-02", "source_kind": "claim_review", "language": "en",
    "review": {"claim": "Vaccines cause autism.", "rating": "False", "publisher": "Snopes", "match": "exact"},
}


@pytest.fixture
def network(monkeypatch):
    """Ответы OpenRouter по очереди. Возвращает то, что ему отправили."""
    sent, answers, real = [], [], httpx.Client
    openrouter._saved.clear()
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")

    def reply(request):
        sent.append(request)
        answer = answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        if isinstance(answer, httpx.Response):
            return answer
        content = answer if isinstance(answer, str) else json.dumps(answer, ensure_ascii=False)
        return httpx.Response(200, json={"model": "z-ai/glm-5.3:free", "choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(openrouter.httpx, "Client", lambda **k: real(transport=httpx.MockTransport(reply)))
    yield sent, answers
    openrouter._saved.clear()


def test_request_uses_free_models_schema_and_hides_the_key(network):
    sent, answers = network
    answers.append({"en": "Vaccines cause autism", "es": "Las vacunas causan autismo"})
    assert OpenRouterTranslator().translate(CLAIM, ["en", "es"]) == {"en": "Vaccines cause autism", "es": "Las vacunas causan autismo"}
    body = json.loads(sent[0].content)
    assert sent[0].headers["authorization"] == "Bearer test-key" and b"test-key" not in sent[0].content
    assert all(m.endswith(":free") for m in body["models"]) and len(body["models"]) <= 3
    assert body["response_format"]["json_schema"]["strict"] and body["provider"] == {"require_parameters": True}
    assert CLAIM in body["messages"][1]["content"] and CLAIM not in body["messages"][0]["content"]


def test_same_question_is_not_paid_twice(network):
    sent, answers = network
    answers.append({"en": "Vaccines cause autism"})
    for _ in range(2):
        OpenRouterTranslator().translate(CLAIM, ["en"])
    assert len(sent) == 1


def test_garbled_answer_is_asked_again_from_another_model(network):
    sent, answers = network
    answers.extend(["{оборвался", {"en": "Vaccines cause autism"}])
    assert OpenRouterTranslator().translate(CLAIM, ["en"]) == {"en": "Vaccines cause autism"}
    first, second = (json.loads(r.content)["models"] for r in sent)
    assert first[0] != second[0] and set(first) == set(second)


def test_translation_that_lost_a_number_is_not_used(network):
    network[1].append({"en": "Humans use only a part of the brain", "es": "Usamos solo el 10 % del cerebro"})
    assert list(OpenRouterTranslator().translate("Мозг работает на 10 процентов", ["en", "es"])) == ["es"]


@pytest.mark.parametrize("claim, english", [
    ("Пенсионерам дадут 10 тысяч рублей", "Pensioners will get 10,000 rubles"),
    ("Пенсионерам дадут 10 000 рублей", "Pensioners will get 10 thousand rubles"),
    ("Заболели 2 миллиона", "2 million fell ill"),
])
def test_same_number_may_be_written_differently(network, claim, english):
    network[1].append({"en": english})
    assert OpenRouterTranslator().translate(claim, ["en"]) == {"en": english}


@pytest.mark.parametrize("answer, words", [
    (httpx.Response(401), "не приняла ключ"),
    (httpx.Response(429), "кончились"),
    (httpx.Response(404), "проверьте настройки"),
    (httpx.Response(503), "не ответила"),
    (httpx.Response(200, json={"error": {"code": 429, "message": "test-key " + CLAIM}}), "кончились"),
    (httpx.Response(200, text="<html>"), "не ответила"),
    (httpx.ReadTimeout("x"), "слишком долго"),
    ("не json", "не ответила"),
    ("[]", "не ответила"),
])
def test_every_failure_is_said_in_plain_words(network, answer, words):
    network[1].extend([answer, answer])
    with pytest.raises(TranslatorSilent) as caught:
        OpenRouterTranslator().translate(CLAIM, ["en"])
    assert words in str(caught.value) and "test-key" not in str(caught.value) and CLAIM not in str(caught.value)


class Search(SearchPort):
    def __init__(self, home=(WIKI,), away=(SNOPES,)):
        self.home, self.away, self.asked = home, away, []

    def find(self, query):
        return SearchResponse([Publication.from_dict(x) for x in self.home], [])

    def find_abroad(self, query, language):
        self.asked.append((language, query))
        return SearchResponse([Publication.from_dict(x) for x in self.away if x["language"] == language], [])


def run(search, abroad=True):
    return FactChecker(search, None, OpenRouterTranslator()).check(CLAIM, allow_search=True, abroad=abroad)


PHRASES = {"en": "Vaccines cause autism", "es": "Las vacunas causan autismo"}


def test_without_the_tick_nothing_is_translated(network):
    result = run(Search(), abroad=False)
    assert not network[0] and [s["title"] for s in result["sources"]] == ["Вакцинация"]


def test_foreign_reviews_come_translated_and_do_not_decide(network):
    search = Search()
    network[1].extend([PHRASES, {"items": [{"n": 1, "title": "Вызывают ли вакцины аутизм?", "text": "Вакцины вызывают аутизм.", "rating": "Ложь"}]}])
    result = run(search)
    assert sorted(search.asked) == sorted(PHRASES.items())
    far = next(s for s in result["sources"] if s["language"])
    assert far["russian"]["rating"] == "Ложь" and far["review"]["match"] == "related"
    assert result["verdict"] == "unverified" and result["phrases"] == PHRASES


def test_untranslated_source_is_not_shown(network):
    network[1].extend([PHRASES, {"items": [{"n": 1, "title": "Vaccines", "text": "x", "rating": "False"}, {"n": 7}]}])
    assert [s["title"] for s in run(Search())["sources"]] == ["Вакцинация"]


@pytest.mark.parametrize("answers", [[httpx.Response(429)], [PHRASES, httpx.Response(429)]])
def test_silent_translator_leaves_russian_sources(network, answers):
    network[1].extend(answers)
    result = run(Search())
    assert "кончились" in result["translation_error"] and [s["title"] for s in result["sources"]] == ["Вакцинация"]
