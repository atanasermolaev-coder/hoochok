from pathlib import Path
import os

ROOT = Path(
    os.environ.get("KRUCHOK_ROOT", str(Path(__file__).resolve().parents[2]))
).resolve()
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


def google_enabled() -> bool:
    return bool(os.environ.get("GOOGLE_FACTCHECK_API_KEY", "").strip())
