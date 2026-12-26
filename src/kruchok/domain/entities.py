"""Domain contracts: no FastAPI, OCR or HTTP dependencies.

Legacy API JSON field names are deliberately preserved; additional time/status
fields let browser clients differentiate missing evidence from valid zero scores.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field, asdict
from datetime import datetime, timezone
from enum import StrEnum
from typing import Any


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Verdict(StrEnum):
    SUPPORTED = "supported"
    CONTRADICTED = "contradicted"
    PARTIAL = "partially_supported"
    UNVERIFIED = "unverified"


class Stance(StrEnum):
    SUPPORTS = "supports"
    CONTRADICTS = "contradicts"
    LIMITS = "limits"


class BlockKind(StrEnum):
    HEADING = "заголовок"
    PARAGRAPH = "абзац"
    BUTTON_CANDIDATE = "кнопка (предположительно)"
    SHORT_LINE = "короткая строка"


@dataclass(frozen=True, slots=True)
class OcrLine:
    text: str
    bbox: tuple[int, int, int, int]
    confidence: float
    paragraph: tuple[str, str]


@dataclass(frozen=True, slots=True)
class Cue:
    start: int
    end: int
    text: str


@dataclass(frozen=True, slots=True)
class TechniqueScore:
    code: str
    name: str
    score: float  # strength heuristic, NOT a calibrated probability
    model_score: float
    evidence: tuple[Cue, ...]
    origin: str
    explanation: str
    advice: str
    confidence: str

    @classmethod
    def from_dict(cls, data: dict) -> TechniqueScore:
        return cls(
            **{**data, "evidence": tuple(Cue(**cue) for cue in data["evidence"])}
        )

    def to_dict(self) -> dict:
        return {**asdict(self), "evidence": [asdict(cue) for cue in self.evidence]}


@dataclass(slots=True)
class TextBlock:
    id: str
    text: str
    bbox: tuple[int, int, int, int]
    kind: BlockKind
    ocr_confidence: float
    techniques: list[TechniqueScore] = field(default_factory=list)
    strength: float = 0.0
    attention: float = 0.0
    contribution: float = 0.0

    def score_with(self, techniques: list[TechniqueScore]) -> None:
        if len(techniques) > 8 or len({t.code for t in techniques}) != len(techniques):
            raise ValueError("A block must have at most eight unique techniques")
        if any(
            not 0 <= t.score <= 1 or not 0 <= t.model_score <= 1 for t in techniques
        ):
            raise ValueError("Invalid technique score")
        if any(
            cue.start < 0 or cue.end > len(self.text) or cue.start >= cue.end
            for t in techniques
            for cue in t.evidence
        ):
            raise ValueError("Invalid explanation cue")
        self.techniques = techniques
        self.strength = max((tech.score for tech in techniques), default=0.0)

    def explain(self) -> dict:
        return {
            "techniques": [score.to_dict() for score in self.techniques],
            "strength": self.strength,
            "attention": self.attention,
            "contribution": self.contribution,
        }

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "text": self.text,
            "bbox": list(self.bbox),
            "kind": self.kind.value,
            "ocr_confidence": self.ocr_confidence,
            **self.explain(),
        }


@dataclass(frozen=True, slots=True)
class Publication:
    title: str
    url: str
    snippet: str = ""
    author: str = ""
    date: str = ""
    provider: str = ""
    source_type: str = ""
    source_kind: str = "user_material"
    origins: tuple[str, ...] = ()  # candidate references, not proof of dependence
    fragments: tuple[str, ...] = ()
    review: dict | None = None
    evidence: dict | None = None
    language: str = ""  # пусто, если искали на языке самой фразы
    russian: dict | None = None  # перевод: title, text, rating

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Publication:
        return cls(
            title=data.get("title", ""),
            url=data.get("url", ""),
            snippet=data.get("snippet", ""),
            author=data.get("author", ""),
            date=data.get("date", ""),
            provider=data.get("provider", ""),
            source_type=data.get("source_type", ""),
            source_kind=data.get("source_kind", "user_material"),
            origins=tuple(data.get("origins", ())),
            fragments=tuple(data.get("fragments", ())),
            review=data.get("review"),
            evidence=data.get("evidence"),
            language=data.get("language", ""),
            russian=data.get("russian"),
        )

    def to_dict(self) -> dict:
        data = asdict(self)
        return {
            **data,
            "origins": list(self.origins),
            "fragments": list(self.fragments),
        }


@dataclass(frozen=True, slots=True)
class Evidence:
    excerpt: str
    stance: Stance
    publication: Publication
    basis: str

    def to_dict(self) -> dict:
        return {
            "excerpt": self.excerpt,
            "stance": self.stance.value,
            "url": self.publication.url,
            "publisher": self.publication.author,
            "basis": self.basis,
        }


@dataclass(frozen=True, slots=True)
class PurchaseTerm:
    category: str
    quote: str
    anchor: str | None = None
    selected: bool | None = None  # unknown is not false


@dataclass(kw_only=True)
class CheckResult(ABC):
    checked_at: str
    completed_at: str

    @abstractmethod
    def summary(self) -> str:
        """User-visible result of this specific completed check."""

    def to_dict(self) -> dict:
        return {
            "checkedAt": self.checked_at,
            "completedAt": self.completed_at,
            "summary": self.summary(),
        }


@dataclass(kw_only=True)
class ScanResult(CheckResult):
    width: int
    height: int
    awmi: float
    blocks: list[TextBlock]
    heatmap: str
    top_blocks: list[str]
    counts: dict[str, int]
    warnings: list[str]
    timings_ms: dict[str, float]

    def __post_init__(self):
        if (
            not 0 <= self.awmi <= 1
            or len(self.top_blocks) > 3
            or any(v not in {b.id for b in self.blocks} for v in self.top_blocks)
        ):
            raise ValueError("Invalid AWMI or top blocks")

    def summary(self) -> str:
        return f"AWMI {self.awmi:.3f}; блоков: {len(self.blocks)}"

    def to_dict(self) -> dict:
        return {
            **super().to_dict(),
            "status": "complete",
            "width": self.width,
            "height": self.height,
            "awmi": self.awmi,
            "blocks": [b.to_dict() for b in self.blocks],
            "heatmap": self.heatmap,
            "top_blocks": self.top_blocks,
            "counts": self.counts,
            "warnings": self.warnings,
            "timings_ms": self.timings_ms,
        }


@dataclass(kw_only=True)
class PurchaseResult(CheckResult):
    page_url: str | None
    options_read: bool | None
    terms: list[PurchaseTerm]

    def summary(self) -> str:
        return f"Найдено условий: {len(self.terms)}"

    def to_dict(self) -> dict:
        return {
            **super().to_dict(),
            "pageUrl": self.page_url,
            "optionsRead": self.options_read,
            "terms": [asdict(term) for term in self.terms],
        }


@dataclass(kw_only=True)
class FactResult(CheckResult):
    claim: str
    verdict: Verdict
    explanation: str
    source: Publication | None
    publications: list[Publication]
    evidence: list[Evidence]

    def __post_init__(self):
        if any(e.publication not in self.publications for e in self.evidence):
            raise ValueError("Evidence publication must be among studied materials")

    def summary(self) -> str:
        return self.explanation

    def to_dict(self) -> dict:
        return {
            **super().to_dict(),
            "claim": self.claim,
            "verdict": self.verdict.value,
            "explanation": self.explanation,
            "source": self.source.to_dict() if self.source else None,
            "sources": [publication.to_dict() for publication in self.publications],
            "evidence": [e.to_dict() for e in self.evidence],
        }
