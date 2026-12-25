# Архитектура
```mermaid
flowchart LR
  U[Веб React / Canvas] --> A[FastAPI]
  C[ContentScript] --> B[Background MV3]
  P[Popup UI] --> B
  B --> C
  P --> H[Chrome storage local]
  B --> A
  A --> S[ScanService]
  S --> I[Ingest]
  S --> O[OCR / blocks]
  S --> M1[M1 Rules + TFIDF ONNX]
  S --> M2[M2 MLP ONNX / saliency]
  S --> F[AWMI / explain]
  A --> FC[FactCheckService]
  FC --> W[SearchAdapter]
  W -. только при согласии .-> X[Wikipedia & Crossref]
  U --> L[localStorage]
```
API stateless: данные изображения внутри запроса; нет аккаунтов, БД и server-side history. Основная история хранится в браузере (отдельно веб-страница либо расширение). В расширении обычные DOM-проверки работают без сервера; OCR и фактчекинг требуют локального API. Коды предупреждений — индикаторы, не обвинения.
## API 
| Метод | Путь | Вход | Результат |
|---|---|---|---|
| GET | /health | — | готовность OCR, модели |
| GET | /taxonomy | — | классы K1–K8 |
| GET | /model-info | — | версии, метрики, ограничения |
| POST | /api/v1/analyze, /api/v1/scan | raw PNG/JPEG/WebP или multipart file | AWMI, блоки с bbox, evidence, scores, heatmap data URL, top_blocks, timings |
| POST | /api/v1/text | JSON text | techniques |
| POST | /api/v1/conditions, /api/v1/privacy | JSON text | categories, quotes, found_count |
| POST | /api/v1/check | claim, mode (verify/search/compare/advertising), allow_search=false, sources, origin | verdict, explanation, sources, comparison, advertising_review, warnings |
| GET | /demo/pressure.png, neutral.png, shop.html | — | синтетические примеры |
Для /health, /taxonomy, /model-info доступны также пути с префиксом /api/v1. API Swagger: /docs. 

Примеры:
```sh
curl -F file=@demo/pressure.png http://127.0.0.1:8000/api/v1/analyze
curl -H 'Content-Type: application/json' -d '{"text":"Только сегодня"}' http://127.0.0.1:8000/api/v1/text
curl -H 'Content-Type: application/json' -d '{"claim":"Aalto исследовал 193 мобильных интерфейса","mode":"verify","allow_search":false}' http://127.0.0.1:8000/api/v1/check
```
Ошибки: 400 — некорректный multipart, 413 — размер, 422 — входные данные, 403 — чужой host/origin, 503 — OCR/модели/провайдер недоступны. 
