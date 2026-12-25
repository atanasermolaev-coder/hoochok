from fastapi import FastAPI,HTTPException,Request,File,UploadFile
from fastapi.responses import JSONResponse,FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel,Field,StrictBool
from fastapi.exceptions import RequestValidationError
import re
from typing import Literal
from starlette.concurrency import run_in_threadpool
from pathlib import Path
import json, asyncio
from contextlib import asynccontextmanager
from .classifier import model as m1_model
from .saliency import onnx_model as m2_model
from .config import ROOT,MODELS,MAX_BYTES,MAX_TEXT
from .taxonomy import taxonomy_json
from .ocr import ocr_status,OcrError
from .ingest import InvalidImage
from .scan import scan
from .classifier import classify
from .conditions import analyze_conditions
from .factcheck import check
from .search import SearchUnavailable

@asynccontextmanager
async def lifespan(app):
    # Load weights once before serving, then the cached sessions are reused.
    await run_in_threadpool(m1_model)
    await run_in_threadpool(m2_model)
    yield
app=FastAPI(title="Крючок",version="1.0.0",description="Локальный анализ интерфейсов. Индексы и сигналы не являются доказательством обмана.",lifespan=lifespan)
slot=asyncio.Semaphore(2)
@app.exception_handler(RequestValidationError)
async def validation_error(_request,exc):
    return JSONResponse({"detail":"Проверьте обязательные поля, формат и ограничения длины запроса."},status_code=422)

@app.middleware("http")
async def privacy_headers(request:Request,call_next):
    # Local-only browser origins; no credential storage. Extension has explicit host permission.
    if request.url.hostname not in ("127.0.0.1","localhost","testserver","::1"):
        return JSONResponse({"detail":"Сервис доступен только на локальном адресе."},status_code=403)
    origin=request.headers.get("origin","")
    ok=not origin or origin in ("http://127.0.0.1:8000","http://localhost:8000") or origin.startswith("chrome-extension://")
    if not ok and request.url.path.startswith("/api"):
        return JSONResponse({"detail":"Недопустимый источник запроса."},status_code=403)
    if request.method=="OPTIONS" and request.url.path.startswith("/api"):
        resp=JSONResponse({},status_code=200)
    else:
        length=request.headers.get("content-length")
        if length and length.isdigit() and int(length)>MAX_BYTES+65536: return JSONResponse({"detail":"Запрос слишком большой."},status_code=413)
        resp=await call_next(request)
    resp.headers["Cache-Control"]="no-store"
    resp.headers["X-Content-Type-Options"]="nosniff"
    resp.headers["Referrer-Policy"]="no-referrer"
    resp.headers["Permissions-Policy"]="camera=(), microphone=(), geolocation=()"
    if not request.url.path.startswith(("/docs","/redoc","/openapi.json")):
        resp.headers["Content-Security-Policy"]="default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'"
    if origin and ok:
        resp.headers["Access-Control-Allow-Origin"]=origin
        resp.headers["Access-Control-Allow-Methods"]="GET, POST, OPTIONS"
        resp.headers["Access-Control-Allow-Headers"]="Content-Type"
        resp.headers["Vary"]="Origin"
    return resp
class TextIn(BaseModel):
    text:str=Field(min_length=1,max_length=MAX_TEXT)
class SourceIn(BaseModel):
    url:str=Field(max_length=1000)
    title:str=Field(default="",max_length=300)
    snippet:str=Field(default="",max_length=1600)
    author:str=Field(default="",max_length=160)
    date:str=Field(default="",max_length=30)
class OriginIn(BaseModel):
    url:str=Field(default="",max_length=1500)
    title:str=Field(default="",max_length=300)
    author:str=Field(default="",max_length=160)
    date:str=Field(default="",max_length=50)
class CheckIn(BaseModel):
    claim:str=Field(min_length=1,max_length=2000)
    mode:Literal["search","verify","compare","advertising"]="verify"
    allow_search:StrictBool=False
    sources:list[SourceIn]=Field(default_factory=list,max_length=8)
    origin:OriginIn|None=None
