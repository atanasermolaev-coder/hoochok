"""Deterministic browser CI fixture; never imported by the production app."""

from kruchok.api import app
from kruchok.bootstrap import get_fact_checker
from kruchok.domain.entities import Publication
from kruchok.domain.ports import SearchResponse, SearchPort
from kruchok.services.factcheck import FactChecker


class FixtureSearch(SearchPort):
    def find(self, query):
        return SearchResponse(
            [
                Publication(
                    title="Учебный материал проверки браузера",
                    url="https://example.org/browser-fixture",
                    snippet="Aalto исследовал 193 мобильных интерфейса",
                    provider="Тестовый адаптер",
                    source_kind="publisher_article",
                )
            ],
            [],
        )


app.dependency_overrides[get_fact_checker] = lambda: FactChecker(FixtureSearch())
