# Крючок 1.4: macOS и браузеры

## Локальный сервер на Mac

Поддерживаемый профиль: macOS Sonoma 14 или новее, нативный CPython 3.12,
Intel x86_64 или Apple Silicon arm64. Для подключения к уже запущенному серверу
локальный Python и Tesseract не нужны.

1. Распакуйте весь архив. Установите [Python 3.12](https://www.python.org/downloads/macos/)
   и [Tesseract OCR](https://tesseract-ocr.github.io/tessdoc/Installation.html).
   Если Homebrew уже установлен, выполните `brew install python@3.12 tesseract`.
   На Apple Silicon используйте нативный терминал (не Rosetta).
2. В Terminal откройте папку проекта. Выполните:
   ```bash
   chmod +x start_macos.command
   ./start_macos.command
   ```
   Первый запуск устанавливает зависимости и проверяет OCR, ONNX и демо.
   Только проверка: `./start_macos.command --check-only`.
3. Откройте http://127.0.0.1:8000/ в браузере. Для остановки сервера нажмите Ctrl+C.

На Intel используется ONNX Runtime 1.23.2, на Apple Silicon — 1.32.0.
Модели и входы одинаковые. Лаунчер не устанавливает Homebrew и не требует sudo.
Если Python или Tesseract установлены нестандартно, задайте KRUCHOK_PYTHON или
TESSERACT_CMD абсолютным путём к исполняемому файлу.

## Расширения

| Браузер | Сборка | Установка для разработки |
|---|---|---|
| Chrome 120+ | extension/dist | chrome://extensions → режим разработчика → загрузить распакованное |
| Edge 120+ | extension/dist | edge://extensions → режим разработчика → загрузить распакованное |
| Safari 17.4+ | extension/dist-safari | временная установка в новых Safari или проект Xcode |
| Firefox 128+ | extension/dist-firefox | about:debugging#/runtime/this-firefox → Load Temporary Add-on → manifest.json |

Рекомендуются актуальные версии браузеров. Минимальная версия — цель сборки,
а не утверждение о проверке на каждом релизе.

### Safari

В новой версии Safari, поддерживающей временные Web Extensions:

1. Safari → Settings → Advanced → Show features for web developers.
2. Safari → Settings → Developer → Add Temporary Extension…
3. Выберите папку `extension/dist-safari` или отдельный ZIP Safari с manifest.json
   в корне. Подтвердите установку собственного неподписанного расширения.
4. Safari → Settings → Extensions → включите «Крючок», предоставьте доступ
   к проверяемому сайту и локальному серверу при необходимости.
5. Доступ к серверу браузер спросит сам при первой проверке снимка или утверждения.
   Другой адрес задаётся в окне расширения: «Настройки» → «Сервер». Для работы с выделением используйте
   контекстное меню или кнопку «Взять выделенный текст со страницы».

Временное расширение удаляется при закрытии Safari или через 24 часа.
Если Add Temporary Extension… не отображается, используйте полный Xcode:
```bash
chmod +x extension/package_safari.command
./extension/package_safari.command
```
Скрипт подготовит отдельный проект в `extension/safari-xcode/` с помощью
официального safari-web-extension-packager или safari-web-extension-converter.
Откройте созданный Xcode-проект, выберите macOS-таргет приложения и запустите
Run. Включите расширение в настройках Safari. Для неподписанной разработки
может понадобиться разрешение unsigned extensions в меню разработчика.
Не отключайте общие механизмы безопасности Safari. Постоянная установка /
распространение через App Store требуют собственной подписи и процедуры Apple.
Xcode-проект генерируется на настоящем Mac; готовый подписанный .app не поставляется.

### Разрешения и безопасность

- Анализ активной вкладки по действию пользователя, ручное выделение текста.
- Если браузер не предоставляет контекстное меню, доступна кнопка выделения.
- Если браузер ограничивает захват страницы, можно вручную загрузить снимок в веб-интерфейсе.
- В Safari/Firefox background работает как непостоянная event page, в Chromium
  как service worker. Короткоживущие данные для перехода в панель хранятся
  в session storage либо в памяти; не сохраняются в долговременной истории.
- Backend принимает chrome-extension://ID и строго UUID-сформированные
  safari-web-extension://UUID / moz-extension://UUID. При заданном
  KRUCHOK_EXTENSION_IDS используется явный список разрешённых ID/UUID через
  запятую (без схемы). UUID Safari может измениться при переустановке. Не разрешает Origin: null или любой сайт.
- В Safari/Firefox шаблоны browser permissions не содержат порт, но запросы
  клиента идут строго к настроенному API origin. Для удалённого API требуется HTTPS.

## Источники

- [Запуск Safari Web Extension](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension)
- [Упаковка Safari Web Extension](https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari)
- [Совместимость Web Extensions](https://developer.apple.com/documentation/safariservices/assessing-your-safari-web-extension-s-browser-compatibility)
- [Оптимизация Safari Web Extensions](https://developer.apple.com/documentation/safariservices/optimizing-your-web-extension-for-safari)
- [Chrome match patterns](https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns)
- [MDN match patterns](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Match_patterns)

## Граница проверки

Результаты 1.4 описаны в CHANGELOG_1.4.md. Linux WebKit использует тот же
семейный движок, что Safari, но не заменяет нативную установку Safari на macOS.
Подпись, Xcode-сборка, менеджер разрешений реального браузера и запуск backend
на самом Mac требуют финальной проверки на Mac. Это не заявление о сертификации.