@app.get("/health")
@app.get("/api/v1/health")
def health():
    return {"status":"ok","ocr":ocr_status(),"models":{"m1":m1_model() is not None,"m2":m2_model() is not None}}
@app.get("/taxonomy")
@app.get("/api/v1/taxonomy")
def taxonomy():return taxonomy_json()
@app.get("/model-info")
@app.get("/api/v1/model-info")
def model_info():
    def read(name):
        p=MODELS/name
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
    m1=read("m1.json");m2=read("m2.json")
    return {"m1":{"version":m1.get("version","rules"),"metrics":m1.get("metrics"),"note":"Экспериментальная синтетическая и частично реальная выборка; не калиброванная вероятность."},"m2":m2 or {"version":"handcrafted-1","note":"heuristic baseline"},"ocr":ocr_status()}
@app.post("/api/v1/analyze")
@app.post("/api/v1/scan")
async def analyze(request:Request):
    # Read raw image bytes OR multipart without Starlette spooled temporary files.
    ct=request.headers.get("content-type","").lower()
    body=bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body)>MAX_BYTES+65536:raise HTTPException(413,"Снимок слишком большой.")
    if "multipart/form-data" in ct:
        # email MIME parser operates only on the already bounded memory buffer.
        from email.parser import BytesParser
        from email.policy import default
        content_type=request.headers.get("content-type","")
        if "\r" in content_type or "\n" in content_type:raise HTTPException(400,"Некорректный Content-Type.")
        try:
            msg=BytesParser(policy=default).parsebytes(b"Content-Type: "+content_type.encode()+b"\r\nMIME-Version: 1.0\r\n\r\n"+bytes(body))
            items=[p for p in msg.iter_parts() if p.get_param("name",header="content-disposition") in ("file","image","screenshot")]
            if len(items)!=1:raise ValueError()
            data=items[0].get_payload(decode=True)
            if not isinstance(data,bytes):raise ValueError()
        except (ValueError,TypeError):raise HTTPException(400,"Требуется одно изображение в поле file.")
    else:data=bytes(body)
    if len(data)>MAX_BYTES:raise HTTPException(413,"Снимок слишком большой.")
    try:
        async with slot:return await run_in_threadpool(scan,data)
    except InvalidImage as e:raise HTTPException(422,str(e))
    except OcrError as e:raise HTTPException(503,str(e))
    except Exception:raise HTTPException(503,"Анализ временно недоступен. Проверьте конфигурацию моделей и повторите.")
@app.post("/api/v1/text")
def text(req:TextIn):return {"techniques":classify(req.text)}
@app.post("/api/v1/conditions")
def conditions(req:TextIn):return analyze_conditions(req.text,"purchase")
@app.post("/api/v1/privacy")
def privacy(req:TextIn):return analyze_conditions(req.text,"privacy")
@app.post("/api/v1/check")
def factcheck(req:CheckIn):
    if not req.claim.strip():raise HTTPException(422,"Введите утверждение.")
    if req.allow_search and (any(k in req.claim.lower() for k in ("пароль:","password:","cvv:","api_key=","secret key:")) or re.search(r"[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}|(?<!\d)(?:\d[ -]?){13,19}(?!\d)",req.claim)):
        raise HTTPException(422,"Не отправляйте секреты и персональные данные во внешний поиск.")
    try:return check(req.claim.strip(),req.mode,req.allow_search,[s.model_dump() for s in req.sources],req.origin.model_dump() if req.origin else None)
    except SearchUnavailable as e:raise HTTPException(503,str(e))
@app.get("/demo/{name}")
def demo(name:Literal["pressure.png","neutral.png","shop.html"]):
    return FileResponse(ROOT/"demo"/name)
dist=ROOT/"web"/"dist"
if dist.exists():
    app.mount("/",StaticFiles(directory=dist,html=True),name="web")
else:
    @app.get("/")
    def fallback():return {"message":"Соберите web: npm run build"}
