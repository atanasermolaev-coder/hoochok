"""Fact-check HTTP endpoint."""

import re
from fastapi import APIRouter, HTTPException, Depends
from kruchok.api.schemas import (
    CheckRequest,
    SourceReadIn,
    FactResponse,
    PublicationResponse,
)
from kruchok.services.factcheck import FactChecker
from kruchok.bootstrap import get_fact_checker
from kruchok.adapters.publications import PublicSourceReader, SourceReadError
from kruchok.adapters.search import SearchUnavailable

router = APIRouter()


@router.post("/api/v1/check", response_model=FactResponse)
def factcheck(req: CheckRequest, checker: FactChecker = Depends(get_fact_checker)):
    if not req.claim.strip():
        raise HTTPException(422, "Введите утверждение.")
    if req.allow_search and (
        any(
            k in req.claim.lower()
            for k in ("пароль:", "password:", "cvv:", "api_key=", "secret key:")
        )
        or re.search(
            r"[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}|(?<!\d)(?:\d[ -]?){13,19}(?!\d)", req.claim
        )
    ):
        raise HTTPException(
            422, "Похоже, в тексте есть пароль или личные данные. Уберите их: текст уйдёт в интернет."
        )
    try:
        return checker.check(
            req.claim.strip(),
            req.mode,
            req.allow_search,
            [s.model_dump() for s in req.sources],
            req.origin.model_dump() if req.origin else None,
            req.allow_source_read,
            req.abroad,
        )
    except SearchUnavailable as e:
        raise HTTPException(503, str(e))


@router.post("/api/v1/source", response_model=PublicationResponse)
def read_source(req: SourceReadIn):
    if not req.allow_read:
        raise HTTPException(422, "Разрешите открыть статью, тогда Крючок её прочитает.")
    try:
        return PublicSourceReader().read(req.url, req.claim).to_dict()
    except SourceReadError as exc:
        raise HTTPException(422, str(exc))
