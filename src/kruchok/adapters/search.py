"""Public search only to fixed HTTPS endpoints. No arbitrary URL fetching."""

import html, re, time, threading
from concurrent.futures import ThreadPoolExecutor
from kruchok.adapters.wikipedia import coverage, terms, wikipedia
from kruchok.adapters.fact_sources import (
    PUBLISHER_LANGUAGE,
    PUBLISHERS,
    google_reviews,
    google_enabled,
    publisher_articles,
)
from collections import deque
import httpx
from kruchok.config import SEARCH_ENABLED, user_agent
from html.parser import HTMLParser
from kruchok.domain.ports import SearchUnavailable, SearchPort, SearchResponse
from kruchok.domain.entities import Publication

_recent = deque()
_lock = threading.Lock()
# Недавние ответы, десять минут в памяти: повторное нажатие не тратит чужие запросы.
_answers: dict[str, tuple[float, list]] = {}


def language_of(text: str) -> str:
    if re.search("[А-Яа-яЁё]", text):
        return "ru"
    return "es" if re.search("[ñ¿¡]", text, re.I) else "en"


def check_rate():
    with _lock:
        now = time.monotonic()
        while _recent and _recent[0] < now - 60:
            _recent.popleft()
        if len(_recent) >= 12:
            raise SearchUnavailable("Слишком много запросов подряд. Повторите через минуту.")
        _recent.append(now)


class Strip(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out = []

    def handle_data(self, data):
        self.out.append(data)


def clean(value):
    p = Strip()
    try:
        p.feed(str(value or ""))
    except Exception:
        return str(value or "")[:1200]
    return re.sub(r"\s+", " ", html.unescape(" ".join(p.out))).strip()[:1200]


def source_type(url):
    from urllib.parse import urlparse

    host = urlparse(url).hostname or ""
    if host.endswith("wikipedia.org"):
        return "энциклопедия"
    if host.endswith(("doi.org", "crossref.org")):
        return "научная публикация"
    return "публикация"


def crossref(client, q):
    wanted = terms(q)
    resp = client.get(
        "https://api.crossref.org/works",
        params={
            "query.bibliographic": q,
            "rows": 5,
            "select": "DOI,title,author,published,abstract,URL,publisher",
        },
    )
    resp.raise_for_status()
    out = []
    for a in resp.json().get("message", {}).get("items", []):
        doi = a.get("DOI", "")
        if not doi.startswith("10."):
            continue
        dates = a.get("published", {}).get("date-parts", [[]])[0]
        names = [
            " ".join(filter(None, [n.get("given"), n.get("family")]))
            for n in a.get("author", [])[:4]
        ]
        title = clean((a.get("title") or [""])[0])
        # Crossref возвращает пять работ на любой запрос, в том числе совсем о другом.
        if not title or coverage(wanted, title) < 0.5:
            continue
        out.append(
            {
                "title": title,
                "url": "https://doi.org/" + doi,
                "snippet": clean(a.get("abstract"))[:180]
                or "Описания нет.",
                "author": ", ".join(names) or a.get("publisher") or "Не указан",
                "date": "-".join(map(str, dates)),
                "provider": "Crossref",
                "source_type": "библиографическая запись (проверьте оригинал)",
                "source_kind": "reference",
            }
        )
    return out


def about(claim: str, source: dict) -> float:
    """Насколько лучшее место статьи совпадает с фразой по словам."""
    wanted = terms(claim)
    return max(coverage(wanted, t) for t in [source["title"], source["snippet"], *source.get("fragments", [])])


def search(query, client=None, abroad=""):
    """Материалы и имена тех, кто не ответил. abroad: язык перевода, если ищем не на языке фразы."""
    if not SEARCH_ENABLED:
        raise SearchUnavailable("На этом сервере поиск в интернете выключен.")
    # Query only, never URL, context, screenshot or cookies; caller has consented.
    q = " ".join(query.split())[:350]
    if not q:
        raise ValueError("Пустой запрос")
    language = abroad or language_of(q)
    own = client is None
    if own:
        saved = _answers.get(abroad + q)
        if saved and time.monotonic() - saved[0] < 600:
            return saved[1], []
        # Переводы относятся к проверке, которую уже посчитали.
        if not abroad:
            check_rate()
    try:
        client = client or httpx.Client(
            # Второй шаг и так долгий, поэтому медленных там ждём дольше.
            timeout=httpx.Timeout(12 if abroad else 6, connect=3),
            follow_redirects=False,
            headers={"User-Agent": user_agent()},
        )
    except (ImportError, ValueError) as exc:
        raise SearchUnavailable("Проверьте настройки сетевого прокси.") from exc
    # Сначала те, кто проверяет факты, потом справочники. Источники зависят от языка утверждения:
    # англоязычный архив на русский запрос не отвечает. Опрашиваем разом, чтобы один медленный не держал всех.
    providers = []
    if google_enabled():
        providers.append(
            ("Google Fact Check Tools", lambda: google_reviews(client, q, clean, language if abroad or language == "ru" else ""))
        )
    for name in PUBLISHERS:
        if PUBLISHER_LANGUAGE[name] != language:
            continue
        providers.append(
            (name, lambda name=name: publisher_articles(client, name, q, clean))
        )
    # Запросов к Википедии мало, испанскую поэтому не спрашиваем: новых ответов она не добавляла.
    if abroad != "es":
        providers.append(("Википедия", lambda: wikipedia(client, q, language)))
    if language == "en":
        providers.append(("Crossref", lambda: crossref(client, q)))
    out = []
    errors = []
    try:
        with ThreadPoolExecutor(max_workers=5) as pool:
            futures = [(name, pool.submit(fn)) for name, fn in providers]
            for provider, future in futures:
                try:
                    out.extend(future.result())
                except (
                    httpx.HTTPError,
                    ValueError,
                    TypeError,
                    KeyError,
                    AttributeError,
                ):
                    # No exception URL/detail: API credentials and private queries
                    # should never leak into a response.
                    errors.append(provider)
        if len(errors) == len(providers):
            raise SearchUnavailable("Поиск сейчас не отвечает. Попробуйте ещё раз через минуту.")
        seen = set()
        unique = []
        for a in out:
            # Keep distinct ClaimReview evaluations even if the publisher link is
            # shared by related/counterpart claims.
            review = a.get("review", {})
            key = (a["url"].lower(), review.get("claim", ""), review.get("rating", ""))
            if key not in seen:
                unique.append(a)
                seen.add(key)
        # Есть разбор редакции: статьи, где совпала пара слов из фразы, рядом с ним только мешают.
        if any(a.get("review") for a in unique):
            unique = [
                a
                for a in unique
                if a["source_kind"] != "reference" or about(q, a) >= 0.67
            ]
        if own and not errors:
            if len(_answers) >= 64:
                _answers.pop(next(iter(_answers)))
            _answers[abroad + q] = (time.monotonic(), unique)
        return unique, errors
    finally:
        if own:
            client.close()


class WebSearchAdapter(SearchPort):
    def find(self, query: str) -> SearchResponse:
        sources, errors = search(query)
        return SearchResponse([Publication.from_dict(s) for s in sources], errors)

    def find_abroad(self, query: str, language: str) -> SearchResponse:
        sources, errors = search(query, abroad=language)
        # Архивы редакций отдают и статьи не по теме: нейросети их читать незачем.
        close = [s for s in sources if s.get("review") or about(query, s) >= 0.5]
        return SearchResponse(
            [Publication.from_dict({**s, "language": language}) for s in close], errors
        )
