"""Composition of independent domain ports and concrete runtime adapters."""

from functools import lru_cache
from kruchok.adapters.ocr import OcrEngine
from kruchok.adapters.classifier import TechniqueClassifier
from kruchok.adapters.saliency import AttentionModel
from kruchok.services.scan import ScanService


@lru_cache(maxsize=1)
def get_scan_service() -> ScanService:
    return ScanService(OcrEngine(), TechniqueClassifier(), AttentionModel())


def scan(data: bytes) -> dict:
    return get_scan_service().analyze(data).to_dict()


@lru_cache(maxsize=1)
def get_fact_checker():
    from kruchok.services.factcheck import FactChecker
    from kruchok.adapters.search import WebSearchAdapter
    from kruchok.adapters.publications import PublicSourceReader
    from kruchok.adapters.openrouter import OpenRouterTranslator

    return FactChecker(WebSearchAdapter(), PublicSourceReader(), OpenRouterTranslator())


from kruchok.adapters.search import search
from kruchok.adapters.publications import PublicSourceReader
from kruchok.domain.entities import Publication
from kruchok.domain.ports import SearchPort, SearchResponse
from kruchok.services.factcheck import FactChecker


class _FunctionSearchAdapter(SearchPort):
    """Compatibility for the standalone check() helper and deterministic tests."""

    def find(self, query):
        rows, errors = search(query)
        return SearchResponse([Publication.from_dict(row) for row in rows], errors)


def check(
    claim,
    mode="verify",
    allow_search=False,
    sources=None,
    origin=None,
    allow_source_read=False,
):
    return FactChecker(_FunctionSearchAdapter(), PublicSourceReader()).check(
        claim, mode, allow_search, sources, origin, allow_source_read
    )
