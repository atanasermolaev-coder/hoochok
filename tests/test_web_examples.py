"""Примеры на сайте должны совпадать с тем, что находит анализатор.

Фразы берутся прямо из исходников сайта: если поправить текст или правило, тест покажет расхождение.
"""

import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from kruchok.api import app

ROOT = Path(__file__).resolve().parents[1]
client = TestClient(app)

LURES = re.findall(
    r'\{code:"(K\d)".*?bait:"([^"]+)",honest:"([^"]+)"\}',
    (ROOT / "web/src/lures.ts").read_text(encoding="utf-8"),
    re.S,
)
SCENES = (ROOT / "web/src/game/scenes.tsx").read_text(encoding="utf-8")
# Уловки сцен: id, код из shared/tricks.ts и фраза для сервера.
BAITS = re.findall(
    r'^\s+(\w+):\{code:"([\w-]+)",text:"([^"]+)",why:"[^"]+"\}',
    SCENES,
    re.M,
)
# Всё, на что можно нажать: id и текст, который видит человек.
SPOTS = {
    key: re.sub(r"<[^>]+>", "", body).strip()
    for key, body in re.findall(r'<S id="(\w+)"[^>]*>(.*?)</S>', SCENES)
}


def codes(text: str) -> set[str]:
    r = client.post("/api/v1/text", json={"text": text})
    assert r.status_code == 200, r.text
    return {t["code"] for t in r.json()["techniques"]}


def test_sources_are_parsed():
    assert [code for code, _, _ in LURES] == [f"K{n}" for n in range(1, 10)]
    assert len(BAITS) == 19 and SCENES.count('{key:"') == 3
    assert {key for key, _, _ in BAITS} <= set(SPOTS)


@pytest.mark.parametrize("code,bait,honest", LURES)
def test_lure_is_found_and_its_honest_version_is_not(code, bait, honest):
    assert code in codes(bait)
    assert codes(honest) == set()


@pytest.mark.parametrize("key,code,text", BAITS)
def test_scene_bait(key, code, text):
    # Часы в таймере идут, поэтому сравниваем только слова перед ними.
    assert text.startswith(SPOTS[key])
    # Галочки и спрятанные кнопки сделаны обычными словами: их ищет расширение по разметке.
    assert code in codes(text) if code.startswith("K") else not codes(text)


@pytest.mark.parametrize("key", sorted(set(SPOTS) - {key for key, _, _ in BAITS}))
def test_scene_neutral_phrase(key):
    assert codes(SPOTS[key]) == set()
    assert f"{key}:" in SCENES, "у нейтральной фразы нет пояснения"
