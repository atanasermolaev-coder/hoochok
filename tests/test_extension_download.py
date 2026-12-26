"""Сайт отдаёт готовое расширение, и оно сразу знает адрес своего сервера."""

import os
import json
import re
import subprocess
import sys
import zipfile
from io import BytesIO
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from kruchok.analysis.conditions import GROUPS
from kruchok.api import app
from kruchok.domain.taxonomy import ALL

ROOT = Path(__file__).resolve().parents[1]


def download(browser: str, base: str = "http://127.0.0.1:8010") -> zipfile.ZipFile:
    r = TestClient(app, base_url=base).get(f"/download/kruchok-{browser}.zip")
    assert r.status_code == 200, r.text
    assert r.headers["content-type"] == "application/zip"
    assert f'filename="kruchok-{browser}.zip"' in r.headers["content-disposition"]
    return zipfile.ZipFile(BytesIO(r.content))


@pytest.mark.parametrize("browser,folder", [("chrome", "dist"), ("firefox", "dist-firefox")])
def test_archive_holds_the_whole_build(browser, folder):
    archive, source = download(browser), ROOT / "extension" / folder
    files = {p.relative_to(source).as_posix() for p in source.rglob("*") if p.is_file()}
    # Манифест лежит в корне: иначе браузер не примет распакованную папку.
    assert set(archive.namelist()) == files and "manifest.json" in files
    assert archive.read("content.js") == (source / "content.js").read_bytes()


def test_extension_talks_to_the_server_it_came_from():
    chrome, firefox = download("chrome"), download("firefox")
    for archive in (chrome, firefox):
        assert json.loads(archive.read("server.json")) == {"server": "http://127.0.0.1:8010"}
    hosts = json.loads(chrome.read("manifest.json"))["host_permissions"]
    assert "http://127.0.0.1:8010/*" in hosts
    assert not any(":" in h.split("//")[1] for h in json.loads(firefox.read("manifest.json"))["host_permissions"])


def test_unknown_browser_and_missing_build(monkeypatch, tmp_path):
    client = TestClient(app)
    assert client.get("/download/kruchok-opera.zip").status_code == 422
    monkeypatch.setattr("kruchok.api.routes.system.ROOT", tmp_path)
    r = client.get("/download/kruchok-chrome.zip")
    assert r.status_code == 404 and "не собрано" in r.json()["detail"]


def test_extension_uses_the_same_rules_as_the_server():
    run = subprocess.run(
        [sys.executable, "scripts/export_extension_rules.py", "--check"],
        cwd=ROOT,
        capture_output=True,
        encoding="utf-8",
        env={**os.environ, "PYTHONIOENCODING": "utf-8"},
    )
    assert run.returncode == 0, run.stdout + run.stderr


def test_words_are_the_same_everywhere():
    """Названия и объяснения уловок и условий на сервере, на сайте и в расширении совпадают."""
    tricks = (ROOT / "shared/tricks.ts").read_text(encoding="utf-8")
    for t in ALL:
        assert f'code:"{t.code}"' in tricks
        assert f'term:"{t.name}"' in tricks
        assert f'why:"{t.explanation}",advice:"{t.advice}"' in tricks
    lists = (ROOT / "extension/src/shared.ts").read_text(encoding="utf-8")
    titles = dict(re.findall(r'\["(V\d-[\w-]+)","([^"]+)","', lists))
    for prefix, group in (("V1", "purchase"), ("V2", "privacy")):
        for code, (title, _) in GROUPS[group].items():
            assert titles[f"{prefix}-{code}"] == title
