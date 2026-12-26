"""Conservative source comparison: no inference of truth from popularity or snippets."""

from urllib.parse import urlparse, parse_qsl, urlencode
import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from kruchok.domain.entities import (
    Publication,
    Evidence,
    FactResult,
    Verdict,
    Stance,
    utc_now,
)
from kruchok.domain.ports import (
    SearchPort,
    SearchUnavailable,
    SourceReadError,
    SourceReader,
    Translator,
    TranslatorSilent,
)
from kruchok.analysis.advertising import review_advertising

from kruchok.analysis.evidence import (
    review_verdict,
    normalize_claim,
    publisher_query,
    explicit_differences,
)
from kruchok.adapters.semantic import similarity, embed, MODEL_ID
from kruchok.adapters.wikipedia import terms
import numpy as np


def domain(url):
    try:
        return (urlparse(url).hostname or "").lower().removeprefix("www.")
    except ValueError:
        return ""


def safe_url(url):
    try:
        p = urlparse(url)
        return (
            p.scheme in ("https", "http")
            and bool(p.hostname)
            and not p.username
            and not p.password
        )
    except ValueError:
        return False


def canonical_identity(url):
    # Ignore common tracking keys only. Preserve semantic query ids (e.g. curid).
    try:
        p = urlparse(url)
        query = [
            (k, v)
            for k, v in parse_qsl(p.query, keep_blank_values=True)
            if not k.lower().startswith("utm_")
            and k.lower() not in {"fbclid", "gclid", "msclkid"}
        ]
        return (
            domain(url),
            p.port if p.port not in (None, 80, 443) else None,
            p.path.rstrip("/") or "/",
            urlencode(sorted(query)),
        )
    except ValueError:
        return (url,)


def normalize(text):
    return set(re.findall(r"\w{3,}", text.lower(), re.U))


STOP = {
    "это",
    "как",
    "что",
    "для",
    "или",
    "были",
    "быть",
    "при",
    "the",
    "and",
    "for",
    "are",
    "was",
    "with",
    "that",
    "from",
    "has",
    "have",
}


def source_evidence(claim, source, semantic=None, excerpt=""):
    """Rank the supplied snippet only; not full-document verification."""
    words = normalize(claim) - STOP
    material = (
        normalize(
            (
                source.get("title", "")
                + " "
                + source.get("snippet", "")
                + " "
                + (source.get("review") or {}).get("claim", "")
            )
        )
        - STOP
    )
    shared = sorted(words & material)
    coverage = len(shared) / max(1, len(words))
    claim_numbers = sorted(set(re.findall(r"\b\d+(?:[.,]\d+)?\b", claim)))
    source_numbers = sorted(
        set(
            re.findall(
                r"\b\d+(?:[.,]\d+)?\b",
                source.get("snippet", "")
                or (source.get("review") or {}).get("claim", ""),
            )
        )
    )
    match = set(claim_numbers) & set(source_numbers)
    return {
        "coverage": round(coverage, 3),
        "shared_terms": shared[:12],
        "claim_numbers": claim_numbers,
        "source_numbers": source_numbers,
        "matching_numbers": sorted(match),
        "semantic_similarity": semantic,
        "semantic_excerpt": excerpt[:180] if semantic is not None else "",
        "semantic_model": MODEL_ID if semantic is not None else None,
        "differences": explicit_differences(
            claim, excerpt or source.get("snippet", ""), semantic
        ),
        "note": "Похожие слова ещё не значат, что материал подтверждает утверждение. Откройте его и прочитайте.",
    }


