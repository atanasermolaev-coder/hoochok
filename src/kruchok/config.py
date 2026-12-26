from pathlib import Path
import os

ROOT = Path(
    os.environ.get("KRUCHOK_ROOT", str(Path(__file__).resolve().parents[2]))
).resolve()
ENV_FILE = Path(os.environ.get("KRUCHOK_ENV_FILE", str(ROOT / ".env")))
MODELS = ROOT / "models"
MAX_BYTES = 8 * 1024 * 1024
MAX_PIXELS = 16_000_000
MAX_TEXT = 20_000
TESSERACT = os.getenv("TESSERACT_CMD", "tesseract")
TESSDATA = Path(os.getenv("TESSDATA_DIR", str(MODELS)))
OCR_LANG = os.getenv("OCR_LANG", "rus+eng")
SEARCH_ENABLED = os.getenv("KRUCHOK_ENABLE_SEARCH", "1") == "1"


def extra_hosts() -> set[str]:
    return {
        value.strip().lower()
        for value in os.getenv("KRUCHOK_ALLOWED_HOSTS", "").split(",")
        if value.strip()
    }


def extra_origins() -> set[str]:
    return {
        value.strip().rstrip("/")
        for value in os.getenv("KRUCHOK_ALLOWED_ORIGINS", "").split(",")
        if value.strip()
    }


def allowed_extension_ids() -> set[str]:
    return {
        value.strip()
        for value in os.getenv("KRUCHOK_EXTENSION_IDS", "").split(",")
        if value.strip()
    }


def secret(name: str) -> str:
    """Ключ внешнего сервиса из окружения или из файла .env рядом с проектом.

    Файл читаем каждый раз: после scripts/set_google_key.py и set_openrouter_key.py сервер не нужно перезапускать.
    """
    value = os.environ.get(name, "").strip()
    if value:
        return value
    try:
        lines = ENV_FILE.read_text(encoding="utf-8").splitlines()
    except OSError:
        return ""
    for line in lines:
        key, _, value = line.partition("=")
        if key.strip() == name:
            return value.strip().strip("\"'")
    return ""


def user_agent() -> str:
    """Как Крючок представляется Википедии и редакциям.

    С контактом (ссылка на проект или почта) Википедия разрешает 200 запросов в минуту, без него 10:
    https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits
    """
    return f"Kruchok-Research/1.4 ({secret('KRUCHOK_CONTACT') or 'local educational project'})"


def google_key() -> str:
    return secret("GOOGLE_FACTCHECK_API_KEY")


def google_enabled() -> bool:
    return bool(google_key())


def openrouter_key() -> str:
    return secret("OPENROUTER_API_KEY")


def openrouter_models() -> list[str]:
    """Модели по порядку: если первая занята, OpenRouter сам спросит следующую.

    Бесплатные модели приходят и уходят, поэтому список можно заменить через OPENROUTER_MODELS.
    """
    chosen = [x.strip() for x in secret("OPENROUTER_MODELS").split(",") if x.strip()]
    return chosen[:3] or [
        "nvidia/nemotron-3.5-super-vl:free",
        "particle-ai/particle-1:free",
        "z-ai/glm-5.3:free",
    ]


def translator_enabled() -> bool:
    return SEARCH_ENABLED and bool(openrouter_key())
