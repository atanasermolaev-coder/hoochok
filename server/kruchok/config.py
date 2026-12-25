from pathlib import Path
import os

ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / "models"
MAX_BYTES = 8 * 1024 * 1024
MAX_PIXELS = 16_000_000
MAX_TEXT = 20_000
TESSERACT = os.getenv("TESSERACT_CMD", "tesseract")
TESSDATA = Path(os.getenv("TESSDATA_DIR", str(MODELS)))
OCR_LANG = os.getenv("OCR_LANG", "rus+eng")
SEARCH_ENABLED = os.getenv("KRUCHOK_ENABLE_SEARCH", "1") == "1"