def compare(sources):
    rows = []
    excerpts = [
        s.get("snippet") or (s.get("review") or {}).get("claim", "") for s in sources
    ]
    try:
        vectors = embed(excerpts)
        similarities = vectors @ vectors.T
    except Exception:
        similarities = None
    for i, a in enumerate(sources):
        for j in range(i + 1, len(sources)):
            b = sources[j]
            da, db = domain(a["url"]), domain(b["url"])
            ta, tb = (
                normalize(
                    a.get("snippet", "") or (a.get("review") or {}).get("claim", "")
                ),
                normalize(
                    b.get("snippet", "") or (b.get("review") or {}).get("claim", "")
                ),
            )
            shared = ta & tb
            union = ta | tb
            jaccard = len(shared) / len(union) if union else 0
            same_url = bool(a["url"]) and canonical_identity(a["url"]) == canonical_identity(b["url"])
            same = bool(da and da == db)
            numbers = lambda s: sorted(set(re.findall(r"\b\d+(?:[.,]\d+)?\b", s)))
            na, nb = (
                numbers(
                    a.get("snippet", "") or (a.get("review") or {}).get("claim", "")
                ),
                numbers(
                    b.get("snippet", "") or (b.get("review") or {}).get("claim", "")
                ),
            )
            negations = {"не", "нет", "not", "never", "no", "without", "без"}
            tokens = lambda t: set(re.findall(r"\b\w+\b", t.casefold()))
            sa = a.get("snippet", "") or (a.get("review") or {}).get("claim", "")
            sb = b.get("snippet", "") or (b.get("review") or {}).get("claim", "")
            opposite = (
                bool(tokens(sa) & negations) != bool(tokens(sb) & negations)
            ) and (
                len(shared) >= 3
                and jaccard >= 0.65
                or len(tokens(sa) ^ tokens(sb)) <= 2
                and len(tokens(sa) & tokens(sb)) >= 3
            )
            semantic = (
                round(float(np.clip(similarities[i, j], -1, 1)), 4)
                if similarities is not None and sa.strip() and sb.strip()
                else None
            )
            common_origins = sorted(
                set(a.get("origins", []) or []) & set(b.get("origins", []) or [])
            )[:5]
            if same_url:
                relation = "тот же материал"
            elif opposite:
                relation = "возможное противоречие: в одном тексте есть «не», в другом нет"
            elif na and nb and set(na) != set(nb) and jaccard >= 0.25:
                relation = "различаются числа: проверьте, что речь об одном и том же"
            elif common_origins:
                relation = "у обоих общая ссылка на один первоисточник"
            elif same:
                relation = "один домен: это материалы одного сайта"
            elif jaccard >= 0.75 and len(shared) >= 5:
                relation = "похоже на перепечатку"
            elif semantic is not None and semantic >= 0.72:
                relation = "говорят о похожем"
            elif jaccard >= 0.25:
                relation = (
                    "есть общие слова"
                )
            else:
                relation = "общего почти нет"
            rows.append(
                {
                    "a": i,
                    "b": j,
                    "relation": relation,
                    "overlap": round(jaccard, 3),
                    "semantic_similarity": semantic,
                    "differences": explicit_differences(sa, sb, semantic),
                    "shared_terms": sorted(shared)[:12],
                    "numbers_a": na,
                    "numbers_b": nb,
                    "quote_a": sa,
                    "quote_b": sb,
                    "common_origins": common_origins,
                    "dates_a": a.get("date", ""),
                    "dates_b": b.get("date", ""),
                }
            )
    return rows


def _source_as_publication(source: dict) -> Publication:
    """Input from a user/browser cannot impersonate a verified publisher."""
    origins = tuple(
        dict.fromkeys(url for url in (source.get("origins") or []) if safe_url(url))
    )[:20]
    fragments = tuple(str(v)[:180] for v in (source.get("fragments") or [])[:5])
    return Publication(
        title=source.get("title", "Материал")[:300],
        url=source.get("url", ""),
        snippet=source.get("snippet", "")[:1600],
        author=source.get("author", "Не указан")[:160],
        date=source.get("date", "")[:30],
        provider="Материал пользователя",
        source_type="ваш отрывок",
        source_kind="user_material",
        origins=origins,
        fragments=fragments,
    )


