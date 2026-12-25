#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
command -v tesseract >/dev/null || { echo "Install tesseract-ocr 5.x first"; exit 1; }
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-lock.txt
.venv/bin/python -c "from server.kruchok.ocr import ocr_status; from server.kruchok.classifier import model; from server.kruchok.saliency import onnx_model; assert ocr_status()['available']; assert model() and onnx_model(); print('OCR and ONNX models ready')"
exec .venv/bin/python -m uvicorn server.kruchok.api:app --host 127.0.0.1 --port 8000 --no-access-log
