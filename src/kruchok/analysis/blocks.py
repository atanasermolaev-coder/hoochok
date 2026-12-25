"""OCR-line grouping and conservative layout classification (PR2 blocks)."""

from collections import defaultdict
import re
from kruchok.domain.entities import OcrLine, TextBlock, BlockKind


def merge_box(boxes):
    return [
        min(b[0] for b in boxes),
        min(b[1] for b in boxes),
        max(b[2] for b in boxes),
        max(b[3] for b in boxes),
    ]


def group_lines(lines: list[OcrLine]) -> list[dict]:
    paragraphs = defaultdict(list)
    for line in lines:
        paragraphs[line.paragraph].append(line)
    grouped = []
    for paragraph in paragraphs.values():
        paragraph.sort(key=lambda line: (line.bbox[1], line.bbox[0]))
        chunks: list[list[OcrLine]] = []
        for line in paragraph:
            if chunks:
                previous = chunks[-1][-1].bbox
                current = line.bbox
                height = max(previous[3] - previous[1], current[3] - current[1])
                minimum = max(
                    1, min(previous[3] - previous[1], current[3] - current[1])
                )
                same = (
                    abs(current[0] - previous[0]) < max(30, height * 1.5)
                    and current[1] - previous[3] <= minimum * 0.85
                    and height / minimum <= 1.45
                )
            else:
                same = False
            if same:
                chunks[-1].append(line)
            else:
                chunks.append([line])
        for chunk in chunks:
            grouped.append(
                {
                    "text": " ".join(line.text for line in chunk),
                    "bbox": merge_box([line.bbox for line in chunk]),
                    "ocr_confidence": round(
                        sum(line.confidence for line in chunk) / len(chunk) / 100, 3
                    ),
                    "lines": [
                        {
                            "text": line.text,
                            "bbox": list(line.bbox),
                            "confidence": line.confidence,
                        }
                        for line in chunk
                    ],
                }
            )
    return sorted(grouped, key=lambda g: (g["bbox"][1], g["bbox"][0]))


ACTION = re.compile(
    r"^(?:купить|заказать|подписаться|согласен|принять|отказаться|продолжить|войти|перейти|оплатить|buy|order|subscribe|accept|reject|continue|pay|sign in)\b",
    re.I,
)


def make_blocks(lines: list[OcrLine], image_height: int) -> list[TextBlock]:
    result = []
    for i, block in enumerate(group_lines(lines), 1):
        text, bbox = block["text"], tuple(block["bbox"])
        if len(block["lines"]) == 1 and len(text) <= 35 and ACTION.match(text):
            kind = BlockKind.BUTTON_CANDIDATE
        elif bbox[3] - bbox[1] > image_height * 0.045 and len(block["lines"]) == 1:
            kind = BlockKind.HEADING
        elif len(block["lines"]) > 1 or len(text) >= 45:
            kind = BlockKind.PARAGRAPH
        else:
            kind = BlockKind.SHORT_LINE
        result.append(TextBlock(f"b{i}", text, bbox, kind, block["ocr_confidence"]))
    return result
