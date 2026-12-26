"""Screenshot, text, checkout and policy analysis HTTP endpoints."""

import asyncio
from fastapi import APIRouter, HTTPException, Request, Depends
from starlette.concurrency import run_in_threadpool
from kruchok.config import MAX_BYTES
from kruchok.analysis.ingest import InvalidImage
from kruchok.adapters.ocr import OcrError
from kruchok.adapters.classifier import classify
from kruchok.adapters.ui_risk import analyze_ui_risk
from kruchok.analysis.conditions import analyze_conditions
from kruchok.services.scan import ScanService
from kruchok.bootstrap import get_scan_service
from kruchok.domain.ports import NoTextFound, ModelUnavailable
from kruchok.api.schemas import TextIn, ScanResponse, ScanRequest

router = APIRouter()
slot = asyncio.Semaphore(2)


@router.post("/api/v1/analyze", response_model=ScanResponse)
@router.post("/api/v1/scan", response_model=ScanResponse)
async def analyze(request: Request, service: ScanService = Depends(get_scan_service)):
    # Read raw image bytes OR multipart without Starlette spooled temporary files.
    ct = request.headers.get("content-type", "").lower()
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > MAX_BYTES + 65536:
            raise HTTPException(413, "Снимок слишком большой. Нужен файл до 8 МБ.")
    if "multipart/form-data" in ct:
        # email MIME parser operates only on the already bounded memory buffer.
        from email.parser import BytesParser
        from email.policy import default

        content_type = request.headers.get("content-type", "")
        if "\r" in content_type or "\n" in content_type:
            raise HTTPException(400, "Некорректный Content-Type.")
        try:
            msg = BytesParser(policy=default).parsebytes(
                b"Content-Type: "
                + content_type.encode()
                + b"\r\nMIME-Version: 1.0\r\n\r\n"
                + bytes(body)
            )
            items = [
                p
                for p in msg.iter_parts()
                if p.get_param("name", header="content-disposition")
                in ("file", "image", "screenshot")
            ]
            if len(items) != 1:
                raise ValueError()
            data = items[0].get_payload(decode=True)
            if not isinstance(data, bytes):
                raise ValueError()
        except (ValueError, TypeError):
            raise HTTPException(400, "Пришлите одну картинку.")
    else:
        data = bytes(body)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Снимок слишком большой. Нужен файл до 8 МБ.")
    try:
        if not data:
            raise InvalidImage("Файл пустой. Выберите другой снимок.")
        validated = ScanRequest(image=data)
        async with slot:
            return (await run_in_threadpool(service.analyze, validated.image)).to_dict()
    except (InvalidImage, NoTextFound) as e:
        raise HTTPException(422, str(e))
    except (OcrError, ModelUnavailable) as e:
        raise HTTPException(503, str(e))
    except Exception:
        raise HTTPException(
            503,
            "Проверка сейчас не работает. Попробуйте ещё раз через минуту.",
        )


@router.post("/api/v1/text")
def text(req: TextIn):
    return {"techniques": classify(req.text), "ui_risk": analyze_ui_risk(req.text)}


@router.post("/api/v1/conditions")
def conditions(req: TextIn):
    return analyze_conditions(req.text, "purchase")


@router.post("/api/v1/privacy")
def privacy(req: TextIn):
    return analyze_conditions(req.text, "privacy")
