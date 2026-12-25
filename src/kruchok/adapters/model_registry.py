"""Versioned model artifact validation for the local administrator."""

from functools import lru_cache
from pathlib import Path
import hashlib
import json
from kruchok.config import MODELS

REQUIRED = {
    "eng.traineddata",
    "rus.traineddata",
    "m1.onnx",
    "m1.json",
    "m2.onnx",
    "m2.json",
    "rubert-encoder-int8.onnx",
    "rubert-tokenizer.json",
    "ui-risk.json",
}


@lru_cache(maxsize=1)
def integrity_status() -> dict:
    try:
        raw = json.loads((MODELS / "manifest.json").read_text(encoding="utf-8"))
        rows = raw["files"]
        if {row["file"] for row in rows} != REQUIRED:
            raise ValueError("Invalid manifest entries")
        checked = []
        for row in rows:
            name = row["file"]
            if Path(name).name != name:
                raise ValueError("Invalid filename")
            p = MODELS / name
            with p.open("rb") as stream:
                digest = hashlib.file_digest(stream, "sha256").hexdigest()
            checked.append(
                {
                    "file": name,
                    "sha256": digest,
                    "ok": digest == row["sha256"] and p.stat().st_size == row["bytes"],
                }
            )
        return {"ok": all(row["ok"] for row in checked), "files": checked}
    except (OSError, ValueError, TypeError, KeyError):
        return {
            "ok": False,
            "files": [],
            "note": "Манифест моделей отсутствует или некорректен. Проверьте файлы.",
        }
