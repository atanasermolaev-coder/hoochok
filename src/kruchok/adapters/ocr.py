"""Tesseract subprocess exclusively stdin/stdout: no screenshot file."""

import csv, subprocess
from collections import defaultdict
from io import BytesIO, StringIO
from functools import lru_cache
from kruchok.config import TESSERACT, TESSDATA, OCR_LANG
from kruchok.domain.entities import OcrLine
from kruchok.analysis.blocks import group_lines, merge_box
from PIL import ImageOps, ImageStat


class OcrError(RuntimeError):
    pass


@lru_cache(maxsize=1)
def ocr_status():
    try:
        p = subprocess.run(
            [TESSERACT, "--tessdata-dir", str(TESSDATA), "--list-langs"],
            capture_output=True,
            timeout=5,
            check=True,
        )
        langs = p.stdout.decode(errors="replace").splitlines()[1:]
        return {
            "available": all(l in langs for l in OCR_LANG.split("+")),
            "languages": langs,
            "configured": OCR_LANG,
        }
    except (OSError, subprocess.SubprocessError):
        return {"available": False, "languages": [], "configured": OCR_LANG}


def parse_tsv_lines(tsv, scale=1.0, bounds=None):
    rows = csv.DictReader(StringIO(tsv), delimiter="\t")
    grouped = defaultdict(list)
    for r in rows:
        try:
            if r.get("level") != "5" or not r.get("text", "").strip():
                continue
            conf = float(r["conf"])
            if conf < 18:
                continue
            x, y, w, h = [int(r[k]) / scale for k in ("left", "top", "width", "height")]
            box = [round(x), round(y), round(x + w), round(y + h)]
            if bounds:
                box = [
                    max(0, min(box[0], bounds[0])),
                    max(0, min(box[1], bounds[1])),
                    max(0, min(box[2], bounds[0])),
                    max(0, min(box[3], bounds[1])),
                ]
            if box[2] <= box[0] or box[3] <= box[1]:
                continue
            grouped[(r["block_num"], r["par_num"], r["line_num"])].append(
                (r["text"].strip(), box, conf)
            )
        except (ValueError, TypeError, KeyError):
            continue
    lines = []
    for (bn, pn, ln), words in grouped.items():
        lines.append(
            OcrLine(
                " ".join(w[0] for w in words),
                tuple(merge_box([w[1] for w in words])),
                sum(w[2] for w in words) / len(words),
                (bn, pn),
            )
        )
    return sorted(lines, key=lambda l: (l.bbox[1], l.bbox[0]))


def parse_tsv(tsv, scale=1.0, bounds=None):
    return group_lines(parse_tsv_lines(tsv, scale, bounds))


def recognize_lines(image):
    if not ocr_status()["available"]:
        raise OcrError("OCR недоступен. Проверьте Tesseract и языковые модели.")
    max_side = max(image.size)
    scale = min(1.0, 2400 / max_side)
    if max_side < 900:
        scale = min(2.0, 1350 / max_side)
    processed = (
        image.resize(
            (max(1, round(image.width * scale)), max(1, round(image.height * scale)))
        )
        if scale != 1
        else image
    )

    def run_ocr(candidate):
        buf = BytesIO()
        candidate.save(buf, "PNG")
        try:
            p = subprocess.run(
                [
                    TESSERACT,
                    "stdin",
                    "stdout",
                    "--tessdata-dir",
                    str(TESSDATA),
                    "-l",
                    OCR_LANG,
                    "--psm",
                    "3",
                    "-c",
                    "tessedit_create_tsv=1",
                ],
                input=buf.getvalue(),
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                timeout=18,
                check=True,
            )
        except (OSError, subprocess.SubprocessError) as exc:
            raise OcrError(
                "Не удалось выполнить OCR. Попробуйте снимок меньшего размера."
            ) from exc
        return parse_tsv_lines(
            p.stdout.decode("utf-8", errors="replace"), scale, image.size
        )

    first = run_ocr(processed)
    # Retry only predominantly dark, poor-OCR images; inverted text preserves coordinates.
    if ImageStat.Stat(processed.convert("L")).mean[0] < 110 and (
        len(first) < 2 or sum(l.confidence for l in first) / max(1, len(first)) < 55
    ):
        try:
            second = run_ocr(ImageOps.invert(processed.convert("RGB")))
            quality = lambda lines: sum(
                len(l.text) * max(0, l.confidence - 18) for l in lines
            )
            if quality(second) > quality(first):
                return second
        except OcrError:
            pass
    return first


def recognize(image):
    return group_lines(recognize_lines(image))


class OcrEngine:
    def recognize(self, image):
        return recognize_lines(image)
