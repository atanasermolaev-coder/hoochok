"""Explanation composition independent from inference providers."""

from collections import Counter
from kruchok.domain.entities import TextBlock


def summarize(blocks: list[TextBlock]) -> tuple[list[str], dict[str, int], list[str]]:
    top = sorted((b for b in blocks if b.techniques), key=lambda b: -b.contribution)[:3]
    counts = Counter(t.code for b in blocks for t in b.techniques)
    return (
        [b.id for b in top],
        dict(counts),
        [
            "Индекс не говорит, обманывают ли вас. Карту внимания рисует модель, ваш взгляд никто не записывает.",
            "Кнопки на картинке Крючок угадывает по виду и может ошибиться.",
        ],
    )
