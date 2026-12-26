"""Application use case: image -> OCR -> blocks -> M1/M2 -> AWMI -> result."""

import time
from kruchok.domain.entities import ScanResult, utc_now
from kruchok.domain.ports import (
    OcrPort,
    TechniqueModel,
    AttentionModelPort,
    ModelUnavailable,
    NoTextFound,
)
from kruchok.analysis.ingest import decode_image
from kruchok.analysis.blocks import make_blocks
from kruchok.analysis.fusion import fuse
from kruchok.analysis.explain import summarize


class ScanService:
    def __init__(
        self, ocr: OcrPort, classifier: TechniqueModel, attention: AttentionModelPort
    ):
        self.ocr = ocr
        self.classifier = classifier
        self.attention = attention

    def analyze(self, data: bytes) -> ScanResult:
        checked = utc_now()
        t = time.perf_counter()
        image = decode_image(data)
        t0 = time.perf_counter()
        if not self.classifier.ready() or not self.attention.ready():
            raise ModelUnavailable(
                "Модели анализа недоступны. Проверьте конфигурацию и повторите позднее."
            )
        lines = self.ocr.recognize(image)
        blocks = make_blocks(lines, image.height)
        t1 = time.perf_counter()
        if not blocks:
            raise NoTextFound(
                "На картинке не нашлось текста. Индекс не рассчитан, попробуйте другой снимок."
            )
        for block in blocks:
            block.score_with(self.classifier.classify(block.text))
        t2 = time.perf_counter()
        att = self.attention.attention_map(image)
        t3 = time.perf_counter()
        values = [block.to_dict() for block in blocks]
        awmi = fuse(values, att, *image.size)
        for block, value in zip(blocks, values):
            block.attention = value["attention"]
            block.contribution = value["contribution"]
        top, counts, warnings = summarize(blocks)
        heat = self.attention.render(att)
        timings = {
            k: round(v * 1000, 1)
            for k, v in {
                "ingest": t0 - t,
                "ocr": t1 - t0,
                "classifier": t2 - t1,
                "saliency": t3 - t2,
                "total": time.perf_counter() - t,
            }.items()
        }
        return ScanResult(
            checked_at=checked,
            completed_at=utc_now(),
            width=image.width,
            height=image.height,
            awmi=awmi,
            blocks=blocks,
            heatmap=heat,
            top_blocks=top,
            counts=counts,
            warnings=warnings,
            timings_ms=timings,
        )
