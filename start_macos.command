#!/bin/bash
# Start on macOS Sonoma 14+ (Apple Silicon and Intel). No sudo, no Homebrew install.
set -euo pipefail
cd "$(dirname "$0")"
fail(){ printf '\nОшибка: %s\n' "$1" >&2; exit 1; }
[ "$(uname -s)" = Darwin ] || fail 'Этот launcher предназначен для macOS; на Linux используйте start_linux.sh, на Windows — start_windows.cmd.'
major=$(sw_vers -productVersion | cut -d. -f1)
[ "$major" -ge 14 ] || fail 'Требуется macOS 14 или новее для локальных бинарных зависимостей. Можно использовать удалённый сервер Крючка через браузер.'
arch=$(uname -m)
# Do not install x86 packages under Rosetta on Apple Silicon by accident.
if [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ]; then arch=arm64; fi
case "$arch" in arm64|x86_64) ;; *) fail "Неизвестная архитектура: $arch" ;; esac
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
PYTHON_BIN="${KRUCHOK_PYTHON:-}"
if [ -z "$PYTHON_BIN" ]; then
  for candidate in python3.12 /opt/homebrew/bin/python3.12 /usr/local/bin/python3.12 /Library/Frameworks/Python.framework/Versions/3.12/bin/python3.12 python3; do
    if command -v "$candidate" >/dev/null 2>&1 && "$candidate" -c 'import sys; assert sys.version_info[:2]==(3,12)' >/dev/null 2>&1; then PYTHON_BIN="$candidate"; break; fi
  done
fi
[ -n "$PYTHON_BIN" ] || fail 'Установите Python 3.12 (https://www.python.org/downloads/macos/ или brew install python@3.12).'
"$PYTHON_BIN" -c 'import sys,platform; assert sys.version_info[:2]==(3,12); assert platform.machine()==sys.argv[1]' "$arch" >/dev/null 2>&1 || fail "Нужен нативный Python 3.12 для $arch. На Apple Silicon не запускайте Terminal через Rosetta. KRUCHOK_PYTHON может указывать на выбранный интерпретатор."
if [ -z "${TESSERACT_CMD:-}" ]; then
  if command -v tesseract >/dev/null 2>&1; then export TESSERACT_CMD="$(command -v tesseract)"; else fail 'Установите Tesseract 5.x (brew install tesseract). Веса rus и eng уже в models.'; fi
fi
"$TESSERACT_CMD" --version >/dev/null 2>&1 || fail 'Tesseract недоступен. Проверьте TESSERACT_CMD.'
venv=".venv-macos-$arch"
if [ ! -x "$venv/bin/python" ]; then "$PYTHON_BIN" -m venv "$venv"; fi
"$venv/bin/python" -c 'import platform,sys; assert platform.machine()==sys.argv[1] and sys.version_info[:2]==(3,12)' "$arch" || fail "В окружении $venv другая версия Python или архитектура. Переименуйте папку окружения и запустите снова."
if ! "$venv/bin/python" scripts/runtime_ready.py "requirements-macos-$arch.txt"; then
  "$venv/bin/python" -m pip install --only-binary=:all: -r "requirements-macos-$arch.txt"
  "$venv/bin/python" -m pip install --no-deps -e .
fi
"$venv/bin/python" -m scripts.selfcheck
if [ "${1:-}" = "--check-only" ]; then printf '\nПроверка macOS-профиля завершена.\n'; exit 0; fi
printf '\nКрючок запущен на http://127.0.0.1:8000/\nОткройте ссылку в Safari, Chrome, Edge или Firefox. Для остановки нажмите Ctrl+C.\n'
exec "$venv/bin/python" -m uvicorn kruchok.api:app --host 127.0.0.1 --port 8000 --no-access-log
