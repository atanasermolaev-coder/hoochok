"""Validated API request contracts."""

from typing import Literal, Annotated, Any
from pydantic import BaseModel, Field, StrictBool, ConfigDict
from kruchok.config import MAX_TEXT


class TextIn(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_TEXT)


class SourceIn(BaseModel):
    url: str = Field(default="", max_length=1000)
    title: str = Field(default="", max_length=300)
    snippet: str = Field(default="", max_length=1600)
    author: str = Field(default="", max_length=160)
    date: str = Field(default="", max_length=30)
    origins: list[Annotated[str, Field(max_length=1000)]] = Field(
        default_factory=list, max_length=20
    )
    fragments: list[Annotated[str, Field(max_length=180)]] = Field(
        default_factory=list, max_length=5
    )


class OriginIn(BaseModel):
    url: str = Field(default="", max_length=1500)
    title: str = Field(default="", max_length=300)
    author: str = Field(default="", max_length=160)
    date: str = Field(default="", max_length=50)
    origins: list[Annotated[str, Field(max_length=1000)]] = Field(
        default_factory=list, max_length=20
    )
    fragments: list[Annotated[str, Field(max_length=180)]] = Field(
        default_factory=list, max_length=5
    )


class CheckRequest(BaseModel):
    claim: str = Field(min_length=1, max_length=2000)
    mode: Literal["search", "verify", "compare", "advertising"] = "verify"
    allow_search: StrictBool = False
    allow_source_read: StrictBool = False
    # Искать ещё на английском и испанском и перевести найденное.
    abroad: StrictBool = False
    sources: list[SourceIn] = Field(default_factory=list, max_length=8)
    origin: OriginIn | None = None


class SourceReadIn(BaseModel):
    url: str = Field(min_length=8, max_length=1000)
    claim: str = Field(default="", max_length=2000)
    allow_read: StrictBool = False


# Compatibility alias for early clients/tests; OpenAPI uses the explicit contract.
CheckIn = CheckRequest


class ScanRequest(BaseModel):
    image: bytes = Field(min_length=1, max_length=8 * 1024 * 1024)


class CueResponse(BaseModel):
    start: int
    end: int
    text: str


class TechniqueResponse(BaseModel):
    code: str
    name: str
    score: float = Field(ge=0, le=1)
    model_score: float = Field(ge=0, le=1)
    evidence: list[CueResponse]
    origin: str
    explanation: str
    advice: str
    confidence: str


class BlockResponse(BaseModel):
    id: str
    text: str
    bbox: tuple[int, int, int, int]
    kind: str
    ocr_confidence: float
    attention: float
    strength: float
    contribution: float
    techniques: list[TechniqueResponse]


class ScanResponse(BaseModel):
    status: Literal["complete"]
    checkedAt: str
    completedAt: str
    summary: str
    width: int
    height: int
    awmi: float = Field(ge=0, le=1)
    blocks: list[BlockResponse]
    heatmap: str
    top_blocks: list[str] = Field(max_length=3)
    counts: dict[str, int]
    warnings: list[str]
    timings_ms: dict[str, float]


class PublicationResponse(BaseModel):
    url: str
    title: str
    snippet: str
    author: str
    date: str
    provider: str
    source_type: str
    source_kind: str
    origins: list[str]
    fragments: list[str]
    review: dict[str, Any] | None = None
    evidence: dict[str, Any] | None = None
    language: str = ""
    russian: dict[str, str] | None = None


class FactResponse(BaseModel):
    model_config = ConfigDict(extra="allow")
    checkedAt: str
    completedAt: str
    summary: str
    claim: str
    mode: Literal["search", "verify", "compare", "advertising"]
    verdict: Literal["supported", "contradicted", "partially_supported", "unverified"]
    explanation: str
    sources: list[PublicationResponse]
    comparison: list[dict[str, Any]]
    warnings: list[str]
    provider_errors: list[str]
    search_used: bool
