"""Dependency contracts used by application services; adapters implement these."""

from __future__ import annotations
from abc import ABC, abstractmethod
from typing import Protocol, Any
from dataclasses import dataclass
from kruchok.domain.entities import OcrLine, TechniqueScore, Publication


class ModelUnavailable(RuntimeError):
    """A required inference model is not ready or failed."""


class NoTextFound(ValueError):
    """No valid textual analysis result; do not emit a zero AWMI."""


class SourceReadError(ValueError):
    """The selected publication cannot safely be read."""


class SearchUnavailable(RuntimeError):
    """External search was unavailable or rate limited."""


class TranslatorSilent(RuntimeError):
    """Перевести не вышло. Найденное по-русски от этого не зависит."""


class OcrPort(Protocol):
    def recognize(self, image: Any) -> list[OcrLine]: ...


class TechniqueModel(Protocol):
    def ready(self) -> bool: ...
    def classify(self, text: str) -> list[TechniqueScore]: ...


class AttentionModelPort(Protocol):
    def ready(self) -> bool: ...
    def attention_map(self, image: Any) -> Any: ...
    def render(self, attention_map: Any) -> str: ...


@dataclass(frozen=True)
class SearchResponse:
    publications: list[Publication]
    errors: list[str]


class SearchPort(ABC):
    @abstractmethod
    def find(self, query: str) -> SearchResponse:
        """Search documented providers using only explicit public query text."""

    def find_abroad(self, query: str, language: str) -> SearchResponse:
        """То же на другом языке. Кто так не умеет, ничего не находит."""
        return SearchResponse([], [])


class Translator(Protocol):
    """Только переводит: фразу для поиска и найденное обратно. Правду от неправды не отличает."""

    def translate(self, claim: str, languages: list[str]) -> dict[str, str]: ...
    def to_russian(self, rows: list[dict]) -> list[dict | None]: ...


class SourceReader(Protocol):
    def read(self, url: str, claim: str) -> Publication: ...
