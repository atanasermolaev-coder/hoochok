"""Википедия: статьи по ключевым словам утверждения и место в статье, где об этом говорится.

Не больше трёх запросов на проверку, по одному: при частых обращениях Википедия отвечает 429.
Что из написанного следует, решает человек.
"""

from __future__ import annotations

import re
import time

from kruchok.adapters.semantic import similarity

STOP = set(
    """а без бы был была были было быть в во вам вас ваш все всё где да делает делают для до его ее её если есть
    ещё еще же за и из или их к как когда который которые ли мы на над нам нас наш не него нет ни но о об один она они
    оно от очень по под при про с со так такой там то тоже только ты у уже что чтобы это этот эта эти я можно нельзя
    надо нужно становится становятся правда неправда якобы вообще просто самый самая самые
    a an and are as at be by can do does for from has have how in is it its not of on only or our than that the their
    there these they this to was we were what when which who will with you your""".split()
)
# «англ. Apollo»: после сокращения предложение не кончается.
SHORT = "".join(
    rf"(?<!\b{x}\.)"
    for x in "англ лат кит нем фр яп род гг сокр трад упр тыс млн им см св др пр [А-ЯЁA-Z]".split()
)
SENTENCE = re.compile(SHORT + r"(?<=[.!?…])\s+(?=[«\"(]?[А-ЯЁA-Z\d])")
# Здесь утверждение оценивают, подтверждают его или опровергают: такие места полезнее простых упоминаний.
JUDGED = re.compile(
    r"\bмиф|заблужд|опровер|подтвер|(?:нет|без|существует|отсутств\w*|найдено)\s+(?:\w+\s+)?доказательств|доказан|установлен|исследовани|на самом деле|в действительности|"
    r"неверн|ошибочн|учёные|ученые|myth|misconception|debunk|disprov|evidence|studies|scientists|in fact",
    re.I,
)
TAIL = {"Примечания", "Литература", "Ссылки", "Источники", "References", "Further reading", "External links"}
FOREIGN = re.compile(r"\s*\([^()]*\b(?:англ|лат|кит|нем|фр|греч|итал|исп|МФА|сокр)\.?[^()]*\)")


def fold(text: str) -> str:
    return text.lower().replace("ё", "е").replace("\u0301", "")


def words(text: str) -> list[str]:
    return re.findall(r"[a-zа-я]+|\d+", fold(text))


def terms(claim: str) -> list[str]:
    """Слова, по которым имеет смысл искать."""
    found = [
        w for w in words(claim) if w not in STOP and (w.isdigit() or len(w) > 2)
    ]
    return list(dict.fromkeys(found))[:8]


def alike(a: str, b: str) -> bool:
    """«Луну» и «Луна»: русские слова сравниваем по началу, без словаря."""
    if a == b:
        return True
    if a.isdigit() or b.isdigit():
        return False
    same = 0
    for x, y in zip(a, b):
        if x != y:
            break
        same += 1
    return same >= max(3, min(len(a), len(b)) - 2)


def coverage(wanted: list[str], text: str) -> float:
    have = set(words(text))
    return sum(any(alike(w, h) for h in have) for w in wanted) / max(1, len(wanted))


def tidy(text: str) -> str:
    text = FOREIGN.sub("", text.replace("\u0301", ""))
    return re.sub(r"\s+", " ", re.sub(r"\[\d+\]", "", text)).strip()


def shorten(text: str, limit: int) -> str:
    """Целые предложения, пока помещаются; первое берём всегда."""
    out = ""
    for sentence in SENTENCE.split(tidy(text)):
        if out and len(out) + len(sentence) + 1 > limit:
            break
        out = f"{out} {sentence}".strip()
    return out if len(out) <= limit else out[:limit].rsplit(" ", 1)[0].rstrip(",;:") + "…"


