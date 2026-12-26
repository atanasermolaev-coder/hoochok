"""Тесты не читают настоящий .env разработчика: иначе они пошли бы в Google с его ключом."""

import os

os.environ["KRUCHOK_ENV_FILE"] = os.devnull

import pytest


@pytest.fixture(autouse=True)
def forget_search():
    """Недавние ответы живут в памяти: один тест не должен мешать другому."""
    from kruchok.adapters import search, wikipedia

    search._answers.clear()
    wikipedia._closed_until = 0.0
    yield
