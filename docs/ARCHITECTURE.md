# Архитектура «Крючка» 1.4

Модульный монолит + два клиента. Устанавливаемый Python-пакет `src/kruchok` (`pyproject.toml`) и композиция зависимостей в `bootstrap.py`. ML-алгоритмы сохранены, границы ответственности и типы выделены. Вся серверная история отсутствует.

```mermaid
flowchart LR
  WEB[React features] --> API[FastAPI routers / DTO]
  CS[ContentScript / DOM] --> BG[Background / ApiClient]
  UI[Popup / ScanView] --> BG
  UI --> H[LocalHistory / storage]
  BG --> API
  API --> SC[ScanService]
  API --> FC[FactChecker]
  SC --> B[ingest / blocks / fusion / explain]
  SC -. IOcr .-> OCR[OcrEngine]
  SC -. TechniqueModel .-> M1[TechniqueClassifier]
  SC -. AttentionModelPort .-> M2[AttentionModel]
  FC --> SEM[Local RuBERT encoder / evidence rank]
  API --> RISK[UI-risk TF-IDF head]
  FC -. SearchPort .-> W[WebSearchAdapter]
  FC -. SourceReader .-> R[PublicSourceReader]
  W --> X[Public search / Google ClaimReview]
  R --> Y[Allowed publisher HTML]
  WEB --> L[localStorage / LocalHistory]
```

## Backend
- `domain/entities.py`: CheckResult / ScanResult / PurchaseResult / FactResult, TextBlock, TechniqueScore/Cue, OcrLine, Publication, Evidence, PurchaseTerm, Verdict/Stance/BlockKind. `checkedAt`, `completedAt`, `summary` для результата. `ports.py`: OCR, M1/M2, SearchPort, SourceReader, доменные ошибки. Инварианты: ≤8 различных классов на блок, границы фрагментов, ≤3 ведущих блока, Evidence относится к изученным публикациям.
- `services/scan.py`: ScanService вызывает внедрённые порты, самостоятельные этапы blocks/fusion/explain; нет текста → 422 без AWMI, модели недоступны/ошибка OCR → 503, не успешный результат с нулём. OCR-строки и группировка разнесены.
- `services/factcheck.py`: FactChecker описывает источник, формирует точный/компактный запрос, находит материалы, сопоставляет кандидаты, вычисляет вердикт по опубликованной оценке ClaimReview и создаёт FactResult. Источник можно прочитать явно через безопасный адаптер. Сходство текста и общий URL не являются доказательством независимости/истины. RuBERT ранжирует доступные фрагменты локально, отдельные признаки указывают на различные числа/отрицания. Автоматический вердикт по-прежнему только по совпадающему ClaimReview.
- `adapters`: Tesseract/OcrEngine, TechniqueClassifier, AttentionModel, WebSearchAdapter, PublicSourceReader. `model_registry.py` проверяет sha256 манифеста; health сообщает деградацию, update manifest + selfcheck + перезапуск после осознанной замены веса.
- `api`: `create_app()`, Pydantic CheckRequest/ScanRequest, ScanResponse/FactResponse/PublicationResponse; `routes/system`, `analysis`, `checks`, middleware. Используется Depends для ScanService и FactChecker. Бounded JSON, изображения ≤8 МБ, обработка скриншотов в памяти. По умолчанию loopback; удалённый профиль требует явных настроек host/origin.

## API (старые пути сохранены)
| Метод | Путь | Результат |
|---|---|---|
| GET | /health, /taxonomy, /model-info (и /api/v1 aliases) | готовность, категории, версии и целостность |
| POST | /api/v1/analyze, /api/v1/scan | PNG/JPEG/WebP raw или multipart image; типизированный ScanResult или 422/503 |
| POST | /api/v1/text | оценки приёмов + отдельный ui_risk (английский e-commerce) |
| POST | /api/v1/conditions, /api/v1/privacy | категории и цитаты, суммы/периоды где явно указаны |
| POST | /api/v1/check | claim, mode, allow_search, allow_source_read, sources, origin; FactResult, Evidence, сравнение |
| POST | /api/v1/source | url, claim, allow_read; выбранная публичная статья из фиксированного allowlist; без редиректов |
| GET | /demo/* | синтетические демо-снимки/страница |

## Клиенты
Web имеет отдельные features/screenshot, text-analysis, fact-check, terms, history, methodology; App и общий UI. Extension: typed ApiClient, DOM-селекторы, ScanView, LocalHistory, background messaging. Общие TS contracts и history-contract в `shared/`. Контекстное меню передаёт лишь выбранный тезис, URL/метаданные/короткий безопасный контекст. Автопроверка не вызывает сеть; пользователь может явно выбрать удалённый HTTPS API с разрешением origin. Полный нативный Chrome пока не проверен.

## Развёртывание
`Dockerfile` устанавливает пакет и задаёт KRUCHOK_ROOT=/app. `compose.yaml` — локальный профиль. `deployment/compose.https.yaml` плюс шаблон nginx — опциональный HTTPS-профиль с пользовательским доменом/сертификатами, лимитом запросов, loopback по умолчанию и выключенным внешним поиском; не развёрнут и не проверен на реальном Docker Engine. Не заявляется эксплуатационное соответствие без реальных испытаний.
