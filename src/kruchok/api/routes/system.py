"""Health, taxonomy, model metadata and local demonstrations."""

import json
import zipfile
from io import BytesIO
from typing import Literal
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import FileResponse, Response
from kruchok.config import ROOT, MODELS, SEARCH_ENABLED, translator_enabled, google_enabled
from kruchok.adapters.classifier import model as m1_model
from kruchok.adapters.saliency import onnx_model as m2_model
from kruchok.adapters.ocr import ocr_status
from kruchok.domain.taxonomy import taxonomy_json
from kruchok.adapters.model_registry import integrity_status
from kruchok.adapters.semantic import MODEL_ID, encoder
from kruchok.adapters.ui_risk import risk_model

router = APIRouter()


@router.get("/health")
@router.get("/api/v1/health")
def health():
    ocr = ocr_status()
    models = {"m1": m1_model() is not None, "m2": m2_model() is not None}
    for name, loader in (("semantic", encoder), ("ui_risk", risk_model)):
        try:
            models[name] = loader() is not None
        except Exception:
            models[name] = False
    integrity = integrity_status()
    return {
        "status": "ok"
        if ocr["available"] and all(models.values()) and integrity["ok"]
        else "degraded",
        "ocr": ocr,
        "models": models,
        "integrity": integrity["ok"],
    }


@router.get("/taxonomy")
@router.get("/api/v1/taxonomy")
def taxonomy():
    return taxonomy_json()


@router.get("/model-info")
@router.get("/api/v1/model-info")
def model_info():
    def read(name):
        p = MODELS / name
        try:
            return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
        except (OSError, ValueError):
            return {"note": "Метаданные модели недоступны"}

    m1 = read("m1.json")
    m2 = read("m2.json")
    return {
        "m1": {
            "version": m1.get("version", "rules"),
            "metrics": m1.get("metrics"),
            "note": "Экспериментальная синтетическая и частично реальная выборка; не калиброванная вероятность.",
        },
        "semantic": {
            "model": MODEL_ID,
            "note": "Локальный RuBERT-tiny, смысловая близость фрагментов, не вердикт.",
        },
        "ui_risk": {
            "version": read("ui-risk.json").get("version"),
            "model": read("ui-risk.json").get("model"),
            "scope": "short English ecommerce copy; experimental, separate from AWMI",
        },
        "m2": m2 or {"version": "handcrafted-1", "note": "heuristic baseline"},
        "ocr": ocr_status(),
        "integrity": integrity_status(),
    }


@router.get("/api/v1/search-info")
def search_info():
    """Где сервер может искать. Сам ключ наружу не отдаём."""
    return {
        "search": SEARCH_ENABLED,
        "google": SEARCH_ENABLED and google_enabled(),
        "translator": translator_enabled(),
    }


EXTENSIONS = {"chrome": "dist", "firefox": "dist-firefox"}


@router.get("/download/kruchok-{browser}.zip")
def extension(browser: Literal["chrome", "firefox"], request: Request):
    """Собранное расширение. В архив кладём адрес этого сервера, чтобы его не пришлось вписывать руками."""
    folder = ROOT / "extension" / EXTENSIONS[browser]
    if not (folder / "manifest.json").exists():
        raise HTTPException(
            404, "Расширение на этом сервере не собрано. Выполните npm run build в папке extension."
        )
    url = request.base_url
    origin = f"{url.scheme}://{url.netloc}"
    # Расширение работает только с HTTPS или со своим компьютером.
    reachable = url.scheme == "https" or url.hostname in {"127.0.0.1", "localhost"}
    archive = BytesIO()
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
        for path in sorted(p for p in folder.rglob("*") if p.is_file()):
            name = path.relative_to(folder).as_posix()
            data = path.read_bytes()
            if reachable and name == "server.json":
                data = json.dumps({"server": origin}).encode()
            if reachable and name == "manifest.json":
                manifest = json.loads(data)
                # Firefox не понимает порт в разрешениях, Chrome без порта пустил бы на все.
                host = url.netloc if browser == "chrome" else url.hostname
                pattern = f"{url.scheme}://{host}/*"
                if pattern not in manifest["host_permissions"]:
                    manifest["host_permissions"].append(pattern)
                data = json.dumps(manifest, ensure_ascii=False, indent=2).encode()
            z.writestr(name, data)
    return Response(
        archive.getvalue(),
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="kruchok-{browser}.zip"'
        },
    )


@router.get("/demo/{name}")
def demo(name: Literal["pressure.png", "neutral.png", "shop.html"]):
    return FileResponse(ROOT / "demo" / name)
