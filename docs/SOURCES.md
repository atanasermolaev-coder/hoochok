# Источники и условия использования
Данные учебной задачи: отчёты ПР1–ПР8 (СФУ, 2026) и отдельная концепция «Крючок». Они не входят целиком в ZIP; матрица соответствия в REQUIREMENTS.md.

## Реально использованы
- Tesseract OCR 5: https://github.com/tesseract-ocr/tesseract (Apache-2.0); документация установки https://tesseract-ocr.github.io/tessdoc/Installation.html. Языковые веса rus и eng: https://github.com/tesseract-ocr/tessdata_fast (Apache-2.0; LICENSE-tessdata.txt включён). SHA256 веса записаны в MODEL_SHA256.txt.
- Leiva, L. A., Xue, Y., Bansal, A., et al. (2020). *Understanding Visual Saliency in Mobile User Interfaces*. MobileHCI. DOI 10.1145/3379503.3403557. https://userinterfaces.aalto.fi/mobile-saliency/. Публичный архив для исследовательского использования: https://userinterfaces.aalto.fi/mobile-saliency/resources/mobile-ui-saliency.zip. Использованы лишь изображения экранов и агрегированные карты плотности/фиксаций, без чтения индивидуальных записей; исходный архив не включён в поставку. Явное разрешение на перепубликацию оригинальных скриншотов не найдено, поэтому они не распространяются. Приведены собственная модель, параметры, скрипт обучения и агрегированные результаты. При коммерческом применении уточнить условия у владельцев набора.
- Mathur, A., Acar, G., Friedman, M., et al. (2019). *Dark Patterns at Scale: Findings from a Crawl of 11K Shopping Websites*. https://webtransparency.cs.princeton.edu/dark-patterns/. CSV: https://webtransparency.cs.princeton.edu/dark-patterns/assets/dark-patterns-v2.csv. Репозиторий https://github.com/aruneshmathur/dark-patterns указывает GPLv3 и сторонние уведомления. Оригинальная CSV не поставляется; отобранная часть dev (489 train, 168 validation после дедупликации) использована для обучения и калибровки M1 на приблизительно сопоставленных К6–К8, для выработки общих правил и внешней оценки полноты на отложенных доменах. Производные ONNX-веса и словарь TF-IDF включены; для повторного обучения используйте исходный CSV с сайта авторов. Условия дальнейшего публичного распространения исходного набора/модели следует проверить отдельно. Маппинг исследовательских категорий приблизительный, не исчерпывающая разметка К1–К8.
- Hou, X., Zhang, L. (2007). *Saliency Detection: A Spectral Residual Approach*. CVPR. Использована идея спектрального остатка, реализация написана самостоятельно.
- Wikipedia MediaWiki Action API: https://www.mediawiki.org/wiki/API:Search; Crossref REST API: https://www.crossref.org/documentation/retrieve-metadata/rest-api/. Бесплатные публичные запросы без ключа, действуют лимиты/условия поставщиков. Сервис отправляет только текст явного запроса после отдельного согласия; оригинальные страницы не загружаются автоматически.
- FastAPI https://fastapi.tiangolo.com/; OpenCV https://opencv.org/; NumPy https://numpy.org/; Pillow https://python-pillow.org/; scikit-learn https://scikit-learn.org/; ONNX https://onnx.ai/; ONNX Runtime https://onnxruntime.ai/; React https://react.dev/; Vite https://vite.dev/; Chrome Manifest V3 https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3; TanStack Query https://tanstack.com/query. Для воспроизводимости используются Python lock верхнего уровня и npm lock; лицензии зависимостей доступны в исходных пакетах.

