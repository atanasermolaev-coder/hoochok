"""FastAPI composition root: routers and runtime dependencies."""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

from kruchok import __version__
from kruchok.adapters.classifier import model as m1_model
from kruchok.adapters.saliency import onnx_model as m2_model
from kruchok.api.middleware import privacy_headers, JsonBodyLimit
from kruchok.api.routes import analysis, checks, system
from kruchok.config import ROOT


@asynccontextmanager
async def lifespan(app: FastAPI):
    await run_in_threadpool(m1_model)
    await run_in_threadpool(m2_model)
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title="Крючок",
        version=__version__,
        description="Локальный анализ интерфейсов. Индексы и сигналы не являются доказательством обмана.",
        lifespan=lifespan,
    )

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request, _exc):
        return JSONResponse(
            {
                "detail": "Проверьте обязательные поля, формат и ограничения длины запроса."
            },
            status_code=422,
        )

    app.add_middleware(JsonBodyLimit)
    app.middleware("http")(privacy_headers)
    for router in (system.router, analysis.router, checks.router):
        app.include_router(router)
    dist = ROOT / "web" / "dist"
    if dist.exists():
        app.mount("/", StaticFiles(directory=dist, html=True), name="web")
    else:

        @app.get("/")
        def fallback():
            return {"message": "Соберите web: npm run build"}

    return app


app = create_app()
