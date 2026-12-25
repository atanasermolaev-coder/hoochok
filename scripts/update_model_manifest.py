"""Regenerate checksums after an intentional model replacement; run selfcheck afterward."""

from pathlib import Path
import hashlib
import json
from kruchok.adapters.model_registry import REQUIRED
from kruchok.config import MODELS

if __name__ == "__main__":
    files = []
    for name in sorted(REQUIRED):
        p = MODELS / name
        with p.open("rb") as stream:
            sha = hashlib.file_digest(stream, "sha256").hexdigest()
        files.append({"file": name, "sha256": sha, "bytes": p.stat().st_size})
    (MODELS / "manifest.json").write_text(
        json.dumps({"schema_version": 1, "files": files}, indent=2) + "\n"
    )
    print("Manifest updated. Restart the server and run python -m scripts.selfcheck.")