class FactChecker:
    """PR6 flow: describe -> build queries -> match -> decide -> FactResult."""

    def __init__(
        self,
        search_port: SearchPort,
        reader: SourceReader | None = None,
        translator: Translator | None = None,
    ):
        self.search_port = search_port
        self.reader = reader
        self.translator = translator

    def _look_abroad(self, claim):
        """Та же фраза на других языках. Без перевода на русский ничего отсюда не показываем."""
        own = "ru" if re.search("[а-яё]", claim, re.I) else "en"
        phrases = self.translator.translate(claim, [x for x in ("en", "es") if x != own])

        def one(item):
            try:
                response = self.search_port.find_abroad(item[1], item[0])
            except SearchUnavailable:
                return [], []
            return response.publications[:4], response.errors

        with ThreadPoolExecutor(max_workers=2) as pool:
            answers = list(pool.map(one, phrases.items()))
        found = list({canonical_identity(p.url): p for rows, _ in answers for p in rows}.values())
        errors = [e for _, silent in answers for e in silent]
        if not found:
            return phrases, [], errors
        words = self.translator.to_russian([p.to_dict() for p in found])
        return phrases, [replace(p, russian=w) for p, w in zip(found, words) if w], errors

    def _describe_source(self, origin, claim, allow_source_read, warnings):
        origin = origin or {}
        if not safe_url(origin.get("url", "")):
            return None
        if allow_source_read and self.reader is not None:
            try:
                return self.reader.read(origin["url"], claim)
            except SourceReadError as exc:
                warnings.append(str(exc))
        source = _source_as_publication(origin)
        if not source.author or not source.date:
            warnings.append(
                "На странице не указаны автор или дата."
            )
        return source

    def _build_queries(self, claim):
        # Exact (for ClaimReview) plus a compact search for corroborating publications.
        query = publisher_query(claim)
        return (
            [claim, query]
            if query.strip() != claim.strip() and len(claim.split()) > 7
            else [claim]
        )

    def _match(self, claim, publications):
        enriched = []
        # Rank a bounded collection of actual excerpts; no invented quotations.
        # Preserve provider identity and never transfer local similarity to verdict.
        material = []
        indexes = []
        for source in publications:
            texts = list(
                dict.fromkeys(
                    t
                    for t in (
                        source.snippet,
                        (source.review or {}).get("claim", ""),
                        *source.fragments,
                        source.title,
                    )
                    if t.strip()
                )
            )[:6]
            indexes.append((len(material), len(material) + len(texts)))
            material.extend(texts)
        scores = similarity(claim, material)
        for source, (start, end) in zip(publications, indexes):
            data = source.to_dict()
            candidates = [
                (scores[i], material[i])
                for i in range(start, end)
                if scores[i] is not None
            ]
            semantic, excerpt = (
                max(candidates, key=lambda x: x[0]) if candidates else (None, "")
            )
            review = data.get("review") or None
            if review:
                review = {
                    **review,
                    "match": "exact"
                    if normalize_claim(review["claim"]) == normalize_claim(claim)
                    else "related",
                }
            enriched.append(
                replace(
                    source,
                    evidence=source_evidence(claim, data, semantic, excerpt),
                    review=review,
                )
            )
        return enriched

    def _decide(self, claim, publications):
        rows = [p.to_dict() for p in publications]
        verdict, reviews, msg = review_verdict(claim, rows)
        evidence = []
        for review in reviews:
            publication = next(
                (
                    p
                    for p in publications
                    if p.url == review["url"]
                    and p.review
                    and p.review.get("rating") == review["rating"]
                ),
                None,
            )
            if publication:
                stance = {
                    "supported": Stance.SUPPORTS,
                    "contradicted": Stance.CONTRADICTS,
                    "partially_supported": Stance.LIMITS,
                }[review["verdict"]]
                evidence.append(
                    Evidence(
                        review["claim"],
                        stance,
                        publication,
                        "Опубликованная оценка: " + review["rating"],
                    )
                )
        return Verdict(verdict), reviews, msg, evidence

    def check(
        self,
        claim,
        mode="verify",
        allow_search=False,
        sources=None,
        origin=None,
        allow_source_read=False,
        abroad=False,
    ):
        checked = utc_now()
        warnings = (
            ["Тексты, которые вы вставили сами, Крючок не проверяет."]
            if sources
            else []
        )
        origin_source = self._describe_source(
            origin, claim, allow_source_read, warnings
        )
        remaining_reads = 3 - int(
            bool(allow_source_read and origin and origin.get("url"))
        )
        publications = []
        for item in sources or []:
            # Для сравнения хватает самого текста, ссылка не обязательна.
            if not safe_url(item.get("url", "")) and (item.get("url") or mode != "compare"):
                continue
            publication = _source_as_publication(item)
            if (
                allow_source_read
                and self.reader is not None
                and remaining_reads > 0
                and publication.url
            ):
                try:
                    remaining_reads -= 1
                    publication = self.reader.read(publication.url, claim)
                except SourceReadError as exc:
                    warnings.append(str(exc))
            publications.append(publication)
        if origin_source and origin_source.source_kind in {
            "read_publication",
            "claim_review",
        }:
            publications.append(origin_source)
        errors = []
        queried = []
        phrases, untranslated = {}, ""
        if allow_search:
            remote = []
            for i, query in enumerate(self._build_queries(claim)):
                try:
                    response = self.search_port.find(query)
                    remote.extend(response.publications)
                    errors.extend(response.errors)
                    queried.append(query)
                except SearchUnavailable:
                    if i == 0:
                        raise
                    warnings.append(
                        "Часть поиска не сработала. Показываем то, что нашлось."
                    )
            if abroad and mode == "verify":
                try:
                    if self.translator is None:
                        raise TranslatorSilent("Перевод на этом сервере не подключён.")
                    phrases, foreign, silent = self._look_abroad(claim)
                    remote.extend(foreign)
                    errors.extend(silent)
                except TranslatorSilent as exc:
                    untranslated = str(exc)
            publications = remote + publications
        if (
            allow_source_read
            and self.reader is not None
            and allow_search
            and remaining_reads > 0
        ):
            # Read at most two explicitly allowed publisher candidates, without forwarding claim to the publisher.
            loaded = 0
            enriched = []
            for publication in publications:
                if publication.source_kind == "publisher_article" and loaded < min(
                    2, remaining_reads
                ):
                    try:
                        loaded += 1
                        publication = self.reader.read(publication.url, claim)
                    except SourceReadError:
                        pass
                enriched.append(publication)
            publications = enriched
        publications = self._match(claim, publications)

        def rank(p):
            priority = (
                (0 if (p.review or {}).get("match") == "exact" else 1)
                if p.source_kind == "claim_review"
                else 2
                if p.source_kind in {"publisher_article", "read_publication"}
                else 3
            )
            details = p.evidence or {}
            semantic = details.get("semantic_similarity")
            lexical = details.get("coverage", 0)
            combined = (
                lexical
                if semantic is None
                else 0.55 * lexical + 0.45 * max(0, semantic)
            )
            if details.get("claim_numbers"):
                combined += (
                    0.10
                    * len(details.get("matching_numbers", []))
                    / len(details["claim_numbers"])
                )
            # Справочники уже отсортированы поиском, свой порядок им не навязываем.
            return priority, -combined if priority < 3 else 0

        if mode != "compare":
            publications.sort(key=rank)
        seen = set()
        unique = []
        for p in publications:
            review = p.review or {}
            key = (
                canonical_identity(p.url) if p.url else p.snippet,
                review.get("claim", ""),
                review.get("rating", ""),
            )
            if key not in seen:
                seen.add(key)
                unique.append(p)
        publications = unique[:30]
        verdict, reviews, msg, evidence = self._decide(claim, publications)
        if mode != "verify":
            verdict = Verdict.UNVERIFIED
            msg = {
                "search": "Это подборка материалов по теме. Правда это или нет, она не решает.",
                "compare": "Крючок сверил числа, слова и отрицания. Кто из авторов прав, он не решает.",
                "advertising": "Правда ли это, по одной фразе не узнать. Вот что стоит спросить у продавца.",
            }[mode]
        elif not reviews and any(p.source_kind == "claim_review" for p in publications):
            msg = "Именно эту фразу редакции не разбирали, но разбирали похожие. Прочитайте, что они решили."
        elif not reviews and publications:
            msg = "Готового ответа нет. Прочитайте отрывки и решите сами."
        elif not reviews and allow_search:
            msg = "Напишите короче или другими словами. Лучше всего ищутся два-четыре главных слова."
        origin = origin or {}
        origin_info = {
            "url": origin_source.url if origin_source else None,
            "title": origin_source.title if origin_source else "",
            "author": origin_source.author if origin_source else "",
            "date": origin_source.date if origin_source else "",
            "origins": list(origin_source.origins) if origin_source else [],
            "fragments": list(origin_source.fragments) if origin_source else [],
            "note": "Данные взяты с самой страницы, мы их не проверяли.",
        }
        if not allow_search and mode in ("verify", "search"):
            warnings.append("В интернете не искали: вы не разрешили поиск.")
        result = FactResult(
            checked_at=checked,
            completed_at=utc_now(),
            claim=claim,
            verdict=verdict,
            explanation=msg,
            source=origin_source,
            publications=publications,
            evidence=evidence,
        ).to_dict()
        rows = result["sources"]
        ads = review_advertising(claim) if mode == "advertising" else []
        for item in ads:
            keywords = normalize(item.get("statement", claim)) - STOP
            candidates = []
            for row in rows:
                shared = keywords & normalize(
                    row.get("snippet", "") + " " + row.get("title", "")
                )
                if len(shared) >= min(2, len(keywords)) and shared:
                    candidates.append(
                        {
                            "url": row["url"],
                            "title": row["title"],
                            "relation": "похоже по теме, проверьте сами",
                        }
                    )
            item["evidence_candidates"] = candidates[:3]
        return {
            **result,
            "mode": mode,
            "origin": origin_info,
            "review_evidence": reviews,
            "words": terms(claim) if queried else [],
            "phrases": phrases,
            "translation_error": untranslated,
            "advertising_review": ads,
            "comparison": compare(rows[:8]) if mode == "compare" else [],
            "search_used": allow_search,
            "queries": queried,
            "provider_errors": list(dict.fromkeys(errors)),
            "warnings": list(dict.fromkeys(warnings)),
        }
