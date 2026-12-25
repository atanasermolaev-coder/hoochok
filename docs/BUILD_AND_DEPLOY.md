# Сборка, CI и запуск 1.4

## Локальная сборка (без публикации)

Из корня репозитория (Python 3.12, Git, Node.js 22 или новее):

```bash
npm ci --prefix web
npm run build --prefix web
npm ci --prefix extension
npm run build --prefix extension
npm test --prefix extension
python -m pip install -r requirements-lock.txt -r requirements-dev.txt
python -m pip install --no-deps -e .
python -m pytest
python -m scripts.selfcheck
python scripts/build_release.py --output release
```

На Mac вместо requirements-lock.txt используйте requirements-macos-arm64.txt
или requirements-macos-x86_64.txt. Все модели поставляются в архиве;
при повторном запуске установка не повторяется, если профиль соответствует.

`build_release.py` требует Git checkout, формирует архив проекта из tracked
sources и актуальных dist, отдельные ZIP расширений и SHA256SUMS.txt.
Не включает .env, private TLS keys, venv/npm caches. Из обычного архива
для запуска Git не нужен.

## CI / release

.github/workflows/ci.yml запускает Python на Ubuntu, Windows, macOS Apple
Silicon и Intel, браузерные проверки Chromium/WebKit/Firefox, Node-тесты и
сборку Docker. Браузерный CI использует тестовый SearchPort (без внешних
сетевых вызовов для поиска); реальный публичный API проверяется отдельно.
Chromium job требует настоящий MV3 worker. Safari и Firefox проверки
движка используют адаптер системных API расширения, не нативный Safari/Firefox
менеджер расширений.

После ручного запуска workflow или пуша тега v1.4.0 успешные задания собирают
артефакты полного проекта, расширений, контрольные суммы и Windows Setup.exe.
Workflow не публикует релиз и не разворачивает неизвестный сервер автоматически.
В этой среде GitHub Actions не запускался: в репозитории следует посмотреть
результаты Actions. Раннеры: https://docs.github.com/en/actions/reference/runners/github-hosted-runners

## Windows Setup

deployment/windows/Kruchok.iss — исходник Inno Setup 6. Устанавливает
файлы программы в профиль текущего пользователя, создаёт ярлыки.
Для локальной компиляции после сборки dist:

```powershell
& "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" deployment\windows\Kruchok.iss
```

Требует Python 3.12 и Tesseract 5.x; установщик не скачивает и не устанавливает
их скрытно. Нативный EXE не собран в Linux, рецепт должен пройти Windows CI.
macOS: start_macos.command и инструкция Xcode / временного Safari расширения.
Подписанный .app, DMG и App Store не заявляются: требуется Mac и подпись Apple.

## HTTPS-профиль

Сначала проверьте локальный контейнер `docker compose up --build`. Для
контролируемого удалённого сервера поместите собственные сертификаты
в deployment/certs (в Git не включаются), задайте домен и интерфейс VPN:

```bash
export KRUCHOK_PUBLIC_HOST=kruchok.example.net
export KRUCHOK_GATEWAY_BIND=127.0.0.1
docker compose -f deployment/compose.https.yaml config
docker compose -f deployment/compose.https.yaml up --build -d
```

Значения примеры, не реальный развёрнутый домен. Gateway по умолчанию слушает
loopback; для удалённого доступа используйте авторизованный VPN/private
interface и firewall/контроль доступа. Не публикуйте открытый API
в интернете: CORS и rate limit не аутентификация. Внешний поиск в удалённом
профиле по умолчанию выключен; включать KRUCHOK_ENABLE_SEARCH=1 только
с пониманием квот публичных API. Google ключ опционален и передается через
переменную окружения, не в браузер/репозиторий. Для установки на конкретном
домене нужны данные сервера/сертификат, действия владельца и тест доступа.
