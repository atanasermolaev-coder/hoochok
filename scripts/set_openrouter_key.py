"""Подключить нейросеть через OpenRouter: спросить ключ, проверить его и сохранить в .env рядом с проектом.

Запуск: .venv/bin/python scripts/set_openrouter_key.py
Ключ при вводе не показывается, в Git файл .env не попадает. Проверка тратит один бесплатный запрос.
"""

import getpass
import os

import httpx

from set_google_key import save  # он же добавляет src в пути поиска

from kruchok.adapters.openrouter import OpenRouterTranslator
from kruchok.domain.ports import TranslatorSilent

NAME = "OPENROUTER_API_KEY"


def check(key: str) -> tuple[bool, str]:
    """Принят ли ключ и что сказать человеку."""
    try:
        r = httpx.get(
            "https://openrouter.ai/api/v1/key",
            headers={"Authorization": f"Bearer {key}"},
            timeout=15,
        )
    except httpx.HTTPError:
        return False, "OpenRouter не ответил. Проверьте интернет и попробуйте ещё раз."
    if r.status_code != 200:
        return False, "OpenRouter не принял ключ. Проверьте, что скопировали его целиком."
    try:
        free = r.json()["data"].get("free_model_daily_requests") or {}
        limit, used = int(free["limit"]), int(free["used"])
    except (ValueError, KeyError, TypeError, AttributeError):
        return True, ""
    return True, f"Бесплатных запросов в день: {limit}, сегодня потрачено {used}. На одну проверку уходит два."


def main() -> int:
    key = getpass.getpass("Ключ OpenRouter (на экране не появится): ").strip()
    if not key:
        print("Ключ пустой, ничего не изменилось.")
        return 1
    accepted, note = check(key)
    if not accepted:
        print(note)
        return 1
    save(key, NAME)
    if note:
        print(note)
    os.environ[NAME] = key
    print("Проверяем нейросеть на одной фразе, подождите до 20 секунд.")
    try:
        phrase = OpenRouterTranslator().translate("Земля плоская", ["en"])["en"]
    except TranslatorSilent as exc:
        print("Ключ сохранён, но ответа пока нет.", exc)
        print("Проверьте, что бесплатные модели разрешены: https://openrouter.ai/settings/privacy")
        return 1
    print(f"Готово, нейросеть отвечает: «Земля плоская» она перевела как «{phrase}». Перезапускать сервер не нужно.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
