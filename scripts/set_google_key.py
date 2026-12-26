"""Подключить Google Fact Check: спросить ключ, проверить его и сохранить в .env рядом с проектом.

Запуск: .venv/bin/python scripts/set_google_key.py
Ключ при вводе не показывается, в Git файл .env не попадает.
"""

import getpass
import sys
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from kruchok.adapters.fact_sources import GOOGLE_ENDPOINT  # noqa: E402
from kruchok.config import ENV_FILE  # noqa: E402

NAME = "GOOGLE_FACTCHECK_API_KEY"


def check(key: str) -> str:
    """Пустая строка, если Google ключ принял."""
    try:
        r = httpx.get(
            GOOGLE_ENDPOINT,
            params={"query": "луна", "languageCode": "ru", "pageSize": 1},
            headers={"X-Goog-Api-Key": key},
            timeout=15,
        )
    except httpx.HTTPError:
        return "Google не ответил. Проверьте интернет и попробуйте ещё раз."
    if r.status_code == 200:
        return ""
    if r.status_code == 403:
        return "Ключ есть, но Fact Check Tools API для него не включён. Включите его в Google Cloud и подождите пару минут."
    return "Google не принял ключ. Проверьте, что скопировали его целиком."


def save(key: str, name: str = NAME) -> None:
    lines = ENV_FILE.read_text(encoding="utf-8").splitlines() if ENV_FILE.exists() else []
    lines = [x for x in lines if x.partition("=")[0].strip() != name] + [f"{name}={key}"]
    ENV_FILE.touch(mode=0o600)
    ENV_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    key = getpass.getpass("Ключ Google (на экране не появится): ").strip()
    if not key:
        print("Ключ пустой, ничего не изменилось.")
        return 1
    problem = check(key)
    if problem:
        print(problem)
        return 1
    save(key)
    print("Готово. Google Fact Check подключён, перезапускать сервер не нужно.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