## Рассмотрены, но не встроены
- SemEval 2020 Task 11, Da San Martino et al. https://aclanthology.org/2020.semeval-1.186/. Данные https://zenodo.org/records/3952415; преимущественно англоязычные политические/новостные тексты, условия перераспространения исходных статей не проверены. Не использованы в поставке.
- UEyes, Jiang et al., CHI 2023 https://userinterfaces.aalto.fi/ueyeschi23/. Набор шире мобильных экранов; потенциальное дальнейшее исследование. Не включён. 
- PaddleOCR/EasyOCR и pretrained ruBERT/XLM-RoBERTa из ПР1–ПР2: альтернативы. Вместо них в этой поставке Tesseract и лёгкая baseline M1 без многогигабайтных весов, явное ограничение.

### Поиск для «Правда ли это», проверено 26.12.2026
- Google Fact Check Tools: подключён. Разборы на русском нашлись для 10 из 48 фраз, в основном школьных фактов и старых мифов, и для 7 из 14 слухов из новостей и чатов. Чаще всего это «Проверено.Медиа» и «Лапша Медиа». Похожий разбор не значит, что неверна сама фраза, поэтому вывод Крючок даёт только при точном совпадении.
- Tavily Search API https://docs.tavily.com/: отвечает на русском и без ключа, но [условия](https://www.tavily.com/terms) запрещают доступ пользователям из России и разрешают обучать модели на присланных запросах. Не используется.
- «Лапша Медиа» и Naked Science: robots.txt закрывает поиск для программ. Не используются.
- «XX2 век», «Нейроновости», «Медфронт», Комиссия РАН по борьбе с лженаукой, Factcheck.kg: поиск открыт, но на 48 проверочных утверждениях что-то нашлось только для девяти, и почти всё не по теме. Не используются.
- Небольшие открытые модели, которые решают, подтверждает ли отрывок фразу. Проверены на отрывках Википедии к 48 утверждениям с известным ответом (28 ложных, 20 верных), порог уверенности 0,7:

  | Модель | Размер | Верно | Ошибок | Промолчала |
  |---|---|---|---|---|
  | [rubert-base-cased-nli-threeway](https://huggingface.co/cointegrated/rubert-base-cased-nli-threeway), int8 | 179 МБ | 17 | 14 | 17 |
  | [multilingual-MiniLMv2-L6-mnli-xnli](https://huggingface.co/MoritzLaurer/multilingual-MiniLMv2-L6-mnli-xnli), int8 | 107 МБ | 6 | 2 | 40 |
  | [mDeBERTa-v3-base-xnli-multilingual-nli-2mil7](https://huggingface.co/MoritzLaurer/mDeBERTa-v3-base-xnli-multilingual-nli-2mil7), int8 | 339 МБ | 5 | 2 | 41 |

  Статьи пересказывают миф, прежде чем его опровергнуть, и модель принимает пересказ за подтверждение. Не используются.
- OpenRouter https://openrouter.ai/docs/: перевод фразы и найденного, ключ владельца сервера. Вывод нейросети по источникам пробовали 26.12.2026 и убрали: на 48 фразах Nemotron 3.5 Super дал 31 верный ответ, 0 ошибок, 12 раз промолчал.
- Yandex Search API https://aistudio.yandex.ru/ru/docs/search-api/pricing: платный, 488 ₽ за 1000 запросов, с готовым ответом 5080 ₽. Не подключён.

## Источники версии 1.1
- Google Fact Check Tools, официальная документация: https://developers.google.com/fact-check/tools/api/ и https://developers.google.com/fact-check/tools/api/reference/rest/v1alpha1/claims/search. Для API необходим личный ключ; платные сервисы не добавлены.
- FactCheck.org, публичный REST-архив: https://www.factcheck.org/wp-json/wp/v2/posts; Chequeado, публичный REST-архив: https://chequeado.com/wp-json/wp/v2/posts. Запросы чтения, короткие выдержки из метаданных, ссылки на оригиналы, без копирования полного контента. Документация общего REST-формата: https://developer.wordpress.org/rest-api/reference/posts/. Доступность проверена HTTP 200; автоматический статус истины из этих архивов не выводится.
- Проверено.Медиа: публичный WordPress REST не доступен без авторизации (401); не используется.
