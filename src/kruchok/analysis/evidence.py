"""Conservative evidence and claim matching rules, independent of API providers."""

import re
import unicodedata
from urllib.parse import urlparse


def public_url(url: str) -> bool:
    try:
        parsed = urlparse(url)
        return (
            parsed.scheme in {"https", "http"}
            and bool(parsed.hostname)
            and not parsed.username
            and not parsed.password
        )
    except (ValueError, TypeError):
        return False


def normalize_claim(value: str) -> str:
    """Strict equivalence: only case/whitespace and final sentence punctuation.

    Keep numbers, signs, comparison operators, negations and internal punctuation.
    No cross-language or fuzzy matching is allowed to produce a verdict.
    """
    value = unicodedata.normalize("NFC", value).casefold()
    value = re.sub(r"\s+", " ", value).strip().rstrip(".!?").strip()
    # «Правда ли, что молния…?» — то же утверждение, только вопросом. «Ё» многие пишут как «е».
    return re.sub(r"^правда ли,? что ", "", value).replace("ё", "е")


# Publisher rating labels are not interchangeable. Only unambiguous exact labels
# are mapped; arbitrary labels, missing evidence and mixed ratings stay unknown.
RATINGS = {
    "true": "supported",
    "correct": "supported",
    "accurate": "supported",
    "правда": "supported",
    "верно": "supported",
    "verdadero": "supported",
    "verdad": "supported",
    "false": "contradicted",
    "incorrect": "contradicted",
    "not true": "contradicted",
    "ложь": "contradicted",
    "неправда": "contradicted",
    "фейк": "contradicted",
    "falso": "contradicted",
    "partly true": "partially_supported",
    "partially true": "partially_supported",
    "half true": "partially_supported",
    "mostly true": "partially_supported",
    "частично правда": "partially_supported",
    "частично верно": "partially_supported",
    "полуправда": "partially_supported",
    "большей частью правда": "partially_supported",
    "verdadero a medias": "partially_supported",
}


def publisher_query(query: str) -> str:
    # WP search uses lexical terms; leave short queries untouched and avoid
    # requiring every function word from longer claims. No independently added
    # facts or translations: the source of the search remains user input.
    words = re.findall(r"[\w]+(?:[.-][\w]+)*", query, flags=re.UNICODE)
    if len(words) <= 6:
        return query
    stop = {
        "the",
        "a",
        "an",
        "and",
        "or",
        "that",
        "this",
        "is",
        "are",
        "was",
        "were",
        "of",
        "in",
        "to",
        "for",
        "not",
        "from",
        "with",
        "в",
        "на",
        "и",
        "что",
        "это",
        "для",
        "по",
        "из",
        "как",
        "не",
        "от",
        "за",
        "был",
        "были",
    }
    meaningful = [w for w in words if w.casefold() not in stop and len(w) > 1]
    return " ".join(meaningful[:6]) or query


def review_verdict(claim: str, sources: list[dict]) -> tuple[str, list[dict], str]:
    """Only exact claim, explicitly attributed labels. Conflicts abstain."""
    matched = []
    for source in sources:
        if source.get("source_kind") != "claim_review":
            continue
        review = source.get("review") or {}
        if normalize_claim(review.get("claim", "")) != normalize_claim(claim):
            continue
        if not review.get("publisher") or not public_url(source.get("url", "")):
            continue
        rated = review.get("mapped_verdict", "unverified")
        if rated not in {"supported", "contradicted", "partially_supported"}:
            continue
        matched.append(
            {
                "publisher": review["publisher"],
                "rating": review["rating"],
                "verdict": rated,
                "url": source["url"],
                "date": source.get("date", ""),
                "claim": review["claim"],
            }
        )
    verdicts = {m["verdict"] for m in matched}
    if not matched:
        return (
            "unverified",
            [],
            "Готового разбора именно этого утверждения не нашлось, поэтому вывода нет.",
        )
    if len(verdicts) > 1:
        return (
            "unverified",
            matched,
            "Редакции оценили это по-разному, поэтому общего вывода нет. Сравните их разборы.",
        )
    verdict = next(iter(verdicts))
    return (
        verdict,
        matched,
        "Так это утверждение оценили редакции, которые проверяют факты. Дату и подробности смотрите в самом разборе.",
    )


# Compare explicit values without conflating different units (e.g. 10 people
# vs 10 years). This is an evidence-reading aid, not natural-language inference.
_NUMBER_UNIT = re.compile(
    r"(?<![\w])(?P<number>\d+(?:[.,]\d+)?)\s*(?P<unit>%|процент\w*|percent|человек\w*|людей|people|participants?|участник\w*|лет|год\w*|years?|месяц\w*|months?|дн\w*|days?|час\w*|hours?|минут\w*|minutes?|руб\w*|₽|rub|usd|доллар\w*|eur|евро)(?![\w])",
    re.I,
)


def number_context(text: str) -> dict[str, set[str]]:
    result: dict[str, set[str]] = {}
    for match in _NUMBER_UNIT.finditer(text):
        unit = match["unit"].casefold()
        if unit == "%" or unit.startswith(("процент", "percent")):
            key = "percent"
        elif unit.startswith(("человек", "людей", "people", "participant", "участник")):
            key = "people"
        elif unit.startswith(("лет", "год", "year")):
            key = "years"
        elif unit.startswith(("месяц", "month")):
            key = "months"
        elif unit.startswith(("дн", "day")):
            key = "days"
        elif unit.startswith(("час", "hour")):
            key = "hours"
        elif unit.startswith(("минут", "minute")):
            key = "minutes"
        elif unit.startswith(("руб", "₽", "rub")):
            key = "RUB"
        elif unit.startswith(("usd", "доллар")):
            key = "USD"
        elif unit.startswith(("eur", "евро")):
            key = "EUR"
        else:
            continue
        value = match["number"].replace(",", ".")
        result.setdefault(key, set()).add(value)
    return result


def explicit_differences(a: str, b: str, similarity: float | None = None) -> list[dict]:
    """Only candidate discrepancies; the period, subject and context can differ."""
    aw = set(re.findall(r"\b\w{3,}\b", a.casefold()))
    bw = set(re.findall(r"\b\w{3,}\b", b.casefold()))
    if not aw or not bw:
        return []
    common = aw & bw
    overlap = len(common) / max(1, len(aw | bw))
    if overlap < 0.25 and (similarity is None or similarity < 0.72):
        return []
    aa, bb = number_context(a), number_context(b)
    rows = []
    for unit in sorted(aa.keys() & bb.keys()):
        if aa[unit].isdisjoint(bb[unit]):
            rows.append(
                {
                    "kind": "number_unit",
                    "unit": unit,
                    "claim_values": sorted(aa[unit]),
                    "source_values": sorted(bb[unit]),
                    "note": "Числа расходятся. Проверьте, что речь об одном и том же предмете и сроке.",
                }
            )
    neg = {"не", "нет", "без", "not", "never", "no", "without"}
    at = set(re.findall(r"\b\w+\b", a.casefold()))
    bt = set(re.findall(r"\b\w+\b", b.casefold()))
    if bool(at & neg) != bool(bt & neg) and (
        len(common) >= 3 or similarity is not None and similarity >= 0.83
    ):
        rows.append(
            {
                "kind": "negation",
                "note": "В одном отрывке есть отрицание, в другом нет. Возможно, они говорят о разном.",
            }
        )
    return rows