def passages(
    claim: str, wanted: list[str], article: str, count: int = 2
) -> list[tuple[float, str]]:
    """Места статьи, где слов утверждения больше всего, и насколько они подходят. Лучшее первым."""
    pieces = []
    for paragraph in article.split("\n"):
        paragraph = tidy(paragraph)
        if paragraph in TAIL:
            break
        if len(paragraph) < 60 or paragraph.endswith(":") or " // " in paragraph:
            continue
        sentences = SENTENCE.split(paragraph)
        pieces += [" ".join(sentences[i : i + 2]) for i in range(len(sentences))]
    ranked = sorted(
        ((coverage(wanted, p), i, p) for i, p in enumerate(pieces[:1500])),
        key=lambda x: (-x[0], x[1]),
    )[:24]
    ranked = [r for r in ranked if r[0] >= 0.5]
    meaning = similarity(claim, [p for _, _, p in ranked])
    best = sorted(
        (
            (
                0.65 * near + 0.35 * (same or 0) + (0.2 if JUDGED.search(text) else 0),
                at,
                text,
            )
            for (near, at, text), same in zip(ranked, meaning)
        ),
        key=lambda x: (-x[0], x[1]),
    )
    chosen: list[tuple[float, int, str]] = []
    for score, at, text in best:
        # Соседние окна пересекаются: второе такое же место не нужно.
        if all(abs(at - other) > 1 for _, other, _ in chosen):
            chosen.append((score, at, shorten(text, 420)))
        if len(chosen) == count:
            break
    return [(score, text) for score, _, text in chosen]


# До какого времени Википедия просила не приходить.
_closed_until = 0.0


def _get(client, language: str, params: dict) -> list[dict]:
    global _closed_until
    if time.monotonic() < _closed_until:
        raise ValueError("Wikipedia asked to wait")
    response = client.get(
        f"https://{language}.wikipedia.org/w/api.php",
        params={"action": "query", "format": "json", "formatversion": 2, **params},
    )
    if response.status_code == 429:
        wait = response.headers.get("retry-after", "")
        _closed_until = time.monotonic() + min(120, int(wait) if wait.isdigit() else 30)
    response.raise_for_status()
    data = response.json()
    if "error" in data:
        raise ValueError("Wikipedia error")
    return data.get("query", {}).get("pages", [])


def wikipedia(client, claim: str, language: str) -> list[dict]:
    wanted = terms(claim)
    if not wanted:
        return []
    pages = _get(
        client,
        language,
        {
            "generator": "search",
            # Все слова сразу встречаются редко: ищем любое, лучшие совпадения придут первыми.
            "gsrsearch": " OR ".join(wanted),
            "gsrlimit": 5,
            "prop": "extracts",
            "exintro": 1,
            "explaintext": 1,
            "exchars": 700,
            "exlimit": 5,
        },
    )

    def weight(page: dict) -> float:
        """Статья точно о предмете утверждения важнее той, где он упомянут в длинном названии."""
        title = words(page.get("title", ""))
        exact = sum(any(alike(t, w) for w in wanted) for t in title) / max(1, len(title))
        near = coverage(wanted, page.get("title", "") + " " + page.get("extract", ""))
        return near + 0.6 * exact - 0.1 * page.get("index", 9)

    results, read, answered = [], 0, False
    for page in sorted(pages, key=weight, reverse=True):
        intro = page.get("extract", "")
        near = coverage(wanted, page.get("title", "") + " " + intro)
        found: list[tuple[float, str]] = []
        # Две первые статьи читаем целиком: ответ часто в середине. Нашли его сразу, вторую не трогаем.
        if read < 2 and not answered:
            read += 1
            full = _get(
                client,
                language,
                {"prop": "extracts", "explaintext": 1, "pageids": int(page["pageid"])},
            )
            found = passages(claim, wanted, full[0].get("extract", "") if full else "")
            answered = any(coverage(wanted, text) >= 0.8 for _, text in found)
        if not found and near < 0.5:
            continue
        opening = shorten(intro, 320)
        quotes = [text for _, text in found if text[:60] not in opening]
        results.append(
            (
                max((score for score, _ in found), default=0),
                {
                    "title": page.get("title", ""),
                    "url": f"https://{language}.wikipedia.org/?curid={int(page['pageid'])}",
                    "snippet": opening,
                    "fragments": quotes,
                    "author": "",
                    "date": "",
                    "provider": "Википедия",
                    "source_type": "энциклопедия",
                    "source_kind": "reference",
                },
            )
        )
    # Статьи, где о самом утверждении ничего нет, нужны, только если лучше не нашлось.
    top = max((r[0] for r in results), default=0)
    best = [r for r in results if r[0] and r[0] >= 0.8 * top] or results
    return [row for _, row in sorted(best, key=lambda r: -r[0])[:2]]
