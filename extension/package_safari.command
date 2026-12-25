#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
[ "$(uname -s)" = Darwin ] || { echo 'Этот шаг требуется только на Mac.' >&2; exit 1; }
[ -f dist-safari/manifest.json ] || { echo 'Сначала распакуйте весь архив 1.4; папка dist-safari обязательна.' >&2; exit 1; }
command -v xcrun >/dev/null || { echo 'Установите Xcode и запустите его один раз.' >&2; exit 1; }
if xcrun --find safari-web-extension-packager >/dev/null 2>&1; then tool=safari-web-extension-packager
elif xcrun --find safari-web-extension-converter >/dev/null 2>&1; then tool=safari-web-extension-converter
else echo 'Не найден Safari web extension packager: выберите полный Xcode в xcode-select.' >&2; exit 1; fi
output="$PWD/safari-xcode"
[ ! -e "$output" ] || { echo "Папка $output уже существует, не перезаписываю. Откройте имеющийся проект Xcode." >&2; exit 1; }
bundle="${KRUCHOK_SAFARI_BUNDLE_ID:-org.kruchok.local}"
exec xcrun "$tool" "$PWD/dist-safari" --project-location "$output" --app-name Kruchok --bundle-identifier "$bundle" --swift --macos-only --copy-resources
