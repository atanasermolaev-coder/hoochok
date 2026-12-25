#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
command -v tesseract >/dev/null || { echo "Install tesseract-ocr 5.x first"; exit 1; }
[ -x .venv/bin/python ] || python3 -m venv .venv
if ! .venv/bin/python scripts/runtime_ready.py requirements-lock.txt; then
  .venv/bin/python -m pip install -r requirements-lock.txt
  .venv/bin/python -m pip install --no-deps -e .
fi
.venv/bin/python -m scripts.selfcheck
exec .venv/bin/python -m uvicorn kruchok.api:app --host 127.0.0.1 --port 8000 --no-access-log
